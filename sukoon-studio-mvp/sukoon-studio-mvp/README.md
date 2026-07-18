# سُكون ستوديو — MVP

تطبيق Full-Stack لإنشاء فيديوهات تلاوة قرآنية أونلاين، مع مكتبة قرّاء وسور من Quran Foundation، رندر MP4 باستخدام FFmpeg، وربط YouTube OAuth ورفع الفيديو مباشرة.

## ما يعمل في هذه النسخة

- واجهة عربية RTL متجاوبة.
- جلب السور والقرّاء والآيات والصوت من Quran Foundation عبر الخادم.
- وضع تجريبي محدود عندما لا توجد مفاتيح API.
- 4 قوالب بصرية و4 مقاسات: 9:16، 16:9، 4:5، 1:1.
- حفظ المشاريع محلياً بصيغة JSON.
- رندر MP4 باستخدام FFmpeg وASS subtitles للنص العربي.
- تنزيل الفيديو.
- ربط قناة YouTube بـ OAuth 2.0.
- رفع الفيديو إلى يوتيوب كـ Private/Unlisted/Public من API.
- Dockerfile وتهيئة Cloud Run.

> التخزين بصيغة JSON مناسب للتجربة المحلية فقط. قبل إطلاق خدمة متعددة المستخدمين، استبدله بـ Firestore أو PostgreSQL، وشفر refresh tokens في Secret Manager/KMS.

## 1) التشغيل المحلي

### المتطلبات

- Node.js 20 أو أحدث.
- FFmpeg وFFprobe.
- Git.

```bash
cp .env.example .env
npm install
npm run render:doctor
npm run dev
```

افتح:

- الواجهة: `http://localhost:5173`
- الخادم: `http://localhost:8080`

## 2) تفعيل مكتبة القرآن والتلاوات

اطلب Content API credentials من Quran Foundation، ثم ضع في `.env`:

```env
QF_CLIENT_ID=...
QF_CLIENT_SECRET=...
QF_ENV=prelive
```

لبيئة الإنتاج غيّر:

```env
QF_ENV=production
```

المفاتيح تبقى في الخادم ولا تُرسل للمتصفح.

## 3) ربط يوتيوب

في Google Cloud Console:

1. أنشئ مشروع Google Cloud.
2. فعّل **YouTube Data API v3**.
3. افتح OAuth consent screen وأكمل البيانات.
4. أنشئ OAuth Client من نوع **Web application**.
5. أضف Redirect URI المحلي:

```text
http://localhost:8080/api/youtube/callback
```

6. ضع القيم في `.env`:

```env
GOOGLE_OAUTH_CLIENT_ID=...
GOOGLE_OAUTH_CLIENT_SECRET=...
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:8080/api/youtube/callback
```

أعد تشغيل التطبيق، ثم اضغط **ربط يوتيوب**.

## 4) رفع المشروع إلى GitHub

من داخل مجلد المشروع:

```bash
git init
git add .
git commit -m "Initial Sukoon Studio MVP"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/sukoon-studio.git
git push -u origin main
```

لا ترفع ملف `.env`. هو موجود داخل `.gitignore`.

## 5) فتحه في Google AI Studio

1. افتح Google AI Studio.
2. ادخل إلى **Build mode** واختر Web app.
3. اضغط زر **+ Add files** بجانب مربع التعليمات.
4. اختر **Import from GitHub**.
5. اربط حساب GitHub، ثم اختر المستودع والفرع `main`.
6. بعد الاستيراد اطلب من AI Studio مثلاً:

```text
Review this existing full-stack React and Node.js project. Preserve all current working API routes and Arabic RTL design. Add Firebase Authentication and migrate the JSON project store to Cloud Firestore. Do not expose Quran Foundation or YouTube OAuth secrets in browser code.
```

7. أضف الأسرار في إعدادات Secrets داخل AI Studio أو Cloud Run، ولا تكتبها داخل الكود.

## 6) البناء والتشغيل كنسخة Production

```bash
npm run typecheck
npm test
npm run build
npm start
```

ثم افتح `http://localhost:8080`.

## 7) النشر على Cloud Run

ثبت Google Cloud CLI ثم:

```bash
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com youtube.googleapis.com
gcloud run deploy sukoon-studio --source . --region me-central1 --allow-unauthenticated
```

بعد ظهور رابط Cloud Run:

1. غيّر `APP_BASE_URL` إلى رابط الخدمة.
2. غيّر `GOOGLE_OAUTH_REDIRECT_URI` إلى:

```text
https://YOUR_CLOUD_RUN_URL/api/youtube/callback
```

3. أضف نفس الرابط إلى OAuth Client في Google Cloud Console.
4. اضبط المتغيرات والأسرار في Cloud Run، ويفضل عبر Secret Manager.

مثال متغيرات غير حساسة:

```bash
gcloud run services update sukoon-studio \
  --region me-central1 \
  --set-env-vars APP_BASE_URL=https://YOUR_URL,QF_ENV=production
```

## ملاحظات مهمة

- الرندر الحالي يقيس مدة كل ملف آية باستخدام `ffprobe` ويزامن ظهور الآية مع مدة المقطع. المرحلة التالية يمكن أن تضيف word-level timestamps لإضاءة الكلمات لحظياً.
- Cloud Run filesystem مؤقت. استخدم Cloud Storage للملفات النهائية وFirestore للمشاريع في الإنتاج.
- رفع YouTube في المشروع الحالي يستخدم Google Node client. يوتيوب يدعم resumable uploads، ويجب تحسين تتبع progress والاستئناف قبل الاستخدام التجاري واسع النطاق.
- بعض مشاريع YouTube API غير المدققة قد تُقيّد الفيديوهات المرفوعة إلى Private حتى اكتمال متطلبات Google.
