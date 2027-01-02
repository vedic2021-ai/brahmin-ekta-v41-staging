/* ============================================================================
   BRAHMIN EKTA — Leader Directory, Application, Review, Success & Support
   Screens: leaders, lapply, lreview, lsuccess, lcontact
   ============================================================================ */

import { esc } from "../utils/crypto.js";
import { icon } from "../components/icons.js";
import { avatarHtml, backBar, locationPickerHtml } from "../components/ui.js";
import { INDIA_STATES, ORG_LEVELS, LEADER_REQUEST_TYPES } from "../data/india-locations.js";
import { getProfileCompletionStatus } from "./cards.js";
import { getDb, currentUser, isMember, approvedLeaderApp } from "../services/store.js";

export function renderLeaders(params = {}) {
  const db = getDb();
  const u = currentUser();
  const comp = getProfileCompletionStatus(u);
  const myLa = approvedLeaderApp(u);
  const myPendingApp = !myLa ? db.leaderApps.find((a) => a.userId === u?.id && (a.status === "pending" || a.status === "info")) : null;
  const fState = params.state || "";
  const fLevel = params.level || "";
  const fQ = String(params.q || "").toLowerCase();

  const approved = db.leaderApps
    .filter((a) => {
      if (a.status !== "approved") return false;
      if (fState && a.location?.state !== fState) return false;
      if (fLevel && a.level !== fLevel) return false;
      if (fQ && !`${a.userName} ${a.designation} ${a.area}`.toLowerCase().includes(fQ)) return false;
      return true;
    })
    .sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));

  const activeCommittees = (db.committees || []).filter((c) => c.active).sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  return `
    <div class="be-stack" data-screen="leaders">
      ${backBar("home", "होम पर वापस")}
      <div class="be-row-between" style="flex-wrap:wrap;gap:6px">
        <h2>${icon("award", 22)} अखिल भारतीय पदाधिकारी</h2>
        <div class="be-row" style="flex-wrap:wrap;gap:6px">
          ${myLa ? `<button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="nav" data-screen="lcontact">कार्यालय से संपर्क</button>` : ""}
          ${
            myLa
              ? ""
              : myPendingApp
              ? `<span class="be-chip be-chip--saffron">⏳ आवेदन समीक्षाधीन</span>`
              : !comp.complete
              ? `<button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="editprofile">प्रोफ़ाइल पूरा करें</button>`
              : `<button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="nav" data-screen="lapply">+ पदाधिकारी आवेदन</button>`
          }
        </div>
      </div>

      ${
        myLa
          ? `<div class="be-card be-card--warm">
              <div class="be-row-between" style="flex-wrap:wrap;gap:8px">
                <div><b style="color:#4A0B13">★ आपका सक्रिय पदाधिकारी डैशबोर्ड</b><br/><small class="be-hint">${esc(myLa.designation)} · ${esc(myLa.area)} · ${esc(myLa.officerNo)}</small></div>
                <div class="be-row" style="flex-wrap:wrap;gap:6px">
                  <button type="button" class="be-btn be-btn--sm be-btn--gold" data-act="nav" data-screen="profile">ID कार्ड व नियुक्ति पत्र</button>
                  <button type="button" class="be-btn be-btn--sm be-btn--primary" data-act="nav" data-screen="create">नई लिस्टिंग</button>
                </div>
              </div>
            </div>`
          : myPendingApp
          ? `<div class="be-alert"><b>⏳ आपके आवेदन की स्थिति: ${esc(myPendingApp.status.toUpperCase())}</b><span>${esc(myPendingApp.designation)} (${esc(myPendingApp.area)}) ${myPendingApp.adminNote ? "· टिप्पणी: " + esc(myPendingApp.adminNote) : ""}</span></div>`
          : ""
      }

      <form class="be-card" data-form="filter-leaders">
        <div class="be-grid-3">
          <div class="be-field">
            <label>नाम / पद / जिला खोजें</label>
            <input name="q" value="${esc(params.q || "")}" placeholder="खोजें..." />
          </div>
          <div class="be-field">
            <label>राज्य चुनें</label>
            <select name="state">
              <option value="">सभी राज्य (All India)</option>
              ${INDIA_STATES.map((s) => `<option value="${esc(s.name)}" ${fState === s.name ? "selected" : ""}>${esc(s.hi)}</option>`).join("")}
            </select>
          </div>
          <div class="be-field">
            <label>स्तर (Level)</label>
            <select name="level">
              <option value="">सभी स्तर</option>
              ${ORG_LEVELS.map((l) => `<option value="${l.id}" ${fLevel === l.id ? "selected" : ""}>${esc(l.hi)}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="be-row" style="margin-top:10px">
          <button type="submit" class="be-btn be-btn--primary be-btn--sm">${icon("search", 14)} फ़िल्टर लगाएँ</button>
          <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="leaders">रीसेट</button>
        </div>
      </form>

      <div class="be-grid-2" data-officers-list="true">
        ${
          approved.length
            ? approved
                .map((a) => {
                  const memberObj = db.users.find((x) => x.id === a.userId);
                  const photo = a.photo || memberObj?.photo || "";
                  return `
                <article class="be-card" data-officer-card="${esc(a.id)}">
                  <div class="be-row" style="align-items:flex-start">
                    ${avatarHtml({ name: a.userName, photo }, true)}
                    <div style="flex:1;min-width:0">
                      <b style="color:#4A0B13;font-size:15.5px">${esc(a.userName)}</b>
                      <div style="margin:4px 0"><span class="be-chip be-chip--gold">${esc(a.designation)}</span></div>
                      <p class="be-hint">📍 ${esc(a.area)} · स्तर: ${esc(a.level)}</p>
                      <p class="be-muted">पहचान: ${esc(a.officerNo)}</p>
                      ${a.bio ? `<p style="font-size:12.5px;margin-top:6px">${esc(a.bio)}</p>` : ""}
                    </div>
                  </div>
                </article>`;
                })
                .join("")
            : `<div class="be-card"><p class="be-hint">इस फ़िल्टर के अनुसार कोई स्वीकृत पदाधिकारी नहीं मिला।</p></div>`
        }
      </div>

      ${
        activeCommittees.length
          ? `<section class="be-stack-sm">
              <h3>${icon("users", 20)} समितियाँ एवं प्रकोष्ठ (${activeCommittees.length})</h3>
              <div class="be-grid-2">
                ${activeCommittees
                  .map(
                    (c) => `<div class="be-card">
                      <div class="be-row-between"><b style="color:#4A0B13">${esc(c.name)}</b><span class="be-chip be-chip--gold">${esc(c.level)}</span></div>
                      <p class="be-hint" style="margin:4px 0 8px">${esc(c.description || "")}</p>
                      ${
                        (c.members || []).length
                          ? `<div class="be-stack-sm">${c.members.map((m) => `<div class="be-row-between" style="font-size:12.5px;border-top:1px solid var(--be-border);padding-top:4px"><span><b>${esc(m.name)}</b> — ${esc(m.role)}</span><span class="be-muted">${esc(m.area || "")}</span></div>`).join("")}</div>`
                          : `<small class="be-muted">सदस्य शीघ्र घोषित होंगे।</small>`
                      }
                    </div>`
                  )
                  .join("")}
              </div>
            </section>`
          : ""
      }
    </div>
  `;
}

export function renderLeaderApply(params = {}) {
  const u = currentUser();
  const db = getDb();
  const comp = getProfileCompletionStatus(u);
  const myLa = approvedLeaderApp(u);
  const pendingApp = !myLa ? db.leaderApps.find((a) => a.userId === u?.id && (a.status === "pending" || a.status === "info")) : null;

  if (!comp.complete) {
    return `
      ${backBar("profile", "प्रोफ़ाइल पर वापस")}
      <div class="be-card be-card--warm" data-apply-gate="profile-incomplete">
        <div class="be-alert be-alert--info"><b>STEP 1 पहले पूरा करें</b><span>पदाधिकारी आवेदन से पहले प्रोफ़ाइल 100% जानकारी व Profile Photo के साथ पूरा करना और Membership ID Card पाना अनिवार्य है।</span></div>
        <button type="button" class="be-btn be-btn--primary" style="margin-top:12px" data-act="nav" data-screen="editprofile">प्रोफ़ाइल व फ़ोटो पूरा करें →</button>
      </div>`;
  }
  if (myLa) {
    return `
      ${backBar("profile", "प्रोफ़ाइल पर वापस")}
      <div class="be-card be-card--warm" data-apply-gate="already-officer">
        <div class="be-alert be-alert--green">
          <b>✅ आप पहले से सक्रिय पदाधिकारी हैं</b>
          <span>पद: <b>${esc(myLa.designation)}</b> (${esc(myLa.officerNo)})। दोबारा आवेदन की आवश्यकता नहीं है।</span>
        </div>
        <div class="be-row" style="margin-top:12px;flex-wrap:wrap;gap:6px">
          <button type="button" class="be-btn be-btn--gold" data-act="nav" data-screen="profile">पदाधिकारी कार्ड व नियुक्ति पत्र देखें</button>
        </div>
      </div>`;
  }
  if (pendingApp) {
    return `
      ${backBar("profile", "प्रोफ़ाइल पर वापस")}
      <div class="be-card be-card--warm" data-apply-gate="already-pending">
        <div class="be-alert">
          <b>⏳ आपका आवेदन पहले से समीक्षाधीन है (${esc(pendingApp.status.toUpperCase())})</b>
          <span>पद: <b>${esc(pendingApp.designation)}</b> · क्षेत्र: ${esc(pendingApp.area)}${pendingApp.adminNote ? `<br/>टिप्पणी: ${esc(pendingApp.adminNote)}` : ""}</span>
        </div>
        <button type="button" class="be-btn be-btn--primary" style="margin-top:12px" data-act="nav" data-screen="profile">प्रोफ़ाइल पर वापस जाएँ</button>
      </div>`;
  }

  const draft = params.draft || {};
  const loc = params.location || draft.location || u.location || {};
  const activeDesigs = db.designations.filter((d) => d.active);
  return `
    <div class="be-stack" data-screen="lapply">
      ${backBar("leaders", "निर्देशिका पर वापस")}
      <div class="be-card">
        <h2 class="be-card__title">${icon("award", 20)} पदाधिकारी (Office Bearer) आवेदन</h2>
        <p class="be-hint" style="margin-bottom:12px">अपना इच्छित पद एवं कार्यक्षेत्र चुनें। अगले चरण में आप समीक्षा करके आवेदन जमा कर सकेंगे।</p>
        <form class="be-stack-sm" data-form="leader-apply">
          <div class="be-grid-2">
            <div class="be-field">
              <label for="la-desig">इच्छित पद (Designation) *</label>
              <select id="la-desig" name="designation" required>
                ${activeDesigs.map((d) => `<option value="${esc(d.name)}" ${draft.designation === d.name ? "selected" : ""}>${esc(d.name)} (${esc(d.level)})</option>`).join("")}
              </select>
            </div>
            <div class="be-field">
              <label for="la-level">संगठनात्मक स्तर *</label>
              <select id="la-level" name="level" required>
                ${ORG_LEVELS.map((l) => `<option value="${l.id}" ${draft.level === l.id ? "selected" : ""}>${esc(l.hi)}</option>`).join("")}
              </select>
            </div>
          </div>
          <b style="font-size:13.5px;color:#6B141E;margin-top:6px">📍 आवेदन कार्यक्षेत्र (All India)</b>
          ${locationPickerHtml({ prefix: "laloc", value: loc, required: true })}
          <div class="be-field">
            <label for="la-bio">समाज सेवा अनुभव / कार्ययोजना *</label>
            <textarea id="la-bio" name="bio" placeholder="आप समाज के लिए क्या योगदान देना चाहते हैं?" required>${esc(draft.bio || "")}</textarea>
          </div>
          <button type="submit" class="be-btn be-btn--primary" style="justify-self:start">समीक्षा करें (Review) →</button>
        </form>
      </div>
    </div>
  `;
}

export function renderLeaderReview(params = {}) {
  const draft = params.draft;
  if (!draft) return renderLeaderApply({});
  const u = currentUser();
  return `
    <div class="be-stack" data-screen="lreview">
      ${backBar("lapply", "संपादन के लिए वापस")}
      <div class="be-card be-card--warm">
        <h2 class="be-card__title">${icon("check", 20)} आवेदन की अंतिम समीक्षा</h2>
        <div class="be-table-wrap">
          <table class="be-table">
            <tr><th>आवेदक</th><td>${esc(u?.name)} (${esc(u?.memberNo)})</td></tr>
            <tr><th>इच्छित पद</th><td><b>${esc(draft.designation)}</b></td></tr>
            <tr><th>स्तर</th><td>${esc(draft.level)}</td></tr>
            <tr><th>कार्यक्षेत्र</th><td>${esc(draft.area)}</td></tr>
            <tr><th>विवरण / अनुभव</th><td>${esc(draft.bio)}</td></tr>
          </table>
        </div>
        <div class="be-row" style="margin-top:14px">
          <button type="button" class="be-btn be-btn--green" data-act="confirm-leader-app">${icon("check", 18)} पुष्टि कर आवेदन जमा करें</button>
          <button type="button" class="be-btn" data-act="nav" data-screen="lapply" data-keep-draft="1">बदलाव करें</button>
        </div>
      </div>
    </div>
  `;
}

export function renderLeaderSuccess(params = {}) {
  const app = params.app || {};
  return `
    <div class="be-stack" data-screen="lsuccess">
      <div class="be-card be-card--warm" style="text-align:center;padding:28px 18px">
        <div style="font-size:48px">🎉</div>
        <h2 style="color:#147A46;margin:8px 0">पदाधिकारी आवेदन सफलतापूर्वक जमा हुआ!</h2>
        <p class="be-hint">आवेदन संदर्भ संख्या: <b>${esc(app.id || "—")}</b></p>
        <p class="be-hint" style="margin:8px auto 16px;max-width:440px">आपका आवेदन केंद्रीय / राज्य स्वीकृति समिति को भेज दिया गया है। स्वीकृति मिलते ही आपका <b>पदाधिकारी ID कार्ड</b> व <b>नियुक्ति पत्र</b> स्वतः उपलब्ध हो जाएगा।</p>
        <div class="be-row" style="justify-content:center">
          <button type="button" class="be-btn be-btn--primary" data-act="nav" data-screen="leaders">पदाधिकारी निर्देशिका देखें</button>
          <button type="button" class="be-btn" data-act="nav" data-screen="home">होम पर जाएँ</button>
        </div>
      </div>
    </div>
  `;
}

export function renderLeaderContact() {
  const u = currentUser();
  const mine = getDb().leaderRequests.filter((r) => r.userId === u?.id);
  return `
    <div class="be-stack" data-screen="lcontact">
      ${backBar("leaders", "निर्देशिका पर वापस")}
      <div class="be-card">
        <h2 class="be-card__title">${icon("chat", 20)} केंद्रीय कार्यालय / Admin से संपर्क (पदाधिकारी)</h2>
        <form class="be-stack-sm" data-form="leader-request">
          <div class="be-field">
            <label>अनुरोध का विषय *</label>
            <select name="type" required>
              ${LEADER_REQUEST_TYPES.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join("")}
            </select>
          </div>
          <div class="be-field">
            <label>विवरण *</label>
            <textarea name="note" placeholder="अपनी आवश्यकता या कार्यक्रम का विवरण लिखें..." required></textarea>
          </div>
          <button type="submit" class="be-btn be-btn--primary" style="justify-self:start">अनुरोध भेजें</button>
        </form>
      </div>
      ${
        mine.length
          ? `<div class="be-card"><h3 class="be-card__title">मेरे पूर्व अनुरोध</h3>${mine
              .map(
                (r) => `<div style="padding:10px 0;border-bottom:1px solid var(--be-border)">
                  <div class="be-row-between"><b>${esc(r.type)}</b><span class="be-chip ${r.status === "resolved" ? "be-chip--green" : "be-chip--saffron"}">${esc(r.status)}</span></div>
                  <p class="be-hint">${esc(r.note)}</p>
                  ${r.reply ? `<p style="font-size:12.5px;color:#147A46;margin-top:4px">उत्तर: ${esc(r.reply)}</p>` : ""}
                </div>`
              )
              .join("")}</div>`
          : ""
      }
    </div>
  `;
}
