/* ============================================================================
   BRAHMIN EKTA v4.1.0 — Auth Screens
   User Panel: ZERO Admin links/buttons visible! Dynamic Logo · Back Buttons
   Supports Real Email/Password + Google Sign-In + Forgot Password + Verification
   when Firebase Spark is connected; clean Standalone mode when local.
   ============================================================================ */

import { esc, formatLockRemaining } from "../utils/crypto.js";
import { icon } from "../components/icons.js";
import { locationPickerHtml, backBar, brandLogoUrl } from "../components/ui.js";
import { getDb, currentUser, hasSuperAdmin, isCloudMode } from "../services/store.js";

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

export function renderLogin() {
  const s = getDb().settings;
  const logo = brandLogoUrl();
  const cloud = isCloudMode();
  return `
    <div class="be-stack-sm" data-screen="login">
      ${backBar("splash", "मुख्य स्वागत पृष्ठ")}
      <section class="be-auth-card" style="margin:0 14px">
        <div class="be-auth-hero">
          <img src="${esc(logo)}" alt="${esc(s.appName)}" />
          <h1>${esc(s.appName)} में स्वागत है</h1>
          <p>${esc(s.tagline)}</p>
        </div>
        <div class="be-auth-body">
          ${
            cloud
              ? `<form class="be-stack-sm" data-form="email-login">
                  <div class="be-field">
                    <label for="login-email">ईमेल पता *</label>
                    <input id="login-email" name="email" type="email" placeholder="name@example.com" required />
                  </div>
                  <div class="be-field">
                    <label for="login-password">पासवर्ड *</label>
                    <input id="login-password" name="password" type="password" minlength="6" placeholder="••••••••" required />
                  </div>
                  <button type="submit" class="be-btn be-btn--primary be-btn--full">लॉगिन करें ${icon("check", 18)}</button>
                </form>
                <button type="button" class="be-btn be-btn--full" data-act="google-signin">🌐 Google से लॉगिन करें</button>
                <div class="be-row-between">
                  <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="register">${icon("plus", 14)} नया पंजीकरण</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="newpin">पासवर्ड भूल गए?</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="verify">${icon("qr", 14)} QR सत्यापन</button>
                </div>`
              : `<form class="be-stack-sm" data-form="mobile-lookup">
                  <div class="be-field">
                    <label for="login-mobile">10 अंकों का मोबाइल नंबर *</label>
                    <input id="login-mobile" name="mobile" type="tel" inputmode="numeric" maxlength="10" placeholder="उदा. 9XXXXXXXXX" required />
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
      <section class="be-auth-card" style="margin:0 14px">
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
                  <div class="be-field">
                    <label for="pin-input">अपना 4 से 6 अंकों का PIN दर्ज करें *</label>
                    <input id="pin-input" name="pin" type="password" inputmode="numeric" maxlength="6" minlength="4" placeholder="••••" required autofocus style="text-align:center;font-size:22px;letter-spacing:0.35em" />
                  </div>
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
                <label for="reg-mobile">मोबाइल नंबर *</label>
                <input id="reg-mobile" name="mobile" type="tel" maxlength="10" value="${esc(mobile)}" required />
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
                    <div class="be-field"><label for="reg-pw">मजबूत पासवर्ड (कम से कम 8 अक्षर) *</label><input id="reg-pw" name="password" type="password" minlength="8" required /></div>
                    <div class="be-field"><label for="reg-pw2">पासवर्ड पुष्टि *</label><input id="reg-pw2" name="confirmPassword" type="password" minlength="8" required /></div>
                  </div>`
                : `<div class="be-grid-2">
                    <div class="be-field"><label for="reg-pin">नया सुरक्षा PIN बनाएँ (4–6 अंक) *</label><input id="reg-pin" name="pin" type="password" inputmode="numeric" maxlength="6" minlength="4" placeholder="कमजोर PIN न रखें" required /></div>
                    <div class="be-field"><label for="reg-pin2">PIN पुनः दर्ज करें *</label><input id="reg-pin2" name="confirmPin" type="password" inputmode="numeric" maxlength="6" minlength="4" placeholder="दोबारा वही PIN लिखें" required /></div>
                  </div>`
            }

            ${
              s.membershipEnabled
                ? `<label class="be-card be-card--warm" style="display:flex;align-items:center;gap:10px;padding:12px;cursor:pointer">
                    <input type="checkbox" name="joinMembership" checked style="width:20px;height:20px;accent-color:#147A46" />
                    <span><b style="color:#0F6037">निःशुल्क सदस्यता से अभी जुड़ें</b><br/><small class="be-hint">${s.membershipAutoApprove ? "तुरंत डिजिटल QR सदस्यता ID कार्ड प्राप्त करें।" : "प्रशासक की स्वीकृति उपरांत कार्ड जारी होगा।"}</small></span>
                  </label>`
                : ""
            }

            <button type="submit" class="be-btn be-btn--primary be-btn--full">पंजीकरण पूरा करें</button>
            ${cloud ? `<button type="button" class="be-btn be-btn--full" data-act="google-signin">🌐 Google से जुड़ें</button>` : ""}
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

export function renderAdminLogin() {
  const s = getDb().settings;
  const u = currentUser();
  const nonAdminSignedIn = Boolean(u && !u.adminRole);
  const cloud = isCloudMode();
  const needsFirstSetup = !cloud && !hasSuperAdmin();
  const logo = brandLogoUrl();

  const nonAdminNotice = nonAdminSignedIn
    ? `<div class="be-alert be-alert--danger" data-testid="non-admin-blocked">
        <b>⛔ अनधिकृत एक्सेस रोका गया (Access Restricted)</b>
        <span>आप अभी सामान्य उपयोगकर्ता <b>${esc(u.name)}</b> के रूप में लॉगिन हैं। Admin Dashboard केवल अधिकृत Admin खाते से खुलेगा।</span>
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
          <p>अलग Admin पोर्टल (/#admin) · कोई Hardcoded पासवर्ड नहीं</p>
        </div>
        <div class="be-auth-body">
          ${nonAdminNotice}
          <div class="be-alert be-alert--info">
            <b>एक बार का सुरक्षित सेटअप (केवल Local Mode):</b>
            <span>खाता बनते ही यह सेटअप फ़ॉर्म स्थायी रूप से बंद हो जाएगा। (Cloud Mode में Super Admin केवल Firebase Console से बनता है और Verified Email अनिवार्य होता है।)</span>
          </div>
          <form class="be-stack-sm" data-form="admin-first-setup">
            <div class="be-grid-2">
              <div class="be-field"><label for="sa-name">मुख्य प्रशासक का नाम *</label><input id="sa-name" name="name" placeholder="अपना पूरा नाम" required /></div>
              <div class="be-field"><label for="sa-mobile">Admin मोबाइल नंबर (Login ID) *</label><input id="sa-mobile" name="mobile" type="tel" inputmode="numeric" maxlength="10" placeholder="10 अंकों का मोबाइल नंबर" required /></div>
            </div>
            ${locationPickerHtml({ prefix: "saloc", value: {}, required: true })}
            <div class="be-grid-2">
              <div class="be-field"><label for="sa-pin">मजबूत सुरक्षा PIN (4–6 अंक) *</label><input id="sa-pin" name="pin" type="password" inputmode="numeric" maxlength="6" minlength="4" placeholder="••••" required /></div>
              <div class="be-field"><label for="sa-pin2">PIN पुष्टि *</label><input id="sa-pin2" name="confirmPin" type="password" inputmode="numeric" maxlength="6" minlength="4" placeholder="••••" required /></div>
            </div>
            <button type="submit" class="be-btn be-btn--maroon be-btn--full">${icon("shield", 18)} Super Admin बनाएँ और Console खोलें</button>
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
        <p>केवल अधिकृत एवं Verified प्रशासकों हेतु</p>
      </div>
      <div class="be-auth-body">
        ${nonAdminNotice}
        ${
          cloud
            ? `<div class="be-alert be-alert--info">
                <b>🔒 Email Verified अनिवार्य:</b>
                <span>Cloud Mode में केवल <code>emailVerified: true</code> एवं अधिकृत <code>adminRole</code> वाले खाते प्रवेश कर सकते हैं।</span>
              </div>
              <form class="be-stack-sm" data-form="admin-email-login">
                <div class="be-field"><label for="adm-email">Admin ईमेल *</label><input id="adm-email" name="email" type="email" required /></div>
                <div class="be-field"><label for="adm-pw">पासवर्ड *</label><input id="adm-pw" name="password" type="password" minlength="6" required /></div>
                <button type="submit" class="be-btn be-btn--maroon be-btn--full">${icon("shield", 18)} Admin Console खोलें</button>
              </form>
              <button type="button" class="be-btn be-btn--full" data-act="google-admin-signin">🌐 Verified Google Admin Login</button>`
            : `<form class="be-stack-sm" data-form="admin-login">
                <div class="be-field"><label for="adm-mobile">Admin मोबाइल नंबर (Login ID) *</label><input id="adm-mobile" name="mobile" type="tel" inputmode="numeric" maxlength="10" placeholder="10 अंकों का Admin ID" required /></div>
                <div class="be-field"><label for="adm-pin">सुरक्षा PIN *</label><input id="adm-pin" name="pin" type="password" inputmode="numeric" maxlength="6" minlength="4" placeholder="••••" required /></div>
                <button type="submit" class="be-btn be-btn--maroon be-btn--full">${icon("shield", 18)} Admin Console खोलें</button>
              </form>`
        }
        <button type="button" class="be-btn be-btn--full" data-act="go-users-site">${icon("back", 16)} मुख्य Users वेबसाइट पर वापस जाएँ</button>
      </div>
    </section>
  `;
}
