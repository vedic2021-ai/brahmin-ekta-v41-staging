# 🛡️ BRAHMIN EKTA — Security Model & Production Hardening Checklist

## 1. महत्वपूर्ण स्पष्टीकरण: Client-Side PBKDF2 बनाम Backend Authentication
**केवल Client-side PBKDF2-SHA256 Hashing पूर्ण Backend Authentication Security नहीं है।**

- **Phase 2 (Local Demo Mode):** डेटा आपके ब्राउज़र की `localStorage` में रहता है। इसमें Client-side `PBKDF2-SHA256 (100,000 iterations, random salt)`, Weak PIN रोकथाम, 5-attempt lockout, और Duplicate Mobile Index वास्तविक रूप से लागू हैं ताकि स्थानीय स्तर पर Plain PIN कहीं न दिखे या सेव न हो।
- **Phase 3 (Real Cloud Backend पर सुरक्षा कैसे लागू होगी):**
  | सुरक्षा स्तर | Free (Firebase Spark — ₹0) | Stronger Custom Server |
  |---|---|---|
  | **Authentication** | Firebase Auth (Email/Password synthetic alias `m<mobile>@auth.brahminekta.local` + PBKDF2 derived secret) — **50,000 MAU Free** | Firebase Custom Tokens (`firebase-admin` SDK on Node server / Cloud Functions) — **Blaze Billing आवश्यक** (`PENDING APPROVAL`) |
  | **Authorization / Roles** | `firebase/firestore.rules` (server-enforced! Client JS बदलकर भी कोई `role`, `adminRole`, `memberNo`, या `status` नहीं बदल सकता) | वही Firestore Rules + Custom Auth Claims |
  | **Brute-Force Lockout** | Firebase Auth built-in exponential throttling + Firestore `lockedUntil` | Cloudflare Workers Free (100K req/day) या Cloud Functions (Blaze) पर पूर्ण IP+device server-side lockout |
  | **Audit Logs** | `firestore.rules` में `update: if false; delete: if false;` (Append-Only, Tamper-Evident!) | वही |
  | **Admin Impersonation** | UI एवं Firestore Rules दोनों में **पूरी तरह प्रतिबंधित** | वही |
  | **Plain PIN Storage** | कहीं नहीं — न Firestore में, न LocalStorage में, न Audit Log में | कहीं नहीं |

## 2. Live Deployment से पहले Demo Accounts बंद करने के अनिवार्य चरण
1. **`js/config.js` में बदलें:**
   ```js
   ENV: "production",
   SHOW_DEMO_HELPERS: false,
   ENABLE_DEMO_SEED: false,
   ```
2. **ZIP/Public Docs में कोई वास्तविक Super Admin Password/PIN कभी Hardcode न करें।**
3. **असली Super Admin बनाने की सुरक्षित प्रक्रिया (Phase 3 के बाद):**
   - Firebase Console → Authentication → **Add User** (अपना असली मोबाइल/ईमेल और मजबूत पासवर्ड)।
   - Firebase Console → Firestore → `users/{uid}` में `adminRole: "super"` मैन्युअल रूप से जोड़ें (कोई Client UI किसी को `super` नहीं बना सकता!)।
   - उसके बाद बाकी सभी Sub Admins को **/#admin** से `Admin Panel → उप-प्रशासक खाते` में नियुक्त करें।
4. **Live से पहले Cloudinary Free Quota Check:**
   - अपना स्वतंत्र Cloudinary Free खाता जोड़ें (25 monthly credits, कोई कार्ड नहीं)।
   - `maxMonthlyUploadMb` को रूढ़िवादी सीमा (जैसे `500 MB`) पर रखें; कोटा पूरा होने पर अपलोड स्वतः रुक जाएगा।
