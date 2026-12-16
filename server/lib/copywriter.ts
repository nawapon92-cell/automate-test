import Anthropic from '@anthropic-ai/sdk';
import type { PostCopy, ProductInfo } from '../../shared/presets.ts';
import { env, hasClaude } from './config.ts';

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'caption', 'hashtags', 'hook', 'lines', 'shots'],
  properties: {
    title: { type: 'string', description: 'Clip title, Thai, max 60 characters, catchy' },
    caption: { type: 'string', description: 'Post description in Thai, 2-5 short lines with emoji and a call to action' },
    hashtags: { type: 'array', items: { type: 'string' }, description: '5-10 hashtags without the # sign' },
    hook: { type: 'string', description: 'The first spoken line, a scroll-stopping hook' },
    lines: {
      type: 'array',
      items: { type: 'string' },
      description: 'Voiceover script split into short subtitle lines in speaking order (the hook is the first line)',
    },
    shots: {
      type: 'array',
      items: { type: 'string' },
      description: 'English prompts, one per generated video shot. Empty array when no shots are requested.',
    },
  },
} as const;

export interface CopyRequest {
  product: ProductInfo;
  styleBrief: string;
  voiceover: boolean;
  durationSec: number;
  /** Mode 2: number of AI shots to describe, plus scene direction. */
  shots?: { count: number; scene: string; motion: string };
  extraNotes?: string;
}

const SYSTEM = `You write short vertical review videos (TikTok, Reels, Shorts, Facebook Reels) for Thai online sellers.
Write all viewer-facing text in natural, casual spoken Thai as Thai creators really talk. Use the product facts given; do not invent specs, certifications, prices or promotions that are not in the facts.
Subtitle lines: each line is one short phrase that fits on one subtitle row on a phone (about 8-22 Thai characters), split at natural pauses, no emoji in lines.`;

function factsText(p: ProductInfo) {
  return [
    `ชื่อสินค้า: ${p.title || '-'}`,
    p.brand ? `แบรนด์: ${p.brand}` : '',
    p.price ? `ราคา: ${p.price}` : '',
    p.description ? `รายละเอียด: ${p.description}` : '',
    p.features.length ? `จุดเด่น:\n- ${p.features.join('\n- ')}` : '',
    `ลิงก์: ${p.url}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export async function writeCopy(req: CopyRequest): Promise<{ copy: PostCopy; warning?: string }> {
  if (!hasClaude()) {
    return {
      copy: templateCopy(req),
      warning: 'ยังไม่ได้ตั้ง ANTHROPIC_API_KEY — ใช้สคริปต์แม่แบบแทน (ตั้งคีย์เพื่อให้ AI เขียนให้)',
    };
  }
  const client = new Anthropic();
  // Thai speech runs at roughly 11-13 characters per second.
  const charBudget = Math.round(req.durationSec * 11);
  const task = [
    `Write the post and script for a ${req.durationSec}-second vertical review clip.`,
    `Style: ${req.styleBrief}`,
    req.voiceover
      ? `The lines are read aloud as a voiceover: total about ${charBudget} Thai characters (${Math.round(charBudget * 0.85)}-${charBudget}), so it fits ${req.durationSec} seconds.`
      : `No voiceover: lines are on-screen captions only, about ${Math.max(4, Math.round(req.durationSec / 3))} lines.`,
    req.shots
      ? `Also write exactly ${req.shots.count} English video-generation prompts in "shots", one per 5-second shot, in story order. Base scene: ${req.shots.scene}. Camera/motion: ${req.shots.motion}. Each prompt describes the product as "the product" (it is supplied as a reference image), vertical 9:16, photorealistic, no text or logos added.`
      : 'Return "shots" as an empty array.',
    req.extraNotes ? `Seller notes: ${req.extraNotes}` : '',
    'Last line should be a call to action (e.g. กดตะกร้า / กดลิงก์).',
    `\nProduct facts:\n${factsText(req.product)}`,
  ]
    .filter(Boolean)
    .join('\n');

  const images = req.product.images.slice(0, 3).map(url => ({
    type: 'image' as const,
    source: { type: 'url' as const, url },
  }));

  const call = (withImages: boolean) =>
    client.beta.messages.create({
      model: env.anthropicModel,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [
        { role: 'user', content: [...(withImages ? images : []), { type: 'text', text: task }] },
      ],
    });

  let res;
  try {
    res = await call(images.length > 0);
  } catch (err) {
    // Product images on some shops block downloads; retry with text only.
    if (images.length && err instanceof Anthropic.BadRequestError) res = await call(false);
    else throw err;
  }
  if (res.stop_reason === 'refusal') throw new Error('AI ปฏิเสธคำขอนี้ — ลองแก้ข้อมูลสินค้า');
  const text = res.content.flatMap(b => (b.type === 'text' ? [b.text] : [])).join('');
  const copy = JSON.parse(text) as PostCopy;
  copy.hashtags = copy.hashtags.map(h => h.replace(/^#/, '').replace(/\s+/g, ''));
  copy.lines = copy.lines.map(l => l.trim()).filter(Boolean);
  return { copy };
}

function templateCopy(req: CopyRequest): PostCopy {
  const name = req.product.title || 'สินค้าตัวนี้';
  const short = name.length > 40 ? name.slice(0, 40) + '…' : name;
  const lines = [
    'หยุดก่อน! ของดีบอกต่อ',
    `วันนี้มารีวิว ${short}`,
    ...req.product.features.slice(0, 3).map(f => (f.length > 30 ? f.slice(0, 30) + '…' : f)),
    req.product.price ? `ราคาเพียง ${req.product.price}` : 'ราคาคุ้มมาก',
    'สนใจกดตะกร้าได้เลย',
  ];
  return {
    title: `รีวิว ${short} ของมันต้องมี!`,
    caption: `✨ ${name}\n${req.product.price ? `💸 ${req.product.price}\n` : ''}👉 กดตะกร้า / ลิงก์ในโพสต์ได้เลย`,
    hashtags: ['รีวิว', 'ของดีบอกต่อ', 'ป้ายยา', 'tiktokshop', 'reels'],
    hook: lines[0],
    lines,
    shots: req.shots
      ? Array.from({ length: req.shots.count }, () => `${req.shots!.scene}. ${req.shots!.motion}. Vertical 9:16, photorealistic.`)
      : [],
  };
}
