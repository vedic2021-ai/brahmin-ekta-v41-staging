# 📱 BRAHMIN EKTA — Android APK Build Guide & Status

**वर्तमान स्थिति:** `PENDING (ANDROID SDK BUILD TOOLS NOT INSTALLED IN THIS CLOUD VM)`  
*(APK बाइनरी अभी कंपाइल या टेस्ट नहीं हुई है — इसे Complete तभी कहा जाएगा जब `.apk` वास्तव में Build और Install-Test हो जाए।)*

## आवश्यक टूल्स (Prerequisites)
1. **JDK:** OpenJDK 17+ (`java -version`)
2. **Android SDK:** `platforms;android-34`, `build-tools;34.0.0`, `platform-tools`
3. **Gradle:** 8.2+ (Android Studio के साथ स्वतः मिलता है)
4. **विकल्प:** Node.js 20+ (यदि TWA / Bubblewrap तरीका चुनते हैं)

## तरीका 1 — Bubblewrap / TWA (सबसे तेज़ और हल्का ~1 MB APK)
*(लाइव HTTPS URL `https://brahminekta.in` चालू होने के बाद — बिना Paid Service के)*
```bash
npm install -g @bubblewrap/cli
bubblewrap init --manifest https://brahminekta.in/manifest.webmanifest
bubblewrap build
```
यह `app-release-signed.apk` बनाता है जो सीधे **Web App / PWA / एक ही Firebase Backend** को चलाता है।

## तरीका 2 — Android Studio WebView Wrapper (`android-app/`)
1. Android Studio में एक नया Empty Views Activity प्रोजेक्ट बनाएँ (`package: in.brahminekta.app`)।
2. `android-app/MainActivity.kt` और `android-app/AndroidManifest.xml` को कॉपी करें।
3. `APP_URL` को लाइव `https://brahminekta.in` से बदलें।
4. `res/mipmap-*/ic_launcher.png` में `icons/icon-192.png` / `icons/icon-512.png` रखें।
5. `FileProvider` (`res/xml/file_paths.xml`) जोड़कर `shareFile()` सक्षम करें।
6. **Build → Build Bundle(s) / APK(s) → Build APK(s)** चलाएँ और रियल Android डिवाइस पर इंस्टॉल कर के टेस्ट करें।

## 5 Native Bridge Methods (Web App में पहले से जुड़े हुए)
- `window.BEAndroid.exitApp()`
- `window.BEAndroid.openExternal(url)`
- `window.BEAndroid.saveFile(base64Data, fileName, mimeType)`
- `window.BEAndroid.share(title, text)`
- `window.BEAndroid.shareFile(base64Data, fileName, mimeType)`
