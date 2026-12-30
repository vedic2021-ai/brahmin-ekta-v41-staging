# 🚩 BRAHMIN EKTA (ब्राह्मण एकता) — v4.0.0 Dual-Mode Platform

अखिल भारतीय ब्राह्मण समाज डिजिटल प्लेटफॉर्म — **Responsive Website + Installable PWA + Complete Admin Console (28 Modules) + Dual-Mode Firebase Spark Free Backend**।

## 🔗 Live Links (Zero-Cost GitHub Pages HTTPS)
- **Main Website:** https://vedic2021-ai.github.io/brahmin-ekta/
- **Admin Console:** https://vedic2021-ai.github.io/brahmin-ekta/#admin
- **Planned Custom Domain (Not Purchased Yet):** `https://brahminekta.in`
- **Safe v3.0.0 Backup Tag:** `v3.0.0-backup`

## 🆕 v4.0.0 Highlights
- **Dual-Mode Backend (`js/services/firebase-adapter.js` + `js/services/store.js`):**
  - `js/firebase-config.js` खाली रहने पर **Honest Standalone Local Mode** (कोई झूठा Cloud Sync दावा नहीं)।
  - `js/firebase-config.js` में आपका अपना Firebase Spark Free Web Config भरते ही **Real Firebase Auth + Firestore `onSnapshot` Cross-Device Sync** (`asia-south1`, persistentLocalCache) स्वतः सक्रिय।
- **Hard-Blocked Frontend Admin Elevation:** Cloud Mode में वेब फ़ॉर्म से `setupFirstSuperAdmin()` **HARD-BLOCKED** है; प्रथम Super Admin केवल Firebase Console से सेट किया जाता है।
- **Subcollection Comments (`posts/{postId}/comments/{commentId}`):** `firebase/firestore.rules` के साथ 100% संरेखित — कोई नियम ढीला किए बिना सुरक्षित सदस्य टिप्पणियाँ।
- **Complete Admin CRUD Upgrades:**
  - `banners` और `designations` पर **Inline Edit / Save / Delete / ON-OFF**।
  - `users` पर **State Filter + Search**, `posts` पर **Status/Kind Filter + Search**।
  - `backup` मॉड्यूल में **JSON Restore / Import** (plain PIN/password block), **One-Click Local → Cloud Migration**, और **Live Spark Free Quota Meter (80% warning)**।
- **Live Online / Offline Banner:** नेटवर्क बदलते ही वास्तविक स्थिति और सिंक चेतावनी।

## 📂 Documentation
- [`docs/PHASE3_MANUAL_FIREBASE_SETUP.md`](docs/PHASE3_MANUAL_FIREBASE_SETUP.md) — नया स्वतंत्र Firebase Spark Free प्रोजेक्ट सेटअप (कोई कार्ड/Blaze नहीं)
- [`docs/MIGRATION_AND_RESTORE.md`](docs/MIGRATION_AND_RESTORE.md) — Backup Export, JSON Restore, Local→Cloud Migration, `v3.0.0-backup` Rollback & `brahminekta.in` DNS/HTTPS
- [`docs/AUTH_ARCHITECTURE.md`](docs/AUTH_ARCHITECTURE.md) — Authentication & Security Architecture
- [`docs/SECURITY_AND_PRODUCTION.md`](docs/SECURITY_AND_PRODUCTION.md) — Production Security & Zero-Cost Policy
- [`docs/LOCATION_DATA_NOTES.md`](docs/LOCATION_DATA_NOTES.md) — All India 28 States + 8 UTs + 712 Districts
- [`docs/ANDROID_APK_GUIDE.md`](docs/ANDROID_APK_GUIDE.md) — Android WebView APK Wrapper Guide

## 🛡️ Strict Zero-Cost & Isolation Policy
- Zero hardcoded demo or admin credentials in this repo or Master ZIP.
- Zero reuse of MJKYPPA data, keys, Firebase project, or Cloudinary.
- No Blaze upgrade, billing, credit card, Cloud Functions, Cloud Storage, or SMS OTP activated.
