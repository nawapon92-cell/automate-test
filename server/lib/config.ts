import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_DIR = path.resolve(here, '..');

// Keys live in .env at the project root (see .env.example).
const envFile = path.resolve(SERVER_DIR, '..', '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
export const DATA_DIR = path.resolve(process.env.REEL_DATA_DIR ?? path.join(SERVER_DIR, 'data'));
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const OUTPUT_DIR = path.join(DATA_DIR, 'output');
export const WORK_DIR = path.join(DATA_DIR, 'work');
export const FONT_DIR = path.join(SERVER_DIR, 'fonts');
export const FONT_NAME = 'Kanit';

for (const d of [UPLOAD_DIR, OUTPUT_DIR, WORK_DIR]) fs.mkdirSync(d, { recursive: true });

export const env = {
  port: Number(process.env.PORT ?? 8787),
  anthropicModel: process.env.ANTHROPIC_MODEL ?? 'claude-opus-5-5',
  elevenKey: process.env.ELEVENLABS_API_KEY ?? '',
  /** Default voice. Overridable per job from the UI. */
  elevenVoice: process.env.ELEVENLABS_VOICE_ID ?? '',
  elevenModel: process.env.ELEVENLABS_MODEL_ID ?? 'eleven_v3',
  /** Botnoi Voice (Thai TTS). https://voice.botnoi.ai */
  botnoiToken: process.env.BOTNOI_TOKEN ?? '',
  falKey: process.env.FAL_KEY ?? '',
  /** Step 1 of mode 2: put the product into the scene (image edit model on fal.ai). */
  falImageModel: process.env.FAL_IMAGE_MODEL ?? 'fal-ai/nano-banana/edit',
  /** Step 2 of mode 2: animate the scene (image-to-video model on fal.ai). */
  falVideoModel: process.env.FAL_VIDEO_MODEL ?? 'fal-ai/kling-video/v2.1/standard/image-to-video',
};

/** The Anthropic SDK also resolves ANTHROPIC_AUTH_TOKEN and `ant auth login` profiles. */
export const hasClaude = () =>
  Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE);
export const hasEleven = () => Boolean(env.elevenKey);
export const hasBotnoi = () => Boolean(env.botnoiToken);
export const hasFal = () => Boolean(env.falKey);
