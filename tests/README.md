# 🧪 Real Firebase Emulator Security Rules Test Suite (23 Cases — VERIFIED `23/23 PASS`)

इस टेस्ट सूट को **GitHub Actions (Free Public Runner · ₹0)** पर आधिकारिक **Google Cloud Firestore Emulator (`cloud-firestore-emulator-v1.23.0.jar`) + Java 25 + Node 22** के साथ चलाकर सत्यापित किया जा चुका है:

- **Verified Run:** https://github.com/vedic2021-ai/brahmin-ekta/actions/runs/52671275466
- **Commit (`ci/firestore-emulator`):** `9b628b4e8ab0367e4f9f2343b859c0d72564fef6`
- **Result:** **`TOTAL: 23 | PASS: 23 | FAIL: 0`** (`exit code 0`)

अपने कंप्यूटर पर चलाने हेतु (ध्यान दें: Dec 2026+ में `firebase-tools` को **Java 25+** चाहिए):

```bash
# Prerequisites: Node.js 22+, Java 25+ (Temurin/OpenJDK), firebase-tools
npm install -g firebase-tools
npm install --no-save @firebase/rules-unit-testing firebase

# Run all 23 real Firestore Emulator positive & negative tests (demo- prefix = 100% offline):
firebase emulators:exec --only firestore --project demo-brahmin-ekta-rules-test "node tests/firestore-rules.test.mjs"
```

यह फ़ोल्डर (`tests/**`) `firebase.json` में `ignore` है — यह कभी Public Hosting पर प्रकाशित **नहीं** होगा।
