import { FormEvent, useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FileArchive,
  FileCode2,
  Globe,
  Hammer,
  ImagePlus,
  KeyRound,
  Layers,
  ShieldCheck,
  Sliders,
  Sparkles,
  Upload
} from 'lucide-react';
import { GitHubBuildMonitor } from './components/GitHubBuildMonitor';
import { PhonePreview } from './components/PhonePreview';
import { Lang, TRANSLATIONS } from './translations';
import {
  BuildTarget,
  SigningMode,
  SourceMode,
  WebViewOptions,
  WizardTab
} from './types';
import {
  inspectZipWithWasm,
  signPayloadHmacWithWasm,
  validateInputsWithWasm,
  ZipSecurityReport
} from './wasmSecurity';

const WORKER_URL =
  (import.meta.env.VITE_WORKER_URL as string | undefined) ||
  'https://korx-web2apk-worker.korx-systems.workers.dev';

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
  isRtl
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (val: boolean) => void;
  isRtl: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-obsidian-800 bg-obsidian-950/60 px-4 py-3 transition hover:border-obsidian-700">
      <div>
        <div className="text-sm font-semibold text-slate-100">{label}</div>
        <div className="text-xs text-slate-400">{hint}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
          checked ? 'bg-sky-500' : 'bg-obsidian-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
            isRtl
              ? checked
                ? '-translate-x-6'
                : '-translate-x-1'
              : checked
              ? 'translate-x-6'
              : 'translate-x-1'
          }`}
        />
      </button>
    </label>
  );
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = localStorage.getItem('korx_web2apk_lang');
    return saved === 'en' ? 'en' : 'ar';
  });

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    localStorage.setItem('korx_web2apk_lang', lang);
  }, [lang]);

  const t = TRANSLATIONS[lang];
  const isRtl = lang === 'ar';

  const TABS: Array<{ id: WizardTab; title: string; subtitle: string; icon: typeof Globe }> = [
    { id: 'source', title: t.tabs.source.title, subtitle: t.tabs.source.subtitle, icon: Globe },
    { id: 'branding', title: t.tabs.branding.title, subtitle: t.tabs.branding.subtitle, icon: Sparkles },
    { id: 'features', title: t.tabs.features.title, subtitle: t.tabs.features.subtitle, icon: Sliders },
    { id: 'signing', title: t.tabs.signing.title, subtitle: t.tabs.signing.subtitle, icon: KeyRound }
  ];

  const [tab, setTab] = useState<WizardTab>('source');

  // 1. Source
  const [sourceMode, setSourceMode] = useState<SourceMode>('url');
  const [url, setUrl] = useState('https://example.com');
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [zipReport, setZipReport] = useState<ZipSecurityReport | null>(null);
  const [htmlCode, setHtmlCode] = useState(() => TRANSLATIONS[lang].source.defaultHtml);

  // 2. Branding
  const [appName, setAppName] = useState(() => TRANSLATIONS[lang].branding.defaultAppName);
  const [packageName, setPackageName] = useState('com.korx.myapp');
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState(1);
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [iconPreview, setIconPreview] = useState<string | undefined>(undefined);

  // 3. Features & Permissions
  const [webView, setWebView] = useState<WebViewOptions>(() => ({
    enableSwipeRefresh: true,
    fullscreen: false,
    statusBarColor: '#0F172A',
    statusBarLightIcons: false,
    userAgent: '',
    enableCache: true,
    enableCamera: true,
    enableMicrophone: true,
    enableGeolocation: true,
    enableDownloads: true,
    enableFileUpload: true,
    allowExternalSchemes: true,
    preventScreenshots: false,
    splashEnabled: true,
    splashBgColor: '#090B10',
    splashText: TRANSLATIONS[lang].branding.defaultSplashText
  }));

  // 4. Signing & Export
  const [buildTarget, setBuildTarget] = useState<BuildTarget>('apk');
  const [signingMode, setSigningMode] = useState<SigningMode>('generate');
  const [keyAlias, setKeyAlias] = useState('korx_key');
  const [keystorePassword, setKeystorePassword] = useState('KorxStore@2026');
  const [keyPassword, setKeyPassword] = useState('KorxStore@2026');
  const [keystoreFile, setKeystoreFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeRun, setActiveRun] = useState<{ jobId: string; dispatchedAt: number } | null>(null);

  const tabIndex = TABS.findIndex((item) => item.id === tab);

  const handleIconChange = (file: File | null) => {
    setIconFile(file);
    setIconPreview(file ? URL.createObjectURL(file) : undefined);
  };

  const handleZipChange = async (file: File | null) => {
    setError(null);
    setZipReport(null);
    if (!file) {
      setZipFile(null);
      return;
    }
    try {
      const report = await inspectZipWithWasm(file);
      setZipFile(file);
      setZipReport(report);
    } catch (err) {
      setZipFile(null);
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleTriggerBuild = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (sourceMode === 'zip' && !zipFile) {
      setTab('source');
      setError(t.errors.missingZip);
      return;
    }

    if (sourceMode === 'html_code' && !htmlCode.trim()) {
      setTab('source');
      setError(t.errors.missingHtml);
      return;
    }

    setSubmitting(true);
    try {
      const validation = await validateInputsWithWasm(
        appName,
        packageName,
        sourceMode === 'url' ? 'url' : 'local',
        url
      );

      let wfSourceType = 'url';
      let wfSourceUrl = url.trim();
      let wfSourcePayload = '';

      if (sourceMode === 'zip' && zipFile) {
        wfSourceType = 'zip_base64';
        wfSourceUrl = '';
        wfSourcePayload = await fileToBase64(zipFile);
      } else if (sourceMode === 'html_code') {
        wfSourceType = 'html_base64';
        wfSourceUrl = '';
        wfSourcePayload = utf8ToBase64(htmlCode);
      }

      if (wfSourcePayload.length > 60000) {
        throw new Error(t.errors.payloadTooLarge);
      }

      const iconBase64 = iconFile ? await fileToBase64(iconFile) : '';
      if (iconBase64.length > 60000) {
        throw new Error(t.errors.iconTooLarge);
      }

      const keystoreBase64 =
        signingMode === 'base64' && keystoreFile ? await fileToBase64(keystoreFile) : '';

      const jobId = `korx-${Date.now().toString(36)}`;
      const dispatchedAt = Date.now();
      const base = WORKER_URL.replace(/\/+$/, '');
      const integritySig = await signPayloadHmacWithWasm(
        `${jobId}:${validation.sanitizedAppName}:${packageName.trim()}:${wfSourceType}`,
        jobId
      );

      const dispatchUrl = `${base}/api/dispatch`;
      let res: Response;
      try {
        res = await fetch(dispatchUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            inputs: {
              job_id: jobId,
              app_name: validation.sanitizedAppName,
              package_name: packageName.trim(),
              version_name: versionName.trim(),
              version_code: String(versionCode),
              source_type: wfSourceType,
              source_url: wfSourceUrl,
              source_payload: wfSourcePayload,
              icon_base64: iconBase64,
              webview_options: JSON.stringify(webView),
              build_target: buildTarget,
              signing_mode: signingMode,
              keystore_base64: keystoreBase64,
              keystore_password: keystorePassword,
              key_alias: keyAlias,
              key_password: keyPassword,
              integrity_sig: integritySig
            }
          })
        });
      } catch (netErr) {
        const netMsg = netErr instanceof Error ? netErr.message : String(netErr);
        throw new Error(
          `${t.errors.networkErrorPrefix} (${dispatchUrl}): ${netMsg} — ${t.errors.networkErrorHint}`
        );
      }

      const rawText = await res.text();
      let data: { error?: string; details?: string } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        // non-JSON response
      }
      if (!res.ok) {
        const detail = data.details ? ` (${data.details})` : rawText && !data.error ? ` (${rawText.slice(0, 200)})` : '';
        throw new Error(`HTTP ${res.status} ${res.statusText}: ${data.error || t.errors.buildFailed}${detail}`);
      }

      setActiveRun({ jobId, dispatchedAt });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const alignClass = isRtl ? 'text-right' : 'text-left';
  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100">
      <header className="border-b border-obsidian-800 bg-obsidian-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-white">{t.headerTitle}</h1>
              <p className="text-xs text-slate-400">{t.headerSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300 sm:inline-flex">
              {t.readyBadge}
            </span>

            {/* زر تبديل اللغة [ AR | EN ] */}
            <div
              role="group"
              aria-label="Language switch"
              dir="ltr"
              className="inline-flex overflow-hidden rounded-full border border-[#0ea5e9] bg-[#090B10] p-0.5 shadow-sm"
            >
              <button
                type="button"
                onClick={() => setLang('ar')}
                className={`min-w-[44px] rounded-full px-3 py-1 text-xs transition-colors duration-200 ${
                  lang === 'ar'
                    ? 'bg-[#0ea5e9] font-bold text-white'
                    : 'bg-transparent font-semibold text-[#38bdf8] hover:text-sky-200'
                }`}
              >
                AR
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-w-[44px] rounded-full px-3 py-1 text-xs transition-colors duration-200 ${
                  lang === 'en'
                    ? 'bg-[#0ea5e9] font-bold text-white'
                    : 'bg-transparent font-semibold text-[#38bdf8] hover:text-sky-200'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {activeRun ? (
          <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
            <GitHubBuildMonitor
              jobId={activeRun.jobId}
              dispatchedAt={activeRun.dispatchedAt}
              workerUrl={WORKER_URL}
              onReset={() => setActiveRun(null)}
              t={t}
            />
            <div className="hidden lg:block">
              <PhonePreview
                appName={appName}
                packageName={packageName}
                sourceMode={sourceMode}
                url={url}
                sourceFileName={zipFile?.name}
                iconPreviewUrl={iconPreview}
                webView={webView}
                t={t}
                isRtl={isRtl}
              />
            </div>
          </div>
        ) : (
          <div className="grid items-start gap-8 lg:grid-cols-[1fr_320px]">
            <form
              onSubmit={handleTriggerBuild}
              className="rounded-2xl border border-obsidian-800 bg-obsidian-900/90 p-6 shadow-2xl"
            >
              <div className="mb-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {TABS.map((item, idx) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  const passed = idx < tabIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 ${alignClass} transition ${
                        active
                          ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                          : passed
                          ? 'border-obsidian-700 bg-obsidian-850 text-slate-200'
                          : 'border-obsidian-800 bg-obsidian-950/60 text-slate-400 hover:border-obsidian-700'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                          active
                            ? 'bg-sky-500 text-slate-950'
                            : passed
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-obsidian-800 text-slate-400'
                        }`}
                      >
                        {passed ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold">{item.title}</div>
                        <div className="truncate text-[10px] opacity-75">{item.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {error && (
                <div className="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-300">
                  {error}
                </div>
              )}

              {tab === 'source' && (
                <div className="space-y-5">
                  <div className="grid gap-3 sm:grid-cols-3">
                    {[
                      { id: 'url' as SourceMode, title: t.source.urlTitle, desc: t.source.urlDesc, icon: Globe },
                      { id: 'zip' as SourceMode, title: t.source.zipTitle, desc: t.source.zipDesc, icon: FileArchive },
                      { id: 'html_code' as SourceMode, title: t.source.htmlTitle, desc: t.source.htmlDesc, icon: FileCode2 }
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const selected = sourceMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSourceMode(opt.id)}
                          className={`flex flex-col items-start gap-2 rounded-xl border p-4 ${alignClass} transition ${
                            selected
                              ? 'border-sky-500 bg-sky-500/10 text-white'
                              : 'border-obsidian-800 bg-obsidian-950/60 text-slate-300 hover:border-obsidian-700'
                          }`}
                        >
                          <Icon className={`h-5 w-5 ${selected ? 'text-sky-400' : 'text-slate-400'}`} />
                          <div className="text-sm font-bold">{opt.title}</div>
                          <div className="text-xs text-slate-400">{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>

                  {sourceMode === 'url' && (
                    <div>
                      <label className="mb-2 block text-xs font-bold text-slate-300">{t.source.urlLabel}</label>
                      <input
                        type="url"
                        dir="ltr"
                        required
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-4 py-3 font-mono text-sm text-white focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  )}

                  {sourceMode === 'zip' && (
                    <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-obsidian-700 bg-obsidian-950/70 p-8 text-center transition hover:border-sky-500">
                      <Upload className="h-8 w-8 text-sky-400" />
                      <div className="text-sm font-bold text-slate-200">
                        {zipFile ? zipFile.name : t.source.zipPick}
                      </div>
                      {zipReport && (
                        <div className="mt-1 font-mono text-[11px] text-emerald-400" dir="ltr">
                          {t.source.wasmVerified} • {zipReport.fileCount} {t.source.filesCount} • SHA-256: {zipReport.sha256Hex.slice(0, 16)}...
                        </div>
                      )}
                      <input
                        type="file"
                        accept=".zip"
                        className="hidden"
                        onChange={(e) => handleZipChange(e.target.files?.[0] || null)}
                      />
                    </label>
                  )}

                  {sourceMode === 'html_code' && (
                    <div>
                      <label className="mb-2 block text-xs font-bold text-slate-300">{t.source.htmlLabel}</label>
                      <textarea
                        dir="ltr"
                        rows={10}
                        value={htmlCode}
                        onChange={(e) => setHtmlCode(e.target.value)}
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 p-3.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              )}

              {tab === 'branding' && (
                <div className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">{t.branding.appName}</label>
                      <input
                        type="text"
                        required
                        value={appName}
                        onChange={(e) => setAppName(e.target.value)}
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">{t.branding.packageName}</label>
                      <input
                        type="text"
                        dir="ltr"
                        required
                        value={packageName}
                        onChange={(e) => setPackageName(e.target.value)}
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-3.5 py-2.5 font-mono text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">{t.branding.versionName}</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={versionName}
                        onChange={(e) => setVersionName(e.target.value)}
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-3.5 py-2.5 font-mono text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">{t.branding.versionCode}</label>
                      <input
                        type="number"
                        min={1}
                        dir="ltr"
                        value={versionCode}
                        onChange={(e) => setVersionCode(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-3.5 py-2.5 font-mono text-sm text-white"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 rounded-xl border border-obsidian-800 bg-obsidian-950/60 p-4">
                    {iconPreview ? (
                      <img src={iconPreview} alt="Preview" className="h-16 w-16 rounded-2xl object-cover ring-1 ring-sky-500/40" />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-obsidian-800 text-slate-400">
                        <ImagePlus className="h-7 w-7" />
                      </div>
                    )}
                    <div className="flex-1">
                      <div className="text-sm font-bold text-slate-200">{t.branding.iconTitle}</div>
                      <div className="text-xs text-slate-400">{t.branding.iconDesc}</div>
                    </div>
                    <label className="cursor-pointer rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 py-2 text-xs font-bold text-sky-300 hover:bg-sky-500/20">
                      {t.branding.chooseIcon}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => handleIconChange(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>

                  <div className="space-y-3 rounded-xl border border-obsidian-800 bg-obsidian-950/60 p-4">
                    <ToggleRow
                      label={t.branding.splashEnable}
                      hint={t.branding.splashEnableHint}
                      checked={webView.splashEnabled}
                      onChange={(val) => setWebView((w) => ({ ...w, splashEnabled: val }))}
                      isRtl={isRtl}
                    />
                    {webView.splashEnabled && (
                      <div className="grid gap-3 pt-2 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-slate-300">{t.branding.splashBg}</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={webView.splashBgColor}
                              onChange={(e) => setWebView((w) => ({ ...w, splashBgColor: e.target.value }))}
                              className="h-10 w-12 cursor-pointer rounded-lg border border-obsidian-700 bg-obsidian-900 p-1"
                            />
                            <input
                              type="text"
                              dir="ltr"
                              value={webView.splashBgColor}
                              onChange={(e) => setWebView((w) => ({ ...w, splashBgColor: e.target.value }))}
                              className="flex-1 rounded-xl border border-obsidian-700 bg-obsidian-900 px-3 py-2 font-mono text-xs text-white"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-slate-300">{t.branding.splashText}</label>
                          <input
                            type="text"
                            value={webView.splashText}
                            onChange={(e) => setWebView((w) => ({ ...w, splashText: e.target.value }))}
                            className="w-full rounded-xl border border-obsidian-700 bg-obsidian-900 px-3 py-2 text-sm text-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === 'features' && (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <ToggleRow
                      label={t.features.offlineCache}
                      hint={t.features.offlineCacheHint}
                      checked={webView.enableCache}
                      onChange={(v) => setWebView((w) => ({ ...w, enableCache: v }))}
                      isRtl={isRtl}
                    />
                    <ToggleRow
                      label={t.features.swipeRefresh}
                      hint={t.features.swipeRefreshHint}
                      checked={webView.enableSwipeRefresh}
                      onChange={(v) => setWebView((w) => ({ ...w, enableSwipeRefresh: v }))}
                      isRtl={isRtl}
                    />
                    <ToggleRow
                      label={t.features.fullscreen}
                      hint={t.features.fullscreenHint}
                      checked={webView.fullscreen}
                      onChange={(v) => setWebView((w) => ({ ...w, fullscreen: v }))}
                      isRtl={isRtl}
                    />
                    <ToggleRow
                      label={t.features.camera}
                      hint={t.features.cameraHint}
                      checked={webView.enableCamera}
                      onChange={(v) => setWebView((w) => ({ ...w, enableCamera: v }))}
                      isRtl={isRtl}
                    />
                    <ToggleRow
                      label={t.features.microphone}
                      hint={t.features.microphoneHint}
                      checked={webView.enableMicrophone}
                      onChange={(v) => setWebView((w) => ({ ...w, enableMicrophone: v }))}
                      isRtl={isRtl}
                    />
                    <ToggleRow
                      label={t.features.gps}
                      hint={t.features.gpsHint}
                      checked={webView.enableGeolocation}
                      onChange={(v) => setWebView((w) => ({ ...w, enableGeolocation: v }))}
                      isRtl={isRtl}
                    />
                    <ToggleRow
                      label={t.features.downloads}
                      hint={t.features.downloadsHint}
                      checked={webView.enableDownloads}
                      onChange={(v) => setWebView((w) => ({ ...w, enableDownloads: v }))}
                      isRtl={isRtl}
                    />
                    <ToggleRow
                      label={t.features.preventScreenshots}
                      hint={t.features.preventScreenshotsHint}
                      checked={webView.preventScreenshots}
                      onChange={(v) => setWebView((w) => ({ ...w, preventScreenshots: v }))}
                      isRtl={isRtl}
                    />
                  </div>

                  <div className="grid gap-4 rounded-xl border border-obsidian-800 bg-obsidian-950/60 p-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">{t.features.statusBarColor}</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={webView.statusBarColor}
                          onChange={(e) => setWebView((w) => ({ ...w, statusBarColor: e.target.value }))}
                          className="h-10 w-12 cursor-pointer rounded-lg border border-obsidian-700 bg-obsidian-900 p-1"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={webView.statusBarColor}
                          onChange={(e) => setWebView((w) => ({ ...w, statusBarColor: e.target.value }))}
                          className="flex-1 rounded-xl border border-obsidian-700 bg-obsidian-900 px-3 py-2 font-mono text-xs text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">{t.features.userAgent}</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={webView.userAgent}
                        onChange={(e) => setWebView((w) => ({ ...w, userAgent: e.target.value }))}
                        placeholder={t.features.userAgentPlaceholder}
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-900 px-3.5 py-2.5 font-mono text-xs text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {tab === 'signing' && (
                <div className="space-y-5">
                  <div>
                    <label className="mb-2 block text-xs font-bold text-slate-300">{t.signing.outputFormat}</label>
                    <div className="grid grid-cols-3 gap-2.5">
                      {[
                        { id: 'apk' as BuildTarget, label: t.signing.apkOnly, desc: t.signing.apkOnlyDesc },
                        { id: 'aab' as BuildTarget, label: t.signing.aabOnly, desc: t.signing.aabOnlyDesc },
                        { id: 'both' as BuildTarget, label: t.signing.both, desc: t.signing.bothDesc }
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setBuildTarget(item.id)}
                          className={`rounded-xl border p-3 text-center transition ${
                            buildTarget === item.id
                              ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                              : 'border-obsidian-800 bg-obsidian-950/60 text-slate-300 hover:border-obsidian-700'
                          }`}
                        >
                          <div className="text-sm font-bold">{item.label}</div>
                          <div className="text-[11px] text-slate-400">{item.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-bold text-slate-300">{t.signing.signingMethod}</label>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      {[
                        { id: 'generate' as SigningMode, title: t.signing.autoSign, desc: t.signing.autoSignDesc },
                        { id: 'base64' as SigningMode, title: t.signing.uploadKey, desc: t.signing.uploadKeyDesc },
                        { id: 'none' as SigningMode, title: t.signing.noSign, desc: t.signing.noSignDesc }
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSigningMode(m.id)}
                          className={`rounded-xl border p-3 ${alignClass} transition ${
                            signingMode === m.id
                              ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                              : 'border-obsidian-800 bg-obsidian-950/60 text-slate-300 hover:border-obsidian-700'
                          }`}
                        >
                          <div className="text-sm font-bold">{m.title}</div>
                          <div className="text-[11px] text-slate-400">{m.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {signingMode !== 'none' && (
                    <div className="space-y-4 rounded-xl border border-obsidian-800 bg-obsidian-950/60 p-4">
                      {signingMode === 'base64' && (
                        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-obsidian-700 bg-obsidian-900 px-4 py-3 text-xs">
                          <span className="font-semibold text-slate-200">
                            {keystoreFile ? keystoreFile.name : t.signing.chooseKeystore}
                          </span>
                          <span className="rounded-lg bg-sky-500/15 px-3 py-1 font-bold text-sky-300">{t.signing.browse}</span>
                          <input
                            type="file"
                            accept=".jks,.keystore"
                            className="hidden"
                            onChange={(e) => setKeystoreFile(e.target.files?.[0] || null)}
                          />
                        </label>
                      )}

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-400">{t.signing.keyAlias}</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={keyAlias}
                            onChange={(e) => setKeyAlias(e.target.value)}
                            className="w-full rounded-xl border border-obsidian-700 bg-obsidian-900 px-3 py-2 font-mono text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-400">{t.signing.keystorePass}</label>
                          <input
                            type="password"
                            dir="ltr"
                            value={keystorePassword}
                            onChange={(e) => setKeystorePassword(e.target.value)}
                            className="w-full rounded-xl border border-obsidian-700 bg-obsidian-900 px-3 py-2 font-mono text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-400">{t.signing.keyPass}</label>
                          <input
                            type="password"
                            dir="ltr"
                            value={keyPassword}
                            onChange={(e) => setKeyPassword(e.target.value)}
                            className="w-full rounded-xl border border-obsidian-700 bg-obsidian-900 px-3 py-2 font-mono text-xs text-white"
                          />
                        </div>
                      </div>

                      {signingMode === 'generate' && (
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <ShieldCheck className="h-4 w-4 text-emerald-400" />
                          <span>{t.signing.autoSignNote}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-8 flex items-center justify-between border-t border-obsidian-800 pt-5">
                <button
                  type="button"
                  disabled={tabIndex === 0}
                  onClick={() => setTab(TABS[tabIndex - 1].id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-obsidian-700 bg-obsidian-950 px-4 py-2.5 text-xs font-bold text-slate-300 transition hover:border-sky-500 disabled:opacity-40"
                >
                  <PrevIcon className="h-4 w-4" /> {t.nav.prev}
                </button>

                {tabIndex < TABS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setTab(TABS[tabIndex + 1].id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-sky-400"
                  >
                    {t.nav.next} <NextIcon className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-sky-400 to-blue-600 px-6 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:brightness-110 disabled:opacity-50"
                  >
                    <Hammer className="h-4 w-4" />
                    {submitting ? t.nav.startingBuild : t.nav.startBuild}
                  </button>
                )}
              </div>
            </form>

            <aside className="sticky top-6 hidden lg:block">
              <PhonePreview
                appName={appName}
                packageName={packageName}
                sourceMode={sourceMode}
                url={url}
                sourceFileName={zipFile?.name}
                iconPreviewUrl={iconPreview}
                webView={webView}
                t={t}
                isRtl={isRtl}
              />
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
