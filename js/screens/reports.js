/* ============================================================================
   BRAHMIN EKTA — Complaint / Report Screens
   Screens: reports, report
   ============================================================================ */

import { esc } from "../utils/crypto.js";
import { icon } from "../components/icons.js";
import { backBar } from "../components/ui.js";
import { COMPLAINT_CATEGORIES } from "../data/india-locations.js";
import { getDb, currentUser } from "../services/store.js";

export function renderReports() {
  const u = currentUser();
  const mine = getDb().reports.filter((r) => r.userId === u?.id);
  return `
    <div class="be-stack" data-screen="reports">
      ${backBar("profile", "प्रोफ़ाइल पर वापस")}
      <div class="be-row-between">
        <h2>${icon("flag", 22)} मेरी शिकायतें एवं सुझाव (${mine.length})</h2>
        <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="nav" data-screen="report">+ नई शिकायत दर्ज करें</button>
      </div>
      ${
        mine.length
          ? mine
              .map(
                (r) => `
              <article class="be-card">
                <div class="be-row-between">
                  <b>${esc(r.id)} · ${esc(r.subject)}</b>
                  <span class="be-chip ${r.status === "resolved" ? "be-chip--green" : r.status === "in_progress" ? "be-chip--sky" : "be-chip--saffron"}">${esc(r.status)}</span>
                </div>
                <p class="be-hint" style="margin:4px 0">श्रेणी: ${esc(r.category)} · ${new Date(r.createdAt).toLocaleDateString("en-IN")}</p>
                <p style="font-size:13.5px">${esc(r.description)}</p>
                ${r.adminNote ? `<div class="be-alert be-alert--info" style="margin-top:8px"><b>कार्यालय टिप्पणी:</b><span>${esc(r.adminNote)}</span></div>` : ""}
              </article>`
              )
              .join("")
          : `<div class="be-card"><p class="be-hint">आपने अभी कोई शिकायत या सुझाव दर्ज नहीं किया है।</p></div>`
      }
    </div>
  `;
}

export function renderReportForm() {
  return `
    <div class="be-stack" data-screen="report">
      ${backBar("reports", "सूची पर वापस")}
      <div class="be-card">
        <h2 class="be-card__title">${icon("flag", 20)} नई शिकायत / सहयोग अनुरोध दर्ज करें</h2>
        <form class="be-stack-sm" data-form="submit-report">
          <div class="be-field">
            <label for="rp-cat">श्रेणी *</label>
            <select id="rp-cat" name="category" required>
              ${COMPLAINT_CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
            </select>
          </div>
          <div class="be-field">
            <label for="rp-sub">विषय *</label>
            <input id="rp-sub" name="subject" placeholder="संक्षिप्त विषय लिखें" required maxlength="120" />
          </div>
          <div class="be-field">
            <label for="rp-desc">पूरा विवरण *</label>
            <textarea id="rp-desc" name="description" placeholder="अपनी समस्या या सुझाव स्पष्ट रूप से लिखें..." required></textarea>
          </div>
          <button type="submit" class="be-btn be-btn--primary" style="justify-self:start">${icon("check", 18)} शिकायत दर्ज करें</button>
        </form>
      </div>
    </div>
  `;
}
