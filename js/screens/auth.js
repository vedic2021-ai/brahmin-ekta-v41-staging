/* ============================================================================
   BRAHMIN EKTA v4.1.0 — Auth Screens
   User Panel: ZERO Admin links/buttons visible! Dynamic Logo · Back Buttons
   Supports Real Email/Password + Google Sign-In + Forgot Password + Verification
   when Firebase Spark is connected; clean Standalone mode when local.
   ============================================================================ */

import { APP_CONFIG } from "../config.js";
import { esc, formatLockRemaining } from "../utils/crypto.js";
import { icon } from "../components/icons.js";
import { locationPickerHtml, backBar, brandLogoUrl } from "../components/ui.js";
import { getDb, currentUser, hasSuperAdmin, isCloudMode, canAccessAdmin } from "../services/store.js";

function pwdFieldHtml({ id, name, label, placeholder = "••••", minlength = "", maxlength = "", inputmode = "", pattern = "", extraStyle = "" }) {
  return `
    <div class="be-field">
      <label for="${esc(id)}">${label}</label>
      <div class="be-pwd-wrap">
        <input id="${esc(id)}" name="${esc(name)}" type="password" ${inputmode ? `inputmode="${esc(inputmode)}"` : ""} ${minlength ? `minlength="${esc(minlength)}"` : ""} ${maxlength ? `maxlength="${esc(maxlength)}"` : ""} ${pattern ? `pattern="${esc(pattern)}"` : ""} placeholder="${esc(placeholder)}" required ${extraStyle ? `style="${extraStyle}"` : ""} />
        <button type="button" class="be-pwd-eye" data-act="toggle-pwd" data-target="${esc(id)}" aria-label="PIN या पासवर्ड दिखाएँ / छिपाएँ" title="दिखाएँ / छिपाएँ">👁️</button>
      </div>
    </div>
  `;
}

export function renderSplash() {
  const s = getDb().settings;
  const logo = brandLogoUrl();
  return `
    <section class="be-splash-screen" data-screen="splash">
      <img src="${esc(logo)}" alt="${esc(s.appName)} लोगो" />
      <h1>${esc(s.appName)}</h1>
      <p class="be-sub">${esc(s.appNameEn)} · अखिल भारतीय ब्राह्मण समाज डिजिटल प्लेटफॉर्म</p>
      <p class="be-chip be-chip--gold">${esc(s.tagline)}</p>
      <div class="be-stack-sm" style="width:100%;max-width:300px;margin-top:8px">
        <button type="button" class="be-btn be-btn--gold be-btn--full" data-act="nav" data-screen="login">
          ${icon("sparkles", 18)} शुरू करें / लॉगिन / पंजीकरण
        </button>
        <button type="button" class="be-btn be-btn--full" style="background:rgba(255,255,255,.16);color:#fff;border-color:rgba(255,255,255,.4)" data-act="nav" data-screen="verify">
          ${icon("qr", 18)} ID कार्ड / नियुक्ति पत्र सत्यापित करें
        </button>
      </div>
      <p style="font-size:11.5px;opacity:.82;margin-top:12px">28 राज्य · 8 केंद्र शासित प्रदेश · 100% निःशुल्क सदस्यता</p>
    </section>
  `;
}

export function renderLogin(params = {}) {
  const s = getDb().settings;
  const logo = brandLogoUrl();
  const cloud = isCloudMode();
  const regDoneMobile = (() => {
    try { return sessionStorage.getItem("be_reg_success_v1") || ""; } catch (_) { return ""; }
  })();
  const prefillMobile = params.mobile || regDoneMobile || "";
  const showRegSuccess = Boolean(params.regSuccess || regDoneMobile);
  const showAlt = params.tab === "email";
  return `
    <div class="be-stack-sm" data-screen="login">
      ${backBar("splash", "मुख्य स्वागत पृष्ठ")}
      <section class="be-auth-card" style="margin:0 12px">
        <div class="be-auth-hero">
          <img src="${esc(logo)}" alt="${esc(s.appName)}" />
          <h1>${esc(s.appName)} लॉगिन</h1>
          <p>${esc(s.tagline)}</p>
        </div>
        <div class="be-auth-body">
          ${
            showRegSuccess
              ? `<div class="be-alert be-alert--success" data-reg-success-banner="true" role="status">
                  <b>✅ पंजीकरण सफल!</b>
                  <span>आपका पंजीकरण सफलतापूर्वक पूरा हो गया है। अब अपने WhatsApp नंबर और PIN से लॉगिन करें।</span>
                </div>`
              : ""
          }

          <form class="be-stack-sm" data-form="user-pin-login">
            <div class="be-field">
              <label for="login-wa">1. अपना WhatsApp नंबर दर्ज करें *</label>
              <div class="be-phone-prefix">
                <span>+91</span>
                <input id="login-wa" name="mobile" type="tel" inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}" value="${esc(prefillMobile)}" placeholder="10 अंकों का WhatsApp नंबर" required autocomplete="tel-national" />
              </div>
            </div>
            ${pwdFieldHtml({ id: "login-wa-pin", name: "pin", label: "2. अपना 4 अंकों का PIN दर्ज करें *", placeholder: "••••", minlength: "4", maxlength: "6", inputmode: "numeric", pattern: "[0-9]{4,6}", extraStyle: "letter-spacing:0.32em;font-size:20px;font-weight:800;text-align:center" })}
            <button type="submit" class="be-btn be-btn--primary be-btn--full" style="font-size:15px">${icon("lock", 17)} LOGIN</button>
          </form>

          <button type="button" class="be-btn be-btn--sm be-btn--full" data-act="nav" data-screen="newpin" data-mobile="${esc(prefillMobile)}" style="border-style:dashed;color:#6B141E;font-weight:700">🔑 Forgot PIN? अपना PIN भूल गए?</button>

          <button type="button" class="be-reg-highlight-box" data-act="nav" data-screen="register" data-testid="new-reg-highlight">
            <span class="be-reg-highlight-box__icon">🚩</span>
            <span class="be-reg-highlight-box__text">
              <strong>नए यूजर हैं? यहाँ नया पंजीकरण करें।</strong>
              <small>निःशुल्क सदस्यता · कुछ ही सेकंड में जुड़ें →</small>
            </span>
          </button>

          <p class="be-hint" style="font-size:11px;text-align:center;margin:0">
            🔒 आपका PIN सुरक्षित <b>PBKDF2-SHA256</b> से Hash होकर सेव होता है — Plain Text में कभी नहीं।
          </p>

          ${
            cloud
              ? `<details class="be-auth-details" ${showAlt ? "open" : ""}>
                  <summary>अन्य विकल्प (Google / Email) ▾</summary>
                  <div class="be-stack-sm" style="margin-top:10px">
                    <button type="button" class="be-btn be-btn--gold-outline be-btn--full be-btn--sm" data-act="google-signin">🌐 Google से लॉगिन करें</button>
                    <form class="be-stack-sm" data-form="email-login">
                      <div class="be-field">
                        <label for="login-email">ईमेल पता</label>
                        <input id="login-email" name="email" type="email" placeholder="name@example.com" required />
                      </div>
                      ${pwdFieldHtml({ id: "login-password", name: "password", label: "पासवर्ड", placeholder: "••••••••", minlength: "6" })}
                      <button type="submit" class="be-btn be-btn--maroon be-btn--full be-btn--sm">Email से लॉगिन करें</button>
                    </form>
                  </div>
                </details>`
              : ``
          }
        </div>
      </section>
    </div>
  `;
}

export function renderPin(params = {}) {
  const mobile = params.mobile || "";
  const userName = params.userName || "";
  const lockedUntil = Number(params.lockedUntil || 0);
  const isLocked = lockedUntil > Date.now();
  const logo = brandLogoUrl();
  return `
    <div class="be-stack-sm" data-screen="pin">
      ${backBar("login", "नंबर बदलें")}
      <section class="be-auth-card" style="margin:0 12px">
        <div class="be-auth-hero">
          <img src="${esc(logo)}" alt="ब्राह्मण एकता" />
          <h2>सुरक्षित PIN दर्ज करें</h2>
          <p>${userName ? esc(userName) + " · " : ""}+91 ${esc(mobile)}</p>
        </div>
        <div class="be-auth-body">
          ${
            isLocked
              ? `<div class="be-alert be-alert--danger"><b>⛔ खाता अस्थायी रूप से लॉक है</b><span>लगातार 5 गलत प्रयासों के कारण सुरक्षा लॉक सक्रिय है। कृपया <b>${formatLockRemaining(lockedUntil)}</b> बाद प्रयास करें।</span></div>`
              : `<form class="be-stack-sm" data-form="pin-login">
                  <input type="hidden" name="mobile" value="${esc(mobile)}" />
                  ${pwdFieldHtml({ id: "pin-input", name: "pin", label: "अपना 4 से 6 अंकों का PIN दर्ज करें *", placeholder: "••••", minlength: "4", maxlength: "6", inputmode: "numeric", pattern: "[0-9]{4,6}", extraStyle: "text-align:center;font-size:22px;letter-spacing:0.35em;font-weight:900" })}
                  <button type="submit" class="be-btn be-btn--green be-btn--full">${icon("lock", 18)} सुरक्षित लॉगिन</button>
                </form>`
          }
          <div class="be-row-between">
            <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="login">${icon("back", 14)} नंबर बदलें</button>
            <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="newpin" data-mobile="${esc(mobile)}">PIN भूल गए?</button>
          </div>
        </div>
      </section>
    </div>
  `;
}

export function renderNewPin(params = {}) {
  const mobile = params.mobile || "";
  const step = params.step || "lookup";
  const question = params.question || "क्या आपने BRAHMIN EKTA में स्वयं Registration किया है?";
  const verifiedMobile = params.mobile || "";
  const logo = brandLogoUrl();
  const cloud = isCloudMode();
  const adminWa = APP_CONFIG.ADMIN_FIXED_MOBILE || "8328891527";
  const adminWaHref = verifiedMobile
    ? `https://wa.me/91${adminWa}?text=${encodeURIComponent(`नमस्कार BRAHMIN EKTA Admin जी,\nमैं अपने पंजीकृत WhatsApp नंबर +91 ${verifiedMobile} का PIN भूल गया/गई हूँ। कृपया पहचान सत्यापन के बाद PIN रीसेट में सहायता करें।`)}`
    : `https://wa.me/91${adminWa}?text=${encodeURIComponent("नमस्कार BRAHMIN EKTA Admin जी, मुझे PIN रीसेट सहायता चाहिए।")}`;
  return `
    <div class="be-stack-sm" data-screen="newpin">
      ${backBar("login", "लॉगिन पर वापस")}
      <section class="be-auth-card" style="margin:0 12px">
        <div class="be-auth-hero">
          <img src="${esc(logo)}" alt="ब्राह्मण एकता" />
          <h2>🔑 Forgot PIN? (PIN रिकवरी)</h2>
          <p>सुरक्षित पहचान सत्यापन के साथ नया 4-Digit PIN सेट करें</p>
        </div>
        <div class="be-auth-body">
          ${
            step === "verify" && verifiedMobile
              ? cloud
                ? `<div class="be-alert be-alert--success" style="font-size:12px">
                    <b>📱 WhatsApp नंबर: +91 ${esc(verifiedMobile)}</b>
                    <span>आपका Security Question नीचे दिखाया गया है।</span>
                  </div>
                  <div class="be-card be-card--warm" style="padding:12px">
                    <b style="color:#6B141E;font-size:13px">सुरक्षा प्रश्न:</b>
                    <p style="margin:4px 0 0;font-weight:700;font-size:13.5px">${esc(question)}</p>
                  </div>
                  <form class="be-stack-sm" data-form="pin-reset-req">
                    <input type="hidden" name="mobile" value="${esc(verifiedMobile)}" />
                    <input type="hidden" name="secQuestion" value="${esc(question)}" />
                    <div class="be-field">
                      <label>आपका उत्तर (Yes / No) *</label>
                      <div class="be-row" style="gap:10px">
                        <label class="be-card" style="flex:1;padding:9px;display:flex;align-items:center;gap:6px;cursor:pointer"><input type="radio" name="secAnswer" value="yes" style="width:18px;height:18px;flex-shrink:0;accent-color:#147A46" required /> <b>हाँ (Yes)</b></label>
                        <label class="be-card" style="flex:1;padding:9px;display:flex;align-items:center;gap:8px;cursor:pointer;white-space:nowrap"><input type="radio" name="secAnswer" value="no" style="width:18px;height:18px;flex-shrink:0;accent-color:#147A46" required /> <b>नहीं (No)</b></label>
                      </div>
                    </div>
                    <div class="be-field">
                      <label for="rp-reason">संक्षिप्त सत्यापन विवरण (जैसे आपका पूरा नाम) *</label>
                      <textarea id="rp-reason" name="reason" minlength="3" rows="2" placeholder="उदा. मेरा नाम ..., मुझे नया PIN सेट करना है।" required></textarea>
                    </div>
                    <div class="be-alert be-alert--info" style="font-size:11px">
                      <b>🔒 खाता सुरक्षा नियम:</b>
                      <span>केवल Yes/No चुनने से कोई दूसरा व्यक्ति किसी और का PIN Reset नहीं कर सकता। Cloud में Admin सत्यापन के बाद ही PIN Reset की अनुमति दी जाती है।</span>
                    </div>
                    <button type="submit" class="be-btn be-btn--primary be-btn--full">सुरक्षित PIN Reset अनुरोध भेजें</button>
                  </form>
                  <a class="be-btn be-btn--green be-btn--sm be-btn--full" href="${esc(adminWaHref)}" target="_blank" rel="noopener" style="text-decoration:none">📲 Admin से WhatsApp पर सत्यापन करें (Free Manual)</a>`
                : `<div class="be-alert be-alert--success" style="font-size:12px">
                    <b>📱 पंजीकृत नंबर: +91 ${esc(verifiedMobile)}</b>
                    <span>सही उत्तर देने पर ही नया 4 अंकों का PIN सेट होगा।</span>
                  </div>
                  <div class="be-card be-card--warm" style="padding:12px">
                    <b style="color:#6B141E;font-size:13px">सुरक्षा प्रश्न:</b>
                    <p style="margin:4px 0 0;font-weight:700;font-size:13.5px">${esc(question)}</p>
                  </div>
                  <form class="be-stack-sm" data-form="forgot-pin-reset">
                    <input type="hidden" name="mobile" value="${esc(verifiedMobile)}" />
                    <div class="be-field">
                      <label>आपका उत्तर (Yes / No) *</label>
                      <div class="be-row" style="gap:10px">
                        <label class="be-card" style="flex:1;padding:9px;display:flex;align-items:center;gap:6px;cursor:pointer"><input type="radio" name="secAnswer" value="yes" style="width:18px;height:18px;flex-shrink:0;accent-color:#147A46" required /> <b>हाँ (Yes)</b></label>
                        <label class="be-card" style="flex:1;padding:9px;display:flex;align-items:center;gap:8px;cursor:pointer;white-space:nowrap"><input type="radio" name="secAnswer" value="no" style="width:18px;height:18px;flex-shrink:0;accent-color:#147A46" required /> <b>नहीं (No)</b></label>
                      </div>
                    </div>
                    <div class="be-grid-2">
                      ${pwdFieldHtml({ id: "fp-new-pin", name: "newPin", label: "नया 4 अंकों का PIN *", placeholder: "2468", minlength: "4", maxlength: "4", inputmode: "numeric", pattern: "[0-9]{4}", extraStyle: "text-align:center;font-size:19px;letter-spacing:0.3em;font-weight:800" })}
                      ${pwdFieldHtml({ id: "fp-new-pin2", name: "confirmPin", label: "PIN Confirm करें *", placeholder: "2468", minlength: "4", maxlength: "4", inputmode: "numeric", pattern: "[0-9]{4}", extraStyle: "text-align:center;font-size:19px;letter-spacing:0.3em;font-weight:800" })}
                    </div>
                    <button type="submit" class="be-btn be-btn--green be-btn--full">${icon("lock", 17)} सत्यापित करें व नया PIN सेव करें</button>
                  </form>`
              : `<form class="be-stack-sm" data-form="forgot-pin-lookup">
                  <div class="be-field">
                    <label for="fp-mobile">अपना पंजीकृत WhatsApp नंबर दर्ज करें *</label>
                    <div class="be-phone-prefix">
                      <span>+91</span>
                      <input id="fp-mobile" name="mobile" type="tel" inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}" value="${esc(mobile)}" placeholder="10 अंकों का WhatsApp नंबर" required />
                    </div>
                  </div>
                  <button type="submit" class="be-btn be-btn--primary be-btn--full">आगे बढ़ें (Security Question देखें) →</button>
                </form>`
          }

          <div class="be-alert be-alert--info" style="font-size:10.5px;padding:8px 10px">
            <b>💰 OTP लागत व उपलब्धता (ईमानदार स्थिति):</b>
            <span>WhatsApp OTP API (Meta Business + प्रति संदेश शुल्क ~₹0.15–₹0.80) और SMS OTP (Firebase Blaze / TRAI DLT Paid) अभी <b>बंद (PENDING)</b> हैं। कोई Paid API आपकी अनुमति के बिना सक्रिय नहीं किया गया है।</span>
          </div>

          <button type="button" class="be-btn be-btn--sm be-btn--full" data-act="nav" data-screen="login">${icon("back", 14)} Login Page पर वापस जाएँ</button>
        </div>
      </section>
    </div>
  `;
}

export function renderRegister(params = {}) {
  const existingUser = currentUser();
  if (existingUser) {
    return `
      <div class="be-stack-sm" data-screen="register" style="max-width:480px;margin:0 auto;padding:12px">
        ${backBar("profile", "प्रोफ़ाइल पर वापस")}
        <div class="be-card" style="text-align:center;padding:24px 18px">
          <div style="font-size:38px;margin-bottom:8px">✅</div>
          <h3 style="color:#6B141E;margin:0 0 6px">आप पहले से पंजीकृत हैं</h3>
          <p class="be-hint" style="margin:0 0 14px">नमस्कार <b>${esc(existingUser.name || "सदस्य")}</b>, आपका खाता पहले से लॉगिन है — दोबारा नया पंजीकरण आवश्यक नहीं है।</p>
          <div class="be-row" style="justify-content:center;gap:8px;flex-wrap:wrap">
            <button type="button" class="be-btn be-btn--primary" data-act="nav" data-screen="profile">👤 मेरी प्रोफ़ाइल देखें</button>
            <button type="button" class="be-btn" data-act="nav" data-screen="home">🏠 होम पेज</button>
          </div>
        </div>
      </div>
    `;
  }
  const mobile = params.mobile || "";
  const s = getDb().settings;
  const draftLoc = params.location || {};
  const logo = brandLogoUrl();
  const regLogo = logo.startsWith("data:") ? logo : "./assets/logo-full-transparent.png";
  const cloud = isCloudMode();
  return `
    <div class="be-stack-sm" data-screen="register" style="max-width:480px;margin:0 auto">
      ${backBar("login", "लॉगिन पर वापस")}
      <section class="be-auth-card be-auth-card--premium" style="margin:0 12px">
        <div class="be-auth-hero be-auth-hero--reg">
          <div class="be-reg-emblem-wrap" style="background:transparent;box-shadow:none;border:0;width:auto;height:auto">
            <img src="${esc(regLogo)}" alt="ब्राह्मण एकता Official Logo" style="width:96px;height:96px;object-fit:contain;filter:drop-shadow(0 6px 14px rgba(0,0,0,0.38))" />
          </div>
          <h2>नया यूजर पंजीकरण (निःशुल्क)</h2>
          <p>संगठन अनेक, लक्ष्य एक! • एकता ही हमारा बल!</p>
        </div>
        <div class="be-auth-body">
          <form class="be-stack-sm" data-form="register">
            <div class="be-field">
              <label for="reg-name">पूरा नाम *</label>
              <input id="reg-name" name="name" placeholder="अपना पूरा नाम लिखें" required autocomplete="name" />
            </div>

            <div class="be-field">
              <label for="reg-mobile">WhatsApp मोबाइल नंबर *</label>
              <div class="be-phone-prefix">
                <span>+91</span>
                <input id="reg-mobile" name="mobile" type="tel" inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}" value="${esc(mobile)}" placeholder="10 अंकों का WhatsApp नंबर" required autocomplete="tel-national" />
              </div>
              <small class="be-hint" style="font-size:10.5px">पहले से पंजीकृत नंबर से दोबारा नया अकाउंट नहीं बनेगा।</small>
            </div>

            <div class="be-field">
              <label for="reg-gotra">गोत्र (Gotra) *</label>
              <input id="reg-gotra" name="gotra" list="reg-gotra-list" placeholder="उदा. भारद्वाज, कश्यप, वशिष्ठ, शांडिल्य..." required autocomplete="off" />
              <datalist id="reg-gotra-list">
                ${["भारद्वाज", "कश्यप", "वशिष्ठ", "विश्वामित्र", "गौतम", "अत्रि", "जमदग्नि", "शांडिल्य", "गर्ग", "पाराशर", "कौशिक", "भृगु", "वत्सा", "कौण्डिन्य", "अंगिरस", "मुद्गल", "उत्थ्य", "सांकृति", "हरित", "कपिल", "सूर्यध्वज", "सावर्णि"].map((g) => `<option value="${g}"></option>`).join("")}
              </datalist>
              <label style="display:inline-flex;align-items:center;gap:6px;margin-top:5px;font-size:11.5px;color:#6B141E;cursor:pointer">
                <input type="checkbox" id="reg-gotra-unknown" name="gotraUnknown" value="1" style="width:16px;height:16px;accent-color:#E86A17" />
                <span>गोत्र ज्ञात नहीं है (स्वतः "ज्ञात नहीं" भरें)</span>
              </label>
            </div>

            <div class="be-card be-card--warm be-stack-sm" style="padding:10px 12px">
              <b style="color:#6B141E;font-size:12.5px">📍 निवास स्थान एवं वर्तमान पता *</b>
              ${locationPickerHtml({ prefix: "regloc", value: draftLoc, required: true })}
              <small class="be-hint" style="font-size:10px">नोट: राज्य, जिला एवं वर्तमान पता (शहर/ग्राम/वार्ड) भरना Membership ID Card के लिए आवश्यक है।</small>
            </div>

            <div class="be-alert be-alert--info" style="font-size:11.5px;padding:9px 11px">
              <b>अपना याद रखने योग्य 4 अंकों का PIN बनाएं।</b>
              <span>कोई भी 4 अंक चुन सकते हैं — जैसे <b>2580</b>, <b>4729</b>, <b>1357</b> (केवल 4 संख्या 0–9, अक्षर या चिन्ह नहीं)।</span>
            </div>

            <div class="be-grid-2">
              ${pwdFieldHtml({ id: "reg-pin", name: "pin", label: "नया 4 अंकों का PIN *", placeholder: "2580", minlength: "4", maxlength: "4", inputmode: "numeric", pattern: "[0-9]{4}", extraStyle: "text-align:center;font-size:19px;letter-spacing:0.3em;font-weight:800" })}
              ${pwdFieldHtml({ id: "reg-pin2", name: "confirmPin", label: "PIN Confirm करें *", placeholder: "2580", minlength: "4", maxlength: "4", inputmode: "numeric", pattern: "[0-9]{4}", extraStyle: "text-align:center;font-size:19px;letter-spacing:0.3em;font-weight:800" })}
            </div>

            <div class="be-card be-card--warm be-stack-sm" style="padding:10px 12px">
              <div class="be-field">
                <label for="reg-secq">🔐 Security Question (PIN रिकवरी हेतु) *</label>
                <select id="reg-secq" name="secQuestion" required>
                  <option value="क्या आपने BRAHMIN EKTA में स्वयं Registration किया है?">क्या आपने BRAHMIN EKTA में स्वयं Registration किया है?</option>
                  <option value="क्या आपका यह WhatsApp नंबर आपका अपना है?">क्या आपका यह WhatsApp नंबर आपका अपना है?</option>
                </select>
              </div>
              <div class="be-row" style="gap:10px">
                <label class="be-card" style="flex:1;padding:7px 9px;display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12px;white-space:nowrap"><input type="radio" name="secAnswer" value="yes" style="width:18px;height:18px;flex-shrink:0;accent-color:#147A46" required /> <b>हाँ (Yes)</b></label>
                <label class="be-card" style="flex:1;padding:7px 9px;display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12px;white-space:nowrap"><input type="radio" name="secAnswer" value="no" style="width:18px;height:18px;flex-shrink:0;accent-color:#147A46" required /> <b>नहीं (No)</b></label>
              </div>
              <small class="be-hint" style="font-size:10px">सुरक्षा नोट: Cloud में केवल Yes/No चुनकर किसी और का PIN Reset नहीं हो सकता; अतिरिक्त सत्यापन लागू रहेगा।</small>
            </div>

            <details class="be-auth-details">
              <summary>वैकल्पिक पारिवारिक / सामाजिक जानकारी (रक्त समूह, परिचय) ▾</summary>
              <div class="be-stack-sm" style="margin-top:10px">
                <div class="be-field">
                  <label for="reg-blood">रक्त समूह (Blood Group)</label>
                  <select id="reg-blood" name="bloodGroup">
                    <option value="">— चुनें —</option>
                    ${["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((g) => `<option value="${g}">${g}</option>`).join("")}
                  </select>
                </div>
                <div class="be-field">
                  <label for="reg-bio">संक्षिप्त परिचय (Bio — वैकल्पिक)</label>
                  <textarea id="reg-bio" name="bio" rows="2" maxlength="300" placeholder="आपका कार्य / समाज सेवा रुचि (वैकल्पिक)"></textarea>
                </div>
              </div>
            </details>

            ${
              s.membershipEnabled
                ? `<label class="be-card be-card--warm" style="display:flex;align-items:center;gap:10px;padding:9px 12px;cursor:pointer">
                    <input type="checkbox" name="joinMembership" checked style="width:18px;height:18px;accent-color:#147A46" />
                    <span><b style="color:#0F6037;font-size:12px">निःशुल्क सदस्यता से भी जुड़ें</b><br/><small class="be-hint" style="font-size:10.5px">${s.membershipAutoApprove ? "पंजीकरण के साथ सदस्यता सक्रिय होगी।" : "प्रशासक की स्वीकृति उपरांत सदस्यता सक्रिय होगी।"}</small></span>
                  </label>`
                : ""
            }

            ${
              s.welcomeEnabled !== false
                ? `<label class="be-welcome-consent">
                    <input type="checkbox" name="welcomeConsent" />
                    <span>
                      <b>🙏 Welcome Message सहमति (वैकल्पिक):</b>
                      <small>पंजीकरण के बाद WhatsApp / SMS (Manual) पर स्वागत संदेश खोलने की अनुमति। <b>Auto WhatsApp/SMS API अभी बंद है। PIN कभी नहीं भेजा जाता।</b></small>
                    </span>
                  </label>`
                : ""
            }

            <button type="submit" class="be-btn be-btn--primary be-btn--full" style="font-size:14.5px">पंजीकरण पूरा करें</button>
            <button type="button" class="be-btn be-btn--sm be-btn--full" data-act="nav" data-screen="login">पहले से अकाउंट है? LOGIN करें</button>
            ${cloud ? `<button type="button" class="be-btn be-btn--gold-outline be-btn--sm be-btn--full" data-act="google-signin">🌐 Google से जुड़ें (वैकल्पिक)</button>` : ""}
          </form>
        </div>
      </section>
    </div>
  `;
}

export function renderUpdatePin() {
  const u = currentUser();
  return `
    <div class="be-stack" data-screen="upin">
      ${backBar("account", "खाता सेटिंग्स पर वापस")}
      <div class="be-card">
        <h2 class="be-card__title">${icon("lock", 20)} सुरक्षा PIN बदलें</h2>
        <p class="be-hint" style="margin-bottom:12px">आपका नया PIN <b>PBKDF2-SHA256</b> (100,000 iterations + random salt) से एन्क्रिप्ट होकर सेव होगा।</p>
        <form class="be-stack-sm" data-form="change-pin">
          <div class="be-field"><label for="old-pin">वर्तमान PIN *</label><input id="old-pin" name="oldPin" type="password" inputmode="numeric" maxlength="6" required /></div>
          <div class="be-field"><label for="new-pin">नया PIN (4–6 अंक) *</label><input id="new-pin" name="newPin" type="password" inputmode="numeric" maxlength="6" minlength="4" required /></div>
          <div class="be-field"><label for="new-pin2">नए PIN की पुष्टि करें *</label><input id="new-pin2" name="confirmPin" type="password" inputmode="numeric" maxlength="6" minlength="4" required /></div>
          <div class="be-alert be-alert--info"><span>खाता: <b>${esc(u?.name || "")}</b> · कमजोर PIN स्वतः अस्वीकार हो जाते हैं।</span></div>
          <button type="submit" class="be-btn be-btn--primary">PIN अपडेट करें</button>
        </form>
      </div>
    </div>
  `;
}

export function renderAdminLogin(params = {}) {
  const s = getDb().settings;
  const u = currentUser();
  const nonAdminSignedIn = Boolean(u && !canAccessAdmin(u));
  const cloud = isCloudMode();
  const fixedDisplay = APP_CONFIG.ADMIN_FIXED_MOBILE_DISPLAY || "+91 8328891527";
  const fixedMobile = APP_CONFIG.ADMIN_FIXED_MOBILE || "8328891527";
  const needsFirstSetup = !cloud && !hasSuperAdmin();
  const logo = brandLogoUrl();

  // Cloud Admin PIN gate state passed via params (from ui.adminPinState in app.js)
  const adminVerified = Boolean(cloud && u && canAccessAdmin(u));
  const pinLoading = Boolean(params.loading || (adminVerified && !params.loaded));
  const pinExists = Boolean(params.pinExists);
  const resetMode = Boolean(params.resetMode);
  const lockedUntil = Number(params.lockedUntil || 0);
  const isLocked = lockedUntil > Date.now();
  const attemptsLeft = Math.max(0, 5 - Number(params.pinAttempts || 0));

  const fixedMobBadge = `
    <div class="be-fixed-admin-mob" data-fixed-admin-mobile="${esc(fixedMobile)}">
      <div>
        <small style="display:block;font-size:10.5px;font-weight:700;color:#7C2D12">अधिकृत स्थायी Admin WhatsApp नंबर</small>
        <b>${esc(fixedDisplay)}</b>
      </div>
      <span>🔒 FIXED</span>
    </div>
  `;

  const nonAdminNotice = nonAdminSignedIn
    ? `<div class="be-alert be-alert--danger" data-testid="non-admin-blocked">
        <b>⛔ अनधिकृत एक्सेस रोका गया (Access Restricted)</b>
        <span>केवल अधिकृत Admin नंबर <b>${esc(fixedDisplay)}</b> एवं Verified Admin खाते को ही प्रवेश की अनुमति है।</span>
        <div class="be-row" style="margin-top:6px">
          <button type="button" class="be-btn be-btn--sm" data-act="logout-keep-admin">इस खाते से लॉगआउट करें</button>
          <button type="button" class="be-btn be-btn--sm be-btn--primary" data-act="go-users-site">User Homepage पर जाएँ</button>
        </div>
      </div>`
    : "";

  if (needsFirstSetup) {
    return `
      <section class="be-auth-card be-admin-login-card" data-screen="adminlogin">
        <div class="be-auth-hero be-admin-login-hero">
          <img src="${esc(logo)}" alt="${esc(s.appName)} Admin" />
          <span class="be-chip be-chip--gold" style="margin-top:4px">🛡️ FIRST-TIME SUPER ADMIN SETUP</span>
          <h1>प्रथम मुख्य प्रशासक सेटअप</h1>
          <p>स्थायी Admin नंबर · अपना 4-अंकीय PIN स्वयं सेट करें</p>
        </div>
        <div class="be-auth-body">
          ${nonAdminNotice}
          ${fixedMobBadge}
          <div class="be-alert be-alert--info">
            <b>कोई Temporary या Hardcoded PIN नहीं:</b>
            <span>नीचे अपना स्वयं का नया <b>4-अंकीय सुरक्षा PIN</b> सेट करें। यह <b>PBKDF2-SHA256</b> से एन्क्रिप्ट होकर सुरक्षित सेव होगा।</span>
          </div>
          <form class="be-stack-sm" data-form="admin-first-setup">
            <input type="hidden" name="mobile" value="${esc(fixedMobile)}" />
            <div class="be-field"><label for="sa-name">मुख्य प्रशासक का नाम *</label><input id="sa-name" name="name" placeholder="अपना पूरा नाम" required /></div>
            ${locationPickerHtml({ prefix: "saloc", value: {}, required: true })}
            <div class="be-grid-2">
              ${pwdFieldHtml({ id: "sa-pin", name: "pin", label: "नया 4-अंकीय PIN *", placeholder: "••••", minlength: "4", maxlength: "4", inputmode: "numeric", pattern: "[0-9]{4}", extraStyle: "text-align:center;font-size:20px;letter-spacing:0.3em;font-weight:900" })}
              ${pwdFieldHtml({ id: "sa-pin2", name: "confirmPin", label: "PIN पुनः दर्ज करें *", placeholder: "••••", minlength: "4", maxlength: "4", inputmode: "numeric", pattern: "[0-9]{4}", extraStyle: "text-align:center;font-size:20px;letter-spacing:0.3em;font-weight:900" })}
            </div>
            <button type="submit" class="be-btn be-btn--maroon be-btn--full">${icon("shield", 18)} 4-Digit PIN सेट करें व Console खोलें</button>
          </form>
          <button type="button" class="be-btn be-btn--full" data-act="go-users-site">${icon("back", 16)} मुख्य Users वेबसाइट पर वापस जाएँ</button>
        </div>
      </section>
    `;
  }

  return `
    <section class="be-auth-card be-admin-login-card" data-screen="adminlogin" style="max-width:480px">
      <div class="be-auth-hero be-admin-login-hero">
        <img src="${esc(logo)}" alt="${esc(s.appName)} Admin" />
        <span class="be-chip be-chip--gold" style="margin-top:4px">🛡️ RESTRICTED ADMIN CONSOLE</span>
        <h1>${esc(s.appName)} Admin Login</h1>
        <p>स्थायी नंबर ${esc(fixedDisplay)} · सुरक्षित 4-Digit PIN लॉक</p>
      </div>
      <div class="be-auth-body">
        ${nonAdminNotice}
        ${fixedMobBadge}
        ${
          cloud
            ? !adminVerified
              ? `
                <div class="be-alert be-alert--info" style="font-size:12px">
                  <b>🔐 एक-बार डिवाइस पहचान सत्यापन (Trusted Session):</b>
                  <span>पहली बार या लॉगआउट के बाद केवल एक बार <b>Verified Admin Google खाते</b> से पहचान सत्यापित करें। इसके बाद सामान्य Reload पर बार-बार Gmail अनुमोदन नहीं माँगा जाएगा — सीधे एकल 4-Digit PIN से प्रवेश मिलेगा।</span>
                </div>
                <button type="button" class="be-btn be-btn--maroon be-btn--full" data-act="google-admin-signin">${icon("shield", 18)} Admin पहचान सत्यापित करें (Google)</button>
                <div class="be-alert be-alert--success" style="font-size:11px">
                  <span>✅ कोई Temporary PIN नहीं · कोई Hardcoded पासवर्ड नहीं · 5 गलत प्रयासों पर 15-मिनट सुरक्षा लॉकआउट।</span>
                </div>
              `
              : pinLoading
              ? `
                <div class="be-card be-card--warm" style="text-align:center;padding:24px 14px" data-admin-pin-loading="true">
                  <div style="font-size:26px;margin-bottom:6px">🔐</div>
                  <b style="color:#6B141E;font-size:14px">सुरक्षित Admin PIN स्थिति जाँची जा रही है…</b>
                  <p class="be-hint" style="margin:6px 0 0;font-size:12px">कृपया कुछ क्षण प्रतीक्षा करें।</p>
                </div>
              `
              : params.error
              ? `
                <div class="be-alert be-alert--danger" data-admin-pin-error="true">
                  <b>⚠️ Admin PIN स्थिति लोड नहीं हो सकी</b>
                  <span>${esc(params.error)}</span>
                  <div class="be-row" style="margin-top:8px;flex-wrap:wrap;gap:6px">
                    <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="admin-retry-pin-load">🔄 पुनः प्रयास करें</button>
                    <button type="button" class="be-btn be-btn--sm" data-act="logout-keep-admin">लॉगआउट करें</button>
                  </div>
                </div>
              `
              : !pinExists || resetMode
              ? `
                <div class="be-alert be-alert--success" style="font-size:12px">
                  <b>✅ Admin पहचान सत्यापित (${esc(u.email || u.name)})</b>
                  <span>${resetMode ? "अब आप अपना नया 4-अंकीय सुरक्षा PIN रीसेट कर सकते हैं।" : "पहली बार प्रवेश के लिए अब अपना नया 4-अंकीय Admin PIN स्वयं सेट करें। आगे से यही एकल PIN उपयोग होगा।"}</span>
                </div>
                <form class="be-stack-sm" data-form="admin-pin-setup">
                  <div class="be-grid-2">
                    ${pwdFieldHtml({ id: "adm-new-pin", name: "newPin", label: "नया 4-अंकीय PIN *", placeholder: "••••", minlength: "4", maxlength: "4", inputmode: "numeric", pattern: "[0-9]{4}", extraStyle: "text-align:center;font-size:22px;letter-spacing:0.35em;font-weight:900" })}
                    ${pwdFieldHtml({ id: "adm-new-pin2", name: "confirmPin", label: "PIN पुष्टि *", placeholder: "••••", minlength: "4", maxlength: "4", inputmode: "numeric", pattern: "[0-9]{4}", extraStyle: "text-align:center;font-size:22px;letter-spacing:0.35em;font-weight:900" })}
                  </div>
                  <p class="be-hint" style="font-size:11px">सुरक्षा नियम: <code>1234</code>, <code>0000</code> या मोबाइल नंबर के अंतिम 4 अंक स्वीकार नहीं किए जाएँगे।</p>
                  <button type="submit" class="be-btn be-btn--maroon be-btn--full">${icon("lock", 18)} 4-Digit PIN सेव करें व Console खोलें</button>
                </form>
                <button type="button" class="be-btn be-btn--sm be-btn--full" data-act="logout-keep-admin">लॉगआउट करें</button>
              `
              : `
                ${
                  isLocked
                    ? `<div class="be-alert be-alert--danger">
                        <b>⛔ Admin PIN अस्थायी रूप से लॉक है</b>
                        <span>लगातार 5 गलत PIN प्रयासों के कारण <b>${formatLockRemaining(lockedUntil)}</b> का सुरक्षा लॉक सक्रिय है।</span>
                      </div>`
                    : `<form class="be-stack-sm" data-form="admin-pin-unlock" data-admin-single-pin-form="true">
                        <input type="hidden" name="mobile" value="${esc(fixedMobile)}" />
                        ${pwdFieldHtml({ id: "adm-pin-cloud", name: "pin", label: "अपना 4-अंकीय Admin PIN दर्ज करें *", placeholder: "••••", minlength: "4", maxlength: "4", inputmode: "numeric", pattern: "[0-9]{4}", extraStyle: "text-align:center;font-size:26px;letter-spacing:0.42em;font-weight:900" })}
                        ${attemptsLeft < 5 ? `<small style="color:#B91C1C;font-weight:700">⚠️ शेष प्रयास: ${attemptsLeft}/5</small>` : ""}
                        <button type="submit" class="be-btn be-btn--maroon be-btn--full" style="font-size:15px">${icon("shield", 18)} LOGIN</button>
                      </form>`
                }
                <p class="be-hint" style="font-size:10.5px;text-align:center;margin:2px 0 0">🛡️ Trusted Device सत्यापित — अब केवल 4-Digit Admin PIN से प्रवेश करें।</p>
                <div class="be-row-between" style="flex-wrap:wrap;gap:6px;margin-top:4px">
                  <button type="button" class="be-btn be-btn--sm" style="border:0;background:transparent;color:#7D595D;font-size:11.5px;padding:4px 6px" data-act="admin-pin-reset">PIN भूल गए?</button>
                  <button type="button" class="be-btn be-btn--sm" style="border:0;background:transparent;color:#7D595D;font-size:11.5px;padding:4px 6px" data-act="admin-full-signout">अन्य Admin खाते से (Sign Out)</button>
                </div>
              `
            : `<form class="be-stack-sm" data-form="admin-login" data-admin-single-pin-form="true">
                <input type="hidden" name="mobile" value="${esc(fixedMobile)}" />
                ${pwdFieldHtml({ id: "adm-pin", name: "pin", label: "अपना 4-अंकीय Admin PIN दर्ज करें *", placeholder: "••••", minlength: "4", maxlength: "4", inputmode: "numeric", pattern: "[0-9]{4}", extraStyle: "text-align:center;font-size:24px;letter-spacing:0.38em;font-weight:900" })}
                <button type="submit" class="be-btn be-btn--maroon be-btn--full" style="font-size:15px">${icon("shield", 18)} LOGIN</button>
              </form>`
        }
        <button type="button" class="be-btn be-btn--full" data-act="go-users-site">${icon("back", 16)} मुख्य Users वेबसाइट पर वापस जाएँ</button>
      </div>
    </section>
  `;
}
