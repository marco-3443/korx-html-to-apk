export type SourceType = 'url' | 'zip' | 'html';
export type SigningMode = 'generate' | 'upload' | 'none';
export type BuildTarget = 'apk' | 'aab' | 'both';
export type WizardStep = 'source' | 'branding' | 'features' | 'signing';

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
  keystorePassword: string;
  keyAlias: string;
  keyPassword: string;
  commonName: string;
  organization: string;
  country: string;
}

export interface JobStatusResponse {
  id: string;
  status: 'queued' | 'preparing' | 'building' | 'completed' | 'failed';
  error?: string;
  availableDownloads: {
    apk: boolean;
    aab: boolean;
    keystore: boolean;
  };
  signingInfo?: {
    keyAlias?: string;
    keystorePassword?: string;
    keyPassword?: string;
  };
}
