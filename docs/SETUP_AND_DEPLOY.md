# 🚩 BRAHMIN EKTA — Zero-Cost Setup, Deployment & Android APK Guide

## 1. Local Run (अभी तुरंत चलाने के लिए)
```bash
cd /home/antigravity/brahmin-ekta
python3 -m http.server 8080
```
ब्राउज़र में खोलें: `http://localhost:8080`

### डेमो टेस्टिंग खाते (केवल लोकल मोड के लिए)
- **Super Admin (सभी अधिकार + Admin Panel):** `<REDACTED>` / PIN `<REDACTED>`
- **Approved Leader (Officer ID + Appointment Letter + Create Post):** `<REDACTED>` / PIN `<REDACTED>`
- **Verified Member (Member QR ID Card):** `<REDACTED>` / PIN `<REDACTED>`
- **Public User (Join Free Membership टेस्ट):** `<REDACTED>` / PIN `<REDACTED>`

## 2. Live Zero-Cost HTTPS Hosting (अनुमति के बाद — Phase 3/4)
### विकल्प A: Firebase Hosting Spark (₹0)
- `https://console.firebase.google.com` पर **नया स्वतंत्र Spark प्रोजेक्ट** बनाएँ (Billing जोड़ने की आवश्यकता नहीं)।
- **Authentication** → Email/Password चालू करें (SMS OTP बंद रखें)।
- **Firestore Database** → Production Mode में बनाएँ और `firebase/firestore.rules` लागू करें।
- **Hosting**: `firebase/` कॉन्फ़िग उपयोग करके `firebase deploy --only hosting,firestore:rules` चलाएँ।
- लिमिट: **10 GB Storage · ~360 MB/day Transfer · 50K Reads/day · 20K Writes/day**।

### विकल्प B: Cloudflare Pages (₹0 Backup)
- अगर दैनिक ट्रैफिक Firebase Hosting के 360 MB/day से बढ़े तो यही स्टैटिक फ़ोल्डर Cloudflare Pages पर अपलोड करें (Free HTTPS + generous bandwidth)।

## 3. Cloudinary Free Image Hosting (वैकल्पिक, Zero-Cost Guard)
- अपना स्वतंत्र Cloudinary Free खाता बनाएँ (25 credits/महीना, बिना कार्ड)।
- Admin Panel → **App Settings → Cloudinary Free Plan नियंत्रण** में अपना `Cloud Name`, `Unsigned Upload Preset`, और `Monthly Upload Guard (MB)` भरें।
- कोटा पूरा होने पर अपलोड स्वतः रुक जाएगा — कोई Paid Upgrade नहीं होगा।

## 4. Android APK Packaging (Phase 4 — Pending Android SDK)
इस वातावरण में अभी `Android SDK` / `Gradle` build tools इंस्टॉल नहीं हैं। Phase 4 के लिए दो Free विकल्प उपलब्ध हैं:
1. **TWA (Trusted Web Activity) / Bubblewrap** (सबसे आसान, ~1 MB APK, Play Store compatible): लाइव HTTPS लिंक बनते ही `npx @bubblewrap/cli init --manifest https://<your-url>/manifest.webmanifest` चलाकर signed APK बनाएँ।
2. **Android Studio WebView Project**: `android-app/MainActivity.kt` और `AndroidManifest.xml` को किसी भी Android Studio इंस्टॉलेशन में जोड़कर APK बिल्ड करें।
