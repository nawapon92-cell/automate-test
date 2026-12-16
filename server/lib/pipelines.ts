import { mkdir, copyFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { REVIEW_STYLES, SCENE_STYLES, type PostCopy, type ProductInfo } from '../../shared/presets.ts';
import { OUTPUT_DIR, WORK_DIR, hasFal } from './config.ts';
import { writeCopy, type ClipView } from './copywriter.ts';
import { concat, finalize, grabFrame, imageToMotion, normalizeClip, probe, writeAss } from './ffmpeg.ts';
import type { JobCtx } from './jobs.ts';
import { downloadTo } from './scrape.ts';
import { canSpeak, estimateCues, providerOf, speak, type Cue } from './tts.ts';
import { animate, composeScene, toDataUri } from './videogen.ts';

export interface EditInput {
  product: ProductInfo;
  styleId: string;
  durationSec: number;
  voiceId?: string;
  crop: boolean;
  /** Clockwise turn per clip, in degrees (0, 90, 180, 270), in upload order. */
  rotations?: number[];
  notes?: string;
  copy?: PostCopy;
  files: string[];
}

export interface GenerateInput {
  product: ProductInfo;
  sceneId: string;
  reviewStyleId: string;
  durationSec: number;
  voiceId?: string;
  notes?: string;
  copy?: PostCopy;
  /** Product photos: remote URLs or local uploaded paths. */
  images: string[];
}

interface Voice {
  /** The voiceover file, if one was made. */
  voice?: string;
  /** Subtitle timings; the first one is the hook. Empty when there is no voice. */
  cues: Cue[];
  /** Length of the finished clip when a voice sets it. */
  seconds?: number;
}

/** Speaks the lines (ElevenLabs or Botnoi). Falls back to no voice (with a warning) when it cannot. */
async function makeVoice(ctx: JobCtx, dir: string, copy: PostCopy, opts: { voiceover: boolean; voiceId?: string }): Promise<Voice> {
  if (opts.voiceover && canSpeak(opts.voiceId)) {
    ctx.step(`สร้างเสียงพากย์ (${providerOf(opts.voiceId)})…`, 50);
    try {
      const file = path.join(dir, 'voice.mp3');
      const r = await speak(copy.lines, file, opts.voiceId, dir);
      if (r.cues.length) return { voice: file, cues: r.cues, seconds: Math.max(3, r.duration + 0.8) };
      return { voice: file, cues: [], seconds: Math.max(3, r.duration + 0.8) };
    } catch (err) {
      ctx.warn(`เสียงพากย์ไม่สำเร็จ ใช้ซับอย่างเดียวแทน: ${(err as Error).message}`);
    }
  } else if (opts.voiceover) {
    ctx.warn(
      providerOf(opts.voiceId) === 'Botnoi'
        ? 'ยังไม่ได้ตั้ง BOTNOI_TOKEN — คลิปนี้มีซับ แต่ไม่มีเสียงพากย์'
        : 'ยังไม่ได้ตั้ง ELEVENLABS_API_KEY — คลิปนี้มีซับ แต่ไม่มีเสียงพากย์',
    );
  }
  return { cues: [] };
}

/** Subtitles + final mix, shared by both modes. */
async function render(
  ctx: JobCtx,
  dir: string,
  footage: string,
  copy: PostCopy,
  v: Voice,
  opts: { seconds: number; keepClipAudio: boolean },
) {
  const cues = v.cues.length ? v.cues : estimateCues(copy.lines, opts.seconds);

  ctx.step('ใส่ซับไตเติล + ฮุคหัวคลิป…', 75);
  // The hook (first line) shows big at the top while it is spoken; subtitles take over after it.
  const hookCue = cues[0];
  const ass = await writeAss(path.join(dir, 'subs.ass'), cues.slice(1), {
    hook: hookCue?.text,
    hookSec: hookCue ? Math.max(1.8, hookCue.end) : 2.5,
  });

  ctx.step('เรนเดอร์คลิปสุดท้าย 1080×1920…', 82);
  const out = path.join(OUTPUT_DIR, `${ctx.job.id}.mp4`);
  await finalize({
    video: footage,
    voice: v.voice,
    ass,
    output: out,
    seconds: opts.seconds,
    originalVolume: v.voice ? (opts.keepClipAudio ? 0.18 : 0) : opts.keepClipAudio ? 1 : 0,
    workDir: dir,
  });
  ctx.job.videoUrl = `/files/${ctx.job.id}.mp4`;
  ctx.job.copy = copy;
}

/**
 * Which clip each line is spoken over. Uses the AI's choice when it still matches the lines
 * (the seller may have edited them); otherwise spreads the lines over the clips by length.
 */
export function clipOfLines(copy: PostCopy, clipSec: number[]): number[] {
  const n = clipSec.length;
  const lc = copy.lineClips;
  if (lc && lc.length === copy.lines.length && lc.every((c, i) => c >= 0 && c < n && (i === 0 || c >= lc[i - 1]))) return lc;
  // Share the lines out by clip length, at least one line per clip while lines last.
  const total = clipSec.reduce((a, b) => a + b, 0) || 1;
  const m = copy.lines.length;
  const count = clipSec.map(s => (m >= n ? Math.max(1, Math.round((m * s) / total)) : 0));
  if (m >= n) {
    let diff = m - count.reduce((a, b) => a + b, 0);
    // Give or take lines from the longest clips first, never going below one.
    const byLen = clipSec.map((_, k) => k).sort((x, y) => clipSec[y] - clipSec[x]);
    for (let i = 0; diff !== 0 && i < 10 * n; i++) {
      const k = byLen[i % n];
      if (diff > 0) {
        count[k]++;
        diff--;
      } else if (count[k] > 1) {
        count[k]--;
        diff++;
      }
    }
  } else {
    for (let i = 0; i < m; i++) count[Math.floor((i * n) / m)]++;
  }
  return count.flatMap((c, k) => Array<number>(c).fill(k));
}

/**
 * How long each clip stays on screen. With a voice, clip k runs from when its first line is
 * spoken until the next clip's first line; without one, clips keep their own length, scaled
 * down to fit the target. Clips that got no line are skipped (length 0).
 */
export function clipWindows(lineClip: number[], clipSec: number[], lines: string[], v: Voice, targetSec: number) {
  const n = clipSec.length;
  const used = Array.from({ length: n }, (_, k) => lineClip.includes(k));
  if (v.cues.length === lineClip.length && v.seconds) {
    const firstLine = (k: number) => lineClip.indexOf(k);
    const starts = used.map((u, k) => (u ? (k === lineClip[0] ? 0 : v.cues[firstLine(k)].start) : -1));
    const order = starts.map((s, k) => ({ s, k })).filter(x => x.s >= 0);
    const win = new Array<number>(n).fill(0);
    order.forEach((x, i) => {
      const end = i + 1 < order.length ? order[i + 1].s : v.seconds!;
      win[x.k] = Math.max(0.5, end - x.s);
    });
    return { windows: win, cues: v.cues, seconds: win.reduce((a, b) => a + b, 0) };
  }
  // No voice timings: keep clip lengths (only clips with lines), fitted to the target.
  const keep = clipSec.map((s, k) => (used[k] ? s : 0));
  const sum = keep.reduce((a, b) => a + b, 0) || 1;
  const scale = Math.min(1, targetSec / sum);
  const win = keep.map(s => (s ? Math.max(1, s * scale) : 0));
  // Subtitles: each clip's lines spread over that clip's time.
  const cues: Cue[] = [];
  let t = 0;
  for (let k = 0; k < n; k++) {
    if (!win[k]) continue;
    const own = lines.filter((_, i) => lineClip[i] === k);
    for (const c of estimateCues(own, win[k])) cues.push({ ...c, start: c.start + t, end: c.end + t });
    t += win[k];
  }
  return { windows: win, cues, seconds: t };
}

export async function runEdit(ctx: JobCtx, input: EditInput) {
  const style = REVIEW_STYLES.find(s => s.id === input.styleId) ?? REVIEW_STYLES[0];
  const dir = path.join(WORK_DIR, ctx.job.id);
  await mkdir(dir, { recursive: true });

  // Look at each clip first, so the script can talk about what is on screen in it.
  ctx.step('ดูเนื้อหาในแต่ละคลิป…', 3);
  const clipSec: number[] = [];
  const clips: ClipView[] = [];
  for (const [i, f] of input.files.entries()) {
    const { duration } = await probe(f);
    clipSec.push(duration || 1);
    const jpg = await grabFrame(f, path.join(dir, `frame${i}.jpg`), (duration || 1) * 0.4, input.rotations?.[i]);
    clips.push({ seconds: duration || 1, frameJpeg: (await readFile(jpg)).toString('base64') });
  }

  let copy = input.copy;
  if (!copy?.lines?.length) {
    ctx.step('AI กำลังดูคลิปและเขียนสคริปต์ทีละคลิป…', 8);
    const r = await writeCopy({
      product: input.product,
      styleBrief: style.brief,
      voiceover: style.voiceover,
      durationSec: input.durationSec,
      extraNotes: input.notes,
      clips,
    });
    copy = r.copy;
    if (r.warning) ctx.warn(r.warning);
  }
  const lineClip = clipOfLines(copy, clipSec);
  copy = { ...copy, lineClips: lineClip };
  ctx.job.copy = copy;

  const v = await makeVoice(ctx, dir, copy, { voiceover: style.voiceover, voiceId: input.voiceId });
  const plan = clipWindows(lineClip, clipSec, copy.lines, v, input.durationSec);
  const skipped = plan.windows.flatMap((w, k) => (w ? [] : [k + 1]));
  if (skipped.length) ctx.warn(`ไม่ได้ใช้คลิปที่ ${skipped.join(', ')} เพราะสคริปต์ไม่ได้พูดถึง`);

  const parts: string[] = [];
  const used = plan.windows.flatMap((w, k) => (w ? [k] : []));
  for (const [n, k] of used.entries()) {
    ctx.step(`ปรับคลิป ${n + 1}/${used.length} เป็นแนวตั้ง 9:16 ให้ยาวพอดีกับบท…`, 55 + (18 * n) / used.length);
    parts.push(await normalizeClip(input.files[k], path.join(dir, `clip${k}.mp4`), {
        crop: input.crop,
        fitSec: plan.windows[k],
        rotate: input.rotations?.[k],
      }));
  }
  ctx.step('ต่อคลิปเข้าด้วยกัน…', 74);
  const footage = await concat(parts, path.join(dir, 'footage.mp4'), dir);

  await render(ctx, dir, footage, copy, { ...v, cues: plan.cues }, { seconds: plan.seconds, keepClipAudio: true });
}

export async function runGenerate(ctx: JobCtx, input: GenerateInput) {
  const scene = SCENE_STYLES.find(s => s.id === input.sceneId) ?? SCENE_STYLES[0];
  const style = REVIEW_STYLES.find(s => s.id === input.reviewStyleId) ?? REVIEW_STYLES[0];
  const dir = path.join(WORK_DIR, ctx.job.id);
  await mkdir(dir, { recursive: true });
  if (!input.images.length) throw new Error('ต้องมีรูปสินค้าอย่างน้อย 1 รูป');

  ctx.step('ดาวน์โหลดรูปสินค้า…', 3);
  const photos: string[] = [];
  for (const [i, src] of input.images.slice(0, 4).entries()) {
    const file = path.join(dir, `photo${i}${path.extname(new URL(src, 'http://x').pathname).slice(0, 5) || '.jpg'}`);
    try {
      if (/^https?:/.test(src)) await downloadTo(src, file);
      else await copyFile(src, file);
      photos.push(file);
    } catch (err) {
      ctx.warn(`ข้ามรูป ${i + 1}: ${(err as Error).message}`);
    }
  }
  if (!photos.length) throw new Error('โหลดรูปสินค้าไม่ได้เลย — ลองอัปโหลดรูปเอง');

  const useFal = hasFal();
  const shotCount = useFal ? Math.min(6, Math.max(2, Math.ceil(input.durationSec / 5))) : Math.max(photos.length, Math.ceil(input.durationSec / 4));

  let copy = input.copy;
  if (!copy?.lines?.length || (useFal && !copy.shots?.length)) {
    ctx.step('AI กำลังเขียนสคริปต์ + วางช็อต…', 6);
    const r = await writeCopy({
      product: input.product,
      styleBrief: style.brief,
      voiceover: style.voiceover,
      durationSec: input.durationSec,
      extraNotes: input.notes,
      shots: { count: shotCount, scene: scene.scene, motion: scene.motion },
    });
    copy = { ...r.copy, ...(input.copy?.lines?.length ? { ...input.copy, shots: r.copy.shots } : {}) };
    if (r.warning) ctx.warn(r.warning);
  }
  ctx.job.copy = copy;

  const clips: string[] = [];
  if (useFal) {
    const prompts = (copy.shots?.length ? copy.shots : [scene.scene]).slice(0, shotCount);
    let done = 0;
    ctx.step(`AI กำลังเจนวิดีโอ ${prompts.length} ช็อต (ใช้เวลาหลายนาที)…`, 12);
    const results = await Promise.all(
      prompts.map(async (prompt, i) => {
        const ref = await toDataUri(photos[i % photos.length]);
        const sceneUrl = await composeScene(ref, `${scene.scene}. ${prompt}`);
        const videoUrl = await animate(sceneUrl, `${prompt}. ${scene.motion}`);
        const raw = await downloadTo(videoUrl, path.join(dir, `gen${i}.mp4`));
        const clip = await normalizeClip(raw, path.join(dir, `clip${i}.mp4`), { crop: true });
        done++;
        ctx.step(`เจนเสร็จ ${done}/${prompts.length} ช็อต`, 12 + (45 * done) / prompts.length);
        return clip;
      }),
    );
    clips.push(...results);
  } else {
    ctx.warn('ยังไม่ได้ตั้ง FAL_KEY — ใช้โหมดภาพเคลื่อนไหว (ซูม/แพน รูปสินค้า) แทนการเจนวิดีโอ AI');
    const per = Math.max(2.5, input.durationSec / shotCount);
    for (let i = 0; i < shotCount; i++) {
      ctx.step(`ทำภาพเคลื่อนไหว ${i + 1}/${shotCount}…`, 12 + (45 * i) / shotCount);
      clips.push(await imageToMotion(photos[i % photos.length], path.join(dir, `clip${i}.mp4`), per, i));
    }
  }

  ctx.step('ต่อช็อตเข้าด้วยกัน…', 58);
  const footage = await concat(clips, path.join(dir, 'footage.mp4'), dir);
  const { duration } = await probe(footage);
  const v = await makeVoice(ctx, dir, copy, { voiceover: style.voiceover, voiceId: input.voiceId });
  const seconds = v.seconds ?? (style.voiceover ? input.durationSec : Math.min(input.durationSec, Math.max(5, duration)));
  await render(ctx, dir, footage, copy, v, { seconds, keepClipAudio: false });
}
