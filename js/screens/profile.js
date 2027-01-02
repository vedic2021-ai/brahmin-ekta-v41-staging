/* ============================================================================
   BRAHMIN EKTA — Profile, Account, Membership, Edit Profile, Settings & Help
   Screens: profile, account, membership, editprofile, settings, help
   ============================================================================ */

import { APP_CONFIG } from "../config.js";
import { esc } from "../utils/crypto.js";
import {
  WELCOME_STATUS_META,
  getLatestWelcomeForUser,
  getUserWelcomeConsent,
  getWelcomeSettings,
} from "../utils/welcome.js";
import { icon } from "../components/icons.js";
import { avatarHtml, backBar, locationPickerHtml } from "../components/ui.js";
import { formatLocation } from "../data/india-locations.js";
import { getProfileCompletionStatus } from "./cards.js";
import {
  getDb,
  currentUser,
  isMember,
  approvedLeaderApp,
  getAppointmentLetterForUser,
  canAccessAdmin,
} from "../services/store.js";

export function renderProfile() {
  const db = getDb();
  const s = db.settings || {};
  const org = db.orgProfile || {};
  const u = currentUser();
  const comp = getProfileCompletionStatus(u);
  const mem = isMember(u);
  const la = approvedLeaderApp(u);
  const appt = getAppointmentLetterForUser(u?.id);
  const pendingApp = !la ? (db.leaderApps || []).find((a) => a.userId === u?.id && (a.status === "pending" || a.status === "info")) : null;
  const lastRevokedApp = !la && !pendingApp ? (db.leaderApps || []).find((a) => a.userId === u?.id && (a.status === "revoked" || a.status === "rejected" || a.status === "suspended")) : null;

  const wCfg = getWelcomeSettings(s);
  const wLast = getLatestWelcomeForUser(u?.id, u?.mobile);
  const wMeta = wLast ? (WELCOME_STATUS_META[wLast.status] || WELCOME_STATUS_META.in_app_shown) : WELCOME_STATUS_META.pending_consent;
  const wConsent = getUserWelcomeConsent(u?.id || u?.mobile);
  const waNum = String(s.supportWhatsApp || "").replace(/\D/g, "");
  const waHref = waNum ? `https://wa.me/${waNum}?text=${encodeURIComponent("🙏 नमस्ते, मुझे ब्राह्मण एकता ऐप के संबंध में सहायता चाहिए।")}` : "";
  const officeAddress = s.officeAddress || org.address || "";
  const officePhone = s.helplinePhone || org.phone || "";
  const officeEmail = s.supportEmail || org.email || "";

  // Step 1 -> 2 -> 3 -> 4 status tracker (ZERO repeat/confusing options!)
  const step1Done = comp.complete;
  const step2Done = Boolean(step1Done && mem);
  const step3Done = Boolean(la);
  const step4Done = Boolean(la && appt && appt.status !== "revoked");
  const curStep = !step1Done ? 1 : !step2Done ? 2 : !step3Done ? 3 : 4;
  const completedCount = comp.checks.filter((c) => c.ok).length;
  const pct = Math.round((completedCount / comp.checks.length) * 100);

  return `
    <div class="be-stack" data-screen="profile">
      ${backBar("home", "होम पर वापस")}
      <div class="be-card be-card--warm">
        <div class="be-row" style="gap:14px">
          ${avatarHtml(u, true)}
          <div style="flex:1;min-width:0;overflow-wrap:anywhere">
            <h2 style="color:#4A0B13">${esc(u?.name)}</h2>
            <p class="be-hint">📞 +91 ${esc(u?.mobile)}${u?.gotra ? ` · गोत्र: ${esc(u.gotra)}` : ""}</p>
            <p class="be-hint">📍 ${esc(formatLocation(u?.location))}</p>
            <div class="be-row" style="margin-top:8px;flex-wrap:wrap;gap:6px">
              ${
                la
                  ? `<span class="be-chip be-chip--gold">★ पदाधिकारी: ${esc(la.designation.split("(")[0].trim())}</span>`
                  : mem && comp.complete
                  ? `<span class="be-chip be-chip--green">✓ सक्रिय सदस्य · ${esc(u.memberNo)}</span>`
                  : pendingApp
                  ? `<span class="be-chip be-chip--saffron">⏳ आवेदन समीक्षाधीन</span>`
                  : `<span class="be-chip">प्रोफ़ाइल ${pct}% पूर्ण</span>`
              }
            </div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:14px" data-journey-steps="true" data-current-step="${curStep}">
          ${[
            [1, "1. प्रोफ़ाइल", step1Done],
            [2, "2. सदस्यता", step2Done],
            [3, "3. पद आवेदन", step3Done || Boolean(pendingApp)],
            [4, "4. नियुक्ति पत्र", step4Done],
          ]
            .map(
              ([num, label, done]) => `<div style="text-align:center;padding:6px 4px;border-radius:10px;font-size:10.5px;font-weight:700;border:1.5px solid ${done ? "#147A46" : num === curStep ? "#E86A17" : "#E5D5C5"};background:${done ? "#E3F7EC" : num === curStep ? "#FFF4E4" : "#FFFFFF"};color:${done ? "#0F6037" : num === curStep ? "#B45309" : "#7D595D"}">
                ${done ? "✅" : num === curStep ? "👉" : "○"} ${esc(label)}
              </div>`
            )
            .join("")}
        </div>
      </div>

      ${
        !comp.complete
          ? `<section class="be-card be-card--warm" data-profile-card-gate="locked" style="border:2px solid #E86A17">
              <div class="be-row-between" style="flex-wrap:wrap;gap:6px">
                <h3 class="be-card__title" style="margin:0;color:#6B141E">${icon("id", 18)} STEP 1 — प्रोफ़ाइल 100% पूरा करें</h3>
                <span class="be-chip be-chip--saffron">${completedCount}/${comp.checks.length} पूर्ण</span>
              </div>
              <p style="font-size:13px;font-weight:700;color:#4A0B13;margin:8px 0 10px">
                कृपया पहले अपनी प्रोफाइल पूरी जानकारी और फोटो के साथ भरें। इसके बाद आपका Membership ID Card उपलब्ध होगा।
              </p>
              <div class="be-profile-gate-list">
                ${comp.checks
                  .map(
                    (c) => `<div class="be-profile-gate-item ${c.ok ? "is-done" : "is-miss"}">
                      <span>${c.ok ? "✅" : "⚠️"} ${esc(c.label)}</span>
                      <small>${c.ok ? "पूर्ण" : "बाकी"}</small>
                    </div>`
                  )
                  .join("")}
              </div>
              <button type="button" class="be-btn be-btn--primary be-btn--full" style="margin-top:10px" data-act="nav" data-screen="editprofile">${icon("edit", 16)} प्रोफ़ाइल व फ़ोटो पूरा करें →</button>
              <small class="be-hint" style="display:block;text-align:center;margin-top:6px">नोट: Profile Photo केवल आपके ID Card के लिए है (User Listing में फ़ोटो अपलोड बंद ही है)।</small>
            </section>`
          : !mem
          ? `<section class="be-card be-card--warm" data-profile-membership-step="true">
              <h3 class="be-card__title" style="color:#6B141E">${icon("star", 18)} STEP 2 — निःशुल्क सदस्यता सक्रिय करें</h3>
              ${
                u?.memberStatus === "pending"
                  ? `<div class="be-alert"><b>⏳ सदस्यता स्वीकृति लंबित है</b><span>Admin स्वीकृति के बाद आपका Membership ID Card यहाँ स्वतः दिखाई देगा।</span></div>`
                  : `<p class="be-hint" style="margin-bottom:10px">आपकी प्रोफ़ाइल और फ़ोटो 100% पूर्ण है! अब निःशुल्क सदस्यता सक्रिय करें और तुरंत अपना QR सत्यापित Membership ID Card पाएँ।</p>
                     <button type="button" class="be-btn be-btn--green be-btn--full" data-act="join-membership" ${!s.membershipEnabled ? "disabled" : ""}>★ अभी निःशुल्क सदस्यता प्राप्त करें</button>`
              }
            </section>`
          : la
          ? `<section class="be-card be-card--warm" data-profile-officer-card="true" style="border:2px solid #D4AF37">
              <div class="be-row-between" style="flex-wrap:wrap;gap:6px;margin-bottom:8px">
                <h3 class="be-card__title" style="margin:0;color:#6B141E">${icon("award", 18)} पदाधिकारी (Office Bearer) ID कार्ड</h3>
                <span class="be-chip be-chip--gold">★ ${esc(la.officerNo)}</span>
              </div>
              <div class="be-card-preview">
                <canvas id="canvas-profile-officer-card" width="900" height="560" aria-label="पदाधिकारी ID कार्ड" style="max-width:100%;width:100%;border-radius:10px"></canvas>
                <div class="be-row" style="justify-content:center;flex-wrap:wrap;gap:6px">
                  <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="dl-card-png" data-kind="profile-officer">${icon("download", 15)} PNG डाउनलोड</button>
                  <button type="button" class="be-btn be-btn--maroon be-btn--sm" data-act="dl-card-pdf" data-kind="profile-officer">${icon("file", 15)} PDF डाउनलोड</button>
                  <button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="nav" data-screen="verify" data-code="${esc(la.officerNo)}">${icon("qr", 15)} QR सत्यापन</button>
                </div>
              </div>
            </section>
            ${
              appt
                ? `<section class="be-card be-card--warm" data-profile-appt-card="true" style="border:2px solid ${appt.status === "revoked" ? "#DC2626" : "#6B141E"}">
                    <div class="be-row-between" style="flex-wrap:wrap;gap:6px;margin-bottom:8px">
                      <h3 class="be-card__title" style="margin:0;color:#4A0B13">${icon("file", 18)} आधिकारिक नियुक्ति पत्र (Appointment Letter)</h3>
                      <span class="be-chip ${appt.status === "revoked" ? "be-chip--red" : "be-chip--green"}">${esc(appt.letterNo)} · ${appt.status === "revoked" ? "निरस्त" : "सक्रिय"}</span>
                    </div>
                    <p class="be-hint" style="margin:0 0 8px"><b>${esc(appt.designation)}</b> · ${esc(appt.orgName || "ब्राह्मण एकता")} · दिनांक: <b>${esc(appt.issueDate || "—")}</b></p>
                    <div class="be-card-preview">
                      <canvas id="canvas-profile-appt-letter" width="900" height="1240" aria-label="आधिकारिक नियुक्ति पत्र" style="max-width:440px;width:100%;border-radius:8px;border:1px solid var(--be-border)"></canvas>
                      <div class="be-row" style="justify-content:center;flex-wrap:wrap;gap:6px">
                        <button type="button" class="be-btn be-btn--maroon be-btn--sm" data-act="dl-card-pdf" data-kind="profile-appt">${icon("file", 15)} PDF डाउनलोड</button>
                        <button type="button" class="be-btn be-btn--green be-btn--sm" data-act="share-appointment" data-code="${esc(appt.letterNo)}">${icon("share", 15)} शेयर करें</button>
                        <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="dl-card-png" data-kind="profile-appt">${icon("download", 15)} PNG</button>
                        <button type="button" class="be-btn be-btn--sm" data-act="print-doc" data-cid="canvas-profile-appt-letter" data-title="Appointment Letter - ${esc(appt.letterNo)}">🖨️ प्रिंट</button>
                      </div>
                    </div>
                  </section>`
                : ""
            }`
          : `<section class="be-card be-card--warm" data-profile-member-card="true" style="border:2px solid #147A46">
              <div class="be-row-between" style="flex-wrap:wrap;gap:6px;margin-bottom:8px">
                <h3 class="be-card__title" style="margin:0;color:#0F6037">${icon("id", 18)} मेरा Membership ID कार्ड</h3>
                <span class="be-chip be-chip--green">✓ ${esc(u.memberNo)}</span>
              </div>
              <div class="be-card-preview">
                <canvas id="canvas-profile-member-card" width="900" height="560" aria-label="सदस्य डिजिटल ID कार्ड" style="max-width:100%;width:100%;border-radius:10px"></canvas>
                <div class="be-row" style="justify-content:center;flex-wrap:wrap;gap:6px">
                  <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="dl-card-png" data-kind="profile-member">${icon("download", 15)} PNG डाउनलोड</button>
                  <button type="button" class="be-btn be-btn--maroon be-btn--sm" data-act="dl-card-pdf" data-kind="profile-member">${icon("file", 15)} PDF डाउनलोड</button>
                  <button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="nav" data-screen="verify" data-code="${esc(u.memberNo)}">${icon("qr", 15)} QR सत्यापन</button>
                </div>
              </div>
              <small class="be-hint" style="display:block;text-align:center;margin-top:6px">प्रोफ़ाइल में कोई भी जानकारी बदलने पर यह ID कार्ड स्वतः अपडेट हो जाता है।</small>
            </section>
            ${
              pendingApp
                ? `<section class="be-card" data-profile-officer-status="pending" style="border:1.5px solid #E86A17;background:#FFFBEB">
                    <div class="be-row-between" style="flex-wrap:wrap;gap:6px">
                      <b style="color:#92400E;font-size:14px">⏳ पदाधिकारी आवेदन समीक्षाधीन (${esc(pendingApp.status.toUpperCase())})</b>
                      <span class="be-chip be-chip--saffron">${esc(pendingApp.designation)}</span>
                    </div>
                    <p class="be-hint" style="margin:6px 0 0">स्तर: <b>${esc(pendingApp.level)}</b> · क्षेत्र: <b>${esc(pendingApp.area)}</b>${pendingApp.adminNote ? `<br/>Admin टिप्पणी: <b>${esc(pendingApp.adminNote)}</b>` : ""}</p>
                    <small class="be-hint" style="display:block;margin-top:6px">Admin स्वीकृति के बाद आपका पदाधिकारी ID कार्ड व नियुक्ति पत्र यहीं स्वतः दिखाई देगा।</small>
                  </section>`
                : `<section class="be-card" data-profile-officer-apply-cta="true">
                    ${
                      lastRevokedApp
                        ? `<div class="be-alert be-alert--danger" style="font-size:11.5px;margin-bottom:8px">
                            <span>पूर्व आवेदन/पद (${esc(lastRevokedApp.designation)}) की स्थिति: <b>${esc(lastRevokedApp.status.toUpperCase())}</b>। नियम के अनुसार आप नया आवेदन कर सकते हैं।</span>
                          </div>`
                        : ""
                    }
                    <h3 class="be-card__title" style="margin:0 0 6px;color:#6B141E">${icon("award", 18)} STEP 3 — पदाधिकारी बनें</h3>
                    <p class="be-hint" style="margin:0 0 10px">आपकी सदस्यता व ID कार्ड सक्रिय है। अब आप उपलब्ध पद चुनकर पदाधिकारी पद के लिए आवेदन कर सकते हैं।</p>
                    <button type="button" class="be-btn be-btn--gold be-btn--full" data-act="nav" data-screen="lapply">${icon("award", 16)} पदाधिकारी पद के लिए आवेदन करें →</button>
                  </section>`
            }`
      }

      <div class="be-tile-list">
        <button type="button" class="be-menu-tile" data-act="nav" data-screen="editprofile">
          <span class="be-menu-tile__ic">${icon("edit", 18)}</span>
          <span class="be-menu-tile__txt"><b>Edit Profile (प्रोफ़ाइल व फ़ोटो बदलें)</b><small>नाम, गोत्र, पता और Profile Photo Upload/Change</small></span>
        </button>

        ${
          waHref
            ? `<a class="be-menu-tile" href="${esc(waHref)}" target="_blank" rel="noopener" style="text-decoration:none">
                <span class="be-menu-tile__ic" style="background:#E3F7EC;color:#147A46">${icon("phone", 18)}</span>
                <span class="be-menu-tile__txt"><b>WhatsApp Support</b><small>सीधे WhatsApp पर सहायता लें</small></span>
              </a>`
            : `<button type="button" class="be-menu-tile" data-act="nav" data-screen="help">
                <span class="be-menu-tile__ic">${icon("phone", 18)}</span>
                <span class="be-menu-tile__txt"><b>WhatsApp Support</b><small>सहायता केंद्र खोलें</small></span>
              </button>`
        }

        <button type="button" class="be-menu-tile" data-act="nav" data-screen="upin">
          <span class="be-menu-tile__ic">${icon("lock", 18)}</span>
          <span class="be-menu-tile__txt"><b>PIN Settings (लॉगिन PIN बदलें)</b><small>अपना सुरक्षा PIN अपडेट करें</small></span>
        </button>

        ${
          wCfg.welcomeEnabled
            ? `<div class="be-welcome-profile-card" data-welcome-profile-card="true">
                <div class="be-row-between" style="gap:8px;flex-wrap:wrap">
                  <b style="color:#6B141E;font-size:13px">🙏 Welcome Message (WhatsApp / SMS)</b>
                  <span class="be-chip ${wMeta.cls}" style="font-size:10px">${esc(wMeta.label)}</span>
                </div>
                <p class="be-hint" style="font-size:11.5px;margin:4px 0 8px">निःशुल्क पंजीकरण स्वागत संदेश देखें या सहमति देकर अपने WhatsApp/SMS पर खोलें। PIN कभी नहीं भेजा जाता।</p>
                <div class="be-row" style="flex-wrap:wrap;gap:6px">
                  <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="open-welcome-modal">📨 संदेश देखें / भेजें</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="toggle-welcome-consent">${wConsent ? "✅ सहमति सक्रिय (बदलें)" : "☐ सहमति दें"}</button>
                </div>
              </div>`
            : ""
        }
      </div>

      ${
        officeAddress || officePhone || officeEmail
          ? `<section class="be-card be-profile-office" data-profile-office="true">
              <h3 class="be-card__title">${icon("globe", 18)} Office Address एवं Contact Information</h3>
              <div class="be-stack-sm" style="font-size:13.5px">
                ${officeAddress ? `<div>📍 <b>पता:</b> ${esc(officeAddress)}</div>` : ""}
                ${officePhone ? `<div>📞 <b>फ़ोन:</b> <a href="tel:${esc(officePhone.replace(/[^+\d]/g, ""))}" style="color:#6B141E;font-weight:700">${esc(officePhone)}</a></div>` : ""}
                ${officeEmail ? `<div>✉️ <b>संपर्क:</b> ${esc(officeEmail)}</div>` : ""}
              </div>
            </section>`
          : ""
      }

      <button type="button" class="be-btn be-btn--danger" data-act="logout">${icon("logout", 18)} लॉगआउट करें</button>
    </div>
  `;
}

export function renderAccount() {
  const u = currentUser();
  return `
    <div class="be-stack" data-screen="account">
      ${backBar("profile", "प्रोफ़ाइल पर वापस")}
      <div class="be-card">
        <h2 class="be-card__title">${icon("shield", 20)} खाता एवं सुरक्षा जानकारी</h2>
        <div class="be-table-wrap">
          <table class="be-table">
            <tr><th>नाम</th><td>${esc(u?.name)}</td></tr>
            <tr><th>मोबाइल नंबर</th><td>+91 ${esc(u?.mobile)}</td></tr>
            <tr><th>रोल / स्थिति</th><td>${esc(u?.role)} · ${esc(u?.status)}</td></tr>
            <tr><th>PIN सुरक्षा विधि</th><td><span class="be-chip be-chip--green">PBKDF2-SHA256 (100,000 iter · Salted)</span></td></tr>
            <tr><th>Brute-Force सुरक्षा</th><td>5 गलत प्रयास पर 15 मिनट का लॉकआउट</td></tr>
          </table>
        </div>
        <div class="be-row" style="margin-top:14px">
          <button type="button" class="be-btn be-btn--primary" data-act="nav" data-screen="upin">${icon("lock", 16)} PIN बदलें</button>
          <button type="button" class="be-btn be-btn--danger" data-act="logout">${icon("logout", 16)} लॉगआउट</button>
        </div>
      </div>
    </div>
  `;
}

export function renderMembership() {
  const u = currentUser();
  const db = getDb();
  const mem = isMember(u);
  return `
    <div class="be-stack" data-screen="membership">
      ${backBar("profile", "प्रोफ़ाइल पर वापस")}
      <div class="be-card be-card--warm">
        <h2 class="be-card__title">${icon("star", 20)} निःशुल्क सदस्यता (Free Membership)</h2>
        ${
          mem
            ? `<div class="be-alert be-alert--green">
                <b>✅ आपकी निःशुल्क सदस्यता सक्रिय है!</b>
                <span>सदस्यता संख्या: <b>${esc(u.memberNo)}</b> · जारी तिथि: ${esc(u.memberSince)}</span>
              </div>
              <div class="be-row" style="margin-top:12px">
                <button type="button" class="be-btn be-btn--primary" data-act="nav" data-screen="idcard">${icon("id", 18)} डिजिटल QR ID कार्ड देखें</button>
                <button type="button" class="be-btn be-btn--gold" data-act="nav" data-screen="lapply">${icon("award", 18)} पदाधिकारी आवेदन करें</button>
              </div>`
            : u?.memberStatus === "pending"
            ? `<div class="be-alert"><b>⏳ सदस्यता आवेदन लंबित है</b><span>प्रशासक द्वारा शीघ्र समीक्षा की जाएगी।</span></div>`
            : `<p class="be-hint" style="margin-bottom:12px">ब्राह्मण एकता की सदस्यता 100% निःशुल्क है। कोई शुल्क या कार्ड विवरण नहीं माँगा जाता।</p>
              <ul style="margin-bottom:14px;display:grid;gap:6px;font-size:13.5px">
                <li>✓ QR कोड सत्यापित डिजिटल परिचय पत्र (PNG / PDF)</li>
                <li>✓ अखिल भारतीय पदाधिकारी आवेदन का अधिकार</li>
                <li>✓ राज्य व जिला स्तरीय सूचनाएँ व सहयोग</li>
              </ul>
              <button type="button" class="be-btn be-btn--green be-btn--full" data-act="join-membership" ${!db.settings.membershipEnabled ? "disabled" : ""}>
                ★ अभी निःशुल्क सदस्यता प्राप्त करें
              </button>`
        }
      </div>
    </div>
  `;
}

export function renderEditProfile(params = {}) {
  const u = currentUser();
  const loc = params.location || u?.location || {};
  return `
    <div class="be-stack" data-screen="editprofile">
      ${backBar("profile", "प्रोफ़ाइल पर वापस")}
      <div class="be-card">
        <h2 class="be-card__title">${icon("edit", 20)} प्रोफ़ाइल संपादित करें</h2>
        <form class="be-stack-sm" data-form="edit-profile">
          <div class="be-row" style="gap:12px;align-items:flex-start">
            <div id="ep-photo-preview" class="be-ep-preview">${avatarHtml(u, true)}</div>
            <div class="be-field" style="flex:1;min-width:0">
              <label for="ep-photo">प्रोफ़ाइल फ़ोटो अपलोड / बदलें * (ID Card हेतु अनिवार्य)</label>
              <input id="ep-photo" name="photoFile" type="file" accept="image/jpeg,image/png,image/webp" />
              <small class="be-hint">केवल JPG, PNG या WebP (अधिकतम 5 MB) · स्वतः Compress होगी। (Listing में फ़ोटो अपलोड अलग से बंद है।)</small>
              <small id="ep-photo-status" class="be-hint" style="display:none;color:#147A46;font-weight:600"></small>
              ${
                u?.photo
                  ? `<label class="be-row" style="font-size:12px;margin-top:4px;gap:6px"><input type="checkbox" name="removePhoto" style="width:15px;height:15px" /> वर्तमान फ़ोटो हटाएँ</label>`
                  : ""
              }
            </div>
          </div>
          <div class="be-grid-2">
            <div class="be-field">
              <label for="ep-name">पूरा नाम *</label>
              <input id="ep-name" name="name" value="${esc(u?.name || "")}" required />
            </div>
            <div class="be-field">
              <label for="ep-gotra">गोत्र (Gotra) *</label>
              <input id="ep-gotra" name="gotra" list="ep-gotra-list" value="${esc(u?.gotra || "")}" placeholder="उदा. भारद्वाज, कश्यप..." required ${u?.gotra === "ज्ञात नहीं" ? "readonly" : ""} />
              <datalist id="ep-gotra-list">
                ${["भारद्वाज", "कश्यप", "वशिष्ठ", "विश्वामित्र", "गौतम", "अत्रि", "जमदग्नि", "शांडिल्य", "गर्ग", "पाराशर", "कौशिक", "भृगु", "वत्सा", "कौण्डिन्य", "अंगिरस", "मुद्गल", "उत्थ्य", "सांकृति", "हरित", "कपिल", "सूर्यध्वज", "सावर्णि"].map((g) => `<option value="${g}"></option>`).join("")}
              </datalist>
              <label style="display:inline-flex;align-items:center;gap:6px;margin-top:4px;font-size:11px;color:#6B141E;cursor:pointer">
                <input type="checkbox" id="ep-gotra-unknown" name="gotraUnknown" value="1" ${u?.gotra === "ज्ञात नहीं" ? "checked" : ""} style="width:15px;height:15px;accent-color:#E86A17" />
                <span>गोत्र ज्ञात नहीं है</span>
              </label>
            </div>
            <div class="be-field">
              <label for="ep-blood">रक्त समूह</label>
              <select id="ep-blood" name="bloodGroup">
                <option value="">— चुनें —</option>
                ${["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"]
                  .map((g) => `<option value="${g}" ${u?.bloodGroup === g ? "selected" : ""}>${g}</option>`)
                  .join("")}
              </select>
            </div>
          </div>
          <div class="be-field">
            <label for="ep-bio">संक्षिप्त परिचय</label>
            <textarea id="ep-bio" name="bio">${esc(u?.bio || "")}</textarea>
          </div>
          <b style="font-size:13.5px;color:#6B141E;margin-top:4px">📍 पता अपडेट करें (All India)</b>
          ${locationPickerHtml({ prefix: "eploc", value: loc, required: true })}
          <button type="submit" class="be-btn be-btn--primary" style="justify-self:start">${icon("check", 18)} परिवर्तन सुरक्षित करें</button>
        </form>
      </div>
    </div>
  `;
}

export function renderSettings() {
  return `
    <div class="be-stack" data-screen="settings">
      ${backBar("profile", "प्रोफ़ाइल पर वापस")}
      <div class="be-card">
        <h2 class="be-card__title">${icon("settings", 20)} ऐप सेटिंग्स एवं इंस्टॉल</h2>
        <div class="be-switch-row">
          <div><b>डिजिटल ऐप इंस्टॉल (PWA)</b><br/><small class="be-hint">होम स्क्रीन पर स्टैंडअलोन ऐप के रूप में इंस्टॉल करें</small></div>
          <button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="pwa-install">${icon("download", 14)} इंस्टॉल</button>
        </div>
        <div class="be-switch-row">
          <div><b>सुरक्षा एवं गोपनीयता</b><br/><small class="be-hint">आपकी जानकारी सुरक्षित रूप से संरक्षित रहती है</small></div>
          <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="account">${icon("lock", 14)} खाता सुरक्षा</button>
        </div>
        <div class="be-switch-row">
          <div><b>ऐप संस्करण</b><br/><small class="be-hint">नवीनतम वेब ऐप संस्करण</small></div>
          <span class="be-chip be-chip--green">v${esc(APP_CONFIG.VERSION)}</span>
        </div>
      </div>
    </div>
  `;
}

export function renderHelp() {
  const db = getDb();
  const s = db.settings;
  const org = db.orgProfile || {};
  const waNum = String(s.supportWhatsApp || "").replace(/\D/g, "");
  const waHref = `https://wa.me/${waNum}?text=${encodeURIComponent("🙏 नमस्ते, मुझे ब्राह्मण एकता ऐप के संबंध में सहायता चाहिए।")}`;
  return `
    <div class="be-stack" data-screen="help">
      ${backBar("profile", "प्रोफ़ाइल पर वापस")}
      <div class="be-card be-card--warm">
        <h2 class="be-card__title">${icon("globe", 20)} ${esc(org.name || s.appName)}</h2>
        ${org.mission ? `<p style="font-size:13.5px;margin-bottom:10px">${esc(org.mission)}</p>` : ""}
        <div class="be-stack-sm" style="font-size:13px;margin-bottom:12px">
          ${org.regNo ? `<div>📋 पंजीकरण सं.: <b>${esc(org.regNo)}</b> ${org.founded ? `· स्थापना: ${esc(org.founded)}` : ""}</div>` : ""}
          ${org.address || s.officeAddress ? `<div>📍 पता: <b>${esc(org.address || s.officeAddress)}</b></div>` : ""}
          ${s.helplinePhone || org.phone ? `<div>📞 हेल्पलाइन: <b>${esc(s.helplinePhone || org.phone)}</b></div>` : ""}
          ${s.supportEmail || org.email ? `<div>✉️ ईमेल: <b>${esc(s.supportEmail || org.email)}</b></div>` : ""}
        </div>
        <div class="be-row">
          <a class="be-btn be-btn--green" href="${esc(waHref)}" target="_blank" rel="noopener">${icon("phone", 18)} WhatsApp पर सहायता लें</a>
          <button type="button" class="be-btn be-btn--primary" data-act="nav" data-screen="report">${icon("flag", 18)} नई शिकायत दर्ज करें</button>
        </div>
      </div>

      <div class="be-card">
        <h3 class="be-card__title">${icon("help", 18)} अक्सर पूछे जाने वाले प्रश्न (FAQ)</h3>
        <div class="be-stack-sm" style="font-size:13.5px">
          <div><b>1. क्या सदस्यता का कोई शुल्क है?</b><br/><span class="be-hint">नहीं! ब्राह्मण एकता की सदस्यता एवं डिजिटल QR ID कार्ड पूरी तरह निःशुल्क हैं।</span></div>
          <div><b>2. ऐप को मोबाइल में कैसे इंस्टॉल करें?</b><br/><span class="be-hint">वेबसाइट के हेडर में चमकते हुए <b>"INSTALL NOW"</b> बटन पर टैप करें और निर्देश का पालन करें।</span></div>
          <div><b>3. पदाधिकारी कैसे बनें?</b><br/><span class="be-hint">सक्रिय सदस्य <b>प्रोफ़ाइल → पदाधिकारी आवेदन</b> से अपने राज्य, जिला या तहसील स्तर पर आवेदन कर सकते हैं।</span></div>
        </div>
      </div>
    </div>
  `;
}
