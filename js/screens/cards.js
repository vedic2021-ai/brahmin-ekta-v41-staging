/* ============================================================================
   BRAHMIN EKTA — Digital QR ID Cards, Appointment Letter, Role Help & Verify
   Screens: idcard, officercard, appointment, rolehelp, verify
   ============================================================================ */

import { esc } from "../utils/crypto.js";
import { icon } from "../components/icons.js";
import { backBar, brandLogoUrl } from "../components/ui.js";
import { getDb, currentUser, isMember, displayMemberCode, approvedLeaderApp, getAppointmentLetterForUser, verifyByCode } from "../services/store.js";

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

export function getProfileCompletionStatus(u) {
  const checks = [
    { key: "name", label: "पूरा नाम", ok: Boolean(String(u?.name || "").trim().length >= 2) },
    { key: "mobile", label: "WhatsApp मोबाइल नंबर", ok: Boolean(String(u?.mobile || "").replace(/\D/g, "").length >= 10) },
    { key: "gotra", label: "गोत्र (Gotra)", ok: Boolean(String(u?.gotra || "").trim()) },
    { key: "state", label: "राज्य व जिला", ok: Boolean(String(u?.location?.state || "").trim() && String(u?.location?.district || "").trim()) },
    { key: "address", label: "वर्तमान पता", ok: Boolean(String(u?.location?.localArea || "").trim() || String(u?.location?.block || "").trim()) },
    { key: "photo", label: "प्रोफ़ाइल फ़ोटो", ok: Boolean(String(u?.photo || "").trim()) },
  ];
  const missing = checks.filter((c) => !c.ok);
  return { complete: missing.length === 0, checks, missing };
}

export function renderIdCard() {
  const u = currentUser();
  if (!u) return renderRoleHelp("member");
  const comp = getProfileCompletionStatus(u);
  const officialMember = isMember(u);
  const cardCode = displayMemberCode(u);
  const db = getDb();
  const myApps = (db.leaderApps || [])
    .filter((a) => a.userId === u.id)
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  const la = approvedLeaderApp(u);
  const pendingApp = !la ? myApps.find((a) => a.status === "pending" || a.status === "info") : null;
  const rejectedApp = !la && !pendingApp ? myApps.find((a) => a.status === "rejected" || a.status === "revoked") : null;
  const appt = la ? getAppointmentLetterForUser(u.id) : null;
  const activeAppt = appt && appt.status !== "revoked" ? appt : null;

  const step1Done = comp.complete;
  const step2Done = comp.complete;
  const step3Done = Boolean(la);
  const step4Done = Boolean(activeAppt);

  const journeyBar = `
    <div class="be-journey-bar" role="list" aria-label="सदस्य यात्रा स्थिति">
      <div class="be-journey-step ${step1Done ? "is-done" : "is-cur"}" role="listitem"><span>${step1Done ? "✓" : "1"}</span><small>प्रोफ़ाइल</small></div>
      <div class="be-journey-step ${step2Done ? "is-done" : ""}" role="listitem"><span>${step2Done ? "✓" : "2"}</span><small>ID कार्ड</small></div>
      <div class="be-journey-step ${step3Done ? "is-done" : pendingApp ? "is-cur" : ""}" role="listitem"><span>${step3Done ? "✓" : "3"}</span><small>${pendingApp ? "PENDING" : "पद आवेदन"}</small></div>
      <div class="be-journey-step ${step4Done ? "is-done" : ""}" role="listitem"><span>${step4Done ? "✓" : "4"}</span><small>नियुक्ति पत्र</small></div>
    </div>`;

  if (!comp.complete) {
    return `
      <div class="be-stack" data-screen="idcard" data-idcard-locked="true">
        ${backBar("profile", "प्रोफ़ाइल पर वापस")}
        ${journeyBar}
        <div class="be-card be-card--warm" style="text-align:center;padding:22px 16px">
          <img src="${esc(brandLogoUrl())}" width="64" height="64" alt="ब्राह्मण एकता" style="margin:0 auto 10px;border-radius:50%;border:3px solid #D4AF37;object-fit:cover" />
          <span class="be-chip be-chip--gold" style="margin-bottom:8px">🪪 MY ID CARD लॉक है</span>
          <h2 style="color:#6B141E;font-size:17px;line-height:1.45;margin:4px 0 8px">प्रोफ़ाइल पूरा करना आवश्यक है</h2>
          <p style="font-size:13px;font-weight:700;color:#4A0B13;margin:0 auto 12px;max-width:390px">
            कृपया अपनी अनिवार्य प्रोफ़ाइल जानकारी और प्रोफ़ाइल फ़ोटो पूरी करें। इसके तुरंत बाद आपका Membership ID Card यहाँ उपलब्ध हो जाएगा। (पुराने Registered Users को दोबारा Registration नहीं करना होगा।)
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
          <div class="be-row" style="justify-content:center;flex-wrap:wrap;gap:8px;margin-top:6px">
            <button type="button" class="be-btn be-btn--primary" data-act="nav" data-screen="editprofile">${icon("edit", 16)} प्रोफ़ाइल व फ़ोटो पूरा करें →</button>
            <button type="button" class="be-btn" data-act="nav" data-screen="home">होम पर जाएँ</button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="be-stack" data-screen="idcard">
      ${backBar("home", "होम पर वापस")}
      ${journeyBar}

      <!-- SECTION 1: MEMBERSHIP ID CARD -->
      <div class="be-card be-card--warm" data-idcard-section="member">
        <div class="be-row-between" style="margin-bottom:10px;flex-wrap:wrap;gap:6px">
          <h2 class="be-card__title" style="margin:0">${icon("id", 21)} 1. मेरा MEMBERSHIP ID कार्ड</h2>
          <span class="be-chip ${officialMember ? "be-chip--green" : "be-chip--gold"}">
            ${officialMember ? `✓ सत्यापित सदस्य · ${esc(cardCode)}` : `पंजीकरण ID · ${esc(cardCode)}`}
          </span>
        </div>
        ${
          !officialMember
            ? `<div class="be-alert be-alert--info" style="font-size:12px;margin-bottom:10px">
                 <span>ℹ️ आपकी प्रोफ़ाइल व फ़ोटो पूर्ण है — आपका ID Card उपलब्ध है। आधिकारिक सदस्यता संख्या (Admin Approval) समीक्षाधीन है; स्वीकृति मिलते ही कार्ड स्वतः अपडेट हो जाएगा।</span>
               </div>`
            : ""
        }
        <div class="be-card-preview">
          <canvas id="canvas-member-card" width="900" height="560" aria-label="सदस्य डिजिटल परिचय पत्र"></canvas>
          <div class="be-row" style="justify-content:center;flex-wrap:wrap;gap:8px">
            <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="dl-card-png" data-kind="member">${icon("download", 16)} PNG डाउनलोड</button>
            <button type="button" class="be-btn be-btn--maroon be-btn--sm" data-act="dl-card-pdf" data-kind="member">${icon("file", 16)} PDF डाउनलोड</button>
            <button type="button" class="be-btn be-btn--green be-btn--sm" data-act="share-member-card">${icon("share", 16)} शेयर करें</button>
            ${officialMember ? `<button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="nav" data-screen="verify" data-code="${esc(cardCode)}">${icon("qr", 16)} QR सत्यापन</button>` : ""}
            <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="editprofile">${icon("edit", 15)} प्रोफ़ाइल Edit</button>
          </div>
        </div>
      </div>

      <!-- SECTION 2: APPLY FOR POST / APPLICATION STATUS -->
      <div class="be-card" data-idcard-section="post">
        <div class="be-row-between" style="margin-bottom:8px;flex-wrap:wrap;gap:6px">
          <h3 class="be-card__title" style="margin:0">${icon("award", 20)} 2. पदाधिकारी पद आवेदन व स्थिति</h3>
          ${
            la
              ? `<span class="be-chip be-chip--green">✅ APPROVED — स्वीकृत</span>`
              : pendingApp
              ? `<span class="be-chip be-chip--saffron">⏳ PENDING — विचाराधीन</span>`
              : rejectedApp
              ? `<span class="be-chip be-chip--red">✕ REJECTED — अस्वीकृत</span>`
              : `<span class="be-chip be-chip--gold">आवेदन उपलब्ध</span>`
          }
        </div>
        ${
          la
            ? `<div class="be-stack-sm">
                 <div class="be-alert be-alert--green" style="font-size:12.5px">
                   <span>🎉 बधाई! आपका आवेदन <b>APPROVED</b> हो गया है। स्वीकृत पद: <b>${esc(la.designation)}</b> (${esc(la.area || "")}) · पदाधिकारी कोड: <b>${esc(la.officerNo)}</b>${la.approvedAt ? ` · दिनांक: <b>${new Date(la.approvedAt).toLocaleDateString("en-IN")}</b>` : ""}</span>
                 </div>
                 <div class="be-card-preview">
                   <canvas id="canvas-id-officer-card" width="900" height="560" aria-label="पदाधिकारी ID कार्ड" style="max-width:100%;width:100%;border-radius:10px"></canvas>
                   <div class="be-row" style="justify-content:center;flex-wrap:wrap;gap:8px">
                     <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="dl-card-png" data-kind="id-officer">${icon("download", 16)} Officer PNG</button>
                     <button type="button" class="be-btn be-btn--maroon be-btn--sm" data-act="dl-card-pdf" data-kind="id-officer">${icon("file", 16)} Officer PDF</button>
                     <button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="nav" data-screen="verify" data-code="${esc(la.officerNo)}">${icon("qr", 16)} QR सत्यापन</button>
                   </div>
                 </div>
               </div>`
            : pendingApp
            ? `<div class="be-alert be-alert--info" style="font-size:13px">
                 <span>
                   <b>⏳ PENDING — आपका पदाधिकारी आवेदन विचाराधीन है।</b><br/>
                   पद: <b>${esc(pendingApp.designation || "—")}</b> (${esc(pendingApp.level || "")})<br/>
                   आवेदन दिनांक: <b>${pendingApp.createdAt ? new Date(pendingApp.createdAt).toLocaleDateString("en-IN") : "—"}</b><br/>
                   <small>Admin Approval के बाद यहीं आपका <b>Officer ID Card</b> और <b>Appointment Letter</b> अपने आप दिखाई देगा। (नया दोहरा आवेदन रोक दिया गया है।)</small>
                 </span>
               </div>`
            : `${
                rejectedApp
                  ? `<div class="be-alert be-alert--err" style="font-size:12.5px;margin-bottom:10px">
                       <span>
                         <b>✕ आपका पिछला आवेदन अस्वीकृत (REJECTED) / निरस्त है।</b><br/>
                         पद: <b>${esc(rejectedApp.designation || "—")}</b> · दिनांक: <b>${rejectedApp.createdAt ? new Date(rejectedApp.createdAt).toLocaleDateString("en-IN") : "—"}</b>
                         ${rejectedApp.adminNote ? `<br/>टिप्पणी: ${esc(rejectedApp.adminNote)}` : ""}
                       </span>
                     </div>`
                  : ""
              }
              <p class="be-hint" style="margin:0 0 10px">आपका Membership ID Card तैयार है! अब आप संगठन के किसी उपलब्ध पदाधिकारी पद (राष्ट्रीय / राज्य / जिला / प्रखंड / ग्राम स्तर) के लिए आवेदन कर सकते हैं।</p>
              <button type="button" class="be-btn be-btn--primary" data-act="nav" data-screen="lapply">${icon("award", 17)} पदाधिकारी पद के लिए आवेदन करें (Apply for Post) →</button>`
        }
      </div>

      <!-- SECTION 3: APPOINTMENT LETTER (ONLY AFTER ADMIN APPROVAL) -->
      ${
        la && activeAppt
          ? `<div class="be-card be-card--warm" data-idcard-section="appointment">
               <div class="be-row-between" style="margin-bottom:8px;flex-wrap:wrap;gap:6px">
                 <h3 class="be-card__title" style="margin:0">${icon("file", 20)} 3. आधिकारिक नियुक्ति पत्र (Appointment Letter)</h3>
                 <span class="be-chip be-chip--gold">${esc(activeAppt.letterNo)}</span>
               </div>
               <p class="be-hint" style="margin:0 0 10px">
                 <b>${esc(activeAppt.designation)}</b> · ${esc(activeAppt.orgName || "ब्राह्मण एकता")} · दिनांक: <b>${esc(activeAppt.issueDate || "—")}</b>
               </p>
               <div class="be-card-preview">
                 <canvas id="canvas-id-appt-letter" width="900" height="1240" aria-label="आधिकारिक नियुक्ति पत्र" style="max-width:460px;width:100%;border-radius:8px;border:1px solid var(--be-border)"></canvas>
                 <div class="be-row" style="justify-content:center;flex-wrap:wrap;gap:8px">
                   <button type="button" class="be-btn be-btn--maroon be-btn--sm" data-act="dl-card-pdf" data-kind="id-appt">${icon("file", 16)} PDF डाउनलोड (A4)</button>
                   <button type="button" class="be-btn be-btn--green be-btn--sm" data-act="share-appointment" data-code="${esc(activeAppt.letterNo)}">${icon("share", 16)} शेयर करें</button>
                   <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="dl-card-png" data-kind="id-appt">${icon("download", 16)} PNG इमेज</button>
                   <button type="button" class="be-btn be-btn--sm" data-act="print-doc" data-cid="canvas-id-appt-letter" data-title="Appointment Letter - ${esc(activeAppt.letterNo)}">🖨️ प्रिंट</button>
                   <button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="nav" data-screen="verify" data-code="${esc(activeAppt.letterNo)}">${icon("qr", 16)} QR सत्यापन</button>
                 </div>
               </div>
             </div>`
          : ""
      }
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
            <button type="button" class="be-btn be-btn--green" data-act="share-appointment" data-code="${esc(appt.letterNo)}">${icon("share", 18)} शेयर करें</button>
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
