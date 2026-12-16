// Presets shared by the Reel Studio UI and the server.

export interface ReviewStyle {
  id: string;
  label: string;
  emoji: string;
  desc: string;
  /** Instructions for the copywriter (Claude). */
  brief: string;
  /** false = subtitles only, no voiceover. */
  voiceover: boolean;
}

/** Mode 1: how the review clip should feel. */
export const REVIEW_STYLES: ReviewStyle[] = [
  {
    id: 'honest',
    label: 'รีวิวจริงใจ',
    emoji: '🙂',
    desc: 'เล่าแบบเพื่อนบอกเพื่อน ข้อดี ใช้จริง น่าเชื่อถือ',
    brief: 'Friendly, honest first-person review like a friend recommending something. Mention 2-3 real benefits, one small honest caveat is fine. Natural spoken Thai.',
    voiceover: true,
  },
  {
    id: 'hard-sell',
    label: 'ป้ายยา ขายแรง',
    emoji: '🔥',
    desc: 'ฮุคแรง เร่งให้กดตะกร้า เน้นโปร/ราคา',
    brief: 'High-energy TikTok-style "ป้ายยา" sales pitch. Strong 2-second hook, urgency, price/value focus, clear call to action to tap the basket/link. Short punchy lines.',
    voiceover: true,
  },
  {
    id: 'funny',
    label: 'สายฮา',
    emoji: '😂',
    desc: 'มีมุก เล่นคำ แต่ยังขายของได้',
    brief: 'Playful, funny Thai social media tone with light jokes and wordplay, relatable everyday situations, still ends with a clear reason to buy.',
    voiceover: true,
  },
  {
    id: 'unbox',
    label: 'แกะกล่อง',
    emoji: '📦',
    desc: 'พาดูของในกล่อง รายละเอียด งานประกอบ',
    brief: 'Unboxing walkthrough: first impression, what is in the box, build quality and details, then a quick verdict.',
    voiceover: true,
  },
  {
    id: 'howto',
    label: 'สอนใช้งาน',
    emoji: '🧑‍🏫',
    desc: 'ขั้นตอนใช้งาน 1-2-3 เข้าใจง่าย',
    brief: 'Step-by-step how-to: show how to use the product in 3-4 simple numbered steps, then the result. Clear and helpful.',
    voiceover: true,
  },
  {
    id: 'compare',
    label: 'ก่อน / หลัง',
    emoji: '⚖️',
    desc: 'ปัญหาก่อนใช้ vs ผลหลังใช้',
    brief: 'Problem → solution format: describe the annoying problem before, then how the product fixes it after. Emphasise the contrast.',
    voiceover: true,
  },
  {
    id: 'asmr',
    label: 'ASMR เงียบๆ',
    emoji: '🤫',
    desc: 'ไม่มีเสียงพากย์ ใช้เสียงจริงจากคลิป + ซับสั้นๆ',
    brief: 'Minimal aesthetic ASMR clip. No voiceover: write very short calm subtitle captions (2-5 words each) that describe what is seen.',
    voiceover: false,
  },
];

export interface SceneStyle {
  id: string;
  label: string;
  emoji: string;
  desc: string;
  /** English direction for the image / video generation model. */
  scene: string;
  motion: string;
}

/** Mode 2: AI generated scenes. Add more here. */
export const SCENE_STYLES: SceneStyle[] = [
  {
    id: 'warehouse',
    label: 'ถือสินค้าในโกดัง',
    emoji: '🏭',
    desc: 'คนถือสินค้าหน้าชั้นวางในโกดัง ดูเป็นของจริง พร้อมส่ง',
    scene: 'A young Thai online seller standing in a bright warehouse aisle with tall metal shelves full of stacked parcels and boxes, holding the product up toward the camera with one hand, smartphone vertical video look, natural light',
    motion: 'handheld camera slowly pushes in, the person turns the product slightly to show it, subtle natural movement',
  },
  {
    id: 'unbox',
    label: 'แกะกล่อง',
    emoji: '📦',
    desc: 'มือแกะกล่องพัสดุ หยิบสินค้าออกมาโชว์',
    scene: 'Top-down view of hands opening a brown shipping box on a clean wooden desk, the product revealed inside on crinkle paper, cosy home lighting',
    motion: 'hands open the box flaps and lift the product out toward the camera, smooth top-down shot',
  },
  {
    id: 'desk',
    label: 'โต๊ะมินิมอล',
    emoji: '🪴',
    desc: 'วางบนโต๊ะสวย แสงธรรมชาติ สไตล์คาเฟ่',
    scene: 'The product placed on a minimal beige table next to a small plant and a coffee cup, soft morning window light, aesthetic lifestyle product photo',
    motion: 'slow cinematic dolly around the product, soft light flicker, shallow depth of field',
  },
  {
    id: 'inuse',
    label: 'ใช้งานจริง',
    emoji: '🏠',
    desc: 'คนกำลังใช้สินค้าในชีวิตประจำวัน',
    scene: 'A young Thai person using the product naturally at home in a modern bright living room, candid lifestyle shot',
    motion: 'gentle handheld tracking shot following the person using the product, natural movement',
  },
  {
    id: 'studio',
    label: 'หมุนโชว์ 360°',
    emoji: '🔄',
    desc: 'สตูดิโอพื้นหลังสี หมุนโชว์ทุกมุม',
    scene: 'The product on a rotating pedestal in a studio with a smooth pastel gradient background, premium commercial lighting with soft reflections',
    motion: 'the pedestal rotates slowly showing the product from all sides, camera static, premium commercial look',
  },
];

export const DURATIONS = [15, 30, 45, 60] as const;

export interface ProductInfo {
  url: string;
  title: string;
  price?: string;
  description?: string;
  brand?: string;
  features: string[];
  images: string[];
  source?: string;
}

export interface PostCopy {
  title: string;
  caption: string;
  hashtags: string[];
  hook: string;
  /**
   * Title burned at the top of the clip, TikTok style: a white setup line over a big yellow
   * punch line (e.g. "ความรู้สึกเมื่อได้นั่งรถไฟฟ้า" / "ราคาเกือบ 5 แสน!!").
   */
  cover?: { top: string; main: string };
  /** Spoken / subtitle lines in order. */
  lines: string[];
  /** Mode 2 only: English prompts for each generated shot. */
  shots?: string[];
  /**
   * Mode 1 only: for each entry of `lines`, the index of the uploaded clip shown while it is
   * spoken, so the voice talks about what is on screen. Ignored when it no longer matches `lines`.
   */
  lineClips?: number[];
}

export type JobStatus = 'queued' | 'running' | 'done' | 'error';

export interface JobState {
  id: string;
  kind: 'edit' | 'generate';
  status: JobStatus;
  progress: number;
  step: string;
  log: string[];
  warnings: string[];
  error?: string;
  videoUrl?: string;
  copy?: PostCopy;
  createdAt: number;
}
