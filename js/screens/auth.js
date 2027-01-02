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
  const savedWa = (() => { try { return sessionStorage.getItem("be_pending_wa_v1") || ""; } catch (_) { return ""; } })();
  const showEmail = params.tab === "email";
  return `
    <div class="be-stack-sm" data-screen="login">
      ${backBar("splash", "मुख्य स्वागत पृष्ठ")}
      <section class="be-auth-card" style="margin:0 12px">
        <div class="be-auth-hero">
          <img src="${esc(logo)}" alt="${esc(s.appName)}" />
          <h1>${esc(s.appName)} में स्वागत है</h1>
          <p>${esc(s.tagline)}</p>
        </div>
        <div class="be-auth-body">
          ${
            cloud
              ? `
                <form class="be-stack-sm" data-form="user-wa-continue">
                  <div class="be-field">
                    <label for="login-wa">📱 अपना WhatsApp Mobile Number दर्ज करें *</label>
                    <div class="be-phone-prefix">
                      <span>+91</span>
                      <input id="login-wa" name="mobile" type="tel" inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}" value="${esc(savedWa)}" placeholder="10 अंकों का WhatsApp नंबर" required />
                    </div>
                  </div>
                  ${pwdFieldHtml({ id: "login-wa-pin", name: "pin", label: "अपना 4-Digit PIN दर्ज करें (या 4–6 अंक) *", placeholder: "••••", minlength: "4", maxlength: "6", inputmode: "numeric", pattern: "[0-9]{4,6}", extraStyle: "letter-spacing:0.28em;font-size:18px;font-weight:800" })}
                  <button type="submit" class="be-btn be-btn--primary be-btn--full">${icon("lock", 17)} WhatsApp नंबर से लॉगिन करें</button>
                </form>

                ${
                  savedWa
                    ? `<div class="be-alert be-alert--success">
                        <span>✅ WhatsApp नंबर <b>+91 ${esc(savedWa)}</b> लिंक के लिए सहेजा गया। नीचे 1 क्लिक में अपना सत्यापित खाता चुनें (कोई Duplicate Profile नहीं बनेगी):</span>
                      </div>`
                    : `<div class="be-alert be-alert--info" style="font-size:11.5px">
                        <b>🔒 सुरक्षित Cloud सुरक्षा:</b>
                        <span>सभी डिवाइसों पर सुरक्षित सिंक के लिए नीचे Google Sign-In या Email से पहचान सत्यापित होती है। आपका PIN कभी WhatsApp/SMS में नहीं भेजा जाता।</span>
                      </div>`
                }

                <div class="be-auth-divider"><span>या सुरक्षित विकल्प से लॉगिन करें</span></div>

                <button type="button" class="be-btn be-btn--gold-outline be-btn--full" data-act="google-signin">🌐 Google से तुरंत लॉगिन करें</button>

                <details class="be-auth-details" ${showEmail ? "open" : ""}>
                  <summary>📧 Email + Password से लॉगिन करें ▾</summary>
                  <form class="be-stack-sm" data-form="email-login" style="margin-top:10px">
                    <div class="be-field">
                      <label for="login-email">ईमेल पता *</label>
                      <input id="login-email" name="email" type="email" placeholder="name@example.com" required />
                    </div>
                    ${pwdFieldHtml({ id: "login-password", name: "password", label: "पासवर्ड *", placeholder: "••••••••", minlength: "6" })}
                    <button type="submit" class="be-btn be-btn--maroon be-btn--full">Email से लॉगिन करें ${icon("check", 16)}</button>
                  </form>
                </details>

                <div class="be-row-between" style="flex-wrap:wrap;gap:6px">
                  <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="register">${icon("plus", 14)} नया पंजीकरण</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="newpin">PIN / पासवर्ड भूल गए?</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="verify">${icon("qr", 14)} QR सत्यापन</button>
                </div>`
              : `<form class="be-stack-sm" data-form="mobile-lookup">
                  <div class="be-field">
                    <label for="login-mobile">📱 अपना WhatsApp Mobile Number दर्ज करें *</label>
                    <div class="be-phone-prefix">
                      <span>+91</span>
                      <input id="login-mobile" name="mobile" type="tel" inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}" placeholder="उदा. 9XXXXXXXXX" required />
                    </div>
                  </div>
                  <button type="submit" class="be-btn be-btn--primary be-btn--full">
                    आगे बढ़ें ${icon("check", 18)}
                  </button>
                </form>
                <div class="be-alert be-alert--info">
                  <b>🔒 सुरक्षित सदस्य लॉगिन</b>
                  <span>नए सदस्य कुछ ही सेकंड में निःशुल्क पंजीकरण कर सकते हैं।</span>
                </div>
                <div class="be-row-between">
                  <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="register">${icon("plus", 14)} नया पंजीकरण</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="verify">${icon("qr", 14)} QR सत्यापन</button>
                </div>`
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
  const logo = brandLogoUrl();
  const cloud = isCloudMode();
  return `
    <div class="be-stack-sm" data-screen="newpin">
      ${backBar("login", "लॉगिन पर वापस")}
      <section class="be-auth-card" style="margin:0 14px">
        <div class="be-auth-hero">
          <img src="${esc(logo)}" alt="ब्राह्मण एकता" />
          <h2>${cloud ? "पासवर्ड रीसेट" : "PIN रीसेट अनुरोध"}</h2>
          <p>${cloud ? "Firebase Email Verification द्वारा सुरक्षित रीसेट" : "सुरक्षित सत्यापन आधारित रीसेट"}</p>
        </div>
        <div class="be-auth-body">
          ${
            cloud
              ? `<form class="be-stack-sm" data-form="email-reset">
                  <div class="be-field">
                    <label for="rst-email">पंजीकृत ईमेल पता *</label>
                    <input id="rst-email" name="email" type="email" placeholder="name@example.com" required />
                  </div>
                  <button type="submit" class="be-btn be-btn--primary be-btn--full">रीसेट लिंक भेजें</button>
                </form>`
              : `<form class="be-stack-sm" data-form="pin-reset-req">
                  <div class="be-field">
                    <label for="rp-mobile">पंजीकृत मोबाइल नंबर *</label>
                    <input id="rp-mobile" name="mobile" type="tel" maxlength="10" value="${esc(mobile)}" required />
                  </div>
                  <div class="be-field">
                    <label for="rp-reason">कारण / पहचान विवरण *</label>
                    <textarea id="rp-reason" name="reason" minlength="5" placeholder="उदा. मैं अपना PIN भूल गया हूँ, कृपया सत्यापन उपरांत रीसेट करें।" required></textarea>
                  </div>
                  <button type="submit" class="be-btn be-btn--primary be-btn--full">अनुरोध भेजें</button>
                </form>`
          }
        </div>
      </section>
    </div>
  `;
}

export function renderRegister(params = {}) {
  const mobile = params.mobile || "";
  const s = getDb().settings;
  const draftLoc = params.location || {};
  const logo = brandLogoUrl();
  const regLogo = logo.startsWith("data:") ? logo : "./assets/logo-full-transparent.png";
  const cloud = isCloudMode();
  return `
    <div class="be-stack-sm" data-screen="register" style="max-width:640px;margin:0 auto">
      ${backBar("login", "लॉगिन पर वापस")}
      <section class="be-auth-card be-auth-card--premium" style="margin:0 14px">
        <div class="be-auth-hero be-auth-hero--reg">
          <div class="be-reg-emblem-wrap" style="background:transparent;box-shadow:none;border:0;width:auto;height:auto">
            <img src="${esc(regLogo)}" alt="ब्राह्मण एकता Official Logo" style="width:116px;height:116px;object-fit:contain;filter:drop-shadow(0 6px 14px rgba(0,0,0,0.38))" />
          </div>
          <h2>नया पंजीकरण (निःशुल्क)</h2>
          <p>संगठन अनेक, लक्ष्य एक! • एकता ही हमारा बल!</p>
        </div>
        <div class="be-auth-body">
          <form class="be-stack-sm" data-form="${cloud ? "email-register" : "register"}">
            <div class="be-grid-2">
              ${
                cloud
                  ? `<div class="be-field">
                      <label for="reg-email">ईमेल पता *</label>
                      <input id="reg-email" name="email" type="email" placeholder="name@example.com" required />
                    </div>`
                  : ""
              }
              <div class="be-field">
                <label for="reg-mobile">📱 अपना WhatsApp Mobile Number दर्ज करें *</label>
                <div class="be-phone-prefix">
                  <span>+91</span>
                  <input id="reg-mobile" name="mobile" type="tel" inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}" value="${esc(mobile)}" placeholder="10 अंकों का WhatsApp नंबर" required />
                </div>
                <small class="be-hint" style="font-size:10.5px">Duplicate मोबाइल नंबर से दूसरा Account नहीं बनेगा।</small>
              </div>
              <div class="be-field">
                <label for="reg-name">पूरा नाम *</label>
                <input id="reg-name" name="name" placeholder="अपना पूरा नाम लिखें" required />
              </div>
              <div class="be-field">
                <label for="reg-gotra">गोत्र (वैकल्पिक)</label>
                <input id="reg-gotra" name="gotra" placeholder="उदा. भारद्वाज, कश्यप, वशिष्ठ" />
              </div>
              <div class="be-field">
                <label for="reg-blood">रक्त समूह (Blood Group)</label>
                <select id="reg-blood" name="bloodGroup">
                  <option value="">— चुनें —</option>
                  ${["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((g) => `<option value="${g}">${g}</option>`).join("")}
                </select>
              </div>
            </div>

            <hr style="border:0;border-top:1px solid var(--be-border);margin:4px 0" />
            <b style="font-size:13.5px;color:#6B141E">📍 आपका अखिल भारतीय पता (All India Location)</b>
            ${locationPickerHtml({ prefix: "regloc", value: draftLoc, required: true })}

            <hr style="border:0;border-top:1px solid var(--be-border);margin:4px 0" />
            ${
              cloud
                ? `<div class="be-grid-2">
                    ${pwdFieldHtml({ id: "reg-pw", name: "password", label: "मजबूत पासवर्ड (कम से कम 8 अक्षर) *", placeholder: "••••••••", minlength: "8" })}
                    ${pwdFieldHtml({ id: "reg-pw2", name: "confirmPassword", label: "पासवर्ड पुष्टि *", placeholder: "••••••••", minlength: "8" })}
                  </div>`
                : `<div class="be-grid-2">
                    ${pwdFieldHtml({ id: "reg-pin", name: "pin", label: "नया 4-Digit सुरक्षा PIN बनाएँ *", placeholder: "••••", minlength: "4", maxlength: "4", inputmode: "numeric", pattern: "[0-9]{4}", extraStyle: "text-align:center;font-size:18px;letter-spacing:0.28em;font-weight:800" })}
                    ${pwdFieldHtml({ id: "reg-pin2", name: "confirmPin", label: "4-Digit PIN पुनः दर्ज करें *", placeholder: "••••", minlength: "4", maxlength: "4", inputmode: "numeric", pattern: "[0-9]{4}", extraStyle: "text-align:center;font-size:18px;letter-spacing:0.28em;font-weight:800" })}
                  </div>`
            }

            ${
              s.membershipEnabled
                ? `<label class="be-card be-card--warm" style="display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer">
                    <input type="checkbox" name="joinMembership" checked style="width:18px;height:18px;accent-color:#147A46" />
                    <span><b style="color:#0F6037;font-size:12.5px">निःशुल्क सदस्यता से अभी जुड़ें</b><br/><small class="be-hint" style="font-size:11px">${s.membershipAutoApprove ? "तुरंत डिजिटल QR सदस्यता ID कार्ड प्राप्त करें।" : "प्रशासक की स्वीकृति उपरांत कार्ड जारी होगा।"}</small></span>
                  </label>`
                : ""
            }

            ${
              s.welcomeEnabled !== false
                ? `<label class="be-welcome-consent">
                    <input type="checkbox" name="welcomeConsent" />
                    <span>
                      <b>🙏 Welcome Message सहमति (वैकल्पिक):</b>
                      <small>मैं पंजीकरण के बाद अपने WhatsApp / SMS पर निःशुल्क Welcome Message खोलने की सहमति देता/देती हूँ। <b>आपका PIN कभी साझा नहीं किया जाता।</b></small>
                    </span>
                  </label>`
                : ""
            }

            <button type="submit" class="be-btn be-btn--primary be-btn--full">पंजीकरण पूरा करें</button>
            ${cloud ? `<button type="button" class="be-btn be-btn--gold-outline be-btn--full" data-act="google-signin">🌐 Google से तुरंत जुड़ें</button>` : ""}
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
                  <b>🔐 दो-स्तरीय सुरक्षित प्रवेश (Zero Unauthorized Hijack):</b>
                  <span>कोई अजनबी व्यक्ति आपका Admin PIN पहले सेट न कर सके, इसके लिए पहले <b>Verified Admin Google खाते</b> से पहचान की पुष्टि करें — उसके तुरंत बाद आप अपना <b>4-Digit Admin PIN</b> स्वयं सेट या दर्ज कर सकेंगे।</span>
                </div>
                <button type="button" class="be-btn be-btn--maroon be-btn--full" data-act="google-admin-signin">${icon("shield", 18)} चरण 1: Admin पहचान सत्यापित करें (Google)</button>
                <div class="be-alert be-alert--success" style="font-size:11px">
                  <span>✅ कोई Temporary PIN नहीं · कोई Hardcoded पासवर्ड नहीं · 5 गलत प्रयासों पर 15-मिनट सुरक्षा लॉकआउट।</span>
                </div>
              `
              : !pinExists || resetMode
              ? `
                <div class="be-alert be-alert--success" style="font-size:12px">
                  <b>✅ Admin पहचान सत्यापित (${esc(u.email || u.name)})</b>
                  <span>${resetMode ? "अब आप अपना नया 4-अंकीय सुरक्षा PIN रीसेट कर सकते हैं।" : "पहली बार प्रवेश के लिए अब अपना नया 4-अंकीय Admin PIN स्वयं सेट करें। आगे से यही PIN उपयोग होगा।"}</span>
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
                    : `<form class="be-stack-sm" data-form="admin-pin-unlock">
                        <div class="be-field">
                          <label for="adm-mob-ro">Admin Login Number (Fixed)</label>
                          <input id="adm-mob-ro" name="mobile" type="tel" value="${esc(fixedMobile)}" readonly style="background:#f9f4eb;font-weight:800;color:#6B141E" />
                        </div>
                        ${pwdFieldHtml({ id: "adm-pin-cloud", name: "pin", label: "अपना 4-अंकीय Admin PIN दर्ज करें *", placeholder: "••••", minlength: "4", maxlength: "4", inputmode: "numeric", pattern: "[0-9]{4}", extraStyle: "text-align:center;font-size:24px;letter-spacing:0.4em;font-weight:900" })}
                        ${attemptsLeft < 5 ? `<small style="color:#B91C1C;font-weight:700">⚠️ शेष प्रयास: ${attemptsLeft}/5</small>` : ""}
                        <button type="submit" class="be-btn be-btn--maroon be-btn--full">${icon("shield", 18)} Admin Console खोलें</button>
                      </form>`
                }
                <div class="be-row-between" style="flex-wrap:wrap;gap:6px">
                  <button type="button" class="be-btn be-btn--sm" data-act="admin-pin-reset">🔑 PIN भूल गए / सुरक्षित रीसेट</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="logout-keep-admin">लॉगआउट</button>
                </div>
              `
            : `<form class="be-stack-sm" data-form="admin-login">
                <div class="be-field">
                  <label for="adm-mobile">Admin मोबाइल नंबर (Fixed)</label>
                  <input id="adm-mobile" name="mobile" type="tel" value="${esc(fixedMobile)}" readonly style="background:#f9f4eb;font-weight:800;color:#6B141E" />
                </div>
                ${pwdFieldHtml({ id: "adm-pin", name: "pin", label: "सुरक्षा 4-अंकीय PIN *", placeholder: "••••", minlength: "4", maxlength: "4", inputmode: "numeric", pattern: "[0-9]{4}", extraStyle: "text-align:center;font-size:22px;letter-spacing:0.35em;font-weight:900" })}
                <button type="submit" class="be-btn be-btn--maroon be-btn--full">${icon("shield", 18)} Admin Console खोलें</button>
              </form>`
        }
        <button type="button" class="be-btn be-btn--full" data-act="go-users-site">${icon("back", 16)} मुख्य Users वेबसाइट पर वापस जाएँ</button>
      </div>
    </section>
  `;
}
