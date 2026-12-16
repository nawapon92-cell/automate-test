import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { JobState } from '../../shared/presets.ts';
import { DATA_DIR, OUTPUT_DIR } from './config.ts';
import { stopFfmpeg } from './ffmpeg.ts';

const jobs = new Map<string, JobState>();
/** Jobs waiting or running, oldest first; each starts when the one before it ends. */
const queue: Promise<void>[] = [];

// Jobs are also kept as JSON next to the clips, so a page reloaded after the server restarts
// (a crash, or Render moving the service) can still find a finished clip. A redeploy wipes
// this folder unless REEL_DATA_DIR points at a persistent disk.
const JOB_DIR = path.join(DATA_DIR, 'jobs');
fs.mkdirSync(JOB_DIR, { recursive: true });
const jobFile = (id: string) => path.join(JOB_DIR, `${id.replace(/[^\w-]/g, '')}.json`);
const save = (job: JobState) => fs.promises.writeFile(jobFile(job.id), JSON.stringify(job)).catch(() => {});

export interface JobCtx {
  job: JobState;
  step: (text: string, progress?: number) => void;
  warn: (text: string) => void;
}

export function startJob(kind: JobState['kind'], work: (ctx: JobCtx) => Promise<void>) {
  const job: JobState = {
    id: randomUUID().slice(0, 12),
    kind,
    status: 'queued',
    progress: 0,
    step: 'รอคิว',
    log: [],
    warnings: [],
    createdAt: Date.now(),
  };
  jobs.set(job.id, job);
  void save(job);
  const ctx: JobCtx = {
    job,
    step(text, progress) {
      if (cancelled.has(job.id)) throw new Error(CANCELLED);
      job.step = text;
      if (progress != null) job.progress = Math.max(job.progress, Math.min(100, Math.round(progress)));
      job.log.push(`${new Date().toLocaleTimeString('th-TH')}  ${text}`);
      void save(job);
    },
    warn(text) {
      job.warnings.push(text);
      job.log.push(`⚠️ ${text}`);
    },
  };
  // One clip at a time: a second ffmpeg run next to the first does not fit in 512 MB.
  const ahead = queue.length;
  if (ahead) job.step = `รอคิว (มีงานก่อนหน้า ${ahead} งาน)`;
  const run = (queue.at(-1) ?? Promise.resolve()).then(() => {
    if (cancelled.has(job.id)) throw new Error(CANCELLED);
    job.status = 'running';
    job.step = 'เริ่มทำ…';
    void save(job);
    return work(ctx);
  });
  queue.push(run.catch(() => {}));
  // .catch: a failed job must not become an unhandled rejection (that stops the whole server).
  run.finally(() => queue.splice(0, 1)).catch(() => {});
  run
    .then(() => {
      job.status = 'done';
      job.progress = 100;
      job.step = 'เสร็จแล้ว';
      void save(job);
    })
    .catch((err: unknown) => {
      job.status = 'error';
      job.error = cancelled.has(job.id) ? CANCELLED : err instanceof Error ? err.message : String(err);
      job.log.push(`❌ ${job.error}`);
      console.error(`[job ${job.id}]`, err);
      void save(job);
    });
  return job;
}

const CANCELLED = 'ยกเลิกแล้ว';
const cancelled = new Set<string>();

/**
 * Stops a job: a queued one never starts; a running one has its ffmpeg killed and stops at
 * the next step. Returns false when there is nothing to stop.
 */
export function cancelJob(id: string) {
  const job = jobs.get(id);
  if (!job || (job.status !== 'queued' && job.status !== 'running')) return false;
  cancelled.add(id);
  if (job.status === 'queued') {
    // Not started: done with it now (its place in the queue is skipped when reached).
    job.status = 'error';
    job.error = CANCELLED;
    void save(job);
  } else {
    job.step = 'กำลังยกเลิก…';
    stopFfmpeg();
  }
  return true;
}

/** A job from this run, or one saved by an earlier run of the server. */
export function getJob(id: string): JobState | undefined {
  const live = jobs.get(id);
  if (live) return live;
  let saved: JobState;
  try {
    saved = JSON.parse(fs.readFileSync(jobFile(id), 'utf8')) as JobState;
  } catch {
    return undefined;
  }
  if (saved.status === 'running' || saved.status === 'queued') {
    // It was cut off when the server stopped.
    saved.status = 'error';
    saved.error = 'เซิร์ฟเวอร์รีสตาร์ทระหว่างทำคลิป กรุณากดทำใหม่';
  } else if (saved.videoUrl && !fs.existsSync(path.join(OUTPUT_DIR, path.basename(saved.videoUrl)))) {
    saved.status = 'error';
    saved.error = 'ไฟล์คลิปหมดอายุแล้ว (เซิร์ฟเวอร์ล้างไฟล์) กรุณาทำใหม่';
    delete saved.videoUrl;
  }
  return saved;
}
