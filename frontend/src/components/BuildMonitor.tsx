import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, KeyRound, Loader2, Terminal, XCircle } from 'lucide-react';
import { JobStatusResponse } from '../types';

interface BuildMonitorProps {
  jobId: string;
  apiBase: string;
  onReset: () => void;
}

export function BuildMonitor({ jobId, apiBase, onReset }: BuildMonitorProps) {
  const [status, setStatus] = useState<JobStatusResponse['status']>('queued');
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [jobDetails, setJobDetails] = useState<JobStatusResponse | null>(null);
  const logBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const es = new EventSource(`${apiBase}/api/jobs/${jobId}/logs`);

    es.addEventListener('status', (e) => {
      const data = JSON.parse((e as MessageEvent).data);
      setStatus(data.status);
    });

    es.addEventListener('log', (e) => {
      const data = JSON.parse((e as MessageEvent).data);
      setLogs((prev) => [...prev, data.line]);
    });

    es.addEventListener('done', async (e) => {
      const data = JSON.parse((e as MessageEvent).data);
      setStatus(data.status);
      if (data.error) setError(data.error);
      es.close();

      try {
        const res = await fetch(`${apiBase}/api/jobs/${jobId}`);
        if (res.ok) {
          setJobDetails(await res.json());
        }
      } catch {
        // ignore
      }
    });

    es.onerror = () => {
      es.close();
    };

    return () => es.close();
  }, [jobId, apiBase]);

  useEffect(() => {
    if (logBoxRef.current) {
      logBoxRef.current.scrollTop = logBoxRef.current.scrollHeight;
    }
  }, [logs]);

  const computeProgress = (): number => {
    if (status === 'completed' || status === 'failed') return 100;
    if (status === 'queued') return 10;
    if (status === 'preparing') return 25;
    const joined = logs.join('\n');
    if (joined.includes('[5/5]')) return 80;
    if (joined.includes('[4/5]')) return 60;
    if (joined.includes('[3/5]')) return 45;
    if (joined.includes('[2/5]')) return 35;
    return 30;
  };

  const progress = computeProgress();

  const statusLabels: Record<JobStatusResponse['status'], string> = {
    queued: 'في طابور الانتظار...',
    preparing: 'جاري تجهيز المشروع والملفات...',
    building: 'جاري البناء عبر Gradle...',
    completed: 'تم بناء التطبيق بنجاح!',
    failed: 'فشل البناء'
  };

  return (
    <div className="rounded-2xl border border-obsidian-700 bg-obsidian-900 p-6 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-obsidian-800 pb-4">
        <div className="flex items-center gap-3">
          {status === 'completed' ? (
            <CheckCircle2 className="h-6 w-6 text-emerald-400" />
          ) : status === 'failed' ? (
            <XCircle className="h-6 w-6 text-rose-400" />
          ) : (
            <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
          )}
          <div>
            <h3 className="text-base font-bold text-slate-100">{statusLabels[status]}</h3>
            <p className="font-mono text-xs text-slate-400" dir="ltr">
              Job ID: {jobId}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="rounded-lg border border-obsidian-700 bg-obsidian-850 px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:border-sky-500 hover:text-sky-300"
        >
          بناء تطبيق جديد
        </button>
      </div>

      {/* شريط التقدم */}
      <div className="mt-4">
        <div className="mb-1.5 flex justify-between text-xs font-semibold">
          <span className="text-slate-400">التقدم</span>
          <span className={status === 'failed' ? 'text-rose-400' : 'text-sky-400'}>{progress}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-obsidian-950 ring-1 ring-obsidian-800">
          <div
            className={`h-full transition-all duration-300 ${
              status === 'failed'
                ? 'bg-rose-500'
                : status === 'completed'
                ? 'bg-emerald-500'
                : 'bg-gradient-to-l from-sky-400 to-blue-600'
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

      {/* أزرار التحميل عند الاكتمال */}
      {status === 'completed' && jobDetails && (
        <div className="mt-5 space-y-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4">
          <div className="flex flex-wrap gap-3">
            {jobDetails.availableDownloads.apk && (
              <a
                href={`${apiBase}/api/jobs/${jobId}/download/apk`}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-sky-400"
              >
                <Download className="h-4 w-4" /> تحميل ملف APK
              </a>
            )}
            {jobDetails.availableDownloads.aab && (
              <a
                href={`${apiBase}/api/jobs/${jobId}/download/aab`}
                className="inline-flex items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 py-2.5 text-sm font-bold text-sky-300 transition hover:bg-sky-500/20"
              >
                <Download className="h-4 w-4" /> تحميل ملف AAB (Google Play)
              </a>
            )}
            {jobDetails.availableDownloads.keystore && (
              <a
                href={`${apiBase}/api/jobs/${jobId}/download/keystore`}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm font-bold text-amber-300 transition hover:bg-amber-500/20"
              >
                <KeyRound className="h-4 w-4" /> تحميل Keystore (.jks)
              </a>
            )}
          </div>

          {jobDetails.signingInfo && (
            <p className="text-xs text-slate-400">
              بيانات المفتاح المولّد — Alias:{' '}
              <code className="text-amber-300">{jobDetails.signingInfo.keyAlias}</code> • Password:{' '}
              <code className="text-amber-300">{jobDetails.signingInfo.keystorePassword}</code>
            </p>
          )}
        </div>
      )}

      {/* سجل البناء المباشر */}
      <div className="mt-5">
        <div className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-300">
          <Terminal className="h-4 w-4 text-sky-400" />
          <span>سجل البناء المباشر (Build Logs)</span>
        </div>
        <div
          ref={logBoxRef}
          dir="ltr"
          className="h-64 overflow-y-auto rounded-xl border border-obsidian-800 bg-[#05070B] p-3.5 font-mono text-xs leading-relaxed text-slate-300"
        >
          {logs.length === 0 ? (
            <span className="text-slate-500">Waiting for Gradle output...</span>
          ) : (
            logs.map((line, i) => (
              <div
                key={i}
                className={
                  line.includes('خطأ') || line.includes('[STDERR]')
                    ? 'text-amber-300'
                    : line.includes('نجاح')
                    ? 'text-emerald-400 font-semibold'
                    : ''
                }
              >
                {line}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
