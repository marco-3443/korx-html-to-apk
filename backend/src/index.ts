import cors from 'cors';
import express, { Request, Response } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { UploadedBuildFiles } from './androidBuilder';
import { generateKeystore } from './keystore';
import { BuildQueueManager } from './queue';
import { BuildJob, BuildRequestPayload, SigningOptions, WebViewOptions } from './types';

const PORT = Number(process.env.PORT) || 4000;
const WORK_ROOT = process.env.WORK_ROOT
  ? path.resolve(process.env.WORK_ROOT)
  : path.join(os.tmpdir(), 'korx-web2apk-jobs');
const CLEANUP_DELAY_MS = Number(process.env.CLEANUP_AFTER_DOWNLOAD_MS) || 5000;

fs.mkdirSync(WORK_ROOT, { recursive: true });

const app = express();
app.use(cors());
app.use(express.json());

const queue = new BuildQueueManager();

const upload = multer({
  dest: path.join(WORK_ROOT, '_uploads'),
  limits: {
    fileSize: 150 * 1024 * 1024 // 150 MB max
  }
});

function parseJsonField<T>(raw: unknown, fallback: T): T {
  if (typeof raw === 'object' && raw !== null) return raw as T;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function isValidPackageName(pkg: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(pkg);
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'korx-web2apk-backend' });
});

// توليد ملف Keystore جديد وإرساله للمستخدم مباشرة
app.post('/api/keystore/generate', async (req: Request, res: Response) => {
  const tempDir = path.join(WORK_ROOT, `ks_${uuidv4()}`);
  const ksPath = path.join(tempDir, 'release.jks');
  try {
    const {
      keystorePassword,
      keyAlias = 'korx_key',
      keyPassword,
      commonName,
      organization,
      country,
      validityDays
    } = req.body || {};

    if (!keystorePassword || String(keystorePassword).length < 6) {
      res.status(400).json({ error: 'كلمة مرور Keystore يجب أن تكون 6 أحرف على الأقل.' });
      return;
    }

    await generateKeystore({
      outputPath: ksPath,
      keystorePassword: String(keystorePassword),
      keyAlias: String(keyAlias),
      keyPassword: String(keyPassword || keystorePassword),
      commonName,
      organization,
      country,
      validityDays: validityDays ? Number(validityDays) : undefined
    });

    res.download(ksPath, `${keyAlias}.jks`, () => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });
  } catch (err) {
    fs.rmSync(tempDir, { recursive: true, force: true });
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: `فشل توليد Keystore: ${msg}` });
  }
});

// استقبال طلب بناء جديد
app.post(
  '/api/builds',
  upload.fields([
    { name: 'sourceFile', maxCount: 1 },
    { name: 'icon', maxCount: 1 },
    { name: 'keystore', maxCount: 1 }
  ]),
  (req: Request, res: Response) => {
    const jobId = uuidv4();
    const workDir = path.join(WORK_ROOT, jobId);
    const uploadsDir = path.join(workDir, 'uploads');
    fs.mkdirSync(uploadsDir, { recursive: true });

    const uploaded = (req.files || {}) as Record<string, Express.Multer.File[]>;
    const moveUpload = (field: string): { path: string; originalName: string } | undefined => {
      const f = uploaded[field]?.[0];
      if (!f) return undefined;
      const dst = path.join(uploadsDir, `${field}_${path.basename(f.originalname)}`);
      fs.renameSync(f.path, dst);
      return { path: dst, originalName: f.originalname };
    };

    try {
      const appName = String(req.body.appName || '').trim();
      const packageName = String(req.body.packageName || '').trim();
      const sourceType = String(req.body.sourceType || 'url') as BuildRequestPayload['sourceType'];
      const buildTarget = String(req.body.buildTarget || 'apk') as BuildRequestPayload['buildTarget'];
      const url = req.body.url ? String(req.body.url).trim() : '';
      const versionCode = Number(req.body.versionCode) || 1;
      const versionName = String(req.body.versionName || '1.0.0').trim();

      if (!appName) {
        throw new Error('اسم التطبيق مطلوب.');
      }
      if (!isValidPackageName(packageName)) {
        throw new Error('صيغة Package Name غير صالحة (مثال: com.example.myapp).');
      }
      if (sourceType === 'url' && !/^https?:\/\//i.test(url)) {
        throw new Error('الرجاء إدخال رابط يبدأ بـ http:// أو https://');
      }

      const defaultWebView: WebViewOptions = {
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
      };

      const webView = {
        ...defaultWebView,
        ...parseJsonField<Partial<WebViewOptions>>(req.body.webViewOptions, {})
      };

      const signing = parseJsonField<SigningOptions>(req.body.signingOptions, {
        mode: 'none'
      });

      const sourceInfo = moveUpload('sourceFile');
      const iconInfo = moveUpload('icon');
      const keystoreInfo = moveUpload('keystore');

      const buildFiles: UploadedBuildFiles = {
        sourceFilePath: sourceInfo?.path,
        sourceOriginalName: sourceInfo?.originalName,
        iconPath: iconInfo?.path,
        keystorePath: keystoreInfo?.path
      };

      const job: BuildJob = {
        id: jobId,
        status: 'queued',
        createdAt: Date.now(),
        workDir,
        request: {
          appName,
          packageName,
          versionCode,
          versionName,
          sourceType,
          url,
          buildTarget,
          webView,
          signing
        },
        logs: [],
        artifacts: {},
        downloadedTargets: new Set()
      };

      queue.enqueue(job, buildFiles);
      res.status(202).json({
        jobId: job.id,
        status: job.status,
        logsUrl: `/api/jobs/${job.id}/logs`
      });
    } catch (err) {
      fs.rmSync(workDir, { recursive: true, force: true });
      const msg = err instanceof Error ? err.message : String(err);
      res.status(400).json({ error: msg });
    }
  }
);

// حالة الطلب
app.get('/api/jobs/:id', (req: Request, res: Response) => {
  const job = queue.getJob(String(req.params.id));
  if (!job) {
    res.status(404).json({ error: 'الطلب غير موجود' });
    return;
  }
  res.json({
    id: job.id,
    status: job.status,
    createdAt: job.createdAt,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
    error: job.error,
    availableDownloads: {
      apk: Boolean(job.artifacts.apkPath && fs.existsSync(job.artifacts.apkPath)),
      aab: Boolean(job.artifacts.aabPath && fs.existsSync(job.artifacts.aabPath)),
      keystore: Boolean(job.artifacts.keystorePath && fs.existsSync(job.artifacts.keystorePath))
    },
    signingInfo: job.artifacts.keystorePath
      ? {
          keyAlias: job.artifacts.keyAlias,
          keystorePassword: job.artifacts.keystorePassword,
          keyPassword: job.artifacts.keyPassword
        }
      : undefined
  });
});

// بث سجل البناء لحظياً عبر SSE
app.get('/api/jobs/:id/logs', (req: Request, res: Response) => {
  const jobId = String(req.params.id);
  const job = queue.getJob(jobId);
  const emitter = queue.getEmitter(jobId);
  if (!job || !emitter) {
    res.status(404).json({ error: 'الطلب غير موجود' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const sendEvent = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  sendEvent('status', { status: job.status });
  for (const line of job.logs) {
    sendEvent('log', { line });
  }

  if (job.status === 'completed' || job.status === 'failed') {
    sendEvent('done', { status: job.status, error: job.error });
    res.end();
    return;
  }

  const onLog = (line: string) => sendEvent('log', { line });
  const onStatus = (status: string) => sendEvent('status', { status });
  const onDone = (payload: unknown) => {
    sendEvent('done', payload);
    cleanupListeners();
    res.end();
  };

  const cleanupListeners = () => {
    emitter.off('log', onLog);
    emitter.off('status', onStatus);
    emitter.off('done', onDone);
  };

  emitter.on('log', onLog);
  emitter.on('status', onStatus);
  emitter.on('done', onDone);

  req.on('close', cleanupListeners);
});

// تحميل المخرجات (APK / AAB / Keystore) وتنظيف الملفات المؤقتة بعد التحميل
app.get('/api/jobs/:id/download/:target', (req: Request, res: Response) => {
  const job = queue.getJob(String(req.params.id));
  if (!job) {
    res.status(404).json({ error: 'الطلب غير موجود' });
    return;
  }

  const target = String(req.params.target) as 'apk' | 'aab' | 'keystore';
  const fileMap: Record<string, { filePath?: string; downloadName: string }> = {
    apk: { filePath: job.artifacts.apkPath, downloadName: `${job.request.packageName}-release.apk` },
    aab: { filePath: job.artifacts.aabPath, downloadName: `${job.request.packageName}-release.aab` },
    keystore: { filePath: job.artifacts.keystorePath, downloadName: `${job.request.packageName}-release.jks` }
  };

  const selected = fileMap[target];
  if (!selected?.filePath || !fs.existsSync(selected.filePath)) {
    res.status(404).json({ error: 'الملف المطلوب غير متوفر.' });
    return;
  }

  res.download(selected.filePath, selected.downloadName, (err) => {
    if (!err) {
      job.downloadedTargets.add(target);
      const expectedTargets: string[] = [];
      if (job.artifacts.apkPath) expectedTargets.push('apk');
      if (job.artifacts.aabPath) expectedTargets.push('aab');
      const allBuildOutputsDownloaded = expectedTargets.every((t) => job.downloadedTargets.has(t));
      if (allBuildOutputsDownloaded) {
        setTimeout(() => queue.cleanupJobDir(job.id), CLEANUP_DELAY_MS).unref();
      }
    }
  });
});

app.listen(PORT, () => {
  console.log(`KORX Web2APK Backend running on http://localhost:${PORT}`);
});
