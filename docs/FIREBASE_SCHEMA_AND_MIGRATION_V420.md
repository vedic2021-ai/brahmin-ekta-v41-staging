# BRAHMIN EKTA `v4.2.0` — Firebase Spark Free Schema, Setup & Zero-Data-Loss Migration Guide

> **Zero-Cost Guarantee:** केवल Firebase **Spark Free Plan** (`asia-south1`). **कोई Billing, Card, Blaze Upgrade, SMS OTP, Cloud Functions या Cloud Storage आवश्यक नहीं है।**

---

## 1. Central Configuration & Future Firebase Project Swap Architecture

पूरे प्रोजेक्ट में कोई Firebase Project ID या API Key Hardcode नहीं है:
- **एकमात्र कॉन्फ़िग फ़ाइल:** [`js/firebase-config.js`](../js/firebase-config.js) (`apiKey`, `authDomain`, `projectId`, `messagingSenderId`, `appId`)
- **Database & Auth Adapter Layer:** [`js/services/firebase-adapter.js`](../js/services/firebase-adapter.js) — UI स्क्रीनें सीधे Firebase को कॉल नहीं करतीं; सभी कॉल [`js/services/store.js`](../js/services/store.js) के माध्यम से जाती हैं।
- **Schema Version:** `APP_CONFIG.SCHEMA_VERSION = 2` (`js/config.js`)

---

## 2. सभी 12 साझा मॉड्यूल्स का Firestore Collection Map

| # | मॉड्यूल | Firestore Collection / Doc | Read Access | Write Access |
|---|---|---|---|---|
| 1 | Members & Profiles | `users/{uid}` | Owner + Admin | Owner (limited fields) / Admin |
| 2 | User & Admin Listings | `listings/{id}` | Public (approved+published) + Author + Admin | Signed-in User (`pending` only) / Admin / Signed-in (`likes`/`comments` only) |
| 3 | Officers / पदाधिकारी | `leaderApps/{id}` | Public (`approved`) + Owner + Admin | Owner (`pending`) / Admin |
| 4 | Main Office Listing | `settings/mainOffice` | Public | Admin |
| 5 | Organization Profile | `settings/orgProfile` | Public | Admin |
| 6 | Polls / Voting | `polls/{id}` | Public (`published`) + Admin | Admin / Signed-in User (`options`/`voters` vote only) |
| 7 | Announcements | `announcements/{id}` | Public (`active`) + Admin | Admin |
| 8 | Appointment Letters | `appointmentLetters/{id}` | Owner + Admin | Admin |
| 9 | Gallery | `gallery/{id}` | Public (`active`) + Admin | Admin |
| 10 | Categories | `categories/{id}` | Public | Admin |
| 11 | Committees | `committees/{id}` | Public (`active`) + Admin | Admin |
| 12 | Public Settings | `settings/public` | Public | Super Admin |
| — | Posts & Comments | `posts/{id}` + `comments/{id}` | Public (`published`) + Author + Admin | Approved Officer / Admin / Signed-in (`likes`/`reports`/comment) |
| — | QR Public Verification | `publicVerification/{code}` | Public (`get` only, no PII) | Admin |
| — | Mobile Duplicate Guard | `memberIndex/{mobileHash}` | Owner + Admin | Signed-in (`create` only) |
| — | State-wise ID Counters | `stateMemberSeq/{code}` | Admin | Admin |
| — | Audit / Login Logs | `auditLogs/{id}`, `loginLog/{id}` | Admin | Append-only (`update`/`delete`: `false`) |

---

## 3. Authentication Architecture (Option A — `email_verified == true`)

`firebase/firestore.rules` में `isAdmin()` के लिए **`request.auth.token.email_verified == true`** अनिवार्य है:
- **Real Email + Strong Password** (`fbRegisterWithEmail`, `fbSignInWithEmail`, `fbSendPasswordReset`, `fbResendEmailVerification`, `fbCheckEmailVerified`)
- **Google Sign-In** (`fbSignInWithGoogle`) — स्वतः verified email प्रदान करता है
- **Zero Synthetic `.local` Dependency:** लाइव Firebase प्रोजेक्ट पर Real Email या Google Sign-In ही उपयोग करें।

---

## 4. 2-Minute Manual Setup Checklist (`brahminekta.support@gmail.com`)

1. खोलें: **https://console.firebase.google.com** → **Create project** → नाम: **`BRAHMIN EKTA`** → **Spark Free Plan** *(Billing/Card/Blaze बिल्कुल नहीं)*।
2. **Firestore Database → Create database → Production mode → Location: `asia-south1` (Mumbai)**।
3. **Authentication → Sign-in method → Email/Password** और **Google** को **Enable** करें *(SMS OTP बंद रखें)*।
4. **Firestore Database → Rules** टैब में [`firebase/firestore.rules`](../firebase/firestore.rules) की पूरी सामग्री पेस्ट करके **Publish** दबाएँ।
5. **Project Settings → Your apps → Web (`</>`)** रजिस्टर करें और केवल ये **5 Public Web Config फ़ील्ड** `js/firebase-config.js` के लिए उपलब्ध कराएँ:
   `apiKey`, `authDomain`, `projectId`, `messagingSenderId`, `appId`।
6. पहले **Super Admin** को सुरक्षित रूप से सेट करने के लिए: उस ईमेल से लॉगिन व Email Verify करने के बाद Firestore में `users/{uid}` पर `adminRole: "super"` और `status: "active"` सेट करें *(फ्रंटएंड से कोई भी स्वयं को Super Admin नहीं बना सकता)*।

---

## 5. भविष्य में Firebase Project बदलने (Migration) की शून्य-डेटा-हानि प्रक्रिया

1. **Backup Export:** Admin Control Center → Backup/Export से पूरा JSON एक्सपोर्ट लें (`memberNo`, `officerNo`, `stateMemberSeq`, `listings`, `leaderApps`, `appointmentLetters`, `polls`, `posts`, `settings`, `orgProfile`, `mainOffice` सुरक्षित रहते हैं)।
2. **नया Firebase प्रोजेक्ट बनाएँ** (`Spark Free`, `asia-south1`), वही `firebase/firestore.rules` और `firebase/firestore.indexes.json` लागू करें।
3. **केवल [`js/firebase-config.js`](../js/firebase-config.js) अपडेट करें** (पूरे कोडबेस में कहीं और बदलाव नहीं करना पड़ेगा)।
4. **One-Click Cloud Restore / Migration:** Super Admin डैशबोर्ड से `fbMigrateLocalToCloud()` चलाएँ — यह सभी 12 मॉड्यूल्स और सभी `BE-<STATE>-XXXX` व पुराने `BE-IND-XXXX` IDs को बिना डुप्लीकेट या ओवरराइट किए नए Firestore में लोड करता है।
5. **सत्यापन:** `memberNo`, `appointmentLetters` QR कोड, User Pending → Admin Approval फ्लो, और सभी 2–3 मोबाइल पर cross-device visibility दोबारा सत्यापित करें।
