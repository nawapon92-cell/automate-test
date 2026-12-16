import { writeFile } from 'node:fs/promises';
import { env, hasEleven } from './config.ts';

export interface Cue {
  start: number;
  end: number;
  text: string;
}

const API = 'https://api.elevenlabs.io/v1';

export async function listVoices() {
  if (!hasEleven()) return [];
  const res = await fetch(`${API}/voices`, { headers: { 'xi-api-key': env.elevenKey } });
  if (!res.ok) throw new Error(`ElevenLabs voices ${res.status}`);
  const data = (await res.json()) as {
    voices: { voice_id: string; name: string; labels?: Record<string, string>; category?: string; preview_url?: string }[];
  };
  return data.voices.map(v => ({
    id: v.voice_id,
    name: v.name,
    gender: v.labels?.gender,
    thai: /thai|ไทย/i.test(`${v.name} ${JSON.stringify(v.labels ?? {})}`),
    preview: v.preview_url,
  }));
}

/**
 * Speaks the lines with ElevenLabs and returns per-line subtitle timings taken
 * from the character alignment, so subtitles match the voice exactly.
 */
export async function speak(lines: string[], outFile: string, voiceId?: string): Promise<{ cues: Cue[]; duration: number }> {
  const voice = voiceId || env.elevenVoice;
  if (!voice) throw new Error('ยังไม่ได้เลือกเสียงพากย์ (ELEVENLABS_VOICE_ID)');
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
