export type SourceMode = 'url' | 'zip' | 'html_code';
export type SigningMode = 'generate' | 'base64' | 'none';
export type BuildTarget = 'apk' | 'aab' | 'both';
export type WizardTab = 'source' | 'branding' | 'features' | 'signing';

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

export interface GitHubConfig {
  token: string;
  owner: string;
  repo: string;
  branch: string;
}

export interface GitHubArtifact {
  id: number;
  name: string;
  size_in_bytes: number;
  archive_download_url: string;
}
