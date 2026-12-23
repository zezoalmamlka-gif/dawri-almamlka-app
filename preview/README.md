# مجلد المعاينة — دوري المملكة

المجلد ده بيتحط زي ما هو في الريبو تحت المسار `preview/` فيصير الرابط:
`https://zezoalmamlka-gif.github.io/dawri-almamlka-app/preview/`

كل المسارات داخل `index.html` نسبية (`./app.css`) فبتشتغل تحت `/preview/` عادي.
صور الجوايز بتُقرأ من `img/` جوه نفس المجلد.

## الملفات ومسار كل واحد

| الملف | المسار في الريبو |
| --- | --- |
| index.html | preview/index.html |
| app.css | preview/app.css |
| app.js | preview/app.js |
| app-menu.js | preview/app-menu.js |
| auth-gate.js | preview/auth-gate.js |
| stable-rank.js | preview/stable-rank.js |
| fast-app.js | preview/fast-app.js |
| sw.js | preview/sw.js |
| manifest.webmanifest | preview/manifest.webmanifest |
| logo.webp | preview/logo.webp |
| icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png | preview/ |
| font-1..13 (woff2/otf/ttf) | preview/ |
| img/icon-1.png … img/icon-18.png (أيقونات السلم) | preview/img/ |
| img/photo-1.jpg … img/photo-18.jpg (صور الجوايز الكبيرة) | preview/img/ |
| README.md | preview/README.md |

## ملاحظات
- `auth-gate.js` محمّل في `index.html` قبل `</body>` بسطر `<script src="auth-gate.js?v=6"></script>`.
- السحب للتحديث متشال من نسخة المعاينة (مش محمّل `pull-refresh.js`).
- الأيقونات مرسومة (ذهبي على دايرة داكنة) وواضحة في 44 بكسل، من غير أسماء ماركات أو أسعار.
- صور الجوايز الكبيرة (600×600) من Pexels برخصة حرة للاستخدام التجاري، وبتفتح لما اللاعب يدوس على أي مستوى في السلم.
