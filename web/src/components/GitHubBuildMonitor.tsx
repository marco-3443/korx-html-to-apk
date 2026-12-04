import { useEffect, useState } from 'react';
import { CheckCircle2, Download, ExternalLink, Loader2, XCircle } from 'lucide-react';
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
      ? 10
      : runStatus === 'queued'
      ? 25
      : runStatus === 'in_progress'
      ? 65
      : 100;

  const failed = runStatus === 'completed' && conclusion !== 'success';
  const succeeded = runStatus === 'completed' && conclusion === 'success';
  const base = workerUrl.replace(/\/+$/, '');

  return (
    <div className="rounded-2xl border border-obsidian-700 bg-obsidian-900 p-6 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-obsidian-800 pb-4">
        <div className="flex items-center gap-3">
          {succeeded ? (
            <CheckCircle2 className="h-6 w-6 text-emerald-400" />
          ) : failed ? (
            <XCircle className="h-6 w-6 text-rose-400" />
          ) : (
            <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
          )}
          <div>
            <h3 className="text-base font-bold text-white">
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
            <p className="font-mono text-xs text-slate-400" dir="ltr">
              Job: {jobId} {runId ? `• Run #${runId}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {runUrl && (
            <a
              href={runUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-obsidian-700 bg-obsidian-850 px-3 py-2 text-xs font-semibold text-sky-400 hover:border-sky-500"
            >
              <ExternalLink className="h-3.5 w-3.5" /> {t.monitor.viewLogs}
            </a>
          )}
          <button
            type="button"
            onClick={onReset}
            className="rounded-lg border border-obsidian-700 bg-obsidian-850 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-sky-500"
          >
            {t.monitor.newBuild}
          </button>
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-1.5 flex justify-between text-xs font-semibold">
          <span className="text-slate-400">{t.monitor.progress}</span>
          <span className={failed ? 'text-rose-400' : 'text-sky-400'}>{progress}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-obsidian-950 ring-1 ring-obsidian-800">
          <div
            className={`h-full transition-all duration-500 ${
              failed ? 'bg-rose-500' : succeeded ? 'bg-emerald-500' : 'bg-gradient-to-l from-sky-400 to-blue-600'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {succeeded && (
        <div className="mt-5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4">
          <div className="mb-3 text-xs font-bold text-emerald-300">
            {t.monitor.readyDownloads}
          </div>
          {artifacts.length === 0 ? (
            <p className="text-xs text-slate-400">{t.monitor.preparingDownloads}</p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {artifacts.map((art) => (
                <a
                  key={art.id}
                  href={`${base}/api/artifacts/${art.id}/download?name=${encodeURIComponent(art.name)}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-sky-400"
                >
                  <Download className="h-4 w-4" />
                  {art.name} ({(art.size_in_bytes / (1024 * 1024)).toFixed(2)} MB)
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
