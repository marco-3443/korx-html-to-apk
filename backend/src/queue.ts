import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import { runAndroidBuildJob, UploadedBuildFiles } from './androidBuilder';
import { BuildJob, JobStatus } from './types';

interface QueueItem {
  job: BuildJob;
  files: UploadedBuildFiles;
}

export class BuildQueueManager {
  private readonly jobs = new Map<string, BuildJob>();
  private readonly emitters = new Map<string, EventEmitter>();
  private readonly pending: QueueItem[] = [];
  private activeCount = 0;

  constructor(
    private readonly maxConcurrent: number = Number(process.env.MAX_CONCURRENT_BUILDS) || 1,
    private readonly jobTtlMs: number = Number(process.env.JOB_TTL_MS) || 30 * 60 * 1000
  ) {}

  enqueue(job: BuildJob, files: UploadedBuildFiles): void {
    this.jobs.set(job.id, job);
    this.emitters.set(job.id, new EventEmitter());
    this.pending.push({ job, files });
    this.appendLog(job, `تمت إضافة الطلب إلى طابور البناء (Job ID: ${job.id})`);
    this.scheduleTtlCleanup(job.id);
    this.pump();
  }

  getJob(jobId: string): BuildJob | undefined {
    return this.jobs.get(jobId);
  }

  getEmitter(jobId: string): EventEmitter | undefined {
    return this.emitters.get(jobId);
  }

  cleanupJobDir(jobId: string): void {
    const job = this.jobs.get(jobId);
    if (!job) return;
    try {
      if (fs.existsSync(job.workDir)) {
        fs.rmSync(job.workDir, { recursive: true, force: true });
      }
    } catch {
      // Ignore cleanup errors
    }
  }

  private scheduleTtlCleanup(jobId: string): void {
    const timer = setTimeout(() => {
      const job = this.jobs.get(jobId);
      if (job && (job.status === 'completed' || job.status === 'failed')) {
        this.cleanupJobDir(jobId);
        this.jobs.delete(jobId);
        this.emitters.delete(jobId);
      }
    }, this.jobTtlMs);
    timer.unref();
  }

  private appendLog(job: BuildJob, line: string): void {
    const entry = `[${new Date().toISOString()}] ${line}`;
    job.logs.push(entry);
    this.emitters.get(job.id)?.emit('log', entry);
  }

  private setStatus(job: BuildJob, status: JobStatus): void {
    job.status = status;
    this.emitters.get(job.id)?.emit('status', status);
  }

  private pump(): void {
    while (this.activeCount < this.maxConcurrent && this.pending.length > 0) {
      const item = this.pending.shift();
      if (!item) break;
      this.activeCount++;
      this.executeItem(item).finally(() => {
        this.activeCount--;
        this.pump();
      });
    }
  }

  private async executeItem({ job, files }: QueueItem): Promise<void> {
    job.startedAt = Date.now();
    this.setStatus(job, 'preparing');
    try {
      this.setStatus(job, 'building');
      await runAndroidBuildJob(job, files, (line) => this.appendLog(job, line));
      job.finishedAt = Date.now();
      this.setStatus(job, 'completed');
      this.emitters.get(job.id)?.emit('done', { status: 'completed' });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      job.error = message;
      job.finishedAt = Date.now();
      this.appendLog(job, `خطأ: ${message}`);
      this.setStatus(job, 'failed');
      this.emitters.get(job.id)?.emit('done', { status: 'failed', error: message });
    }
  }
}
