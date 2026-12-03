import { useState } from 'react';
import { Globe, FileArchive, FileCode2, ShieldAlert, RefreshCw, Maximize2, Smartphone } from 'lucide-react';
import { SourceType, WebViewOptions } from '../types';

interface PhonePreviewProps {
  appName: string;
  packageName: string;
  sourceType: SourceType;
  url: string;
  sourceFileName?: string;
  iconPreviewUrl?: string;
  webView: WebViewOptions;
}

export function PhonePreview({
  appName,
  packageName,
  sourceType,
  url,
  sourceFileName,
  iconPreviewUrl,
  webView
}: PhonePreviewProps) {
  const [previewMode, setPreviewMode] = useState<'webview' | 'splash'>('webview');

  const statusTextColor = webView.statusBarLightIcons ? 'text-slate-900' : 'text-slate-100';

  return (
    <div className="flex flex-col items-center">
      <div className="mb-3 flex items-center gap-2 rounded-full border border-obsidian-700 bg-obsidian-900 p-1 text-xs">
        <button
          type="button"
          onClick={() => setPreviewMode('webview')}
          className={`rounded-full px-3 py-1 font-semibold transition ${
            previewMode === 'webview' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          شاشة التطبيق
        </button>
        <button
          type="button"
          onClick={() => setPreviewMode('splash')}
          className={`rounded-full px-3 py-1 font-semibold transition ${
            previewMode === 'splash' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          شاشة البداية
        </button>
      </div>

      {/* إطار الهاتف */}
      <div className="relative h-[560px] w-[280px] overflow-hidden rounded-[38px] border-[6px] border-obsidian-700 bg-obsidian-950 shadow-[0_25px_70px_rgba(0,0,0,0.75)] flex flex-col">
        {/* كاميرا أمامية */}
        <div className="pointer-events-none absolute left-1/2 top-2 z-30 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-black ring-2 ring-obsidian-800" />

        {/* شريط الحالة */}
        {!webView.fullscreen && (
          <div
            className={`z-20 flex h-8 items-center justify-between px-5 pt-1 text-[10px] font-bold ${statusTextColor}`}
            style={{ backgroundColor: webView.statusBarColor || '#0F172A' }}
            dir="ltr"
          >
            <span>9:41</span>
            <div className="flex items-center gap-1.5">
              <span>5G</span>
              <span>100%</span>
            </div>
          </div>
        )}

        {/* محتوى الشاشة */}
        {previewMode === 'splash' && webView.splashEnabled ? (
          <div
            className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center"
            style={{ backgroundColor: webView.splashBgColor || '#090B10' }}
          >
            {iconPreviewUrl ? (
              <img
                src={iconPreviewUrl}
                alt="App Icon"
                className="h-20 w-20 rounded-2xl object-cover shadow-lg ring-1 ring-white/10"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
                <Smartphone className="h-10 w-10" />
              </div>
            )}
            <div>
              <p className="text-base font-bold text-white">{appName || 'تطبيقك الجديد'}</p>
              <p className="mt-1 text-xs text-slate-400">{webView.splashText || 'جاري التحميل...'}</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col bg-obsidian-900 p-4">
            {/* شريط معلومات المصغّر */}
            <div className="mb-3 flex items-center gap-2.5 rounded-xl border border-obsidian-700 bg-obsidian-850 p-2.5">
              {iconPreviewUrl ? (
                <img src={iconPreviewUrl} alt="Icon" className="h-9 w-9 rounded-lg object-cover" />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400">
                  {sourceType === 'url' ? (
                    <Globe className="h-4 w-4" />
                  ) : sourceType === 'zip' ? (
                    <FileArchive className="h-4 w-4" />
                  ) : (
                    <FileCode2 className="h-4 w-4" />
                  )}
                </div>
              )}
              <div className="min-w-0 flex-1 text-right">
                <p className="truncate text-xs font-bold text-slate-100">{appName || 'HTML to APK'}</p>
                <p className="truncate font-mono text-[10px] text-slate-400" dir="ltr">
                  {packageName || 'com.example.app'}
                </p>
              </div>
            </div>

            {/* معاينة المصدر */}
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-obsidian-700 bg-obsidian-950/70 p-4 text-center">
              <div className="mb-3 rounded-full bg-sky-500/10 p-3 text-sky-400">
                {sourceType === 'url' ? (
                  <Globe className="h-6 w-6" />
                ) : sourceType === 'zip' ? (
                  <FileArchive className="h-6 w-6" />
                ) : (
                  <FileCode2 className="h-6 w-6" />
                )}
              </div>
              <p className="text-xs font-semibold text-slate-200">
                {sourceType === 'url'
                  ? 'موقع ويب خارجي'
                  : sourceType === 'zip'
                  ? 'حزمة موقع (ZIP)'
                  : 'صفحة HTML مفردة'}
              </p>
              <p className="mt-1 max-w-full truncate font-mono text-[11px] text-sky-400" dir="ltr">
                {sourceType === 'url' ? url || 'https://example.com' : sourceFileName || 'index.html'}
              </p>

              {/* شارات الخصائص المفعلة */}
              <div className="mt-5 flex flex-wrap justify-center gap-1.5 text-[10px]">
                {webView.enableSwipeRefresh && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-obsidian-800 px-2 py-0.5 text-slate-300">
                    <RefreshCw className="h-2.5 w-2.5 text-sky-400" /> سحب للتحديث
                  </span>
                )}
                {webView.fullscreen && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-obsidian-800 px-2 py-0.5 text-slate-300">
                    <Maximize2 className="h-2.5 w-2.5 text-sky-400" /> ملء الشاشة
                  </span>
                )}
                {webView.preventScreenshots && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-300">
                    <ShieldAlert className="h-2.5 w-2.5" /> منع التصوير
                  </span>
                )}
              </div>
            </div>

            {/* شريط التنقل السفلي الوهمي */}
            <div className="mt-3 flex justify-center">
              <div className="h-1 w-24 rounded-full bg-obsidian-700" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
