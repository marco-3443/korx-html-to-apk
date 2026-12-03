import { FormEvent, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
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
import { BuildMonitor } from './components/BuildMonitor';
import { PhonePreview } from './components/PhonePreview';
import {
  BuildTarget,
  SigningMode,
  SigningOptions,
  SourceType,
  WebViewOptions,
  WizardStep
} from './types';

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) || '';

const STEPS: Array<{ id: WizardStep; title: string; subtitle: string; icon: typeof Globe }> = [
  { id: 'source', title: 'المصدر', subtitle: 'رابط أو ملفات', icon: Globe },
  { id: 'branding', title: 'الهوية', subtitle: 'الاسم والأيقونة', icon: Sparkles },
  { id: 'features', title: 'الميزات والأذونات', subtitle: 'تحكم WebView', icon: Sliders },
  { id: 'signing', title: 'التوقيع والتصدير', subtitle: 'APK / AAB', icon: KeyRound }
];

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
  const [step, setStep] = useState<WizardStep>('source');

  // 1. المصدر
  const [sourceType, setSourceType] = useState<SourceType>('url');
  const [url, setUrl] = useState('https://example.com');
  const [sourceFile, setSourceFile] = useState<File | null>(null);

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
  const [signing, setSigning] = useState<SigningOptions>({
    mode: 'generate',
    keystorePassword: 'KorxStore@2026',
    keyAlias: 'korx_key',
    keyPassword: 'KorxStore@2026',
    commonName: 'KORX App',
    organization: 'KORX Studio',
    country: 'SA'
  });
  const [keystoreFile, setKeystoreFile] = useState<File | null>(null);

  // حالة الإرسال والبناء
  const [submitting, setSubmitting] = useState(false);
  const [generatingKs, setGeneratingKs] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  const stepIndex = STEPS.findIndex((s) => s.id === step);

  const handleIconChange = (file: File | null) => {
    setIconFile(file);
    if (file) {
      setIconPreview(URL.createObjectURL(file));
    } else {
      setIconPreview(undefined);
    }
  };

  const handleGenerateStandaloneKeystore = async () => {
    setFormError(null);
    setGeneratingKs(true);
    try {
      const res = await fetch(`${API_BASE}/api/keystore/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keystorePassword: signing.keystorePassword,
          keyAlias: signing.keyAlias,
          keyPassword: signing.keyPassword || signing.keystorePassword,
          commonName: signing.commonName || appName,
          organization: signing.organization,
          country: signing.country
        })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'تعذر توليد Keystore');
      }
      const blob = await res.blob();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${signing.keyAlias || 'release'}.jks`;
      link.click();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setGeneratingKs(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (sourceType !== 'url' && !sourceFile) {
      setStep('source');
      setFormError(sourceType === 'zip' ? 'الرجاء اختيار ملف ZIP للموقع.' : 'الرجاء اختيار ملف HTML.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('appName', appName.trim());
      fd.append('packageName', packageName.trim());
      fd.append('versionCode', String(versionCode));
      fd.append('versionName', versionName.trim());
      fd.append('sourceType', sourceType);
      fd.append('url', url.trim());
      fd.append('buildTarget', buildTarget);
      fd.append('webViewOptions', JSON.stringify(webView));
      fd.append('signingOptions', JSON.stringify(signing));

      if (sourceType !== 'url' && sourceFile) fd.append('sourceFile', sourceFile);
      if (iconFile) fd.append('icon', iconFile);
      if (signing.mode === 'upload' && keystoreFile) fd.append('keystore', keystoreFile);

      const res = await fetch(`${API_BASE}/api/builds`, {
        method: 'POST',
        body: fd
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'فشل إرسال طلب البناء');
      }
      setActiveJobId(data.jobId);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100">
      {/* الترويسة */}
      <header className="border-b border-obsidian-800 bg-obsidian-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-white">KORX Web2APK Studio</h1>
              <p className="text-xs text-slate-400">تحويل المواقع وملفات HTML/ZIP إلى تطبيقات أندرويد APK &amp; AAB</p>
            </div>
          </div>
          <span className="hidden rounded-full border border-obsidian-700 bg-obsidian-900 px-3 py-1 text-xs font-semibold text-sky-400 sm:inline-flex">
            Kotlin + Gradle Builder
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {activeJobId ? (
          <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
            <BuildMonitor
              jobId={activeJobId}
              apiBase={API_BASE}
              onReset={() => setActiveJobId(null)}
            />
            <div className="hidden lg:block">
              <PhonePreview
                appName={appName}
                packageName={packageName}
                sourceType={sourceType}
                url={url}
                sourceFileName={sourceFile?.name}
                iconPreviewUrl={iconPreview}
                webView={webView}
              />
            </div>
          </div>
        ) : (
          <div className="grid items-start gap-8 lg:grid-cols-[1fr_320px]">
            {/* نموذج الخطوات */}
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-obsidian-800 bg-obsidian-900/90 p-6 shadow-2xl"
            >
              {/* شريط التبويبات / الخطوات */}
              <div className="mb-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {STEPS.map((s, idx) => {
                  const Icon = s.icon;
                  const active = step === s.id;
                  const passed = idx < stepIndex;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStep(s.id)}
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
                        <div className="truncate text-xs font-bold">{s.title}</div>
                        <div className="truncate text-[10px] opacity-75">{s.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {formError && (
                <div className="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-300">
                  {formError}
                </div>
              )}

              {/* الخطوة 1: المصدر */}
              {step === 'source' && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-base font-bold text-white">اختر مصدر التطبيق</h2>
                    <p className="mt-1 text-xs text-slate-400">
                      حوّل موقعاً إلكترونياً مباشراً أو ارفع حزمة ZIP أو صفحة HTML مفردة للعمل أوفلاين.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    {[
                      { id: 'url' as SourceType, title: 'Website URL', desc: 'رابط موقع خارجي', icon: Globe },
                      { id: 'zip' as SourceType, title: 'ZIP Archive', desc: 'حزمة HTML/CSS/JS', icon: FileArchive },
                      { id: 'html' as SourceType, title: 'Single HTML', desc: 'ملف index.html واحد', icon: FileCode2 }
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const selected = sourceType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setSourceType(opt.id);
                            setSourceFile(null);
                          }}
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

                  {sourceType === 'url' ? (
                    <div>
                      <label className="mb-2 block text-xs font-bold text-slate-300">رابط الموقع (URL)</label>
                      <input
                        type="url"
                        dir="ltr"
                        required
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="https://example.com"
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-4 py-3 font-mono text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-obsidian-700 bg-obsidian-950/70 p-8 text-center transition hover:border-sky-500">
                      <Upload className="h-8 w-8 text-sky-400" />
                      <div className="text-sm font-bold text-slate-200">
                        {sourceFile
                          ? sourceFile.name
                          : sourceType === 'zip'
                          ? 'اضغط لاختيار ملف ZIP يحتوي على index.html'
                          : 'اضغط لاختيار ملف HTML'}
                      </div>
                      <div className="text-xs text-slate-400">
                        {sourceFile
                          ? `${(sourceFile.size / 1024).toFixed(1)} KB`
                          : 'سيتم تضمين الملفات داخل مجلد assets/www في التطبيق'}
                      </div>
                      <input
                        type="file"
                        className="hidden"
                        accept={sourceType === 'zip' ? '.zip' : '.html,.htm'}
                        onChange={(e) => setSourceFile(e.target.files?.[0] || null)}
                      />
                    </label>
                  )}
                </div>
              )}

              {/* الخطوة 2: الهوية */}
              {step === 'branding' && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-base font-bold text-white">هوية التطبيق وشاشة البداية</h2>
                    <p className="mt-1 text-xs text-slate-400">اضبط اسم التطبيق والمعرّف والأيقونة وتخصيص شاشة البداية.</p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">اسم التطبيق</label>
                      <input
                        type="text"
                        required
                        value={appName}
                        onChange={(e) => setAppName(e.target.value)}
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">اسم الحزمة (Package Name)</label>
                      <input
                        type="text"
                        dir="ltr"
                        required
                        value={packageName}
                        onChange={(e) => setPackageName(e.target.value)}
                        placeholder="com.example.app"
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-3.5 py-2.5 font-mono text-sm text-white focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">رقم الإصدار (Version Name)</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={versionName}
                        onChange={(e) => setVersionName(e.target.value)}
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-3.5 py-2.5 font-mono text-sm text-white focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">رمز البناء (Version Code)</label>
                      <input
                        type="number"
                        min={1}
                        dir="ltr"
                        value={versionCode}
                        onChange={(e) => setVersionCode(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-3.5 py-2.5 font-mono text-sm text-white focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* رفع الأيقونة مع معاينة حية */}
                  <div className="flex flex-wrap items-center gap-4 rounded-xl border border-obsidian-800 bg-obsidian-950/60 p-4">
                    {iconPreview ? (
                      <img src={iconPreview} alt="Preview" className="h-16 w-16 rounded-2xl object-cover ring-1 ring-sky-500/40" />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-obsidian-800 text-slate-400">
                        <ImagePlus className="h-7 w-7" />
                      </div>
                    )}
                    <div className="flex-1">
                      <div className="text-sm font-bold text-slate-200">أيقونة التطبيق (PNG / JPG / WEBP)</div>
                      <div className="text-xs text-slate-400">سيتم توليد مقاسات mipmap تلقائياً (mdpi إلى xxxhdpi)</div>
                    </div>
                    <label className="cursor-pointer rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 py-2 text-xs font-bold text-sky-300 transition hover:bg-sky-500/20">
                      اختيار أيقونة
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => handleIconChange(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>

                  {/* تخصيص شاشة البداية */}
                  <div className="space-y-3 rounded-xl border border-obsidian-800 bg-obsidian-950/60 p-4">
                    <ToggleRow
                      label="تفعيل شاشة البداية (Splash Screen)"
                      hint="عرض شعار واسم التطبيق مؤقتاً عند الإقلاع"
                      checked={webView.splashEnabled}
                      onChange={(val) => setWebView((w) => ({ ...w, splashEnabled: val }))}
                    />
                    {webView.splashEnabled && (
                      <div className="grid gap-3 pt-2 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-slate-300">لون خلفية البداية</label>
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

              {/* الخطوة 3: الميزات والأذونات */}
              {step === 'features' && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-white">الميزات والأذونات</h2>
                    <p className="mt-1 text-xs text-slate-400">فعّل أو عطّل قدرات WebView وسلوك النظام.</p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <ToggleRow
                      label="الكاش أوفلاين (Offline Cache)"
                      hint="تخزين الصفحات للعمل عند انقطاع الإنترنت"
                      checked={webView.enableCache}
                      onChange={(v) => setWebView((w) => ({ ...w, enableCache: v }))}
                    />
                    <ToggleRow
                      label="السحب للتحديث (Swipe Refresh)"
                      hint="تحديث الصفحة عند السحب للأسفل"
                      checked={webView.enableSwipeRefresh}
                      onChange={(v) => setWebView((w) => ({ ...w, enableSwipeRefresh: v }))}
                    />
                    <ToggleRow
                      label="وضع ملء الشاشة (Fullscreen)"
                      hint="إخفاء شريط الحالة وأزرار النظام"
                      checked={webView.fullscreen}
                      onChange={(v) => setWebView((w) => ({ ...w, fullscreen: v }))}
                    />
                    <ToggleRow
                      label="الكاميرا (Camera)"
                      hint="السماح للموقع بطلب إذن الكاميرا"
                      checked={webView.enableCamera}
                      onChange={(v) => setWebView((w) => ({ ...w, enableCamera: v }))}
                    />
                    <ToggleRow
                      label="الميكروفون (Microphone)"
                      hint="السماح بتسجيل الصوت والمكالمات"
                      checked={webView.enableMicrophone}
                      onChange={(v) => setWebView((w) => ({ ...w, enableMicrophone: v }))}
                    />
                    <ToggleRow
                      label="الموقع الجغرافي (GPS)"
                      hint="دعم واجهة Geolocation للموقع"
                      checked={webView.enableGeolocation}
                      onChange={(v) => setWebView((w) => ({ ...w, enableGeolocation: v }))}
                    />
                    <ToggleRow
                      label="تحميل الملفات (Downloads)"
                      hint="استخدام مدير التنزيلات في أندرويد"
                      checked={webView.enableDownloads}
                      onChange={(v) => setWebView((w) => ({ ...w, enableDownloads: v }))}
                    />
                    <ToggleRow
                      label="منع سكرين شوت (FLAG_SECURE)"
                      hint="حماية الشاشة من التصوير والتسجيل"
                      checked={webView.preventScreenshots}
                      onChange={(v) => setWebView((w) => ({ ...w, preventScreenshots: v }))}
                    />
                  </div>

                  <div className="grid gap-4 rounded-xl border border-obsidian-800 bg-obsidian-950/60 p-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">لون شريط الحالة (Status Bar)</label>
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
                      <label className="mb-1.5 block text-xs font-bold text-slate-300">تخصيص User-Agent (اختياري)</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={webView.userAgent}
                        onChange={(e) => setWebView((w) => ({ ...w, userAgent: e.target.value }))}
                        placeholder="اتركه فارغاً للافتراضي"
                        className="w-full rounded-xl border border-obsidian-700 bg-obsidian-900 px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* الخطوة 4: التوقيع والتصدير */}
              {step === 'signing' && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-base font-bold text-white">التوقيع الرقمي وصيغة التصدير</h2>
                    <p className="mt-1 text-xs text-slate-400">
                      اختر صيغة البناء وطريقة توقيع التطبيق للنشر على الأجهزة أو Google Play.
                    </p>
                  </div>

                  {/* صيغة التصدير */}
                  <div>
                    <label className="mb-2 block text-xs font-bold text-slate-300">صيغة المخرجات</label>
                    <div className="grid grid-cols-3 gap-2.5">
                      {[
                        { id: 'apk' as BuildTarget, label: 'APK فقط', desc: 'للتثبيت المباشر' },
                        { id: 'aab' as BuildTarget, label: 'AAB فقط', desc: 'لمتجر Google Play' },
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

                  {/* خيار التوقيع */}
                  <div>
                    <label className="mb-2 block text-xs font-bold text-slate-300">طريقة التوقيع (Keystore)</label>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      {[
                        { id: 'generate' as SigningMode, title: 'توقيع تلقائي', desc: 'توليد مفتاح جديد وحفظه' },
                        { id: 'upload' as SigningMode, title: 'رفع مفتاح خاص', desc: 'استخدام ملف .jks جاهز' },
                        { id: 'none' as SigningMode, title: 'بدون توقيع', desc: 'حزمة غير موقعة' }
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSigning((s) => ({ ...s, mode: m.id }))}
                          className={`rounded-xl border p-3 text-right transition ${
                            signing.mode === m.id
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

                  {signing.mode !== 'none' && (
                    <div className="space-y-4 rounded-xl border border-obsidian-800 bg-obsidian-950/60 p-4">
                      {signing.mode === 'upload' && (
                        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-obsidian-700 bg-obsidian-900 px-4 py-3 text-xs">
                          <span className="font-semibold text-slate-200">
                            {keystoreFile ? keystoreFile.name : 'اختر ملف Keystore (.jks / .keystore)'}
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
                            value={signing.keyAlias}
                            onChange={(e) => setSigning((s) => ({ ...s, keyAlias: e.target.value }))}
                            className="w-full rounded-xl border border-obsidian-700 bg-obsidian-900 px-3 py-2 font-mono text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-400">Keystore Password</label>
                          <input
                            type="password"
                            dir="ltr"
                            value={signing.keystorePassword}
                            onChange={(e) => setSigning((s) => ({ ...s, keystorePassword: e.target.value }))}
                            className="w-full rounded-xl border border-obsidian-700 bg-obsidian-900 px-3 py-2 font-mono text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-400">Key Password</label>
                          <input
                            type="password"
                            dir="ltr"
                            value={signing.keyPassword}
                            onChange={(e) => setSigning((s) => ({ ...s, keyPassword: e.target.value }))}
                            className="w-full rounded-xl border border-obsidian-700 bg-obsidian-900 px-3 py-2 font-mono text-xs text-white"
                          />
                        </div>
                      </div>

                      {signing.mode === 'generate' && (
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-obsidian-800 pt-3">
                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <ShieldCheck className="h-4 w-4 text-emerald-400" />
                            <span>احتفظ بنسخة من المفتاح لإصدار التحديثات المستقبلية.</span>
                          </div>
                          <button
                            type="button"
                            disabled={generatingKs}
                            onClick={handleGenerateStandaloneKeystore}
                            className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                            {generatingKs ? 'جاري التوليد...' : 'تحميل Keystore الآن (.jks)'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* أزرار التنقل والبناء */}
              <div className="mt-8 flex items-center justify-between border-t border-obsidian-800 pt-5">
                <button
                  type="button"
                  disabled={stepIndex === 0}
                  onClick={() => setStep(STEPS[stepIndex - 1].id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-obsidian-700 bg-obsidian-950 px-4 py-2.5 text-xs font-bold text-slate-300 transition hover:border-sky-500 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" /> السابق
                </button>

                {stepIndex < STEPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setStep(STEPS[stepIndex + 1].id)}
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
                    {submitting ? 'جاري إرسال الطلب...' : 'ابدأ بناء التطبيق الآن'}
                  </button>
                )}
              </div>
            </form>

            {/* المعاينة التفاعلية للهاتف */}
            <aside className="sticky top-6 hidden lg:block">
              <PhonePreview
                appName={appName}
                packageName={packageName}
                sourceType={sourceType}
                url={url}
                sourceFileName={sourceFile?.name}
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
