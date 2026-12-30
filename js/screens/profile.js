/* ============================================================================
   BRAHMIN EKTA — Profile, Account, Membership, Edit Profile, Settings & Help
   Screens: profile, account, membership, editprofile, settings, help
   ============================================================================ */

import { esc } from "../utils/crypto.js";
import { icon } from "../components/icons.js";
import { avatarHtml, backBar, locationPickerHtml } from "../components/ui.js";
import { formatLocation } from "../data/india-locations.js";
import {
  getDb,
  currentUser,
  isMember,
  approvedLeaderApp,
  canAccessAdmin,
} from "../services/store.js";

export function renderProfile() {
  const u = currentUser();
  const mem = isMember(u);
  const la = approvedLeaderApp(u);
  const isAdm = canAccessAdmin(u);

  return `
    <div class="be-stack" data-screen="profile">
      ${backBar("home", "होम पर वापस")}
      <div class="be-card be-card--warm">
        <div class="be-row" style="gap:14px">
          ${avatarHtml(u, true)}
          <div style="flex:1;min-width:200px">
            <h2 style="color:#4A0B13">${esc(u?.name)}</h2>
            <p class="be-hint">📞 +91 ${esc(u?.mobile)}${u?.gotra ? ` · गोत्र: ${esc(u.gotra)}` : ""}${u?.bloodGroup ? ` · रक्त: ${esc(u.bloodGroup)}` : ""}</p>
            <p class="be-hint">📍 ${esc(formatLocation(u?.location))}</p>
            ${u?.bio ? `<p style="font-size:13px;margin-top:6px">${esc(u.bio)}</p>` : ""}
            <div class="be-row" style="margin-top:8px">
              ${mem ? `<span class="be-chip be-chip--green">✓ सदस्य: ${esc(u.memberNo)}</span>` : `<span class="be-chip">सार्वजनिक उपयोगकर्ता</span>`}
              ${la ? `<span class="be-chip be-chip--gold">★ ${esc(la.designation.split("(")[0])}</span>` : ""}
              ${u?.status === "active" ? `<span class="be-chip be-chip--green">Active</span>` : `<span class="be-chip be-chip--red">${esc(u?.status)}</span>`}
            </div>
          </div>
        </div>
      </div>

      <div class="be-grid-2">
        <div class="be-tile-list">
          <button type="button" class="be-menu-tile" data-act="nav" data-screen="membership">
            <span class="be-menu-tile__ic">${icon("star", 18)}</span>
            <span class="be-menu-tile__txt"><b>मेरी सदस्यता</b><small>${mem ? `सक्रिय (${u.memberNo})` : "निःशुल्क सदस्यता लें"}</small></span>
          </button>
          <button type="button" class="be-menu-tile" data-act="nav" data-screen="idcard">
            <span class="be-menu-tile__ic">${icon("id", 18)}</span>
            <span class="be-menu-tile__txt"><b>डिजिटल QR ID कार्ड</b><small>PNG / PDF डाउनलोड</small></span>
          </button>
          <button type="button" class="be-menu-tile" data-act="nav" data-screen="officercard">
            <span class="be-menu-tile__ic">${icon("award", 18)}</span>
            <span class="be-menu-tile__txt"><b>पदाधिकारी ID कार्ड</b><small>${la ? "सत्यापित कार्ड देखें" : "स्वीकृत पदाधिकारियों हेतु"}</small></span>
          </button>
          <button type="button" class="be-menu-tile" data-act="nav" data-screen="appointment">
            <span class="be-menu-tile__ic">${icon("file", 18)}</span>
            <span class="be-menu-tile__txt"><b>नियुक्ति पत्र</b><small>PDF / इमेज डाउनलोड</small></span>
          </button>
          <button type="button" class="be-menu-tile" data-act="nav" data-screen="lapply">
            <span class="be-menu-tile__ic">${icon("users", 18)}</span>
            <span class="be-menu-tile__txt"><b>पदाधिकारी आवेदन</b><small>अपने क्षेत्र का नेतृत्व करें</small></span>
          </button>
        </div>

        <div class="be-tile-list">
          <button type="button" class="be-menu-tile" data-act="nav" data-screen="editprofile">
            <span class="be-menu-tile__ic">${icon("edit", 18)}</span>
            <span class="be-menu-tile__txt"><b>प्रोफ़ाइल संपादित करें</b><small>नाम, फ़ोटो, गोत्र व पता</small></span>
          </button>
          <button type="button" class="be-menu-tile" data-act="nav" data-screen="account">
            <span class="be-menu-tile__ic">${icon("lock", 18)}</span>
            <span class="be-menu-tile__txt"><b>खाता एवं सुरक्षा</b><small>PIN बदलें व सेशन विवरण</small></span>
          </button>
          <button type="button" class="be-menu-tile" data-act="nav" data-screen="reports">
            <span class="be-menu-tile__ic">${icon("flag", 18)}</span>
            <span class="be-menu-tile__txt"><b>शिकायत / सुझाव</b><small>मेरी रिपोर्ट्स व स्थिति</small></span>
          </button>
          <button type="button" class="be-menu-tile" data-act="nav" data-screen="help">
            <span class="be-menu-tile__ic">${icon("help", 18)}</span>
            <span class="be-menu-tile__txt"><b>सहायता एवं WhatsApp</b><small>FAQ व सीधा संपर्क</small></span>
          </button>
          <button type="button" class="be-menu-tile" data-act="nav" data-screen="settings">
            <span class="be-menu-tile__ic">${icon("settings", 18)}</span>
            <span class="be-menu-tile__txt"><b>ऐप सेटिंग्स व PWA</b><small>इंस्टॉल स्टेटस व कैश</small></span>
          </button>
        </div>
      </div>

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
          <div class="be-row" style="gap:14px">
            ${avatarHtml(u, true)}
            <div class="be-field" style="flex:1">
              <label for="ep-photo">प्रोफ़ाइल फ़ोटो बदलें (स्वतः Compress होगी)</label>
              <input id="ep-photo" name="photoFile" type="file" accept="image/*" />
            </div>
          </div>
          <div class="be-grid-2">
            <div class="be-field">
              <label for="ep-name">पूरा नाम *</label>
              <input id="ep-name" name="name" value="${esc(u?.name || "")}" required />
            </div>
            <div class="be-field">
              <label for="ep-gotra">गोत्र</label>
              <input id="ep-gotra" name="gotra" value="${esc(u?.gotra || "")}" />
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
          <span class="be-chip be-chip--green">v4.1.0</span>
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
