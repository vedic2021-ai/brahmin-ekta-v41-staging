# BRAHMIN EKTA v4.0.0 — Migration, Backup, Restore & Custom Domain Guide

> **Strict Zero-Cost Policy:** Firebase Spark Free + GitHub Pages Free ONLY. कोई Blaze upgrade, billing, credit card, Cloud Functions, Cloud Storage या paid API आवश्यक नहीं है।

---

## 1. JSON Backup Export & Safe Restore (Admin Panel → Backup)

### Export (डाउनलोड)
1. `/#admin` खोलें → **Super Admin** के रूप में लॉगिन करें।
2. **बैकअप एवं डेटा एक्सपोर्ट** मॉड्यूल खोलें।
3. **पूर्ण JSON बैकअप डाउनलोड** (`brahmin-ekta-backup.json`) या **सदस्य सूची CSV डाउनलोड** (`brahmin-ekta-members.csv`) क्लिक करें।
4. इसमें कोई Plain-Text PIN या Password कभी नहीं होता (केवल `PBKDF2-SHA256` salted hash)।

### Restore / Import (पुनर्स्थापना)
1. **JSON बैकअप Restore / Import** फ़ॉर्म में केवल अधिकृत `BRAHMIN EKTA` JSON फ़ाइल चुनें।
2. **सुरक्षा जाँच:** यदि फ़ाइल में किसी `plainPin`, `password`, `secret`, या user के अंदर `pin` फ़ील्ड पाया जाए, तो सिस्टम Restore तुरंत ब्लॉक कर देगा।
3. **Local Mode:** संपूर्ण डेटाबेस restore होता है।
4. **Cloud Mode (Firebase Spark):** केवल Public Content (`banners`, `designations`, `customLocations`, `posts`, `notifications`, `settings`) restore होता है — Firebase Auth खाते और Super Admin रोल पूरी तरह सुरक्षित रहते हैं।

---

## 2. Local → Firebase Spark Cloud Migration (एक-क्लिक)

1. पहले अपने Google Account से स्वतंत्र **Firebase Spark Free** प्रोजेक्ट बनाएँ (`brahmin-ekta-in`, Region: `asia-south1`, **कोई Billing/Card नहीं**)।
2. `docs/PHASE3_MANUAL_FIREBASE_SETUP.md` के अनुसार 23 Emulator Security Tests पास करें:
   ```bash
   firebase emulators:exec --only firestore "node tests/firestore-rules.test.mjs"
   ```
3. Firebase Console में `Authentication → Email/Password` और `Firestore Production Mode` सक्षम करें।
4. `js/firebase-config.js` में केवल 5 **PUBLIC** Web SDK फ़ील्ड भरें (`apiKey`, `authDomain`, `projectId`, `messagingSenderId`, `appId`) — कोई Service Account JSON कभी न जोड़ें।
5. वेबसाइट पर **सामान्य रूप से Register** करें, फिर **Firebase Console → Firestore → `users/{uid}`** में जाकर manually सेट करें:
   - `role`: `"admin"`
   - `adminRole`: `"super"`
   > *सुरक्षा नियम:* `v4.0.0` में वेब फ़ॉर्म से Super Admin बनाना Cloud Mode में **HARD-BLOCKED** है।
6. अब `/#admin` → **बैकअप एवं माइग्रेशन** → **`Local → Firestore Cloud माइग्रेट करें`** बटन क्लिक करें।
   - यह `designations`, `banners`, `posts` + `posts/{postId}/comments` (subcollection), `notifications`, `customLocations`, और `settings/public` सुरक्षित रूप से Firestore में लिखता है और `auditLogs` में रिकॉर्ड करता है।
   - PIN hashes कभी Firestore में कॉपी नहीं होते।

---

## 3. Git Rollback (`v3.0.0-backup`)

वर्तमान v3.0.0 GitHub पर सुरक्षित टैग `v3.0.0-backup` के रूप में संरक्षित है:

```bash
git fetch --tags
git checkout v3.0.0-backup   # केवल जाँच हेतु
# या किसी गंभीर समस्या पर v3.0.0 से नया branch बनाएँ
git checkout -b rollback-v3 v3.0.0-backup
```

---

## 4. Custom Domain (`brahminekta.in`) DNS & HTTPS Setup (भविष्य के लिए)

> अभी **कोई डोमेन खरीदा या कनेक्ट नहीं** किया गया है। जब आप लिखित अनुमति देकर डोमेन खरीदें, तब ये DNS रिकॉर्ड जोड़ें:

### GitHub Pages के लिए
- **Apex (`@`) A Records:**
  - `185.199.108.153`
  - `185.199.109.153`
  - `185.199.110.153`
  - `185.199.111.153`
- **`www` CNAME Record:** `vedic2021-ai.github.io`
- GitHub Repo → **Settings → Pages → Custom domain:** `brahminekta.in` डालकर **Enforce HTTPS** चालू करें।
- इसके बाद `js/config.js` में `OFFICIAL_DOMAIN` और `index.html` में `og:url` / `og:image` को `https://brahminekta.in` पर अपडेट करें।

### Firebase Hosting (वैकल्पिक फ्री HTTPS Staging/Prod)
- Firebase Console → **Hosting → Add custom domain** → बताए गए TXT/A रिकॉर्ड जोड़ें (Free SSL स्वतः जारी होता है)।

---

## 5. Paid-Only Features (स्पष्ट स्थिति — NOT ACTIVATED)

| फ़ीचर | स्थिति | निःशुल्क विकल्प |
|---|---|---|
| Firebase SMS OTP | `PAID SERVICE REQUIRED – NOT ACTIVATED` | Synthetic Email/Password + PBKDF2-SHA256 |
| Admin द्वारा अन्य User का Firebase Auth पासवर्ड रीसेट | `PAID SERVICE REQUIRED – NOT ACTIVATED` (Blaze Cloud Functions / Admin SDK) | `pinRequests` क्यू + Firebase Console / वास्तविक ईमेल रिकवरी |
| Firebase Cloud Storage (Feb 2026+) | `PAID SERVICE REQUIRED – NOT ACTIVATED` | Client-side WebP compression + अपना Cloudinary Free (25 credits/mo) |
| Server-side IP/Device Brute-Force Lockout | `PAID SERVICE REQUIRED – NOT ACTIVATED` | Firebase Auth built-in rate limits + Local 5-attempt UX lock |
