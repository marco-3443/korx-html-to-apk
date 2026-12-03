import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';
import sharp from 'sharp';
import { generateKeystore } from './keystore';
import { BuildJob } from './types';

const MIPMAP_DENSITIES: Array<{ folder: string; size: number }> = [
  { folder: 'mipmap-mdpi', size: 48 },
  { folder: 'mipmap-hdpi', size: 72 },
  { folder: 'mipmap-xhdpi', size: 96 },
  { folder: 'mipmap-xxhdpi', size: 144 },
  { folder: 'mipmap-xxxhdpi', size: 192 }
];

export interface UploadedBuildFiles {
  sourceFilePath?: string;
  sourceOriginalName?: string;
  iconPath?: string;
  keystorePath?: string;
}

export function resolveTemplateDir(): string {
  if (process.env.ANDROID_TEMPLATE_DIR && fs.existsSync(process.env.ANDROID_TEMPLATE_DIR)) {
    return path.resolve(process.env.ANDROID_TEMPLATE_DIR);
  }
  const nested = path.resolve(__dirname, '../../android-template');
  if (fs.existsSync(path.join(nested, 'app', 'build.gradle.kts'))) {
    return nested;
  }
  const root = path.resolve(__dirname, '../..');
  if (fs.existsSync(path.join(root, 'app', 'build.gradle.kts'))) {
    return root;
  }
  throw new Error('لم يتم العثور على مجلد android-template أو ملفات مشروع Android.');
}

function copyTemplateSafe(srcDir: string, destDir: string): void {
  const skipNames = new Set(['backend', 'tmp', '.git', 'node_modules', '.gradle', 'build']);
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (skipNames.has(entry.name)) continue;
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyTemplateSafe(srcPath, dstPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function safeExtractZip(zipPath: string, wwwDir: string): string {
  fs.rmSync(wwwDir, { recursive: true, force: true });
  fs.mkdirSync(wwwDir, { recursive: true });

  const zip = new AdmZip(zipPath);
  const resolvedRoot = path.resolve(wwwDir);

  for (const entry of zip.getEntries()) {
    const targetPath = path.resolve(resolvedRoot, entry.entryName);
    if (!targetPath.startsWith(resolvedRoot + path.sep) && targetPath !== resolvedRoot) {
      throw new Error(`مسار غير آمن داخل ملف ZIP: ${entry.entryName}`);
    }
    if (entry.isDirectory) {
      fs.mkdirSync(targetPath, { recursive: true });
    } else {
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, entry.getData());
    }
  }

  // If index.html is inside a single top-level folder, use it automatically
  if (fs.existsSync(path.join(wwwDir, 'index.html'))) {
    return 'www/index.html';
  }
  const topEntries = fs.readdirSync(wwwDir, { withFileTypes: true });
  const subDirs = topEntries.filter((e) => e.isDirectory());
  if (subDirs.length === 1 && fs.existsSync(path.join(wwwDir, subDirs[0].name, 'index.html'))) {
    return `www/${subDirs[0].name}/index.html`;
  }
  return 'www/index.html';
}

async function generateMipmapIcons(iconPath: string, resDir: string): Promise<void> {
  for (const { folder, size } of MIPMAP_DENSITIES) {
    const outDir = path.join(resDir, folder);
    fs.mkdirSync(outDir, { recursive: true });

    const buffer = await sharp(iconPath)
      .resize(size, size, { fit: 'cover' })
      .png()
      .toBuffer();

    fs.writeFileSync(path.join(outDir, 'ic_launcher.png'), buffer);
    fs.writeFileSync(path.join(outDir, 'ic_launcher_round.png'), buffer);
  }
}

function updateAndroidManifest(
  manifestPath: string,
  hasCustomIcon: boolean,
  allowExternalSchemes: boolean
): void {
  if (!fs.existsSync(manifestPath)) return;
  let xml = fs.readFileSync(manifestPath, 'utf8');

  if (hasCustomIcon) {
    xml = xml.replace(
      /android:icon="[^"]*"/,
      'android:icon="@mipmap/ic_launcher"\n        android:roundIcon="@mipmap/ic_launcher_round"'
    );
  }

  if (allowExternalSchemes && !xml.includes('<queries>')) {
    xml = xml.replace(
      '<application',
      `    <queries>\n        <intent><action android:name="android.intent.action.VIEW" /><data android:scheme="https" /></intent>\n        <intent><action android:name="android.intent.action.DIAL" /></intent>\n        <intent><action android:name="android.intent.action.SENDTO" /></intent>\n    </queries>\n\n    <application`
    );
  }

  fs.writeFileSync(manifestPath, xml, 'utf8');
}

function runCommandStreamed(
  cmd: string,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
  onLog: (line: string) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      env,
      shell: process.platform === 'win32',
      windowsHide: true
    });

    const emitLines = (chunk: Buffer, prefix = '') => {
      const lines = chunk.toString('utf8').split(/\r?\n/);
      for (const line of lines) {
        if (line.trim().length > 0) {
          onLog(prefix ? `${prefix}${line}` : line);
        }
      }
    };

    child.stdout.on('data', (d: Buffer) => emitLines(d));
    child.stderr.on('data', (d: Buffer) => emitLines(d, '[STDERR] '));
    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`فشل أمر البناء برمز خروج: ${code}`));
    });
  });
}

function findFirstFileWithExt(dir: string, ext: string): string | undefined {
  if (!fs.existsSync(dir)) return undefined;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findFirstFileWithExt(full, ext);
      if (found) return found;
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(ext)) {
      return full;
    }
  }
  return undefined;
}

export async function runAndroidBuildJob(
  job: BuildJob,
  files: UploadedBuildFiles,
  onLog: (line: string) => void
): Promise<void> {
  const templateDir = resolveTemplateDir();
  const projectDir = path.join(job.workDir, 'project');
  const appDir = path.join(projectDir, 'app');
  const mainDir = path.join(appDir, 'src', 'main');
  const assetsDir = path.join(mainDir, 'assets');
  const wwwDir = path.join(assetsDir, 'www');
  const resDir = path.join(mainDir, 'res');

  onLog(`[1/5] نسخ قالب Android إلى مجلد العمل: ${job.id}`);
  copyTemplateSafe(templateDir, projectDir);

  let localEntry = 'www/index.html';
  if (job.request.sourceType === 'zip') {
    if (!files.sourceFilePath) {
      throw new Error('لم يتم رفع ملف ZIP.');
    }
    onLog('[2/5] فك ضغط ملفات الموقع (ZIP) إلى assets/www...');
    localEntry = safeExtractZip(files.sourceFilePath, wwwDir);
  } else if (job.request.sourceType === 'html') {
    if (!files.sourceFilePath) {
      throw new Error('لم يتم رفع ملف HTML.');
    }
    onLog('[2/5] نسخ ملف HTML إلى assets/www/index.html...');
    fs.mkdirSync(wwwDir, { recursive: true });
    fs.copyFileSync(files.sourceFilePath, path.join(wwwDir, 'index.html'));
  } else {
    onLog(`[2/5] ضبط التطبيق لتحميل الرابط الخارجي: ${job.request.url}`);
  }

  let hasCustomIcon = false;
  if (files.iconPath && fs.existsSync(files.iconPath)) {
    onLog('[3/5] توليد أيقونات التطبيق بجميع مقاسات mipmap...');
    await generateMipmapIcons(files.iconPath, resDir);
    hasCustomIcon = true;
  } else {
    onLog('[3/5] استخدام الأيقونة الافتراضية (لم يتم رفع أيقونة مخصصة).');
  }

  onLog('[4/5] تحديث app_config.json و AndroidManifest.xml...');
  const appConfigJson = {
    appName: job.request.appName,
    sourceMode: job.request.sourceType === 'url' ? 'url' : 'local',
    url: job.request.url || '',
    localEntry,
    ...job.request.webView
  };
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.writeFileSync(
    path.join(assetsDir, 'app-config.json'),
    JSON.stringify(appConfigJson, null, 2),
    'utf8'
  );

  updateAndroidManifest(
    path.join(mainDir, 'AndroidManifest.xml'),
    hasCustomIcon,
    job.request.webView.allowExternalSchemes
  );

  const gradleEnv: NodeJS.ProcessEnv = {
    ...process.env,
    APP_ID: job.request.packageName,
    APP_NAME: job.request.appName,
    APP_VERSION_CODE: String(job.request.versionCode),
    APP_VERSION_NAME: job.request.versionName,
    APP_URL: job.request.sourceType === 'url' ? (job.request.url || '') : ''
  };

  if (job.request.signing.mode === 'generate') {
    const ksPath = path.join(job.workDir, 'keystore', 'release.jks');
    const ksPass = job.request.signing.keystorePassword || 'KorxStore@2026';
    const alias = job.request.signing.keyAlias || 'korx_key';
    const keyPass = job.request.signing.keyPassword || ksPass;

    onLog('[4.5/5] توليد ملف Keystore جديد عبر keytool...');
    await generateKeystore({
      outputPath: ksPath,
      keystorePassword: ksPass,
      keyAlias: alias,
      keyPassword: keyPass,
      commonName: job.request.signing.commonName || job.request.appName,
      organization: job.request.signing.organization,
      country: job.request.signing.country,
      validityDays: job.request.signing.validityDays
    });

    job.artifacts.keystorePath = ksPath;
    job.artifacts.keystorePassword = ksPass;
    job.artifacts.keyAlias = alias;
    job.artifacts.keyPassword = keyPass;

    gradleEnv.KEYSTORE_PATH = ksPath;
    gradleEnv.KEYSTORE_PASSWORD = ksPass;
    gradleEnv.KEY_ALIAS = alias;
    gradleEnv.KEY_PASSWORD = keyPass;
  } else if (job.request.signing.mode === 'upload' && files.keystorePath) {
    gradleEnv.KEYSTORE_PATH = files.keystorePath;
    gradleEnv.KEYSTORE_PASSWORD = job.request.signing.keystorePassword || '';
    gradleEnv.KEY_ALIAS = job.request.signing.keyAlias || '';
    gradleEnv.KEY_PASSWORD = job.request.signing.keyPassword || '';
  }

  const tasks: string[] = [];
  if (job.request.buildTarget === 'apk' || job.request.buildTarget === 'both') {
    tasks.push('assembleRelease');
  }
  if (job.request.buildTarget === 'aab' || job.request.buildTarget === 'both') {
    tasks.push('bundleRelease');
  }

  const gradlewWin = path.join(projectDir, 'gradlew.bat');
  const gradlewUnix = path.join(projectDir, 'gradlew');
  const gradleCmd =
    process.platform === 'win32' && fs.existsSync(gradlewWin)
      ? gradlewWin
      : process.platform !== 'win32' && fs.existsSync(gradlewUnix)
      ? gradlewUnix
      : process.env.GRADLE_BIN || 'gradle';

  onLog(`[5/5] تشغيل Gradle (${tasks.join(', ')})...`);
  await runCommandStreamed(gradleCmd, [...tasks, '--no-daemon'], projectDir, gradleEnv, onLog);

  const outputsDir = path.join(appDir, 'build', 'outputs');
  if (job.request.buildTarget === 'apk' || job.request.buildTarget === 'both') {
    job.artifacts.apkPath = findFirstFileWithExt(path.join(outputsDir, 'apk', 'release'), '.apk');
  }
  if (job.request.buildTarget === 'aab' || job.request.buildTarget === 'both') {
    job.artifacts.aabPath = findFirstFileWithExt(path.join(outputsDir, 'bundle', 'release'), '.aab');
  }

  onLog('تم اكتمال البناء بنجاح!');
}
