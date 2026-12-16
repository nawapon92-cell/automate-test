import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env, hasBotnoi, hasEleven } from './config.ts';
import { joinWithGaps, probe, toTrimmedWav } from './ffmpeg.ts';

export interface Cue {
  start: number;
  end: number;
  text: string;
}

const API = 'https://api.elevenlabs.io/v1';

export interface VoiceOption {
  /** ElevenLabs voice id, `elshared:<owner>:<voice>` for the ElevenLabs library, or `botnoi:<speaker>`. */
  id: string;
  name: string;
  gender?: string | undefined;
  thai: boolean;
  preview?: string | undefined;
  provider: 'elevenlabs' | 'botnoi';
  /** Heading the page groups the voice under. */
  group: string;
}

const g = (gender?: string) => (gender ? gender.toLowerCase() : undefined);

async function elevenAccountVoices(): Promise<VoiceOption[]> {
  const res = await fetch(`${API}/voices`, { headers: { 'xi-api-key': env.elevenKey } });
  if (!res.ok) throw new Error(`ElevenLabs voices ${res.status}`);
  const data = (await res.json()) as {
    voices: { voice_id: string; name: string; labels?: Record<string, string>; preview_url?: string }[];
  };
  return data.voices.map(v => {
    const thai = /thai|ไทย/i.test(`${v.name} ${JSON.stringify(v.labels ?? {})}`);
    return {
      id: v.voice_id,
      name: v.name,
      gender: g(v.labels?.gender),
      thai,
      preview: v.preview_url,
      provider: 'elevenlabs' as const,
      group: thai ? 'ElevenLabs · เสียงไทยในบัญชี' : 'ElevenLabs · เสียงอื่นในบัญชี',
    };
  });
}

/** Thai voices from the ElevenLabs Voice Library. Added to the account the first time one is used. */
async function elevenLibraryThai(): Promise<VoiceOption[]> {
  const res = await fetch(`${API}/shared-voices?language=th&page_size=40&sort=usage_character_count_1y`, {
    headers: { 'xi-api-key': env.elevenKey },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    voices: { public_owner_id: string; voice_id: string; name: string; gender?: string; preview_url?: string; descriptive?: string }[];
  };
  return data.voices.map(v => ({
    id: `elshared:${v.public_owner_id}:${v.voice_id}`,
    name: v.name,
    gender: g(v.gender),
    thai: true,
    preview: v.preview_url,
    provider: 'elevenlabs' as const,
    group: 'ElevenLabs · คลังเสียงไทย',
  }));
}

const BOTNOI = 'https://api-voice.botnoi.ai/openapi/v1';

/** Thai premium (V2) speakers. The speaker list is public; speaking needs BOTNOI_TOKEN. */
async function botnoiThai(): Promise<VoiceOption[]> {
  const res = await fetch(`${BOTNOI}/get_speaker_data_v2`);
  if (!res.ok) return [];
  const data = (await res.json()) as {
    speaker_id: string;
    thai_name: string;
    eng_gender?: string;
    eng_age_style?: string;
    voice_style?: string[];
    language?: string;
    audio?: string;
  }[];
  const seen = new Set<string>();
  return data
    .filter(v => v.language === 'TH' && !seen.has(v.thai_name) && seen.add(v.thai_name))
    .map(v => ({
      id: `botnoi:${v.speaker_id}`,
      name: [v.thai_name.replace(/\s*V2$/, ''), v.voice_style?.[0]].filter(Boolean).join(' · '),
      gender: g(v.eng_gender),
      thai: true,
      preview: v.audio,
      provider: 'botnoi' as const,
      group: 'Botnoi (ไทย)',
    }));
}

let voiceCache: { at: number; list: VoiceOption[] } | undefined;

export async function listVoices(): Promise<VoiceOption[]> {
  if (voiceCache && Date.now() - voiceCache.at < 10 * 60_000) return voiceCache.list;
  const parts = await Promise.all([
    hasEleven() ? elevenAccountVoices().catch(() => []) : [],
    hasEleven() ? elevenLibraryThai().catch(() => []) : [],
    hasBotnoi() ? botnoiThai().catch(() => []) : [],
  ]);
  const [account, library, botnoi] = parts as [VoiceOption[], VoiceOption[], VoiceOption[]];
  const owned = new Set(account.map(v => v.name));
  const list = [
    ...account.filter(v => v.thai),
    ...library.filter(v => !owned.has(v.name)),
    ...botnoi,
    ...account.filter(v => !v.thai),
  ];
  voiceCache = { at: Date.now(), list };
  return list;
}

/** Turns a library voice into one the account can speak with, adding it on first use. */
async function ownedVoiceId(voice: string): Promise<string> {
  if (!voice.startsWith('elshared:')) return voice;
  const [, owner, id] = voice.split(':');
  const res = await fetch(`${API}/voices/add/${owner}/${id}`, {
    method: 'POST',
    headers: { 'xi-api-key': env.elevenKey, 'content-type': 'application/json' },
    body: JSON.stringify({ new_name: `Reel ${id}` }),
  });
  const body = (await res.json().catch(() => ({}))) as { voice_id?: string; detail?: { message?: string; status?: string } };
  if (res.ok && body.voice_id) {
    voiceCache = undefined;
    return body.voice_id;
  }
  // Already added earlier: find it by the name we gave it.
  const mine = await elevenAccountVoices().catch(() => []);
  const found = mine.find(v => v.name === `Reel ${id}`);
  if (found) return found.id;
  throw new Error(`เพิ่มเสียงจากคลัง ElevenLabs ไม่ได้: ${body.detail?.message ?? res.status} (บัญชีอาจเต็มจำนวนเสียงแล้ว)`);
}

/** Speaks the lines with whichever service the voice belongs to. */
export function speak(lines: string[], outFile: string, voiceId?: string, workDir?: string) {
  const voice = voiceId || env.elevenVoice;
  if (voice.startsWith('botnoi:')) return speakBotnoi(lines, outFile, voice.slice(7), workDir ?? path.dirname(outFile));
  return speakEleven(lines, outFile, voice);
}

export const providerOf = (voiceId?: string) => ((voiceId || env.elevenVoice).startsWith('botnoi:') ? 'Botnoi' : 'ElevenLabs');

export const canSpeak = (voiceId?: string) =>
  (voiceId || env.elevenVoice).startsWith('botnoi:') ? hasBotnoi() : hasEleven();

/**
 * Botnoi gives no timings, so each line is spoken on its own and the pieces are joined with a
 * short pause; the subtitle times then come from the length of each piece.
 */
async function speakBotnoi(lines: string[], outFile: string, speaker: string, workDir: string): Promise<{ cues: Cue[]; duration: number }> {
  const GAP = 0.15;
  // Botnoi allows one call at a time per key, so the lines go one after another.
  const parts = await mapLimit(lines, 1, async (text, i) => {
    let res: Response;
    for (let attempt = 0; ; attempt++) {
      res = await fetch(`${BOTNOI}/generate_audio_v2`, {
        method: 'POST',
        headers: { 'botnoi-token': env.botnoiToken, 'content-type': 'application/json' },
        body: JSON.stringify({ text, speaker, volume: 1, speed: 1, type_media: 'mp3', save_file: 'True', language: 'th' }),
      });
      // Busy with another call on the same key (another clip being made): wait and retry.
      if (res.status !== 429 || attempt >= 20) break;
      await new Promise(r => setTimeout(r, 1500));
    }
    const body = (await res.json().catch(() => ({}))) as { audio_url?: string; message?: string; detail?: unknown };
    if (!res.ok || !body.audio_url) {
      const why = body.message ?? (typeof body.detail === 'string' ? body.detail : JSON.stringify(body).slice(0, 200));
      throw new Error(`Botnoi ${res.status}: ${why}`);
    }
    const audio = await fetch(body.audio_url);
    if (!audio.ok) throw new Error(`Botnoi audio ${audio.status}`);
    const raw = path.join(workDir, `bn-${i}.mp3`);
    await writeFile(raw, Buffer.from(await audio.arrayBuffer()));
    // Same format for every piece, with the silence Botnoi leaves at both ends trimmed.
    const wav = path.join(workDir, `bn-${i}.wav`);
    await toTrimmedWav(raw, wav);
    return { wav, seconds: (await probe(wav)).duration };
  });
  const cues: Cue[] = [];
  let t = 0;
  parts.forEach((p, i) => {
    cues.push({ text: lines[i] ?? '', start: t, end: t + p.seconds });
    t += p.seconds + GAP;
  });
  for (let i = 0; i < cues.length - 1; i++) cues[i].end = cues[i + 1].start;
  await joinWithGaps(parts.map(p => p.wav), GAP, outFile, workDir);
  return { cues, duration: t - GAP };
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i] as T, i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/**
 * Speaks the lines with ElevenLabs and returns per-line subtitle timings taken
 * from the character alignment, so subtitles match the voice exactly.
 */
async function speakEleven(lines: string[], outFile: string, voiceId: string): Promise<{ cues: Cue[]; duration: number }> {
  if (!voiceId) throw new Error('ยังไม่ได้เลือกเสียงพากย์ (ELEVENLABS_VOICE_ID)');
  const voice = await ownedVoiceId(voiceId);
  const text = lines.join(' ');
  const res = await fetch(`${API}/text-to-speech/${voice}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': env.elevenKey, 'content-type': 'application/json' },
    body: JSON.stringify({ text, model_id: env.elevenModel, language_code: 'th' }),
  });
  if (!res.ok) {
    const body = await res.text();
    let msg = body.slice(0, 300);
    try {
      msg = JSON.parse(body).detail?.message ?? msg;
    } catch {
      /* keep raw text */
    }
    throw new Error(`ElevenLabs ${res.status}: ${msg}`);
  }
  const data = (await res.json()) as {
    audio_base64: string;
    alignment?: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] };
  };
  await writeFile(outFile, Buffer.from(data.audio_base64, 'base64'));
  const a = data.alignment;
  if (!a || !a.characters.length) {
    return { cues: [], duration: 0 };
  }
  const duration = a.character_end_times_seconds.at(-1) ?? 0;
  const cues: Cue[] = [];
  let pos = 0;
  for (const line of lines) {
    const startIdx = Math.min(pos, a.characters.length - 1);
    const endIdx = Math.min(pos + line.length - 1, a.characters.length - 1);
    cues.push({
      text: line,
      start: a.character_start_times_seconds[startIdx],
      end: a.character_end_times_seconds[endIdx],
    });
    pos += line.length + 1; // +1 for the joining space
  }
  // Keep each subtitle on screen until the next one starts.
  for (let i = 0; i < cues.length - 1; i++) cues[i].end = Math.max(cues[i].end, cues[i + 1].start);
  return { cues, duration };
}

/** Subtitle timings without a voice: spread lines over the clip by length. */
export function estimateCues(lines: string[], total: number): Cue[] {
  const weights = lines.map(l => Math.max(6, l.length));
  const sum = weights.reduce((a, b) => a + b, 0);
  let t = 0.3;
  const usable = Math.max(1, total - 0.6);
  return lines.map((text, i) => {
    const d = (weights[i] / sum) * usable;
    const cue = { text, start: t, end: t + d };
    t += d;
    return cue;
  });
}
