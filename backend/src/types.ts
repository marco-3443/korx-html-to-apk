export type SourceType = 'url' | 'zip' | 'html';
export type SigningMode = 'none' | 'generate' | 'upload';
export type BuildTarget = 'apk' | 'aab' | 'both';
export type JobStatus = 'queued' | 'preparing' | 'building' | 'completed' | 'failed';

export interface WebViewOptions {
  enableSwipeRefresh: boolean;
  fullscreen: boolean;
  statusBarColor: string;
  statusBarLightIcons: boolean;
  userAgent: string;
  enableCache: boolean;
  enableCamera: boolean;
  enableMicrophone: boolean;
  enableGeolocation: boolean;
  enableDownloads: boolean;
  enableFileUpload: boolean;
  allowExternalSchemes: boolean;
  preventScreenshots: boolean;
  splashEnabled: boolean;
  splashBgColor: string;
  splashText: string;
}

export interface SigningOptions {
  mode: SigningMode;
  keystorePassword?: string;
  keyAlias?: string;
  keyPassword?: string;
  commonName?: string;
  organization?: string;
  country?: string;
  validityDays?: number;
}

export interface BuildRequestPayload {
  appName: string;
  packageName: string;
  versionCode: number;
  versionName: string;
  sourceType: SourceType;
  url?: string;
  buildTarget: BuildTarget;
  webView: WebViewOptions;
  signing: SigningOptions;
}

export interface JobArtifacts {
  apkPath?: string;
  aabPath?: string;
  keystorePath?: string;
  keystorePassword?: string;
  keyAlias?: string;
  keyPassword?: string;
}

export interface BuildJob {
  id: string;
  status: JobStatus;
  createdAt: number;
  startedAt?: number;
  finishedAt?: number;
  workDir: string;
  request: BuildRequestPayload;
  logs: string[];
  artifacts: JobArtifacts;
  downloadedTargets: Set<string>;
  error?: string;
}
