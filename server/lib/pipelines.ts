import { mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { REVIEW_STYLES, SCENE_STYLES, type PostCopy, type ProductInfo } from '../../shared/presets.ts';
import { OUTPUT_DIR, WORK_DIR, hasEleven, hasFal } from './config.ts';
import { writeCopy } from './copywriter.ts';
import { concat, finalize, imageToMotion, normalizeClip, probe, writeAss } from './ffmpeg.ts';
import type { JobCtx } from './jobs.ts';
import { downloadTo } from './scrape.ts';
import { estimateCues, speak, type Cue } from './tts.ts';
import { animate, composeScene, toDataUri } from './videogen.ts';

export interface EditInput {
  product: ProductInfo;
  styleId: string;
  durationSec: number;
  voiceId?: string;
  crop: boolean;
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

/** Voiceover + subtitles + final mix, shared by both modes. */
async function voiceAndRender(
  ctx: JobCtx,
  dir: string,
  footage: string,
  copy: PostCopy,
  opts: { voiceover: boolean; voiceId?: string; targetSec: number; footageSec: number; keepClipAudio: boolean },
) {
  let cues: Cue[] = [];
  let voice: string | undefined;
  let seconds = opts.targetSec;

  if (opts.voiceover && hasEleven()) {
    ctx.step('สร้างเสียงพากย์ (ElevenLabs)…', 62);
    try {
      const r = await speak(copy.lines, path.join(dir, 'voice.mp3'), opts.voiceId);
      voice = path.join(dir, 'voice.mp3');
      cues = r.cues;
      seconds = Math.max(3, r.duration + 0.8);
    } catch (err) {
      ctx.warn(`เสียงพากย์ไม่สำเร็จ ใช้ซับอย่างเดียวแทน: ${(err as Error).message}`);
    }
  } else if (opts.voiceover) {
    ctx.warn('ยังไม่ได้ตั้ง ELEVENLABS_API_KEY — คลิปนี้มีซับ แต่ไม่มีเสียงพากย์');
  }
  if (!cues.length) {
    if (!opts.voiceover) seconds = Math.min(opts.targetSec, Math.max(5, opts.footageSec));
    cues = estimateCues(copy.lines, seconds);
  }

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
    voice,
    ass,
    output: out,
    seconds,
    originalVolume: voice ? (opts.keepClipAudio ? 0.18 : 0) : opts.keepClipAudio ? 1 : 0,
    workDir: dir,
  });
  ctx.job.videoUrl = `/files/${ctx.job.id}.mp4`;
  ctx.job.copy = copy;
}

export async function runEdit(ctx: JobCtx, input: EditInput) {
  const style = REVIEW_STYLES.find(s => s.id === input.styleId) ?? REVIEW_STYLES[0];
  const dir = path.join(WORK_DIR, ctx.job.id);
  await mkdir(dir, { recursive: true });

  let copy = input.copy;
  if (!copy?.lines?.length) {
    ctx.step('AI กำลังเขียนสคริปต์ + แคปชั่น…', 5);
    const r = await writeCopy({
      product: input.product,
      styleBrief: style.brief,
      voiceover: style.voiceover,
      durationSec: input.durationSec,
      extraNotes: input.notes,
    });
    copy = r.copy;
    if (r.warning) ctx.warn(r.warning);
  }
  ctx.job.copy = copy;

  const clips: string[] = [];
  for (const [i, f] of input.files.entries()) {
    ctx.step(`ปรับคลิป ${i + 1}/${input.files.length} เป็นแนวตั้ง 9:16…`, 15 + (40 * i) / input.files.length);
    clips.push(await normalizeClip(f, path.join(dir, `clip${i}.mp4`), { crop: input.crop }));
  }
  ctx.step('ต่อคลิปเข้าด้วยกัน…', 56);
  const footage = await concat(clips, path.join(dir, 'footage.mp4'), dir);
  const { duration } = await probe(footage);

  await voiceAndRender(ctx, dir, footage, copy, {
    voiceover: style.voiceover,
    voiceId: input.voiceId,
    targetSec: input.durationSec,
    footageSec: duration,
    keepClipAudio: true,
  });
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
  await voiceAndRender(ctx, dir, footage, copy, {
    voiceover: style.voiceover,
    voiceId: input.voiceId,
    targetSec: input.durationSec,
    footageSec: duration,
    keepClipAudio: false,
  });
}
