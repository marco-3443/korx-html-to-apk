import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, CheckCircle2, Download, ExternalLink, Loader2, Terminal, XCircle } from 'lucide-react';
import { Translations } from '../translations';
import { GitHubArtifact } from '../types';

interface GitHubBuildMonitorProps {
  jobId: string;
  dispatchedAt: number;
  workerUrl: string;
  onReset: () => void;
  t: Translations;
}

export function GitHubBuildMonitor({
  jobId,
  dispatchedAt,
  workerUrl,
  onReset,
  t
}: GitHubBuildMonitorProps) {
  const [runStatus, setRunStatus] = useState<'searching' | 'queued' | 'in_progress' | 'completed'>('searching');
  const [conclusion, setConclusion] = useState<string | null>(null);
  const [runId, setRunId] = useState<number | null>(null);
  const [runUrl, setRunUrl] = useState<string | null>(null);
  const [artifacts, setArtifacts] = useState<GitHubArtifact[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const base = workerUrl.replace(/\/+$/, '');

    const poll = async () => {
      if (!active) return;
      try {
        const qs = new URLSearchParams({ dispatchedAt: String(dispatchedAt) });
        if (runId) qs.set('runId', String(runId));

        const targetUrl = `${base}/api/runs/${encodeURIComponent(jobId)}?${qs.toString()}`;
        const res = await fetch(targetUrl);
        const rawText = await res.text();
        let data: {
          error?: string;
          runId?: number;
          htmlUrl?: string;
          status?: 'queued' | 'in_progress' | 'completed';
          conclusion?: string | null;
          artifacts?: GitHubArtifact[];
        } = {};
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          // non-JSON
        }
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} ${res.statusText}: ${data.error || rawText || 'Worker Error'}`);
        }
        if (!active) return;

        if (data.runId) {
          setRunId(data.runId);
          setRunUrl(data.htmlUrl || null);
          setRunStatus(data.status || 'queued');
          setConclusion(data.conclusion || null);

          if (data.status === 'completed') {
            setArtifacts(data.artifacts || []);
            return;
          }
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : String(err));
      }

      if (active) {
        setTimeout(poll, 4500);
      }
    };

    poll();
    return () => {
      active = false;
    };
  }, [jobId, dispatchedAt, workerUrl, runId]);

  const progress =
    runStatus === 'searching'
      ? 15
      : runStatus === 'queued'
      ? 35
      : runStatus === 'in_progress'
      ? 72
      : 100;

  const failed = runStatus === 'completed' && conclusion !== 'success';
  const succeeded = runStatus === 'completed' && conclusion === 'success';
  const base = workerUrl.replace(/\/+$/, '');

  const stageIndex =
    runStatus === 'searching' ? 0 : runStatus === 'queued' ? 1 : runStatus === 'in_progress' ? 2 : 3;

  const stages = [
    t.monitor.stageDispatch,
    t.monitor.stageQueue,
    t.monitor.stageGradle,
    t.monitor.stageArtifacts
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {/* ترويسة خط البناء */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="flex items-center gap-3">
          {succeeded ? (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          ) : failed ? (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400">
              <XCircle className="h-5 w-5" />
            </div>
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          )}
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              {t.monitor.pipelineTitle}
            </div>
            <h3 className="text-sm font-semibold text-white">
              {runStatus === 'searching'
                ? t.monitor.searching
                : runStatus === 'queued'
                ? t.monitor.queued
                : runStatus === 'in_progress'
                ? t.monitor.inProgress
                : succeeded
                ? t.monitor.completed
                : `${t.monitor.failedPrefix} (${conclusion || 'error'})`}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {runUrl && (
            <motion.a
              whileTap={{ scale: 0.97 }}
              href={runUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#121218] px-3 py-1.5 text-xs font-medium text-sky-400 transition hover:border-sky-500/40"
            >
              <ExternalLink className="h-3.5 w-3.5" /> {t.monitor.viewLogs}
            </motion.a>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onReset}
            className="rounded-lg border border-white/[0.08] bg-[#121218] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/20 hover:text-white"
          >
            {t.monitor.newBuild}
          </motion.button>
        </div>
      </div>

      {/* مراحل خط التجميع */}
      <div className="grid gap-2 sm:grid-cols-4">
        {stages.map((label, idx) => {
          const done = succeeded || idx < stageIndex;
          const active = !succeeded && !failed && idx === stageIndex;
          return (
            <div
              key={label}
              className={`rounded-lg border px-3 py-2.5 transition-colors ${
                done
                  ? 'border-emerald-500/25 bg-emerald-500/[0.06]'
                  : active
                  ? 'border-sky-500/40 bg-sky-500/[0.08]'
                  : 'border-white/[0.06] bg-[#09090B]'
              }`}
            >
              <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
                <span className="text-zinc-500">0{idx + 1}</span>
                {done ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : active ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-zinc-700" />
                )}
              </div>
              <div className={`text-xs font-medium ${done ? 'text-emerald-200' : active ? 'text-white' : 'text-zinc-500'}`}>
                {label}
              </div>
            </div>
          );
        })}
      </div>

      {/* شريط التقدم */}
      <div>
        <div className="mb-2 flex items-center justify-between font-mono text-xs">
          <span className="text-zinc-400" dir="ltr">
            job={jobId} {runId ? `• run=#${runId}` : ''}
          </span>
          <span className={failed ? 'text-rose-400' : 'text-sky-400'}>{progress}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            className={`h-full ${
              failed ? 'bg-rose-500' : succeeded ? 'bg-emerald-500' : 'bg-sky-400'
            }`}
          />
        </div>
      </div>

      {/* سجل الحالة */}
      <div
        dir="ltr"
        className="rounded-xl border border-white/[0.08] bg-[#060608] p-3.5 font-mono text-[11px] leading-relaxed text-zinc-400"
      >
        <div className="mb-2 flex items-center gap-2 text-zinc-300">
          <Terminal className="h-3.5 w-3.5 text-sky-400" />
          <span>runner@github-actions:~/korx-html-to-apk</span>
        </div>
        <div>$ dispatch --workflow build-android.yml --job {jobId}</div>
        <div>[worker] validated inputs &amp; sealed keystore in memory (AES-256-GCM + zeroize)</div>
        {runId && <div>[actions] assigned run #{runId} ({runStatus}{conclusion ? ` / ${conclusion}` : ''})</div>}
        {succeeded && <div className="text-emerald-400">[done] artifacts uploaded &amp; ready for download</div>}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* مخرجات التحميل */}
      {succeeded && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.05] p-4"
        >
          <div className="mb-3 text-xs font-semibold text-emerald-300">
            {t.monitor.readyDownloads}
          </div>
          {artifacts.length === 0 ? (
            <p className="text-xs text-zinc-400">{t.monitor.preparingDownloads}</p>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              {artifacts.map((art) => (
                <motion.a
                  key={art.id}
                  whileTap={{ scale: 0.97 }}
                  href={`${base}/api/artifacts/${art.id}/download?name=${encodeURIComponent(art.name)}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-400"
                >
                  <Download className="h-4 w-4" />
                  <span className="font-mono">{art.name}</span>
                  <span className="opacity-75">({(art.size_in_bytes / (1024 * 1024)).toFixed(2)} MB)</span>
                </motion.a>
              ))}
            </div>
          )}
        </motion.div>
      )}
    </motion.div>
  );
}
