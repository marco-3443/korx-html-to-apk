import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FileArchive,
  FileCode2,
  Globe,
  Maximize2,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Smartphone,
  ZoomIn
} from 'lucide-react';
import { Translations } from '../translations';
import { BuildTarget, SigningMode, SourceMode, WebViewOptions } from '../types';

interface PhonePreviewProps {
  appName: string;
  packageName: string;
  versionName: string;
  buildTarget: BuildTarget;
  signingMode: SigningMode;
  sourceMode: SourceMode;
  url: string;
  sourceFileName?: string;
  iconPreviewUrl?: string;
  webView: WebViewOptions;
  t: Translations;
  isRtl: boolean;
}

type StageView = 'webview' | 'splash' | 'manifest';

export function PhonePreview({
  appName,
  packageName,
  versionName,
  buildTarget,
  signingMode,
  sourceMode,
  url,
  sourceFileName,
  iconPreviewUrl,
  webView,
  t,
  isRtl
}: PhonePreviewProps) {
  const [view, setView] = useState<StageView>('webview');
  const [landscape, setLandscape] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  const statusTextColor = webView.statusBarLightIcons ? 'text-zinc-950' : 'text-zinc-100';
  const activePerms = [
    webView.enableCache && 'CACHE',
    webView.enableCamera && 'CAMERA',
    webView.enableMicrophone && 'MIC',
    webView.enableGeolocation && 'GPS',
    webView.enableDownloads && 'DOWNLOAD',
    webView.preventScreenshots && 'FLAG_SECURE'
  ].filter(Boolean) as string[];

  return (
    <div className="flex flex-col items-center">
      {/* شريط تحكم المسرح */}
      <div className="mb-5 flex w-full items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#09090B] p-0.5 text-[11px]">
          {(
            [
              { id: 'webview', label: t.preview.appScreen },
              { id: 'splash', label: t.preview.splashScreen },
              { id: 'manifest', label: t.preview.packageInfo }
            ] as Array<{ id: StageView; label: string }>
          ).map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`relative rounded-md px-2.5 py-1 font-medium transition-colors ${
                  active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="device-view-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-md bg-white/[0.1] ring-1 ring-white/[0.12]"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => setLandscape((v) => !v)}
            title={t.preview.rotate}
            className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
              landscape
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                : 'border-white/[0.08] bg-[#09090B] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <RotateCw className="h-3 w-3" />
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => setZoomed((v) => !v)}
            title={t.preview.zoom}
            className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
              zoomed
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                : 'border-white/[0.08] bg-[#09090B] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ZoomIn className="h-3 w-3" />
          </motion.button>
        </div>
      </div>

      {/* منصة الهاتف المعدنية */}
      <motion.div
        animate={{
          width: landscape ? 340 : 264,
          height: landscape ? 240 : 520,
          scale: zoomed ? 1.06 : 1
        }}
        transition={{ type: 'spring', stiffness: 280, damping: 28 }}
        className="relative flex flex-col overflow-hidden rounded-[34px] border border-white/[0.16] bg-[#09090B] p-[5px] shadow-[0_24px_80px_rgba(0,0,0,0.85)] ring-1 ring-inset ring-white/[0.06]"
      >
        {/* أزرار جانبية معدنية */}
        <div className="pointer-events-none absolute -right-[2px] top-24 h-10 w-[2px] rounded-r bg-zinc-600" />
        <div className="pointer-events-none absolute -right-[2px] top-38 h-14 w-[2px] rounded-r bg-zinc-600" />

        <div className="relative flex flex-1 flex-col overflow-hidden rounded-[29px] border border-white/[0.06] bg-[#0D0D11]">
          {/* الكاميرا الأمامية */}
          <div className="pointer-events-none absolute left-1/2 top-2 z-30 h-3 w-3 -translate-x-1/2 rounded-full bg-black ring-1 ring-white/10" />

          {/* شريط الحالة */}
          <AnimatePresence initial={false}>
            {!webView.fullscreen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 28, opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className={`z-20 flex shrink-0 items-center justify-between px-5 pt-1 font-mono text-[9px] font-semibold ${statusTextColor}`}
                style={{ backgroundColor: webView.statusBarColor || '#0F172A' }}
                dir="ltr"
              >
                <span>09:41</span>
                <div className="flex items-center gap-1.5">
                  <span>5G</span>
                  <span>100%</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* محتوى الشاشة */}
          <AnimatePresence mode="wait">
            {view === 'splash' ? (
              <motion.div
                key="splash"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.18 }}
                className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center"
                style={{ backgroundColor: webView.splashBgColor || '#09090B' }}
              >
                {iconPreviewUrl ? (
                  <img
                    src={iconPreviewUrl}
                    alt="App Icon"
                    className="h-16 w-16 rounded-2xl object-cover ring-1 ring-white/15"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-sky-400">
                    <Smartphone className="h-8 w-8" />
                  </div>
                )}
                <div>
                  <p className="text-sm font-semibold text-white">{appName || t.branding.defaultAppName}</p>
                  <p className="mt-1 text-[11px] text-zinc-400">
                    {webView.splashEnabled ? webView.splashText || t.branding.defaultSplashText : 'Splash Disabled'}
                  </p>
                </div>
              </motion.div>
            ) : view === 'manifest' ? (
              <motion.div
                key="manifest"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                dir="ltr"
                className="flex flex-1 flex-col justify-between bg-[#09090B] p-4 font-mono text-[10px] text-zinc-300"
              >
                <div className="space-y-2.5 pt-3">
                  <div className="text-[9px] uppercase tracking-wider text-zinc-500">AndroidManifest.xml</div>
                  <div className="rounded-lg border border-white/[0.08] bg-[#0D0D11] p-2.5 space-y-1.5">
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500">package</span>
                      <span className="truncate text-sky-400">{packageName || 'com.example.app'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500">version</span>
                      <span className="text-zinc-200">{versionName || '1.0.0'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500">target</span>
                      <span className="uppercase text-emerald-400">{buildTarget}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500">signing</span>
                      <span className="text-amber-300">{signingMode}</span>
                    </div>
                  </div>
                  <div className="text-[9px] uppercase tracking-wider text-zinc-500">Permissions</div>
                  <div className="flex flex-wrap gap-1">
                    {activePerms.map((p) => (
                      <span
                        key={p}
                        className="rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-[9px] text-zinc-300"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mx-auto h-1 w-20 rounded-full bg-white/15" />
              </motion.div>
            ) : (
              <motion.div
                key="webview"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="flex flex-1 flex-col bg-[#0D0D11] p-3.5"
              >
                <div className="mb-3 flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-[#121218] p-2.5">
                  {iconPreviewUrl ? (
                    <img src={iconPreviewUrl} alt="Icon" className="h-8 w-8 rounded-lg object-cover" />
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-sky-400">
                      {sourceMode === 'url' ? (
                        <Globe className="h-4 w-4" />
                      ) : sourceMode === 'zip' ? (
                        <FileArchive className="h-4 w-4" />
                      ) : (
                        <FileCode2 className="h-4 w-4" />
                      )}
                    </div>
                  )}
                  <div className={`min-w-0 flex-1 ${isRtl ? 'text-right' : 'text-left'}`}>
                    <p className="truncate text-xs font-semibold text-zinc-100">
                      {appName || t.branding.defaultAppName}
                    </p>
                    <p className="truncate font-mono text-[10px] text-zinc-400" dir="ltr">
                      {packageName || 'com.example.app'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.1] bg-[#09090B]/80 p-3 text-center">
                  <div className="mb-2.5 rounded-lg border border-white/[0.08] bg-white/[0.03] p-2.5 text-sky-400">
                    {sourceMode === 'url' ? (
                      <Globe className="h-5 w-5" />
                    ) : sourceMode === 'zip' ? (
                      <FileArchive className="h-5 w-5" />
                    ) : (
                      <FileCode2 className="h-5 w-5" />
                    )}
                  </div>
                  <p className="text-xs font-medium text-zinc-200">
                    {sourceMode === 'url'
                      ? t.preview.externalSite
                      : sourceMode === 'zip'
                      ? t.preview.zipBundle
                      : t.preview.directHtml}
                  </p>
                  <p className="mt-1 max-w-full truncate font-mono text-[10px] text-sky-400" dir="ltr">
                    {sourceMode === 'url' ? url || 'https://example.com' : sourceFileName || 'index.html'}
                  </p>

                  <div className="mt-4 flex flex-wrap justify-center gap-1 text-[9px]">
                    {webView.enableSwipeRefresh && (
                      <span className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-zinc-300">
                        <RefreshCw className="h-2.5 w-2.5 text-sky-400" /> {t.preview.swipeBadge}
                      </span>
                    )}
                    {webView.fullscreen && (
                      <span className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-zinc-300">
                        <Maximize2 className="h-2.5 w-2.5 text-sky-400" /> {t.preview.fullscreenBadge}
                      </span>
                    )}
                    {webView.preventScreenshots && (
                      <span className="inline-flex items-center gap-1 rounded border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-amber-300">
                        <ShieldAlert className="h-2.5 w-2.5" /> {t.preview.noScreenshotBadge}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex justify-center">
                  <div className="h-1 w-20 rounded-full bg-white/15" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
