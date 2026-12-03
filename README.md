# قالب Android لتحويل HTML/URL إلى APK و AAB

مشروع Android حديث بلغة **Kotlin** و **Gradle (KTS)** يعتمد على `WebView` متكامل ويقرأ إعداداته برمجياً قبل البناء.

## 1. تعديل الإعدادات قبل البناء
يمكن تعديل الإعدادات من ملف [`app/src/main/assets/app_config.json`](app/src/main/assets/app_config.json):
- `sourceMode`: `"local"` لتحميل `assets/www/index.html`، أو `"url"` لتحميل `url`.
- `enableSwipeRefresh`, `fullscreen`, `statusBarColor`, `statusBarLightIcons`, `userAgent`.
- `enableCache`, `enableCamera`, `enableMicrophone`, `enableGeolocation`, `enableDownloads`, `enableFileUpload`, `allowExternalSchemes`.

كما يمكن تمرير متغيرات البيئة لـ Gradle لتغيير الهوية والإصدار والرابط:
- `APP_ID`, `APP_NAME`, `APP_VERSION_CODE`, `APP_VERSION_NAME`, `APP_URL`

## 2. التوقيع الرقمي الديناميكي عبر متغيرات البيئة
اضبط المتغيرات التالية قبل بناء `Release`:
- `KEYSTORE_PATH`: مسار ملف `.jks` أو `.keystore`
- `KEYSTORE_PASSWORD`: كلمة مرور ملف التوقيع
- `KEY_ALIAS`: الاسم المستعار للمفتاح
- `KEY_PASSWORD`: كلمة مرور المفتاح

## 3. أوامر البناء
- **APK:** `gradle assembleRelease` (أو `./gradlew assembleRelease`)
- **AAB:** `gradle bundleRelease` (أو `./gradlew bundleRelease`)
