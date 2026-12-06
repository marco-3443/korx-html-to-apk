export type Lang = 'ar' | 'en';

export interface Translations {
  headerTitle: string;
  headerSubtitle: string;
  readyBadge: string;
  tabs: {
    source: { title: string; subtitle: string };
    branding: { title: string; subtitle: string };
    features: { title: string; subtitle: string };
    signing: { title: string; subtitle: string };
  };
  source: {
    urlTitle: string;
    urlDesc: string;
    zipTitle: string;
    zipDesc: string;
    htmlTitle: string;
    htmlDesc: string;
    urlLabel: string;
    zipPick: string;
    wasmVerified: string;
    filesCount: string;
    htmlLabel: string;
    defaultHtml: string;
  };
  branding: {
    appName: string;
    packageName: string;
    versionName: string;
    versionCode: string;
    iconTitle: string;
    iconDesc: string;
    chooseIcon: string;
    splashEnable: string;
    splashEnableHint: string;
    splashBg: string;
    splashText: string;
    defaultAppName: string;
    defaultSplashText: string;
  };
  features: {
    offlineCache: string;
    offlineCacheHint: string;
    swipeRefresh: string;
    swipeRefreshHint: string;
    fullscreen: string;
    fullscreenHint: string;
    camera: string;
    cameraHint: string;
    microphone: string;
    microphoneHint: string;
    gps: string;
    gpsHint: string;
    downloads: string;
    downloadsHint: string;
    preventScreenshots: string;
    preventScreenshotsHint: string;
    statusBarColor: string;
    userAgent: string;
    userAgentPlaceholder: string;
  };
  signing: {
    outputFormat: string;
    apkOnly: string;
    apkOnlyDesc: string;
    aabOnly: string;
    aabOnlyDesc: string;
    both: string;
    bothDesc: string;
    signingMethod: string;
    autoSign: string;
    autoSignDesc: string;
    uploadKey: string;
    uploadKeyDesc: string;
    noSign: string;
    noSignDesc: string;
    chooseKeystore: string;
    browse: string;
    keyAlias: string;
    keystorePass: string;
    keyPass: string;
    autoSignNote: string;
  };
  nav: {
    prev: string;
    next: string;
    startBuild: string;
    startingBuild: string;
  };
  errors: {
    missingZip: string;
    missingHtml: string;
    payloadTooLarge: string;
    iconTooLarge: string;
    networkErrorPrefix: string;
    networkErrorHint: string;
    buildFailed: string;
  };
  preview: {
    appScreen: string;
    splashScreen: string;
    packageInfo: string;
    rotate: string;
    zoom: string;
    externalSite: string;
    zipBundle: string;
    directHtml: string;
    swipeBadge: string;
    fullscreenBadge: string;
    noScreenshotBadge: string;
  };
  monitor: {
    pipelineTitle: string;
    stageDispatch: string;
    stageQueue: string;
    stageGradle: string;
    stageArtifacts: string;
    searching: string;
    queued: string;
    inProgress: string;
    completed: string;
    failedPrefix: string;
    viewLogs: string;
    newBuild: string;
    progress: string;
    readyDownloads: string;
    preparingDownloads: string;
  };
}

export const TRANSLATIONS: Record<Lang, Translations> = {
  ar: {
    headerTitle: 'KORX Web2APK Studio',
    headerSubtitle: 'حوّل موقعك أو ملفات HTML إلى تطبيق أندرويد APK & AAB بضغطة زر',
    readyBadge: 'جاهز للبناء الفوري',
    tabs: {
      source: { title: 'المصدر', subtitle: 'رابط / ZIP / HTML' },
      branding: { title: 'الهوية', subtitle: 'الاسم والأيقونة' },
      features: { title: 'الميزات والأذونات', subtitle: 'تحكم WebView' },
      signing: { title: 'التوقيع والتصدير', subtitle: 'APK / AAB' }
    },
    source: {
      urlTitle: 'رابط موقع (URL)',
      urlDesc: 'موقع ويب مباشر',
      zipTitle: 'رفع ملف ZIP',
      zipDesc: 'حزمة HTML/CSS/JS',
      htmlTitle: 'لصق كود HTML',
      htmlDesc: 'كتابة أو لصق مباشرة',
      urlLabel: 'رابط الموقع (URL)',
      zipPick: 'اضغط لاختيار ملف ZIP يحتوي على index.html',
      wasmVerified: 'تم التحقق بـ WASM ✓',
      filesCount: 'ملفات',
      htmlLabel: 'كود HTML المباشر',
      defaultHtml:
        '<!doctype html>\n<html lang="ar" dir="rtl">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>تطبيقي</title>\n</head>\n<body style="background:#090B10;color:#fff;font-family:sans-serif;text-align:center;padding:40px;">\n  <h1>مرحباً بك في تطبيقي!</h1>\n</body>\n</html>'
    },
    branding: {
      appName: 'اسم التطبيق',
      packageName: 'Package Name',
      versionName: 'Version Name',
      versionCode: 'Version Code',
      iconTitle: 'أيقونة التطبيق',
      iconDesc: 'سيتم توليد مقاسات mipmap تلقائياً أثناء البناء',
      chooseIcon: 'اختيار أيقونة',
      splashEnable: 'تفعيل شاشة البداية (Splash Screen)',
      splashEnableHint: 'عرض شعار واسم التطبيق عند الإقلاع',
      splashBg: 'لون الخلفية',
      splashText: 'نص شاشة البداية',
      defaultAppName: 'تطبيقي',
      defaultSplashText: 'جاري التحميل...'
    },
    features: {
      offlineCache: 'Offline Cache',
      offlineCacheHint: 'تخزين الكاش للعمل أوفلاين',
      swipeRefresh: 'السحب للتحديث',
      swipeRefreshHint: 'SwipeRefreshLayout',
      fullscreen: 'وضع ملء الشاشة',
      fullscreenHint: 'إخفاء شريط الحالة وأزرار النظام',
      camera: 'الكاميرا (Camera)',
      cameraHint: 'السماح بالوصول للكاميرا',
      microphone: 'الميكروفون',
      microphoneHint: 'السماح بتسجيل الصوت',
      gps: 'الموقع الجغرافي (GPS)',
      gpsHint: 'دعم Geolocation',
      downloads: 'تحميل الملفات',
      downloadsHint: 'استخدام مدير التنزيلات',
      preventScreenshots: 'منع سكرين شوت',
      preventScreenshotsHint: 'FLAG_SECURE لحماية المحتوى',
      statusBarColor: 'لون شريط الحالة',
      userAgent: 'User-Agent مخصص',
      userAgentPlaceholder: 'اتركه فارغاً للافتراضي'
    },
    signing: {
      outputFormat: 'صيغة التصدير',
      apkOnly: 'APK فقط',
      apkOnlyDesc: 'تثبيت مباشر',
      aabOnly: 'AAB فقط',
      aabOnlyDesc: 'Google Play',
      both: 'كلاهما',
      bothDesc: 'APK + AAB',
      signingMethod: 'التوقيع الرقمي (Keystore)',
      autoSign: 'توقيع تلقائي',
      autoSignDesc: 'توليد وحفظ المفتاح مع البناء',
      uploadKey: 'رفع مفتاح خاص',
      uploadKeyDesc: 'ملف .jks / .keystore',
      noSign: 'بدون توقيع',
      noSignDesc: 'حزمة غير موقعة',
      chooseKeystore: 'اختر ملف Keystore (.jks)',
      browse: 'تصفح',
      keyAlias: 'Key Alias',
      keystorePass: 'Keystore Password',
      keyPass: 'Key Password',
      autoSignNote: 'سيتم تضمين ملف Keystore (.jks) داخل مخرجات التحميل بعد انتهاء البناء.'
    },
    nav: {
      prev: 'السابق',
      next: 'التالي',
      startBuild: 'تشغيل البناء',
      startingBuild: 'جاري بدء البناء...'
    },
    errors: {
      missingZip: 'الرجاء اختيار ملف ZIP للموقع.',
      missingHtml: 'الرجاء لصق كود HTML.',
      payloadTooLarge: 'حجم الملف يتجاوز حد الإرسال المباشر (60KB). استخدم رابطاً مباشراً للملفات الكبيرة.',
      iconTooLarge: 'حجم الأيقونة كبير جداً، اختر أيقونة أصغر من 40KB.',
      networkErrorPrefix: 'تعذر الاتصال بالوسيط',
      networkErrorHint: 'تأكد من نشر Cloudflare Worker وتطابق CORS/CSP.',
      buildFailed: 'فشل تشغيل البناء'
    },
    preview: {
      appScreen: 'التطبيق',
      splashScreen: 'البداية',
      packageInfo: 'الحزمة',
      rotate: 'تدوير',
      zoom: 'تكبير',
      externalSite: 'موقع ويب خارجي',
      zipBundle: 'حزمة موقع (ZIP)',
      directHtml: 'كود HTML مباشر',
      swipeBadge: 'سحب للتحديث',
      fullscreenBadge: 'ملء الشاشة',
      noScreenshotBadge: 'منع التصوير'
    },
    monitor: {
      pipelineTitle: 'خط التجميع الحي (Build Pipeline)',
      stageDispatch: 'إرسال الطلب والتحقق',
      stageQueue: 'طابور GitHub Actions',
      stageGradle: 'تجميع Gradle وتوقيع الحزمة',
      stageArtifacts: 'تجهيز ملفات التحميل',
      searching: 'جاري بدء البناء على الخادم السحابي...',
      queued: 'في طابور البناء...',
      inProgress: 'جاري بناء التطبيق (APK / AAB)...',
      completed: 'تم بناء التطبيق بنجاح!',
      failedPrefix: 'فشل البناء',
      viewLogs: 'عرض سجل البناء',
      newBuild: 'بناء جديد',
      progress: 'التقدم',
      readyDownloads: 'الملفات الجاهزة للتحميل المباشر (APK / AAB / Keystore):',
      preparingDownloads: 'جاري تجهيز روابط التحميل...'
    }
  },
  en: {
    headerTitle: 'KORX Web2APK Studio',
    headerSubtitle: 'Convert your website or HTML files into Android APK & AAB in one click',
    readyBadge: 'Ready to Build',
    tabs: {
      source: { title: 'Source', subtitle: 'URL / ZIP / HTML' },
      branding: { title: 'Branding', subtitle: 'Name & Icon' },
      features: { title: 'Features & Permissions', subtitle: 'WebView Controls' },
      signing: { title: 'Signing & Export', subtitle: 'APK / AAB' }
    },
    source: {
      urlTitle: 'Website URL',
      urlDesc: 'Live web address',
      zipTitle: 'Upload ZIP Archive',
      zipDesc: 'HTML/CSS/JS bundle',
      htmlTitle: 'Paste HTML Code',
      htmlDesc: 'Write or paste directly',
      urlLabel: 'Website URL',
      zipPick: 'Click to select a ZIP file containing index.html',
      wasmVerified: 'WASM Verified ✓',
      filesCount: 'files',
      htmlLabel: 'Direct HTML Code',
      defaultHtml:
        '<!doctype html>\n<html lang="en" dir="ltr">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>My App</title>\n</head>\n<body style="background:#090B10;color:#fff;font-family:sans-serif;text-align:center;padding:40px;">\n  <h1>Welcome to My App!</h1>\n</body>\n</html>'
    },
    branding: {
      appName: 'App Name',
      packageName: 'Package Name',
      versionName: 'Version Name',
      versionCode: 'Version Code',
      iconTitle: 'App Icon',
      iconDesc: 'All mipmap densities will be generated automatically',
      chooseIcon: 'Choose Icon',
      splashEnable: 'Enable Splash Screen',
      splashEnableHint: 'Display app icon and title on startup',
      splashBg: 'Background Color',
      splashText: 'Splash Screen Text',
      defaultAppName: 'My App',
      defaultSplashText: 'Loading...'
    },
    features: {
      offlineCache: 'Offline Cache',
      offlineCacheHint: 'Cache pages for offline access',
      swipeRefresh: 'Swipe to Refresh',
      swipeRefreshHint: 'SwipeRefreshLayout pull-to-refresh',
      fullscreen: 'Fullscreen Mode',
      fullscreenHint: 'Hide status bar and system navigation',
      camera: 'Camera',
      cameraHint: 'Allow camera permission requests',
      microphone: 'Microphone',
      microphoneHint: 'Allow audio recording',
      gps: 'Location (GPS)',
      gpsHint: 'Enable WebView Geolocation API',
      downloads: 'File Downloads',
      downloadsHint: 'Use Android DownloadManager',
      preventScreenshots: 'Prevent Screenshots',
      preventScreenshotsHint: 'FLAG_SECURE content protection',
      statusBarColor: 'Status Bar Color',
      userAgent: 'Custom User-Agent',
      userAgentPlaceholder: 'Leave blank for default'
    },
    signing: {
      outputFormat: 'Output Format',
      apkOnly: 'APK Only',
      apkOnlyDesc: 'Direct install',
      aabOnly: 'AAB Only',
      aabOnlyDesc: 'Google Play',
      both: 'Both',
      bothDesc: 'APK + AAB',
      signingMethod: 'App Signing (Keystore)',
      autoSign: 'Auto-Generate Key',
      autoSignDesc: 'Create & bundle new Keystore',
      uploadKey: 'Upload Keystore',
      uploadKeyDesc: 'Existing .jks / .keystore',
      noSign: 'Unsigned',
      noSignDesc: 'No signing key',
      chooseKeystore: 'Select Keystore file (.jks)',
      browse: 'Browse',
      keyAlias: 'Key Alias',
      keystorePass: 'Keystore Password',
      keyPass: 'Key Password',
      autoSignNote: 'Your generated Keystore (.jks) will be included in the build download.'
    },
    nav: {
      prev: 'Previous',
      next: 'Next',
      startBuild: 'Start Build',
      startingBuild: 'Starting Build...'
    },
    errors: {
      missingZip: 'Please select a ZIP file for your website.',
      missingHtml: 'Please paste your HTML code.',
      payloadTooLarge: 'File exceeds the 60KB direct dispatch limit. Use a URL for larger bundles.',
      iconTooLarge: 'Icon is too large; please choose an icon smaller than 40KB.',
      networkErrorPrefix: 'Failed to reach worker',
      networkErrorHint: 'Ensure Cloudflare Worker is deployed and CORS/CSP match.',
      buildFailed: 'Build dispatch failed'
    },
    preview: {
      appScreen: 'App UI',
      splashScreen: 'Splash',
      packageInfo: 'Manifest',
      rotate: 'Rotate',
      zoom: 'Zoom',
      externalSite: 'External Website',
      zipBundle: 'ZIP Web Bundle',
      directHtml: 'Direct HTML Code',
      swipeBadge: 'Pull to Refresh',
      fullscreenBadge: 'Fullscreen',
      noScreenshotBadge: 'No Screenshots'
    },
    monitor: {
      pipelineTitle: 'Live Build Pipeline',
      stageDispatch: 'Dispatch & WASM Verify',
      stageQueue: 'GitHub Actions Queue',
      stageGradle: 'Gradle Release & Signing',
      stageArtifacts: 'Artifacts Ready',
      searching: 'Starting build on cloud runner...',
      queued: 'Queued in build pipeline...',
      inProgress: 'Building Android app (APK / AAB)...',
      completed: 'Build completed successfully!',
      failedPrefix: 'Build failed',
      viewLogs: 'View Build Logs',
      newBuild: 'New Build',
      progress: 'Progress',
      readyDownloads: 'Ready for direct download (APK / AAB / Keystore):',
      preparingDownloads: 'Preparing download links...'
    }
  }
};
