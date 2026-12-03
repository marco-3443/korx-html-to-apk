import { FormEvent, useState } from 'react';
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
import {
  inspectZipWithWasm,
  signPayloadHmacWithWasm,
  validateInputsWithWasm,
  ZipSecurityReport
} from './wasmSecurity';
import {
  BuildTarget,
  SigningMode,
  SourceMode,
  WebViewOptions,
  WizardTab
} from './types';

const WORKER_URL =
  (import.meta.env.VITE_WORKER_URL as string | undefined) ||
  'https://korx-web2apk-worker.korx-systems.workers.dev';

const TABS: Array<{ id: WizardTab; title: string; subtitle: string; icon: typeof Globe }> = [
  { id: 'source', title: 'المصدر', subtitle: 'رابط / ZIP / HTML', icon: Globe },
  { id: 'branding', title: 'الهوية', subtitle: 'الاسم والأيقونة', icon: Sparkles },
  { id: 'features', title: 'الميزات والأذونات', subtitle: 'تحكم WebView', icon: Sliders },
  { id: 'signing', title: 'التوقيع والتصدير', subtitle: 'APK / AAB', icon: KeyRound }
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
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
  onChange
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (val: boolean) => void;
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
            checked ? '-translate-x-6' : '-translate-x-1'
          }`}
        />
      </button>
    </label>
  );
}

export default function App() {
  const [tab, setTab] = useState<WizardTab>('source');

  // 1. المصدر
  const [sourceMode, setSourceMode] = useState<SourceMode>('url');
  const [url, setUrl] = useState('https://example.com');
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [zipReport, setZipReport] = useState<ZipSecurityReport | null>(null);
  const [htmlCode, setHtmlCode] = useState(
    '<!doctype html>\n<html lang="ar" dir="rtl">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>تطبيقي</title>\n</head>\n<body style="background:#090B10;color:#fff;font-family:sans-serif;text-align:center;padding:40px;">\n  <h1>مرحباً بك في تطبيقي!</h1>\n</body>\n</html>'
  );

  // 2. الهوية
  const [appName, setAppName] = useState('تطبيقي');
  const [packageName, setPackageName] = useState('com.korx.myapp');
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState(1);
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [iconPreview, setIconPreview] = useState<string | undefined>(undefined);

  // 3. الميزات والأذونات
  const [webView, setWebView] = useState<WebViewOptions>({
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
    splashText: 'جاري التحميل...'
  });

  // 4. التوقيع والتصدير
  const [buildTarget, setBuildTarget] = useState<BuildTarget>('apk');
  const [signingMode, setSigningMode] = useState<SigningMode>('generate');
  const [keyAlias, setKeyAlias] = useState('korx_key');
  const [keystorePassword, setKeystorePassword] = useState('KorxStore@2026');
  const [keyPassword, setKeyPassword] = useState('KorxStore@2026');
  const [keystoreFile, setKeystoreFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeRun, setActiveRun] = useState<{ jobId: string; dispatchedAt: number } | null>(null);

  const tabIndex = TABS.findIndex((t) => t.id === tab);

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
      setError('الرجاء اختيار ملف ZIP للموقع.');
      return;
    }

    if (sourceMode === 'html_code' && !htmlCode.trim()) {
      setTab('source');
      setError('الرجاء لصق كود HTML.');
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
        throw new Error('حجم الملف يتجاوز حد الإرسال المباشر (60KB). استخدم رابطاً مباشراً للملفات الكبيرة.');
      }

      const iconBase64 = iconFile ? await fileToBase64(iconFile) : '';
      if (iconBase64.length > 60000) {
        throw new Error('حجم الأيقونة كبير جداً، اختر أيقونة أصغر من 40KB.');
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
          `تعذر الاتصال بالوسيط (${dispatchUrl}): ${netMsg} — تأكد من نشر Cloudflare Worker وتفعيل نطاق workers.dev وتطابق CORS/CSP.`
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
        throw new Error(`HTTP ${res.status} ${res.statusText}: ${data.error || 'فشل تشغيل البناء'}${detail}`);
      }

      setActiveRun({ jobId, dispatchedAt });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100">
      <header className="border-b border-obsidian-800 bg-obsidian-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-white">KORX Web2APK Studio</h1>
              <p className="text-xs text-slate-400">حوّل موقعك أو ملفات HTML إلى تطبيق أندرويد APK &amp; AAB بضغطة زر</p>
            </div>
          </div>

          <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300 sm:inline-flex">
            جاهز للبناء الفوري
          </span>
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
                {TABS.map((t, idx) => {
                  const Icon = t.icon;
                  const active = tab === t.id;
                  const passed = idx < tabIndex;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTab(t.id)}
                      className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-right transition ${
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
                        <div className="truncate text-xs font-bold">{t.title}</div>
                        <div className="truncate text-[10px] opacity-75">{t.subtitle}</div>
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
                      { id: 'url' as SourceMode, title: 'رابط موقع (URL)', desc: 'موقع ويب مباشر', icon: Globe },
                      { id: 'zip' as SourceMode, title: 'رفع ملف ZIP', desc: 'حزمة HTML/CSS/JS', icon: FileArchive },
                      { id: 'html_code' as SourceMode, title: 'لصق كود HTML', desc: 'كتابة أو لصق مباشرة', icon: FileCode2 }
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const selected = sourceMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSourceMode(opt.id)}
                          className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-right transition ${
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
                      <label className="mb-2 block text-xs font-bold text-slate-300">رابط الموقع (URL)</label>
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
                        {zipFile ? zipFile.name : 'اضغط لاختيار ملف ZIP يحتوي على index.html'}
                      </div>
                      {zipReport && (
                        <div className="mt-1 font-mono text-[11px] text-emerald-400" dir="ltr">
                          WASM Verified ✓ • {zipReport.fileCount} files • SHA-256: {zipReport.sha256Hex.slice(0, 16)}...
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
                      <label className="mb-2 block text-xs font-bold text-slate-300">كود HTML المباشر</label>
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
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">اسم التطبيق</label>
                      <input
                        type="text"
                        required
                        value={appName}
                        onChange={(e) => setAppName(e.target.value)}
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">Package Name</label>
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
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">Version Name</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={versionName}
                        onChange={(e) => setVersionName(e.target.value)}
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-3.5 py-2.5 font-mono text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">Version Code</label>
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
                      <div className="text-sm font-bold text-slate-200">أيقونة التطبيق</div>
                      <div className="text-xs text-slate-400">سيتم توليد مقاسات mipmap تلقائياً أثناء البناء</div>
                    </div>
                    <label className="cursor-pointer rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 py-2 text-xs font-bold text-sky-300 hover:bg-sky-500/20">
                      اختيار أيقونة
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
                      label="تفعيل شاشة البداية (Splash Screen)"
                      hint="عرض شعار واسم التطبيق عند الإقلاع"
                      checked={webView.splashEnabled}
                      onChange={(val) => setWebView((w) => ({ ...w, splashEnabled: val }))}
                    />
                    {webView.splashEnabled && (
                      <div className="grid gap-3 pt-2 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-slate-300">لون الخلفية</label>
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
                          <label className="mb-1.5 block text-xs font-bold text-slate-300">نص شاشة البداية</label>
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
                      label="Offline Cache"
                      hint="تخزين الكاش للعمل أوفلاين"
                      checked={webView.enableCache}
                      onChange={(v) => setWebView((w) => ({ ...w, enableCache: v }))}
                    />
                    <ToggleRow
                      label="السحب للتحديث"
                      hint="SwipeRefreshLayout"
                      checked={webView.enableSwipeRefresh}
                      onChange={(v) => setWebView((w) => ({ ...w, enableSwipeRefresh: v }))}
                    />
                    <ToggleRow
                      label="وضع ملء الشاشة"
                      hint="إخفاء شريط الحالة وأزرار النظام"
                      checked={webView.fullscreen}
                      onChange={(v) => setWebView((w) => ({ ...w, fullscreen: v }))}
                    />
                    <ToggleRow
                      label="الكاميرا (Camera)"
                      hint="السماح بالوصول للكاميرا"
                      checked={webView.enableCamera}
                      onChange={(v) => setWebView((w) => ({ ...w, enableCamera: v }))}
                    />
                    <ToggleRow
                      label="الميكروفون"
                      hint="السماح بتسجيل الصوت"
                      checked={webView.enableMicrophone}
                      onChange={(v) => setWebView((w) => ({ ...w, enableMicrophone: v }))}
                    />
                    <ToggleRow
                      label="الموقع الجغرافي (GPS)"
                      hint="دعم Geolocation"
                      checked={webView.enableGeolocation}
                      onChange={(v) => setWebView((w) => ({ ...w, enableGeolocation: v }))}
                    />
                    <ToggleRow
                      label="تحميل الملفات"
                      hint="استخدام مدير التنزيلات"
                      checked={webView.enableDownloads}
                      onChange={(v) => setWebView((w) => ({ ...w, enableDownloads: v }))}
                    />
                    <ToggleRow
                      label="منع سكرين شوت"
                      hint="FLAG_SECURE لحماية المحتوى"
                      checked={webView.preventScreenshots}
                      onChange={(v) => setWebView((w) => ({ ...w, preventScreenshots: v }))}
                    />
                  </div>

                  <div className="grid gap-4 rounded-xl border border-obsidian-800 bg-obsidian-950/60 p-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">لون شريط الحالة</label>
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
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">User-Agent مخصص</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={webView.userAgent}
                        onChange={(e) => setWebView((w) => ({ ...w, userAgent: e.target.value }))}
                        placeholder="اتركه فارغاً للافتراضي"
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-900 px-3.5 py-2.5 font-mono text-xs text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {tab === 'signing' && (
                <div className="space-y-5">
                  <div>
                    <label className="mb-2 block text-xs font-bold text-slate-300">صيغة التصدير</label>
                    <div className="grid grid-cols-3 gap-2.5">
                      {[
                        { id: 'apk' as BuildTarget, label: 'APK فقط', desc: 'تثبيت مباشر' },
                        { id: 'aab' as BuildTarget, label: 'AAB فقط', desc: 'Google Play' },
                        { id: 'both' as BuildTarget, label: 'كلاهما', desc: 'APK + AAB' }
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setBuildTarget(t.id)}
                          className={`rounded-xl border p-3 text-center transition ${
                            buildTarget === t.id
                              ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                              : 'border-obsidian-800 bg-obsidian-950/60 text-slate-300 hover:border-obsidian-700'
                          }`}
                        >
                          <div className="text-sm font-bold">{t.label}</div>
                          <div className="text-[11px] text-slate-400">{t.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-bold text-slate-300">التوقيع الرقمي (Keystore)</label>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      {[
                        { id: 'generate' as SigningMode, title: 'توقيع تلقائي', desc: 'توليد وحفظ المفتاح مع البناء' },
                        { id: 'base64' as SigningMode, title: 'رفع مفتاح خاص', desc: 'ملف .jks / .keystore' },
                        { id: 'none' as SigningMode, title: 'بدون توقيع', desc: 'حزمة غير موقعة' }
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSigningMode(m.id)}
                          className={`rounded-xl border p-3 text-right transition ${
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
                            {keystoreFile ? keystoreFile.name : 'اختر ملف Keystore (.jks)'}
                          </span>
                          <span className="rounded-lg bg-sky-500/15 px-3 py-1 font-bold text-sky-300">تصفح</span>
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
                          <label className="mb-1 block text-xs font-bold text-slate-400">Key Alias</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={keyAlias}
                            onChange={(e) => setKeyAlias(e.target.value)}
                            className="w-full rounded-xl border border-obsidian-700 bg-obsidian-900 px-3 py-2 font-mono text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-400">Keystore Password</label>
                          <input
                            type="password"
                            dir="ltr"
                            value={keystorePassword}
                            onChange={(e) => setKeystorePassword(e.target.value)}
                            className="w-full rounded-xl border border-obsidian-700 bg-obsidian-900 px-3 py-2 font-mono text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-400">Key Password</label>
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
                          <span>سيتم تضمين ملف Keystore (`.jks`) داخل مخرجات التحميل بعد انتهاء البناء.</span>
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
                  <ChevronRight className="h-4 w-4" /> السابق
                </button>

                {tabIndex < TABS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setTab(TABS[tabIndex + 1].id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-sky-400"
                  >
                    التالي <ChevronLeft className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-sky-400 to-blue-600 px-6 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:brightness-110 disabled:opacity-50"
                  >
                    <Hammer className="h-4 w-4" />
                    {submitting ? 'جاري بدء البناء...' : 'تشغيل البناء'}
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
              />
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
