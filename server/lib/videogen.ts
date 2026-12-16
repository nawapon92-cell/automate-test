import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from './config.ts';

/**
 * fal.ai queue API. Models are set with FAL_IMAGE_MODEL / FAL_VIDEO_MODEL so you can
 * swap to Veo, Kling, Hailuo, Seedance etc. without code changes, as long as the model
 * takes the same input fields (see buildVideoInput).
 */
async function falRun<T>(model: string, input: Record<string, unknown>, onTick?: (s: string) => void): Promise<T> {
  const headers = { authorization: `Key ${env.falKey}`, 'content-type': 'application/json' };
  const sub = await fetch(`https://queue.fal.run/${model}`, { method: 'POST', headers, body: JSON.stringify(input) });
  if (!sub.ok) throw new Error(`fal.ai ${model} ${sub.status}: ${(await sub.text()).slice(0, 300)}`);
  const { status_url, response_url } = (await sub.json()) as { status_url: string; response_url: string };
  const started = Date.now();
  for (;;) {
    await new Promise(r => setTimeout(r, 4000));
    const st = (await (await fetch(status_url, { headers })).json()) as { status: string; queue_position?: number };
    onTick?.(st.status === 'IN_QUEUE' ? `รอคิว (${st.queue_position ?? '?'})` : 'กำลังเจน');
    if (st.status === 'COMPLETED') break;
    if (Date.now() - started > 15 * 60_000) throw new Error(`fal.ai ${model} ใช้เวลานานเกิน 15 นาที`);
  }
  const out = await fetch(response_url, { headers });
  if (!out.ok) throw new Error(`fal.ai ${model} ผลลัพธ์ ${out.status}: ${(await out.text()).slice(0, 300)}`);
  return (await out.json()) as T;
}

export async function toDataUri(file: string) {
  const ext = path.extname(file).slice(1).toLowerCase();
  const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  return `data:${mime};base64,${(await readFile(file)).toString('base64')}`;
}

/** Places the product (reference photo) into a new 9:16 scene. Returns an image URL. */
export async function composeScene(productImage: string, prompt: string, onTick?: (s: string) => void) {
  const res = await falRun<{ images: { url: string }[] }>(
    env.falImageModel,
    {
      prompt: `${prompt}. Keep the product exactly as in the reference photo (same shape, colours, label). Vertical 9:16 photo, photorealistic, no added text.`,
      image_urls: [productImage],
      num_images: 1,
      aspect_ratio: '9:16',
      output_format: 'jpeg',
    },
    onTick,
  );
  const url = res.images?.[0]?.url;
  if (!url) throw new Error('fal.ai ไม่ได้ส่งรูปฉากกลับมา');
  return url;
}

/** Animates a still into a ~5s clip. Returns a video URL. */
export async function animate(imageUrl: string, prompt: string, onTick?: (s: string) => void) {
  const res = await falRun<{ video: { url: string } }>(
    env.falVideoModel,
    {
      prompt,
      image_url: imageUrl,
      duration: '5',
      aspect_ratio: '9:16',
      negative_prompt: 'blur, distort, low quality, extra fingers, deformed product, text, watermark',
    },
    onTick,
  );
  const url = res.video?.url;
  if (!url) throw new Error('fal.ai ไม่ได้ส่งวิดีโอกลับมา');
  return url;
}
