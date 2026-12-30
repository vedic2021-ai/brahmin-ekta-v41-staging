# 📍 BRAHMIN EKTA — All India Location Data Report & Notes

## 1. वर्तमान कवरेज (`js/data/india-locations.js`)
- **कुल राज्य (States):** `28`
- **कुल केंद्र शासित प्रदेश (Union Territories):** `8`
- **कुल राज्य/UT:** `36`
- **कुल जिले (Districts) शामिल:** `712` (Static ES module — **0 Firestore reads**!)
- **Cascade संरचना:** `State / UT` → `District` → `Tehsil / Block` → `Panchayat / Municipality / City`
- **Reset व्यवहार:** `State` बदलने पर `District`, `Tehsil/Block`, `Panchayat/Local Area` और ब्लॉक सुझाव सूची स्वतः **reset** हो जाती है। `District` बदलने पर `Tehsil/Block` व `Local Area` **reset** हो जाते हैं।

## 2. डेटा स्रोत और सीमाएँ (ईमानदार स्थिति)
| स्तर | वर्तमान स्थिति | स्रोत / विस्तार योजना |
|---|---|---|
| **28 States + 8 UTs** | ✅ पूर्ण | भारत के आधिकारिक राज्य व केंद्र शासित प्रदेश |
| **Districts (712)** | ✅ प्रमुख जिले शामिल | भारत के राज्यवार जिलों की क्यूरेटेड सूची *(नए नवगठित जिलों को Admin Panel → "संगठन संरचना व क्षेत्र" से जोड़ा जा सकता है; पूर्ण आधिकारिक LGD सिंक अभी Pending है)* |
| **Tehsil / Block Autocomplete** | ⚠️ आंशिक (`UP`, `BR`, `MP`, `RJ`, `MH` के चुनिंदा जिलों हेतु नमूना सूची) | शेष जिलों में उपयोगकर्ता स्वयं Block/Tehsil नाम टाइप कर सकते हैं या Admin जोड़ सकते हैं। **पूर्ण LGD Block/GP Import: `PENDING`** |
| **Panchayat / Municipality / City** | ⚠️ Free-text input | **पूर्ण LGD Panchayat/Ward Dataset Import: `PENDING`** (ऑफिसियल `lgdirectory.gov.in` CSV से Phase 3 में Static JSON Chunks बनाकर जोड़ना संभव है — शून्य Firestore read खर्च!) |

> **Zero-Cost लाभ:** Static JSON chunks को Firebase Hosting / Cloudflare Pages CDN पर रखने से लाखों लोकेशन लुकअप पर भी **0 Firestore Reads** खर्च होते हैं।
