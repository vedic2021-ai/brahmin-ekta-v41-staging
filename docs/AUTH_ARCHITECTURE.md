# 🔒 BRAHMIN EKTA — Authentication & Security Architecture

यह दस्तावेज़ आपके Phase 1 Approval में पूछे गए सभी **Mobile + PIN + PBKDF2-SHA256 + Firebase Auth** सुरक्षा प्रश्नों का स्पष्ट तकनीकी उत्तर देता है।

## 1. Custom Token Auth vs Synthetic Email/Password (Zero-Cost तुलना)

| पहलू | Firebase Custom Authentication (Custom Tokens) | Synthetic Email/Password Alias (हमारा Zero-Cost विकल्प) |
|---|---|---|
| **Server Requirement** | `firebase-admin` SDK वाला सुरक्षित सर्वर (Cloud Functions / Node backend) अनिवार्य | **कोई सर्वर नहीं चाहिए** — सीधे Client + Firebase Auth SDK |
| **Firebase Spark Free** | ❌ Cloud Functions के लिए **Blaze Billing अनिवार्य** | ✅ **50,000 MAU तक 100% Spark Free** (कोई कार्ड नहीं) |
| **Plain PIN Storage** | कभी नहीं | **कभी नहीं** — Client में PBKDF2-SHA256 (100,000 iterations) से derive करके ही Auth secret बनता है |
| **Brute-Force Protection** | Server-side rate limit संभव | Firebase Auth का built-in rate limit + Firestore `lockedUntil` + 5-attempt lockout |
| **SMS Cost** | शून्य | शून्य (SMS OTP बंद) |

### हमारा निष्कर्ष (Zero-Cost First):
- **Phase 3 (Spark Free, ₹0):** `mobileToAuthEmail(mobile)` (`m9XXXXXXXXX@auth.brahminekta.local`) + `deriveFirebaseAuthPassword(pin, mobile)` (PBKDF2-SHA256, 100,000 iterations)।
- **भविष्य में (जब Blaze या अपना Free Render/Cloudflare Worker सर्वर स्वीकृत हो):** Custom Token Authentication में आसानी से अपग्रेड किया जा सकता है।

## 2. PIN सुरक्षा नियम (Phase 2 में सक्रिय)
1. **कोई Plain-Text PIN नहीं:** डेटाबेस/LocalStorage में केवल `{ algo: "PBKDF2-SHA256", iterations: 100000, salt: "<16-byte random>", hash: "<256-bit hex>" }` सेव होता है।
2. **Weak PIN रोकथाम:** `0000`, `1111`, `1234`, `4321`, `123456`, समान अंक और मोबाइल नंबर से मिलते अंक अस्वीकार होते हैं।
3. **5-Attempt Lockout:** लगातार 5 गलत प्रयास पर खाता **15 मिनट के लिए लॉक** (`lockedUntil`)।
4. **Live Server-Side Lockout Note (Phase 3):** Spark Free पर बिना Cloud Functions के server-side atomic lockout को `firestore.rules` + Firebase Auth built-in exponential rate-limiting के संयोजन से लागू किया जाएगा। पूर्ण custom server-side IP/device lockout के लिए **Free Alternative:** Cloudflare Workers Free (100K req/day) या Firebase Blaze Functions (`PENDING APPROVAL`)।
5. **PIN Reset Verification & Audit Log:**
   - यूज़र `newpin` स्क्रीन से रीसेट अनुरोध भेजता है।
   - Admin सत्यापन के बाद नया अस्थायी PIN सेट करता है।
   - प्रत्येक Admin PIN Reset **Audit Log** में दर्ज होता है (Plain PIN लॉग में कभी नहीं लिखा जाता)।
   - `firestore.rules` में `auditLogs` **append-only** है (`update`/`delete` प्रतिबंधित)।
6. **No Admin Impersonation:** किसी भी Admin को किसी अन्य उपयोगकर्ता के खाते में लॉगिन/प्रवेश करने की अनुमति न UI में है न Security Rules में।
