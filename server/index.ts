import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { REVIEW_STYLES, SCENE_STYLES, type ProductInfo } from '../shared/presets.ts';
import { env, hasBotnoi, hasClaude, hasEleven, hasFal, OUTPUT_DIR, SERVER_DIR, UPLOAD_DIR } from './lib/config.ts';
import { writeCopy } from './lib/copywriter.ts';
import { cancelJob, getJob, startJob } from './lib/jobs.ts';
import { runEdit, runGenerate, type EditInput, type GenerateInput } from './lib/pipelines.ts';
import { scrapeProduct, titleFromUrl } from './lib/scrape.ts';
import { listVoices } from './lib/tts.ts';

const app = express();
app.use(express.json({ limit: '5mb' }));

// The page may be hosted elsewhere (e.g. Lovable), so allow cross-origin calls.
// Set CORS_ORIGIN to your site's address to allow only that site.
app.use((req, res, next) => {
  res.setHeader('access-control-allow-origin', process.env.CORS_ORIGIN || '*');
  res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) =>
      cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${path.extname(file.originalname).slice(0, 6)}`),
  }),
  limits: { fileSize: 1024 * 1024 * 1024, files: 12 },
});

const wrap =
  (fn: (req: express.Request, res: express.Response) => Promise<unknown>) =>
  (req: express.Request, res: express.Response) =>
    fn(req, res).catch((err: unknown) => {
      console.error(err);
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    });

app.get('/api/health', (_req, res) => {
  res.json({
    claude: hasClaude(),
    elevenlabs: hasEleven(),
    botnoi: hasBotnoi(),
    fal: hasFal(),
    models: { text: env.anthropicModel, image: env.falImageModel, video: env.falVideoModel, tts: env.elevenModel },
  });
});

app.get('/api/voices', wrap(async (_req, res) => res.json({ voices: await listVoices(), defaultVoice: env.elevenVoice })));

app.post(
  '/api/product',
  wrap(async (req, res) => {
    const url = String(req.body?.url ?? '').trim();
    if (!/^https?:\/\//i.test(url)) throw new Error('ลิงก์ไม่ถูกต้อง');
    // Shops like Shopee and TikTok Shop block the page, so keep what the link itself says.
    let product: ProductInfo;
    let warning: string | undefined;
    try {
      product = await scrapeProduct(url);
    } catch (err) {
      product = { url, title: '', features: [], images: [], source: new URL(url).hostname };
      warning = (err as Error).message;
    }
    if (!product.title) {
      product.title = titleFromUrl(url);
      warning ??= product.title
        ? 'เว็บนี้ไม่ให้ดึงข้อมูล ใช้ชื่อสินค้าจากลิงก์แทน ตรวจและเติมรายละเอียดเองได้'
        : 'เว็บนี้ไม่ให้ดึงข้อมูล กรุณากรอกชื่อสินค้าเอง';
    }
    res.json({ product, warning });
  }),
);

/** Post text only (title, caption, hashtags, script) without making a video. */
app.post(
  '/api/copy',
  wrap(async (req, res) => {
    const { product, styleId, durationSec, notes } = req.body ?? {};
    const style = REVIEW_STYLES.find(s => s.id === styleId) ?? REVIEW_STYLES[0];
    res.json(await writeCopy({ product, styleBrief: style.brief, voiceover: style.voiceover, durationSec: Number(durationSec) || 30, extraNotes: notes }));
  }),
);

app.post(
  '/api/jobs/edit',
  upload.array('videos', 12),
  wrap(async (req, res) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (!files.length) throw new Error('อัปโหลดวิดีโออย่างน้อย 1 ไฟล์');
    const payload = JSON.parse(String(req.body.payload ?? '{}')) as Omit<EditInput, 'files'>;
    const job = startJob('edit', ctx => runEdit(ctx, { ...payload, files: files.map(f => f.path) }));
    res.json({ jobId: job.id });
  }),
);

app.post(
  '/api/jobs/generate',
  upload.array('images', 4),
  wrap(async (req, res) => {
    const payload = JSON.parse(String(req.body.payload ?? '{}')) as GenerateInput;
    const uploaded = ((req.files as Express.Multer.File[] | undefined) ?? []).map(f => f.path);
    const images = [...uploaded, ...(payload.images ?? [])];
    const job = startJob('generate', ctx => runGenerate(ctx, { ...payload, images }));
    res.json({ jobId: job.id });
  }),
);

app.get('/api/jobs/:id', (req, res) => {
  const job = getJob(req.params.id);
  if (!job) return res.status(404).json({ error: 'ไม่พบงานนี้ — เซิร์ฟเวอร์อาจ deploy ใหม่ ไฟล์จึงหายไป กรุณาทำใหม่' });
  res.json(job);
});

app.post('/api/jobs/:id/cancel', (req, res) => {
  res.json({ cancelled: cancelJob(req.params.id) });
});

app.get('/api/presets', (_req, res) => res.json({ reviewStyles: REVIEW_STYLES, sceneStyles: SCENE_STYLES }));

app.use(
  '/files',
  express.static(OUTPUT_DIR, {
    setHeaders: (res, file) => res.setHeader('content-disposition', `inline; filename="${path.basename(file)}"`),
  }),
);
app.get('/download/:name', (req, res) => {
  const name = path.basename(req.params.name);
  const file = path.join(OUTPUT_DIR, name);
  if (!fs.existsSync(file)) return res.status(404).end();
  res.download(file, `reel-${name}`);
});

// Production: serve the built front end.
const dist = path.resolve(SERVER_DIR, '..', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api|files|download).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(env.port, () => {
  console.log(`Reel Studio API on http://localhost:${env.port}`);
  console.log(`  Claude: ${hasClaude() ? 'on' : 'OFF'} · ElevenLabs: ${hasEleven() ? 'on' : 'OFF'} · Botnoi: ${hasBotnoi() ? 'on' : 'OFF'} · fal.ai: ${hasFal() ? 'on' : 'OFF'}`);
});
