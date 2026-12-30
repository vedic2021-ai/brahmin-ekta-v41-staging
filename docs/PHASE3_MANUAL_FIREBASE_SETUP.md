# 🚀 BRAHMIN EKTA — Phase 3 Manual Firebase Spark Setup Guide (Option B · ₹0 Free)

> **क्यों Manual:** आपने **विकल्प B (Manual Firebase Setup)** चुना है — कोई Google Cloud/Billing कनेक्शन इस चैट में नहीं जोड़ा गया है। कोई Credit/Debit Card या Blaze Upgrade **बिल्कुल नहीं** करना है।

---

## चरण 1 — Project ID और Region की पुष्टि (बनाने से पहले जाँच लें)

| फ़ील्ड | अनुशंसित मान | नोट |
|---|---|---|
| **Project Name** | `BRAHMIN EKTA` | स्वतंत्र नाम (MJKYPPA से पूरी तरह अलग) |
| **Project ID** | `brahmin-ekta-in` | *(यदि उपलब्ध न हो तो `brahmin-ekta-india` या `brahmin-ekta-2026`)* |
| **Plan** | **Spark (No-cost / $0/month)** | Google Analytics वैकल्पिक, **Billing Account बिल्कुल न जोड़ें** |
| **Firestore Region** | **`asia-south1` (Mumbai, India)** | भारत के लिए सबसे तेज़ latency; ⚠️ *एक बार सेट होने के बाद बदला नहीं जा सकता!* |
| **Free HTTPS Staging URL** | `https://<YOUR-PROJECT-ID>.web.app` | उदाहरण: `https://brahmin-ekta-in.web.app` |

---

## चरण 2 — Firebase Console में स्वतंत्र Spark प्रोजेक्ट बनाएँ (~3 मिनट)
1. **`https://console.firebase.google.com`** खोलें → **Create a project**।
2. नाम: `BRAHMIN EKTA` · Project ID: `brahmin-ekta-in` (पुष्टि करें)।
3. **Spark Free Plan** ही रखें (कोई Upgrade/Blaze बटन न दबाएँ)।
4. **Build → Authentication → Get started → Sign-in method:**
   - ✅ **Email/Password** चालू करें (Email link OFF रखें)।
   - ❌ **Phone (SMS OTP)** **बंद ही रखें** (Blaze required!).
5. **Build → Firestore Database → Create database:**
   - **Start in production mode** चुनें।
   - Location: **`asia-south1` (Mumbai)** चुनें → Enable।
   - *(❌ Cloud Storage, Cloud Functions, App Hosting या Cloud Run को **न** खोलें — ये Blaze मांगते हैं!)*
6. **Project Settings (⚙️) → General → Your apps → Web (`</>`):**
   - App nickname: `brahmin-ekta-web` (Hosting checkbox tick कर सकते हैं)।
   - मिलने वाला **केवल Public Web Config** (`apiKey`, `authDomain`, `projectId`, `messagingSenderId`, `appId`) अपनी लोकल कॉपी के **`js/firebase-config.js`** में भरें। *(कोई Service Account JSON / Private Key कभी Frontend या ZIP में न रखें!)*

---

## चरण 3 — Rules, Indexes और Free Hosting Deploy करें (अपने कंप्यूटर से)
Sanitized Master ZIP को अपने कंप्यूटर पर Extract करें, फिर उस फ़ोल्डर में ये कमांड चलाएँ:

```bash
# 1. Firebase CLI (एक बार)
npm install -g firebase-tools

# 2. अपने उसी Google अकाउंट से लॉगिन करें
firebase login

# 3. अपना नया Spark प्रोजेक्ट चुनें
firebase use --add
# -> brahmin-ekta-in चुनें, alias: default

# 4. केवल Spark Free सेवाओं को Deploy करें (Firestore Rules + Indexes + Hosting)
firebase deploy --only firestore:rules,firestore:indexes,hosting
```

> आपको तुरंत एक लाइव **Free HTTPS Staging URL** मिलेगा: `https://<PROJECT-ID>.web.app`  
> अलग **Admin Login URL:** `https://<PROJECT-ID>.web.app/#admin`

---

## चरण 4 — पहला असली Super Admin सुरक्षित तरीके से बनाएँ (कोई Hardcoded PIN नहीं!)
1. `https://<PROJECT-ID>.web.app` खोलकर अपने असली मोबाइल नंबर व मजबूत PIN से **सामान्य पंजीकरण** करें।
2. Firebase Console → **Firestore Database → `users` collection** खोलें → अपने UID वाला डॉक्यूमेंट खोलें।
3. `adminRole` फ़ील्ड को `""` से बदलकर **`"super"`** करें और `role` को `"admin"` कर Save करें।
   *(सुरक्षा लाभ: कोई भी Client/Browser खुद को `"super"` नहीं बना सकता — `firestore.rules` इसे रोकती हैं!)*
4. अब `https://<PROJECT-ID>.web.app/#admin` खोलकर अपने असली Super Admin खाते से लॉगिन करें।

---

## चरण 5 — Staging Testing Checklist (Deploy के बाद जाँचने योग्य)
- [ ] `https://<PROJECT-ID>.web.app` खोलकर **INSTALL NOW** चमकदार बटन टैप करें → असली OS Install Prompt → **OPEN APP / INSTALLED**
- [ ] Android Chrome में Home Screen पर इंस्टॉल किया गया PWA खोलें
- [ ] WhatsApp / Facebook / Telegram पर लिंक भेजकर `1200×630` **Logo + Title + Description** Preview जाँचें
- [ ] नया यूज़र रजिस्ट्रेशन + Logout + Login + Firestore `users/{uid}` लाइव सिंक जाँचें
- [ ] Unauthorized Test: सामान्य यूज़र से `role` / `adminRole` बदलने का प्रयास (Rules इसे `PERMISSION_DENIED` से रोकेंगी)
- [ ] **`brahminekta.in` Custom Domain:** *केवल Staging QA पूरी होने और आपकी अलग लिखित अनुमति के बाद ही जोड़ें!*
