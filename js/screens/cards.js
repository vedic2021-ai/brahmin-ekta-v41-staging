/* ============================================================================
   BRAHMIN EKTA — Digital QR ID Cards, Appointment Letter, Role Help & Verify
   Screens: idcard, officercard, appointment, rolehelp, verify
   ============================================================================ */

import { esc } from "../utils/crypto.js";
import { icon } from "../components/icons.js";
import { backBar, brandLogoUrl } from "../components/ui.js";
import { currentUser, isMember, approvedLeaderApp, getAppointmentLetterForUser, verifyByCode } from "../services/store.js";

export function renderRoleHelp(kind = "member") {
  const isOff = kind === "officer";
  return `
    <div class="be-stack" data-screen="rolehelp">
      ${backBar("home", "होम पर वापस")}
      <div class="be-card be-card--warm" style="text-align:center;padding:28px 18px">
        <img src="${esc(brandLogoUrl())}" width="74" height="74" alt="ब्राह्मण एकता" style="margin:0 auto 12px;border-radius:50%;border:3px solid #D4AF37;object-fit:cover" />
        <h2 style="color:#4A0B13">${isOff ? "यह सुविधा स्वीकृत पदाधिकारियों के लिए है" : "डिजिटल ID कार्ड के लिए निःशुल्क सदस्यता लें"}</h2>
        <p class="be-hint" style="margin:10px auto 18px;max-width:420px">
          ${
            isOff
              ? "पदाधिकारी ID कार्ड और आधिकारिक नियुक्ति पत्र डाउनलोड करने के लिए आपका पदाधिकारी आवेदन प्रशासक द्वारा स्वीकृत होना चाहिए।"
              : "कुछ ही सेकंड में निःशुल्क सदस्यता लेकर अपना QR कोड सत्यापित डिजिटल परिचय पत्र (PNG व PDF) डाउनलोड करें।"
          }
        </p>
        <div class="be-row" style="justify-content:center">
          <button type="button" class="be-btn be-btn--primary" data-act="nav" data-screen="${isOff ? "lapply" : "membership"}">
            ${isOff ? "पदाधिकारी आवेदन करें" : "निःशुल्क सदस्यता लें"}
          </button>
          <button type="button" class="be-btn" data-act="nav" data-screen="home">होम पर जाएँ</button>
        </div>
      </div>
    </div>
  `;
}

export function renderIdCard() {
  const u = currentUser();
  if (!isMember(u)) return renderRoleHelp("member");
  const la = approvedLeaderApp(u);
  return `
    <div class="be-stack" data-screen="idcard">
      ${backBar("profile", "प्रोफ़ाइल पर वापस")}
      <div class="be-card be-card--warm">
        <div class="be-row-between" style="margin-bottom:12px">
          <h2 class="be-card__title" style="margin:0">${icon("id", 22)} ${la ? "पदाधिकारी डिजिटल ID कार्ड" : "सदस्य डिजिटल ID कार्ड"}</h2>
          <span class="be-chip ${la ? "be-chip--gold" : "be-chip--green"}">
            ${la ? `★ पदाधिकारी · ${esc(la.designation.split("(")[0].trim())}` : `✓ सदस्य · ${esc(u.memberNo)}`}
          </span>
        </div>
        <div class="be-card-preview">
          <canvas id="canvas-member-card" width="900" height="560" aria-label="डिजिटल परिचय पत्र"></canvas>
          <div class="be-row" style="justify-content:center">
            <button type="button" class="be-btn be-btn--primary" data-act="dl-card-png" data-kind="member">${icon("download", 18)} PNG डाउनलोड</button>
            <button type="button" class="be-btn be-btn--maroon" data-act="dl-card-pdf" data-kind="member">${icon("file", 18)} PDF डाउनलोड</button>
            <button type="button" class="be-btn be-btn--gold" data-act="nav" data-screen="verify" data-code="${esc(la ? la.officerNo : u.memberNo)}">${icon("qr", 18)} QR सत्यापन</button>
          </div>
          <p class="be-hint">${la ? "आपका पद स्वीकृत होने पर यह ID Card स्वतः पदाधिकारी एवं आपके पदनाम के साथ अपडेट हो गया है।" : "सामान्य सदस्य का ID Card स्वतः अपडेट होता है जब Admin आपको कोई पद देते हैं।"}</p>
        </div>
      </div>
    </div>
  `;
}

export function renderOfficerCard() {
  const u = currentUser();
  const la = approvedLeaderApp(u);
  if (!la) return renderRoleHelp("officer");
  return `
    <div class="be-stack" data-screen="officercard">
      ${backBar("profile", "प्रोफ़ाइल पर वापस")}
      <div class="be-card be-card--warm">
        <div class="be-row-between" style="margin-bottom:12px">
          <h2 class="be-card__title" style="margin:0">${icon("award", 22)} पदाधिकारी (Office Bearer) ID कार्ड</h2>
          <span class="be-chip be-chip--gold">★ ${esc(la.officerNo)}</span>
        </div>
        <div class="be-card-preview">
          <canvas id="canvas-officer-card" width="900" height="560" aria-label="पदाधिकारी ID कार्ड"></canvas>
          <div class="be-row" style="justify-content:center">
            <button type="button" class="be-btn be-btn--primary" data-act="dl-card-png" data-kind="officer">${icon("download", 18)} PNG डाउनलोड</button>
            <button type="button" class="be-btn be-btn--maroon" data-act="dl-card-pdf" data-kind="officer">${icon("file", 18)} PDF डाउनलोड</button>
            <button type="button" class="be-btn be-btn--gold" data-act="nav" data-screen="appointment">${icon("file", 18)} नियुक्ति पत्र देखें</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderAppointment() {
  const u = currentUser();
  const appt = getAppointmentLetterForUser(u?.id);
  if (!appt) return renderRoleHelp("officer");
  const isRevoked = appt.status === "revoked";
  return `
    <div class="be-stack" data-screen="appointment">
      ${backBar("profile", "प्रोफ़ाइल पर वापस")}
      ${
        isRevoked
          ? `<div class="be-alert be-alert--err"><span>⚠️ <b>यह नियुक्ति पत्र निरस्त (Revoked) किया जा चुका है।</b> ${esc(appt.revokeReason || "")}</span></div>`
          : ""
      }
      <div class="be-card be-card--warm">
        <div class="be-row-between" style="margin-bottom:10px;flex-wrap:wrap;gap:8px">
          <h2 class="be-card__title" style="margin:0">${icon("file", 22)} आधिकारिक नियुक्ति पत्र</h2>
          <span class="be-chip ${isRevoked ? "be-chip--red" : "be-chip--gold"}">${esc(appt.letterNo)} · ${isRevoked ? "निरस्त" : "सक्रिय"}</span>
        </div>
        <p class="be-hint" style="margin:0 0 12px">
          <b>${esc(appt.designation)}</b> · ${esc(appt.orgName || "ब्राह्मण एकता")} · दिनांक: <b>${esc(appt.issueDate || "—")}</b>
        </p>
        <div class="be-card-preview">
          <canvas id="canvas-appt-letter" width="900" height="1240" aria-label="आधिकारिक नियुक्ति पत्र" style="max-width:620px;width:100%"></canvas>
          <div class="be-row" style="justify-content:center;flex-wrap:wrap">
            <button type="button" class="be-btn be-btn--primary" data-act="dl-card-png" data-kind="appointment">${icon("download", 18)} इमेज (PNG)</button>
            <button type="button" class="be-btn be-btn--maroon" data-act="dl-card-pdf" data-kind="appointment">${icon("file", 18)} PDF डाउनलोड (A4)</button>
            <button type="button" class="be-btn" data-act="print-doc" data-cid="canvas-appt-letter" data-title="Appointment Letter - ${esc(appt.letterNo)}">🖨️ प्रिंट / PDF सेव</button>
            <button type="button" class="be-btn be-btn--gold" data-act="nav" data-screen="verify" data-code="${esc(appt.letterNo)}">${icon("qr", 18)} QR सत्यापन जाँचें</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderVerify(params = {}) {
  const code = params.code || "";
  const result = params.cloudResult !== undefined ? params.cloudResult : (code ? verifyByCode(code) : null);
  const u = currentUser();
  return `
    <div class="be-stack" data-screen="verify">
      ${u ? backBar("home", "होम पर वापस") : backBar("login", "लॉगिन पर वापस")}
      <div class="be-card be-card--warm">
        <h2 class="be-card__title">${icon("qr", 22)} सार्वजनिक QR / पहचान संख्या सत्यापन केंद्र</h2>
        <p class="be-hint" style="margin-bottom:12px">किसी भी ब्राह्मण एकता राज्य-कोड सदस्यता कार्ड (<code>BE-UP-0001</code> / <code>BE-OD-0001</code> / पुराने <code>BE-IND-XXXX</code>) या पदाधिकारी नियुक्ति पत्र (<code>BE-OFF-UP-0001</code>) की प्रामाणिकता तुरंत जाँचें।</p>
        <form class="be-row" data-form="verify-code">
          <div class="be-field" style="flex:1;min-width:220px">
            <input name="code" value="${esc(code)}" placeholder="उदा. BE-UP-0001 या BE-OFF-UP-0001" required />
          </div>
          <button type="submit" class="be-btn be-btn--primary">${icon("search", 16)} सत्यापित करें</button>
        </form>

        ${
          result
            ? result.valid
              ? `<div class="be-alert be-alert--green" style="margin-top:16px">
                  <b style="font-size:16px">✅ सत्यापित एवं प्रामाणिक (VERIFIED)</b>
                  <span>प्रकार: <b>${esc(result.type)}</b></span>
                  <span>पहचान संख्या: <b>${esc(result.code)}</b></span>
                  <span>नाम: <b>${esc(result.name)}</b></span>
                  <span>पद: <b>${esc(result.designation)}</b></span>
                  <span>क्षेत्र: <b>${esc(result.area)}</b></span>
                  ${result.since ? `<span>जारी दिनांक: <b>${esc(result.since)}</b></span>` : ""}
                </div>`
              : `<div class="be-alert be-alert--danger" style="margin-top:16px">
                  <b>❌ रिकॉर्ड नहीं मिला (NOT VERIFIED)</b>
                  <span>संख्या “<b>${esc(result.code)}</b>” किसी सक्रिय सदस्य या स्वीकृत पदाधिकारी से मेल नहीं खाती।</span>
                </div>`
            : `<div class="be-row" style="margin-top:14px">
                <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="verify" data-code="BE-IND-XXXX">टेस्ट: BE-IND-XXXX</button>
                <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="verify" data-code="BE-OFF-XX-XXXX">टेस्ट: BE-OFF-XX-XXXX</button>
              </div>`
        }
      </div>
    </div>
  `;
}
