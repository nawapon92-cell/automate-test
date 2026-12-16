import Anthropic from '@anthropic-ai/sdk';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { ProductInfo } from '../../shared/presets.ts';
import { env, hasClaude } from './config.ts';
import { sampleFrames } from './ffmpeg.ts';

/** A stretch of one uploaded video that goes into the edit. Times in seconds. */
export interface Moment {
  /** Index of the uploaded video. */
  file: number;
  start: number;
  end: number;
}

export interface Footage {
  seconds: number;
  /** Frames taken every `step` seconds from the start, as base64 JPEG. */
  frames: { t: number; jpeg: string }[];
}

/** About this many frames are looked at in total, spread over all videos. */
const FRAME_BUDGET = 48;

/** Samples frames through each video so the AI can see what happens when. */
export async function lookThrough(files: { path: string; seconds: number; rotate?: number }[], dir: string) {
  const total = files.reduce((a, f) => a + f.seconds, 0);
  const step = Math.max(1, Math.round((total / FRAME_BUDGET) * 2) / 2);
  const out: Footage[] = [];
  for (const [i, f] of files.entries()) {
    const sub = path.join(dir, `look${i}`);
    await sampleFrames(f.path, sub, step, f.rotate);
    const names = (await readdir(sub)).filter(n => n.endsWith('.jpg')).sort();
    const frames = [];
    for (const [k, n] of names.entries()) {
      const t = k * step;
      if (t > f.seconds) break;
      frames.push({ t, jpeg: (await readFile(path.join(sub, n))).toString('base64') });
    }
    out.push({ seconds: f.seconds, frames });
  }
  return { footage: out, step };
}

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['moments'],
  properties: {
    moments: {
      type: 'array',
      description: 'The shots of the edit, in the order they will play',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['video', 'start', 'end', 'shows'],
        properties: {
          video: { type: 'integer', description: 'Video number, starting at 1' },
          start: { type: 'number', description: 'Start time in that video, seconds' },
          end: { type: 'number', description: 'End time in that video, seconds' },
          shows: { type: 'string', description: 'What this shot shows, a few words' },
        },
      },
    },
  },
} as const;

/**
 * Has the AI watch the sampled frames and choose the moments worth keeping: the product
 * clearly in view, hands using it, results, close-ups. Dark, blurry, empty, shaky or repeated
 * stretches are left out. Without a Claude key, takes evenly spaced pieces instead.
 */
export async function pickMoments(req: {
  footage: Footage[];
  step: number;
  product: ProductInfo;
  styleBrief: string;
  durationSec: number;
  notes?: string | undefined;
}): Promise<{ moments: Moment[]; warning?: string }> {
  const secs = req.footage.map(f => f.seconds);
  if (!hasClaude()) return { moments: evenMoments(secs, req.durationSec) };
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  req.footage.forEach((f, i) => {
    content.push({ type: 'text', text: `Video ${i + 1} (${f.seconds.toFixed(1)} s). One frame every ${req.step} s:` });
    for (const fr of f.frames) {
      content.push({ type: 'text', text: `video ${i + 1} @ ${fr.t.toFixed(1)} s` });
      content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: fr.jpeg } });
    }
  });
  const shots = Math.max(3, Math.round(req.durationSec / 3));
  content.push({
    type: 'text',
    text: [
      `You are the editor of a ${req.durationSec}-second vertical product review clip for TikTok/Reels, cut from the seller's own footage above.`,
      `Product: ${req.product.title}${req.product.description ? ` — ${req.product.description}` : ''}`,
      `Style: ${req.styleBrief}`,
      req.notes ? `Seller notes: ${req.notes}` : '',
      `Choose about ${shots} shots (between ${Math.max(2, shots - 2)} and ${shots + 3}), each 1.5 to 5 seconds, together about ${req.durationSec} seconds.`,
      'Keep only strong moments: the product clearly in view, hands opening or using it, close-ups of label or texture, the result, a reaction.',
      'Leave out dark, blurry, shaky, empty or off-product stretches, dead time between actions, and anything that repeats an earlier shot.',
      'Times must come from the frame times shown; a shot should start and end inside one continuous action. Shots may come from any video and may be reordered so the story flows: hook first (the most eye-catching shot), then showing and using the product, the result last.',
      'Never use the same seconds of a video twice.',
    ]
      .filter(Boolean)
      .join('\n'),
  });
  const res = await new Anthropic().beta.messages.create({
    model: env.anthropicModel,
    max_tokens: 8000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{ role: 'user', content }],
  });
  const text = res.content.flatMap(b => (b.type === 'text' ? [b.text] : [])).join('');
  let raw: { video: number; start: number; end: number }[] = [];
  try {
    raw = (JSON.parse(text) as { moments: typeof raw }).moments;
  } catch {
    /* handled below */
  }
  const moments = cleanMoments(raw, secs);
  if (!moments.length) {
    return { moments: evenMoments(secs, req.durationSec), warning: 'AI เลือกช่วงไม่ได้ ใช้การตัดเป็นช่วงเท่าๆ กันแทน' };
  }
  return { moments };
}

/** Keeps the AI's shots inside their video, at least 1.2 s long, without reusing footage. */
export function cleanMoments(raw: { video: number; start: number; end: number }[], secs: number[]): Moment[] {
  const out: Moment[] = [];
  for (const m of raw) {
    const file = Math.round(m.video) - 1;
    const len = secs[file];
    if (len === undefined) continue;
    let start = Math.max(0, Math.min(m.start, len));
    let end = Math.max(0, Math.min(m.end, len));
    if (end < start) [start, end] = [end, start];
    if (end - start < 1.2) {
      // Too short to read: grow it around its middle.
      const mid = (start + end) / 2;
      start = Math.max(0, mid - 0.75);
      end = Math.min(len, start + 1.5);
    }
    const clash = out.some(o => o.file === file && start < o.end - 0.2 && end > o.start + 0.2);
    if (!clash && end - start >= 1) out.push({ file, start, end });
  }
  return out.slice(0, 16);
}

/** Pieces of about 3 s spread evenly through the videos (used without AI). */
export function evenMoments(secs: number[], targetSec: number): Moment[] {
  const total = secs.reduce((a, b) => a + b, 0);
  const count = Math.max(1, Math.min(16, Math.round(targetSec / 3)));
  const out: Moment[] = [];
  secs.forEach((len, file) => {
    const n = Math.max(1, Math.round((count * len) / (total || 1)));
    const piece = Math.min(3, len);
    for (let k = 0; k < n; k++) {
      const start = Math.min(len - piece, ((k + 0.5) * len) / n - piece / 2);
      out.push({ file, start: Math.max(0, start), end: Math.max(0, start) + piece });
    }
  });
  return out;
}
