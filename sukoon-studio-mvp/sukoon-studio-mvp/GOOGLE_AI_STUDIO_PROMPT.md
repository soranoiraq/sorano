# Prompt بعد استيراد المشروع إلى Google AI Studio

راجع المشروع الحالي أولاً وشغّل typecheck قبل إجراء تغييرات. حافظ على الواجهة العربية RTL والمسارات الحالية. نفّذ المرحلة التالية تدريجياً:

1. أضف Firebase Authentication بتسجيل Google والبريد.
2. استبدل JSON storage بـ Cloud Firestore مع ownership rules.
3. استبدل التخزين المحلي للفيديوهات بـ Cloud Storage signed URLs.
4. حوّل الرندر الطويل إلى Cloud Run Job أو worker مع queue.
5. استخدم timestamps الحقيقية من Quran Foundation لمزامنة كل آية وكلمة.
6. أضف timeline editor ونسخ متعددة 9:16 و16:9 و4:5 و1:1.
7. شفر YouTube refresh tokens، ولا ترسلها للمتصفح.
8. لا تستخدم Gemini لتوليد أو تصحيح نص القرآن. استخدم النص الموثق من Quran Foundation فقط.
9. بعد كل مرحلة شغّل npm run typecheck وnpm test ولا تكسر المسارات الحالية.
