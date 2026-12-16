import Anthropic from '@anthropic-ai/sdk';
import type { PostCopy, ProductInfo } from '../../shared/presets.ts';
import { env, hasClaude } from './config.ts';

const COVER = {
  type: 'object',
  additionalProperties: false,
  required: ['top', 'main'],
  description:
    'Title text burned at the top of the clip for the whole clip, TikTok style. Not spoken. Two parts that read as one sentence: a white setup line, then a big yellow punch line that makes people stop scrolling (a number, a price, a result, a surprise). Example: top "ความรู้สึกเมื่อได้นั่งรถไฟฟ้า", main "ราคาเกือบ 5 แสน!!". Only use facts given.',
  properties: {
    top: { type: 'string', description: 'Setup line, Thai, 10-26 characters' },
    main: { type: 'string', description: 'Punch line, Thai, 4-16 characters, may end with !! or ?' },
  },
} as const;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'caption', 'hashtags', 'hook', 'cover', 'lines', 'shots'],
  properties: {
    title: { type: 'string', description: 'Clip title, Thai, max 60 characters, catchy' },
    caption: { type: 'string', description: 'Post description in Thai, 2-5 short lines with emoji and a call to action' },
    hashtags: { type: 'array', items: { type: 'string' }, description: '5-10 hashtags without the # sign' },
    hook: { type: 'string', description: 'The first spoken line, a scroll-stopping hook' },
    cover: COVER,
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

/** Mode 1 with known clips: the script comes as one segment per clip, in clip order. */
const SEGMENTS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'caption', 'hashtags', 'hook', 'cover', 'segments'],
  properties: {
    title: SCHEMA.properties.title,
    caption: SCHEMA.properties.caption,
    hashtags: SCHEMA.properties.hashtags,
    hook: SCHEMA.properties.hook,
    cover: COVER,
    segments: {
      type: 'array',
      description: 'One entry per clip, in clip order: what is said while that clip is on screen',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['clip', 'lines'],
        properties: {
          clip: { type: 'integer', description: 'Clip number, starting at 1' },
          lines: {
            type: 'array',
            items: { type: 'string' },
            description: 'Short subtitle lines spoken over this clip, in order (the hook is the first line of clip 1)',
          },
        },
      },
    },
  },
} as const;

/** One uploaded clip as the AI sees it: its length and a still frame from it. */
export interface ClipView {
  seconds: number;
  /** JPEG frame, base64 (no data: prefix). */
  frameJpeg: string;
}

export interface CopyRequest {
  product: ProductInfo;
  styleBrief: string;
  voiceover: boolean;
  durationSec: number;
  /** Mode 2: number of AI shots to describe, plus scene direction. */
  shots?: { count: number; scene: string; motion: string };
  extraNotes?: string;
  /** Mode 1: the uploaded clips, in order. The script is then written clip by clip. */
  clips?: ClipView[];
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
    req.clips?.length ? clipTask(req.clips, req.voiceover) : '',
    req.extraNotes ? `Seller notes: ${req.extraNotes}` : '',
    'Last line should be a call to action (e.g. กดตะกร้า / กดลิงก์).',
    'Finish every sentence: never end a line, a clip or the script in the middle of a thought.',
    `\nProduct facts:\n${factsText(req.product)}`,
  ]
    .filter(Boolean)
    .join('\n');

  const images = req.product.images.slice(0, 3).map(url => ({
    type: 'image' as const,
    source: { type: 'url' as const, url },
  }));

  // Clip frames are inline, so they never fail to download like shop images can.
  const clipContent = (req.clips ?? []).flatMap((c, i) => [
    { type: 'text' as const, text: `Clip ${i + 1} (${c.seconds.toFixed(1)} s):` },
    { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: c.frameJpeg } },
  ]);
  const schema = req.clips?.length ? SEGMENTS_SCHEMA : SCHEMA;

  const call = (withImages: boolean) =>
    client.beta.messages.create({
      model: env.anthropicModel,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
      messages: [
        {
          role: 'user',
          content: [...(withImages ? images : []), ...clipContent, { type: 'text', text: task }],
        },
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
  const parsed = JSON.parse(text) as PostCopy & { segments?: { clip: number; lines: string[] }[] };
  const copy: PostCopy = req.clips?.length ? fromSegments(parsed, req.clips.length) : parsed;
  copy.hashtags = copy.hashtags.map(h => h.replace(/^#/, '').replace(/\s+/g, ''));
  if (!copy.lineClips) copy.lines = copy.lines.map(l => l.trim()).filter(Boolean);
  return { copy };
}

function clipTask(clips: ClipView[], voiceover: boolean) {
  const list = clips.map((c, i) => `clip ${i + 1}: ${c.seconds.toFixed(1)} s`).join(', ');
  return [
    `The video is ${clips.length} shots cut from the seller's own footage, played in this order (${list}). A still frame of each shot is attached above (labelled "Clip").`,
    'Write "segments": one entry per clip, in clip order, every clip included. Each segment says only what fits what is on screen in that clip (look at the frame: which product, which colour, what the hand is doing, where it is), so the voice never talks about something the viewer cannot see yet.',
    voiceover
      ? 'Size each segment to its clip: about 11 Thai characters of speech per second of clip. A clip is cut to its segment, so a short segment shortens the clip and a long one freezes its last frame.'
      : 'Give each clip 1-3 caption lines.',
    'Each segment is made of whole sentences. The hook is the first line of clip 1.',
  ].join('\n');
}

/** Flattens per-clip segments into `lines`, remembering which clip each line belongs to. */
function fromSegments(c: PostCopy & { segments?: { clip: number; lines: string[] }[] }, clipCount: number): PostCopy {
  const lines: string[] = [];
  const lineClips: number[] = [];
  (c.segments ?? []).forEach((seg, i) => {
    // Trust the order over the number Claude wrote, but keep it in range.
    const clip = Math.min(clipCount - 1, Math.max(0, Number.isInteger(seg.clip) ? seg.clip - 1 : i));
    for (const l of seg.lines.map(x => x.trim()).filter(Boolean)) {
      lines.push(l);
      lineClips.push(clip);
    }
  });
  // Clips must play in order, so line clip numbers may never go back.
  for (let i = 1; i < lineClips.length; i++) lineClips[i] = Math.max(lineClips[i], lineClips[i - 1]);
  return {
    title: c.title,
    caption: c.caption,
    hashtags: c.hashtags,
    hook: lines[0] ?? c.hook,
    ...(c.cover ? { cover: c.cover } : {}),
    lines,
    lineClips,
    shots: [],
  };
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
    cover: { top: 'รีวิวจริง ใช้จริง', main: 'ของดีบอกต่อ!!' },
    lines,
    shots: req.shots
      ? Array.from({ length: req.shots.count }, () => `${req.shots!.scene}. ${req.shots!.motion}. Vertical 9:16, photorealistic.`)
      : [],
  };
}
