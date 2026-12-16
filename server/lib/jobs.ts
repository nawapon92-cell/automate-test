import { randomUUID } from 'node:crypto';
import type { JobState } from '../../shared/presets.ts';

const jobs = new Map<string, JobState>();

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
  const ctx: JobCtx = {
    job,
    step(text, progress) {
      job.step = text;
      if (progress != null) job.progress = Math.max(job.progress, Math.min(100, Math.round(progress)));
      job.log.push(`${new Date().toLocaleTimeString('th-TH')}  ${text}`);
    },
    warn(text) {
      job.warnings.push(text);
      job.log.push(`⚠️ ${text}`);
    },
  };
  job.status = 'running';
  work(ctx)
    .then(() => {
      job.status = 'done';
      job.progress = 100;
      job.step = 'เสร็จแล้ว';
    })
    .catch((err: unknown) => {
      job.status = 'error';
      job.error = err instanceof Error ? err.message : String(err);
      job.log.push(`❌ ${job.error}`);
      console.error(`[job ${job.id}]`, err);
    });
  return job;
}

export const getJob = (id: string) => jobs.get(id);
