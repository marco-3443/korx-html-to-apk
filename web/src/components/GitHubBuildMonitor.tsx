import { useEffect, useState } from 'react';
import { CheckCircle2, Download, ExternalLink, Loader2, XCircle } from 'lucide-react';
import { GitHubArtifact, GitHubConfig } from '../types';

interface GitHubBuildMonitorProps {
  jobId: string;
  dispatchedAt: number;
  ghConfig: GitHubConfig;
  onReset: () => void;
}

export function GitHubBuildMonitor({ jobId, dispatchedAt, ghConfig, onReset }: GitHubBuildMonitorProps) {
  const [runStatus, setRunStatus] = useState<'searching' | 'queued' | 'in_progress' | 'completed'>('searching');
  const [conclusion, setConclusion] = useState<string | null>(null);
  const [runId, setRunId] = useState<number | null>(null);
  const [runUrl, setRunUrl] = useState<string | null>(null);
  const [artifacts, setArtifacts] = useState<GitHubArtifact[]>([]);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const headers = {
      Authorization: `Bearer ${ghConfig.token}`,
      Accept: 'application/vnd.github+json'
    };

    const poll = async () => {
      if (!active) return;
      try {
        if (!runId) {
          const res = await fetch(
            `https://api.github.com/repos/${ghConfig.owner}/${ghConfig.repo}/actions/workflows/build-android.yml/runs?event=workflow_dispatch&per_page=10`,
            { headers }
          );
          if (!res.ok) throw new Error(`GitHub API Error (${res.status})`);
          const data = await res.json();
          const runs = (data.workflow_runs || []) as Array<{
            id: number;
            html_url: string;
            status: 'queued' | 'in_progress' | 'completed';
            conclusion: string | null;
            created_at: string;
          }>;
          const match = runs.find((r) => new Date(r.created_at).getTime() >= dispatchedAt - 15000);
          if (match && active) {
            setRunId(match.id);
            setRunUrl(match.html_url);
            setRunStatus(match.status);
            setConclusion(match.conclusion);
          }
        } else {
          const res = await fetch(
            `https://api.github.com/repos/${ghConfig.owner}/${ghConfig.repo}/actions/runs/${runId}`,
            { headers }
          );
          if (!res.ok) throw new Error(`GitHub API Error (${res.status})`);
          const run = await res.json();
          if (!active) return;
          setRunStatus(run.status);
          setConclusion(run.conclusion);
          setRunUrl(run.html_url);

          if (run.status === 'completed') {
            const artRes = await fetch(
              `https://api.github.com/repos/${ghConfig.owner}/${ghConfig.repo}/actions/runs/${runId}/artifacts`,
              { headers }
            );
            if (artRes.ok && active) {
              const artData = await artRes.json();
              setArtifacts(artData.artifacts || []);
            }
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
  }, [ghConfig, runId, dispatchedAt]);

  const handleDownloadArtifact = async (art: GitHubArtifact) => {
    setDownloadingId(art.id);
    try {
      const res = await fetch(art.archive_download_url, {
        headers: {
          Authorization: `Bearer ${ghConfig.token}`,
          Accept: 'application/vnd.github+json'
        }
      });
      if (!res.ok) throw new Error('تعذر تحميل الحزمة من GitHub');
      const blob = await res.blob();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${art.name}.zip`;
      link.click();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setDownloadingId(null);
    }
  };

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
                ? 'جاري تحديد تشغيل GitHub Actions...'
                : runStatus === 'queued'
                ? 'في طابور GitHub Actions...'
                : runStatus === 'in_progress'
                ? 'جاري بناء التطبيق على خوادم GitHub...'
                : succeeded
                ? 'تم بناء التطبيق بنجاح!'
                : `فشل البناء (${conclusion || 'error'})`}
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
              <ExternalLink className="h-3.5 w-3.5" /> فتح السجل في GitHub
            </a>
          )}
          <button
            type="button"
            onClick={onReset}
            className="rounded-lg border border-obsidian-700 bg-obsidian-850 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-sky-500"
          >
            بناء جديد
          </button>
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-1.5 flex justify-between text-xs font-semibold">
          <span className="text-slate-400">حالة GitHub Actions</span>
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
            الملفات الجاهزة للتحميل (APK / AAB / Keystore):
          </div>
          {artifacts.length === 0 ? (
            <p className="text-xs text-slate-400">جاري تجهيز قائمة Artifacts...</p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {artifacts.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  disabled={downloadingId === art.id}
                  onClick={() => handleDownloadArtifact(art)}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  {downloadingId === art.id
                    ? 'جاري التحميل...'
                    : `${art.name} (${(art.size_in_bytes / (1024 * 1024)).toFixed(2)} MB)`}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
