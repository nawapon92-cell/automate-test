import type { JobState, PostCopy, ProductInfo } from '../../shared/presets';

/** The deployed Reel Studio server on Render. */
const DEPLOYED_API = 'https://reel-studio-api.onrender.com';

/**
 * Where the Reel Studio server runs. VITE_API_URL wins when set.
 * Otherwise: on localhost use the same origin (the Vite proxy to `npm run server`),
 * anywhere else (Lovable preview or published site) use the Render server.
 */
const isLocal = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
export const API_BASE = (import.meta.env.VITE_API_URL ?? (isLocal ? '' : DEPLOYED_API)).replace(/\/$/, '');
export const apiUrl = (path: string) => `${API_BASE}${path}`;

async function json<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `HTTP ${res.status}`);
  return data as T;
}

export interface Health {
  claude: boolean;
  elevenlabs: boolean;
  fal: boolean;
  models: Record<string, string>;
}

export interface Voice {
  id: string;
  name: string;
  gender?: string;
  thai: boolean;
  preview?: string;
}

export const api = {
  health: () => fetch(apiUrl('/api/health')).then(r => json<Health>(r)),
  voices: () => fetch(apiUrl('/api/voices')).then(r => json<{ voices: Voice[]; defaultVoice: string }>(r)),
  product: (url: string) =>
    fetch(apiUrl('/api/product'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url }),
    }).then(r => json<{ product: ProductInfo }>(r)),
  copy: (body: { product: ProductInfo; styleId: string; durationSec: number; notes?: string }) =>
    fetch(apiUrl('/api/copy'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }).then(r => json<{ copy: PostCopy; warning?: string }>(r)),
  startJob: (kind: 'edit' | 'generate', payload: unknown, files: File[]) => {
    const fd = new FormData();
    fd.append('payload', JSON.stringify(payload));
    for (const f of files) fd.append(kind === 'edit' ? 'videos' : 'images', f);
    return fetch(apiUrl(`/api/jobs/${kind}`), { method: 'POST', body: fd }).then(r => json<{ jobId: string }>(r));
  },
  job: (id: string) => fetch(apiUrl(`/api/jobs/${id}`)).then(r => json<JobState>(r)),
};

export function hashtagLine(tags: string[]) {
  return tags.map(t => `#${t}`).join(' ');
}

export function fullPost(c: PostCopy) {
  return `${c.title}\n\n${c.caption}\n\n${hashtagLine(c.hashtags)}`;
}
