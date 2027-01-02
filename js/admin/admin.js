/* ============================================================================
   BRAHMIN EKTA v4.1.0 — Complete A-to-Z Admin Control Center (All 33 Modules)
   Separate Dark Maroon+Gold Interface · Full CRUD · Search/Filter · Order ▲/▼
   ON/OFF Controls · Preview · Approve/Reject · User View/Edit · Org/Committees
   Home Sections & Menu Builder · Branding/Logo · Backup/Restore · Spark Monitor
   ============================================================================ */

import { esc, safeUrl } from "../utils/crypto.js";
import {
  DEFAULT_WELCOME_TEMPLATE,
  WELCOME_STATUS_META,
  buildWelcomeMessage,
  getWelcomeLogs,
  getWelcomeSettings,
  getWelcomeStats,
} from "../utils/welcome.js";
import { icon } from "../components/icons.js";
import { barChartSvg } from "../components/charts.js";
import { locationPickerHtml } from "../components/ui.js";
import { ADMIN_ROLES, ADMIN_MODULES_META } from "../data/seed.js";
import { INDIA_STATES, ORG_LEVELS, formatLocation } from "../data/india-locations.js";
import {
  getDb,
  currentUser,
  hasAdminMod,
  estimateStorageUsage,
  getCloudStatus,
  isCloudMode,
  SPARK_QUOTA_LIMITS,
} from "../services/store.js";
import { APP_CONFIG } from "../config.js";
import {
  modDesign,
  modMainOffice,
  modListingV2,
  modUserListingApproval,
  modMembershipMgmt,
  modOfficersV2,
  modAppointmentLetters,
  modPolls,
  modContact,
  modMoreModules,
} from "./v412-modules.js";

const MAIN_THREE_PILLARS = [
  ["listing", "🛡️", "ADMIN LISTING", "Main Office, Organization, Admin/Photo/LIVE Listings", "linear-gradient(135deg,#6B141E,#9A3412)"],
  ["userlistingapproval", "⏳", "USER LISTING APPROVAL", "केवल Users की Listings — Search, Filter, Approve/Reject", "linear-gradient(135deg,#C24E06,#E86A17)"],
  ["membershipmgmt", "🪪", "MEMBERSHIP MANAGEMENT", "सभी Members एक जगह — Photo, ID Card, पद व नियुक्ति पत्र", "linear-gradient(135deg,#147A46,#0F766E)"],
];

const PRIMARY_ADMIN_MODS = [
  ["listing", "🛡️", "ADMIN LISTING", "Main Office, Org & LIVE Listings", "#6B141E"],
  ["userlistingapproval", "⏳", "USER LISTING APPROVAL", "केवल User Pending / Approved", "#C24E06"],
  ["membershipmgmt", "🪪", "MEMBERSHIP MANAGEMENT", "सभी Members, ID, Photo व पद", "#147A46"],
  ["design", "🎨", "Header, Branding & Design", "लोगो, नाम, बैनर, टिकर व सेक्शन", "#4A0B13"],
  ["mainoffice", "🏢", "Main Office Listing", "शीर्ष मुख्य कार्यालय संदेश", "#9A3412"],
  ["appointments", "📜", "Appointment Letters", "नियुक्ति पत्र Create/Edit/Issue/Revoke", "#7C2D12"],
  ["officers", "🏅", "पदाधिकारी Management", "नियुक्ति, फ़ोटो व क्रम ▲/▼", "#A16207"],
  ["polls", "🗳️", "Election / Poll Management", "असीमित उम्मीदवार, समय व परिणाम", "#5B21B6"],
  ["gallery", "🖼️", "Gallery / Media", "ON/OFF नियंत्रण (डेटा सुरक्षित)", "#0F766E"],
  ["contact", "📍", "Address & Contact Settings", "पता व फ़ोन (केवल Profile पर)", "#0B69A3"],
];

function adminModuleHead(title, previewScreen = "", previewLabel = "User Panel में देखें ↗") {
  return `
    <div class="be-adm-modhead">
      <div class="be-adm-modhead__top">
        <button type="button" class="be-backbtn be-adm-backbtn" data-act="adm-back" title="पिछले Admin पेज / डैशबोर्ड पर वापस जाएँ">
          ${icon("back", 15)} <span>डैशबोर्ड</span>
        </button>
        ${
          previewScreen
            ? `<button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="adm-preview-user" data-screen="${esc(previewScreen)}">${esc(previewLabel)}</button>`
            : ""
        }
      </div>
      <h2>${esc(title)}</h2>
    </div>
  `;
}

function modCount(id) {
  const db = getDb();
  switch (id) {
    case "membership": return db.users.filter((u) => u.memberStatus === "pending").length;
    case "leaders": return db.leaderApps.filter((a) => a.status === "pending").length;
    case "leaderreq": return db.leaderRequests.filter((r) => r.status === "open").length;
    case "userlistingapproval": return (db.listings || []).filter((l) => l.sourceType === "user" && l.status === "pending").length;
    case "listing": return (db.listings || []).filter((l) => l.sourceType !== "user").length;
    case "membershipmgmt": return (db.users || []).length;
    case "problems": return db.reports.filter((r) => r.status === "pending").length;
    case "moderation": return db.posts.filter((p) => p.status === "pending" || (p.reports || []).length > 0).length;
    case "security": return db.pinRequests.filter((r) => r.status === "pending").length;
    default: return 0;
  }
}

function orderBtns(coll, id) {
  return `
    <button type="button" class="be-ord-btn" data-act="adm-move" data-coll="${esc(coll)}" data-id="${esc(id)}" data-dir="-1" title="ऊपर ले जाएँ">▲</button>
    <button type="button" class="be-ord-btn" data-act="adm-move" data-coll="${esc(coll)}" data-id="${esc(id)}" data-dir="1" title="नीचे ले जाएँ">▼</button>
  `;
}

export function renderAdminPanel({ activeMod = "dashboard", drawerOpen = false, params = {} } = {}) {
  const u = currentUser();
  const allowedMods = ADMIN_MODULES_META.filter((m) => hasAdminMod(u, m.id));
  const current = activeMod === "more" || allowedMods.some((m) => m.id === activeMod) ? activeMod : (allowedMods[0]?.id || "dashboard");
  const primaryList = PRIMARY_ADMIN_MODS.filter(([id]) => hasAdminMod(u, id));
  const activeMeta =
    current === "dashboard"
      ? { hi: "डैशबोर्ड" }
      : current === "more"
      ? { hi: "अधिक सेटिंग्स" }
      : allowedMods.find((m) => m.id === current) || { hi: current };

  return `
    <div class="be-admin-shell be-admin-shell--clean" data-admin-mod="${esc(current)}">
      <div class="be-admin-slimbar" style="grid-column:1/-1">
        <div class="be-row-between" style="gap:8px;flex-wrap:nowrap;min-width:0;width:100%">
          <div class="be-row" style="gap:8px;flex-wrap:nowrap;min-width:0;flex:1">
            <button type="button" class="be-btn be-btn--maroon be-btn--sm be-admin-menu-toggle" data-act="toggle-admin-drawer" aria-label="मेनू खोलें">
              ${icon("menu", 15)} <span>मेनू</span>
            </button>
            <div class="be-admin-slimbar__crumb">
              <b>${esc(activeMeta.hi)}</b>
              <small>${esc(u?.name || "Admin")} · ${esc(ADMIN_ROLES[u?.adminRole]?.label || u?.adminRole || "Admin")}</small>
            </div>
          </div>
          <button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="adm-refresh-data" id="adm-slimbar-refresh" title="नवीनतम डेटा Fetch करें" style="flex-shrink:0">🔄 Refresh</button>
        </div>
      </div>

      ${drawerOpen ? `<div class="be-admin-backdrop" data-act="toggle-admin-drawer"></div>` : ""}

      <aside class="be-admin-side be-admin-side--clean ${drawerOpen ? "is-open" : ""}" aria-label="Admin Navigation">
        <div class="be-admin-side__title">
          <b>नियंत्रण केंद्र</b>
          <span class="be-chip be-chip--gold" style="font-size:10px">${esc((u?.adminRole || "ADMIN").toUpperCase())}</span>
        </div>

        <div class="be-admin-group">
          <div class="be-admin-group__lbl">मुख्य</div>
          <button type="button" class="be-admin-navbtn ${current === "dashboard" ? "is-active" : ""}" data-act="admin-mod" data-mod="dashboard">
            <span>🏠 डैशबोर्ड</span>
          </button>
        </div>

        <div class="be-admin-group">
          <div class="be-admin-group__lbl">मुख्य प्रबंधन</div>
          ${primaryList
            .map(([id, ic, title]) => {
              const cnt = modCount(id);
              return `<button type="button" class="be-admin-navbtn ${current === id ? "is-active" : ""}" data-act="admin-mod" data-mod="${id}">
                <span>${ic} ${esc(title)}</span>
                ${cnt ? `<span class="be-cnt">${cnt}</span>` : ""}
              </button>`;
            })
            .join("")}
        </div>

        <div class="be-admin-group">
          <div class="be-admin-group__lbl">अतिरिक्त</div>
          <button type="button" class="be-admin-navbtn ${current === "more" ? "is-active" : ""}" data-act="admin-mod" data-mod="more">
            <span>⚙️ अधिक सेटिंग्स</span>
          </button>
        </div>
      </aside>

      <section class="be-admin-content">
        ${renderAdminModule(current, params)}
      </section>
    </div>
  `;
}

function renderAdminModule(mod, params) {
  const db = getDb();
  switch (mod) {
    case "dashboard": return modDashboard(db, params);
    case "design": return modDesign(db, params);
    case "mainoffice": return modMainOffice(db, params);
    case "listing": return modListingV2(db, params);
    case "userlistingapproval": return modUserListingApproval(db, params);
    case "membershipmgmt": return modMembershipMgmt(db, params);
    case "officers": return modOfficersV2(db, params);
    case "appointments": return modAppointmentLetters(db, params);
    case "polls": return modPolls(db, params);
    case "contact": return modContact(db, params);
    case "more": return modMoreModules();
    case "analytics": return modAnalytics(db);
    case "users": return modUsers(db, params);
    case "membership": return modMembership(db);
    case "directory": return modDirectory(db, params);
    case "idcards": return modIdCards(db);
    case "org": return modOrg(db, params);
    case "leaders": return modLeaders(db, params);
    case "leaderreq": return modLeaderRequests(db);
    case "designations": return modDesignations(db, params);
    case "hierarchy": return modHierarchy(db);
    case "banners": return modBanners(db, params);
    case "posts": return modPosts(db, params);
    case "categories": return modCategories(db, params);
    case "content": return modContent(db, params);
    case "gallery": return modGallery(db, params);
    case "homesections": return modHomeSections(db, params);
    case "branding": return modBranding(db);
    case "sposter": return modSharePoster(db);
    case "moderation": return modModeration(db);
    case "comments": return modComments(db);
    case "notify": return modNotify(db);
    case "problems": return modProblems(db);
    case "activity": return modActivity(db);
    case "help": return modHelp(db);
    case "roles": return modRoles(db);
    case "subadmins": return modSubAdmins(db);
    case "security": return modSecurity(db);
    case "settings": return modSettings(db);
    case "audit": return modAudit(db);
    case "backup": return modBackup(db);
    default: return modDashboard(db, params);
  }
}

// ============================================================================
// A. CLEAN 3-PILLAR DASHBOARD (ADMIN LISTING | USER APPROVAL | MEMBERSHIP)
// ============================================================================
function modDashboard(db) {
  const u = currentUser();
  const adminListingsCount = (db.listings || []).filter((l) => l.sourceType !== "user").length;
  const pendingUserListings = (db.listings || []).filter((l) => l.sourceType === "user" && l.status === "pending").length;
  const activeOfficers = (db.leaderApps || []).filter((a) => a.status === "approved").length;
  const pillarIds = new Set(MAIN_THREE_PILLARS.map(([id]) => id));
  const otherTiles = PRIMARY_ADMIN_MODS.filter(([id]) => !pillarIds.has(id) && hasAdminMod(u, id));
  const cs = getCloudStatus();
  const lastSyncTxt = cs.lastSyncAt ? new Date(cs.lastSyncAt).toLocaleTimeString("en-IN") : "अभी नहीं";

  const summary = [
    ["Admin लिस्टिंग", adminListingsCount, "#6B141E", "listing"],
    ["लंबित User Approval", pendingUserListings, "#C24E06", "userlistingapproval"],
    ["कुल सदस्य", db.users.length, "#147A46", "membershipmgmt"],
    ["पदाधिकारी", activeOfficers, "#B8860B", "officers"],
  ];

  return `
    <div class="be-stack be-stack--tight">
      <div class="be-row-between" style="flex-wrap:wrap;gap:8px">
        <div class="be-row" style="gap:8px">
          <h2 style="font-size:17px;color:#4A0B13;margin:0">डैशबोर्ड</h2>
          <span class="be-chip ${cs.mode === "cloud" ? "be-chip--green" : "be-chip--saffron"}">
            ${cs.mode === "cloud" ? "Firebase LIVE" : "Local Mode"}
          </span>
        </div>
        <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="adm-refresh-data" id="adm-dash-refresh">
          🔄 REFRESH / UPDATE DATA
        </button>
      </div>
      <div class="be-hint" id="adm-refresh-status" style="margin:-4px 0 2px">
        अंतिम अपडेट: <b>${esc(lastSyncTxt)}</b> · ${cs.mode === "cloud" ? "Firebase सर्वर से जुड़ा है।" : "Local Mode (दूसरे डिवाइस की Listings/Registrations के लिए Firebase कॉन्फ़िग आवश्यक)"}
      </div>

      <div class="be-kpi-strip">
        ${summary
          .map(
            ([lbl, val, accent, mod]) => `
          <button type="button" class="be-kpi-card" style="--kpi-accent:${accent}" data-act="admin-mod" data-mod="${mod}">
            <b>${val}</b>
            <span>${esc(lbl)}</span>
          </button>`
          )
          .join("")}
      </div>

      <div class="be-adm-pillars">
        ${MAIN_THREE_PILLARS.filter(([id]) => hasAdminMod(u, id))
          .map(([mod, emoji, title, sub, bg], i) => {
            const cnt = mod === "userlistingapproval" ? pendingUserListings : mod === "listing" ? adminListingsCount : db.users.length;
            const badgeLbl = mod === "userlistingapproval" ? `${cnt} लंबित` : mod === "listing" ? `${cnt} Admin` : `${cnt} सदस्य`;
            return `
          <button type="button" class="be-adm-pillar" data-act="admin-mod" data-mod="${mod}" style="background:${bg}">
            <div class="be-adm-pillar__top">
              <span class="be-adm-pillar__num">${i + 1}</span>
              <span class="be-adm-pillar__badge">${esc(badgeLbl)}</span>
            </div>
            <div class="be-adm-pillar__body">
              <span class="be-adm-pillar__ic">${emoji}</span>
              <div>
                <b>${esc(title)}</b>
                <small>${esc(sub)}</small>
              </div>
            </div>
            <span class="be-adm-pillar__go">खोलें / Manage करें ›</span>
          </button>`;
          })
          .join("")}
      </div>

      <h3 style="font-size:13.5px;color:#6B141E;margin:6px 0 0">अन्य मुख्य नियंत्रण</h3>
      <div class="be-adm-grid8">
        ${otherTiles
          .map(([mod, emoji, title, sub, bg]) => {
            const cnt = modCount(mod);
            return `
          <button type="button" class="be-adm-catcard" data-act="admin-mod" data-mod="${mod}">
            <span class="be-adm-catcard__ic" style="background:${bg}">${emoji}</span>
            <span class="be-adm-catcard__txt">
              <b>${esc(title)}</b>
              <small>${esc(sub)}</small>
            </span>
            ${cnt ? `<span class="be-cnt">${cnt}</span>` : `<span class="be-adm-qtile__arr">›</span>`}
          </button>`;
          })
          .join("")}
      </div>

      <button type="button" class="be-adm-morelink" data-act="admin-mod" data-mod="more">
        <span>⚙️ अधिक सेटिंग्स</span>
        <small>ID Cards · श्रेणियाँ · सूचनाएँ · सुरक्षा · ऑडिट लॉग · बैकअप ›</small>
      </button>
    </div>
  `;
}

function modAnalytics(db) {
  const states = {};
  const roles = { public: 0, member: 0, officer: 0, admin: 0 };
  for (const u of db.users) {
    const st = u.location?.state || "अन्य";
    states[st] = (states[st] || 0) + 1;
    roles[u.role] = (roles[u.role] || 0) + 1;
  }
  return `
    <div class="be-stack">
      ${adminModuleHead("रिपोर्ट्स एवं आँकड़े (Analytics)")}
      <div class="be-grid-2">
        <div class="be-card"><h3 class="be-card__title">राज्यवार उपयोगकर्ता</h3>${barChartSvg(Object.entries(states).map(([label, value]) => ({ label, value })))}</div>
        <div class="be-card"><h3 class="be-card__title">रोल विभाजन</h3>${barChartSvg(Object.entries(roles).map(([label, value]) => ({ label, value })), { color: "#6B141E" })}</div>
      </div>
      <div class="be-card"><h3 class="be-card__title">एक्सपोर्ट विकल्प</h3>
        <div class="be-row">
          <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="export-csv">Users CSV डाउनलोड</button>
          <button type="button" class="be-btn be-btn--maroon be-btn--sm" data-act="export-json">Full JSON बैकअप</button>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// E. COMPLETE USER MANAGEMENT
// ============================================================================
function modUsers(db, params = {}) {
  const q = String(params.q || "").toLowerCase();
  const fState = String(params.state || "");
  const fStatus = String(params.status || "");
  const fRole = String(params.role || "");
  const list = db.users.filter((u) =>
    (!fState || u.location?.state === fState) &&
    (!fStatus || u.status === fStatus) &&
    (!fRole || u.role === fRole) &&
    (!q || `${u.name} ${u.mobile} ${u.email || ""} ${u.memberNo || ""} ${u.location?.state || ""} ${u.location?.district || ""}`.toLowerCase().includes(q))
  );
  return `
    <div class="be-stack">
      ${adminModuleHead(`संपूर्ण उपयोगकर्ता एवं सदस्य प्रबंधन (${list.length} / ${db.users.length})`, "members", "सदस्य सूची देखें ↗")}

      <details class="be-card be-adm-add-panel" open>
        <summary class="be-adm-add-summary">➕ नया सदस्य जोड़ें (Add New Member — PBKDF2-SHA256 सुरक्षित PIN)</summary>
        <form class="be-stack-sm" data-form="adm-add-user" style="margin-top:12px">
          <div class="be-grid-2">
            <div class="be-field"><label>पूरा नाम *</label><input name="name" required placeholder="उदा. पं. राघवेंद्र शर्मा" /></div>
            <div class="be-field"><label>मोबाइल नंबर (10 अंक) *</label><input name="mobile" type="tel" inputmode="numeric" maxlength="10" minlength="10" required placeholder="9876543210" /></div>
            <div class="be-field"><label>गोत्र (वैकल्पिक)</label><input name="gotra" placeholder="उदा. भारद्वाज, वशिष्ठ" /></div>
            <div class="be-field"><label>रक्त समूह (Blood Group)</label>
              <select name="bloodGroup">
                <option value="">— चुनें —</option>
                ${["A+","A-","B+","B-","O+","O-","AB+","AB-"].map((bg) => `<option value="${bg}">${bg}</option>`).join("")}
              </select>
            </div>
            <div class="be-field"><label>रोल (Role)</label>
              <select name="role">
                <option value="member" selected>member (सक्रिय सदस्य)</option>
                <option value="public">public (सामान्य उपयोगकर्ता)</option>
                <option value="officer">officer (पदाधिकारी)</option>
              </select>
            </div>
            <div class="be-field"><label>परिचय / टिप्पणी</label><input name="bio" placeholder="संक्षिप्त परिचय (वैकल्पिक)" /></div>
          </div>
          ${locationPickerHtml({ prefix: "admaddloc", value: {}, required: true })}
          <div class="be-grid-2">
            <div class="be-field"><label>अस्थायी लॉगिन PIN (4–6 अंक, मजबूत) *</label><input name="pin" type="password" inputmode="numeric" minlength="4" maxlength="6" required placeholder="कमजोर PIN जैसे 1234 अस्वीकृत" /></div>
            <div class="be-field"><label>PIN पुष्टि *</label><input name="confirmPin" type="password" inputmode="numeric" minlength="4" maxlength="6" required placeholder="वही PIN दोबारा दर्ज करें" /></div>
          </div>
          <label class="be-row" style="font-size:13px"><input type="checkbox" name="approveMember" checked style="width:18px;height:18px" /> तुरंत निःशुल्क सदस्यता स्वीकृत कर राज्य-कोड डिजिटल QR सदस्य संख्या (BE-UP-XXXX / BE-OD-XXXX) जारी करें</label>
          <div class="be-row">
            <button type="submit" class="be-btn be-btn--primary be-btn--sm">+ नया सदस्य जोड़ें व सेव करें</button>
            <span class="be-hint">PIN केवल PBKDF2-SHA256 हैश के रूप में सहेजा जाएगा।</span>
          </div>
        </form>
      </details>

      <form class="be-card be-grid-3" data-form="adm-user-search">
        <div class="be-field"><label>खोजें</label><input name="q" value="${esc(params.q || "")}" placeholder="नाम, मोबाइल, सदस्य सं. या जिला..." /></div>
        <div class="be-field"><label>राज्य / UT</label>
          <select name="state">
            <option value="">सभी राज्य</option>
            ${INDIA_STATES.map((s) => `<option value="${esc(s.name)}" ${fState === s.name ? "selected" : ""}>${esc(s.hi)}</option>`).join("")}
          </select>
        </div>
        <div class="be-field"><label>स्थिति / रोल</label>
          <div class="be-row" style="gap:6px;flex-wrap:nowrap">
            <select name="status">
              <option value="">सभी स्थिति</option>
              <option value="active" ${fStatus === "active" ? "selected" : ""}>Active</option>
              <option value="inactive" ${fStatus === "inactive" ? "selected" : ""}>Inactive</option>
              <option value="suspended" ${fStatus === "suspended" ? "selected" : ""}>Blocked</option>
            </select>
            <select name="role">
              <option value="">सभी रोल</option>
              <option value="public" ${fRole === "public" ? "selected" : ""}>public</option>
              <option value="member" ${fRole === "member" ? "selected" : ""}>member</option>
              <option value="officer" ${fRole === "officer" ? "selected" : ""}>officer</option>
              <option value="admin" ${fRole === "admin" ? "selected" : ""}>admin</option>
            </select>
          </div>
        </div>
        <div class="be-row"><button type="submit" class="be-btn be-btn--primary be-btn--sm">खोजें / फ़िल्टर</button><button type="button" class="be-btn be-btn--sm" data-act="admin-mod" data-mod="users">रीसेट</button></div>
      </form>
      <div class="be-table-wrap">
        <table class="be-table">
          <thead><tr><th>नाम / संपर्क</th><th>सदस्यता</th><th>लोकेशन</th><th>रोल / स्थिति</th><th>नियंत्रण</th></tr></thead>
          <tbody>
            ${list
              .map((u) => {
                const offApp = (db.leaderApps || []).find((a) => a.status === "approved" && a.userId === u.id);
                const photo = safeUrl(offApp?.photo || u.photo || "");
                return `<tr>
                <td>
                  <div class="be-row" style="gap:8px;flex-wrap:nowrap">
                    ${photo ? `<img src="${esc(photo)}" alt="" style="width:32px;height:32px;border-radius:50%;object-fit:cover;border:1.5px solid #D4AF37;flex-shrink:0" />` : ""}
                    <div style="min-width:0">
                      <b>${esc(u.name)}</b><br/>
                      <small class="be-muted">+91 ${esc(u.mobile)}${u.gotra ? ` · ${esc(u.gotra)}` : ""}</small>
                      ${offApp ? `<br/><span class="be-chip be-chip--gold" style="font-size:9.5px;margin-top:2px">★ ${esc(offApp.designation.split("(")[0].trim())}</span>` : ""}
                    </div>
                  </div>
                </td>
                <td>${u.isMember ? `<span class="be-chip be-chip--green">${esc(u.memberNo)}</span>` : `<span class="be-chip">${esc(u.memberStatus)}</span>`}</td>
                <td>${esc(formatLocation(u.location))}</td>
                <td><b>${esc(u.role)}</b>${u.adminRole ? ` <span class="be-chip be-chip--gold">${esc(u.adminRole)}</span>` : ""} · <span class="be-chip ${u.status === "active" ? "be-chip--green" : "be-chip--red"}">${esc(u.status)}</span></td>
                <td class="be-row" style="gap:5px">
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-view-user" data-id="${u.id}">View</button>
                  <button type="button" class="be-btn be-btn--sm be-btn--gold" data-act="adm-edit-user" data-id="${u.id}">Edit</button>
                  <button type="button" class="be-btn be-btn--sm be-btn--primary" data-act="adm-quick-appoint" data-id="${u.id}">🏅 ${offApp ? "पद बदलें" : "पद दें"}</button>
                  ${!u.isMember ? `<button type="button" class="be-btn be-btn--green be-btn--sm" data-act="adm-mem" data-id="${u.id}" data-status="approve">Approve</button>` : ""}
                  ${
                    u.adminRole !== "super"
                      ? u.status === "suspended"
                        ? `<button type="button" class="be-btn be-btn--green be-btn--sm" data-act="adm-user-status" data-id="${u.id}" data-status="active">Unblock</button>`
                        : `<button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-user-status" data-id="${u.id}" data-status="suspended">Block</button>`
                      : ""
                  }
                </td>
              </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function modMembership(db) {
  const pending = db.users.filter((u) => u.memberStatus === "pending");
  const approved = db.users.filter((u) => u.isMember && u.memberStatus === "approved");
  return `
    <div class="be-stack">
      ${adminModuleHead("सदस्यता स्वीकृति प्रबंधन", "members", "सदस्य सूची देखें ↗")}
      <div class="be-alert be-alert--info"><span>स्वतः स्वीकृति (Auto-Approve) सेटिंग अभी <b>${db.settings.membershipAutoApprove ? "ON" : "OFF"}</b> है। इसे <b>App Settings</b> से बदल सकते हैं।</span></div>
      <div class="be-card">
        <h3 class="be-card__title">लंबित आवेदन (${pending.length})</h3>
        ${
          pending.length
            ? pending
                .map(
                  (u) => `<div class="be-row-between" style="padding:10px 0;border-bottom:1px solid var(--be-border)">
                  <div><b>${esc(u.name)}</b> (+91 ${esc(u.mobile)})<br/><small class="be-hint">${esc(formatLocation(u.location))}</small></div>
                  <div class="be-row">
                    <button type="button" class="be-btn be-btn--green be-btn--sm" data-act="adm-mem" data-id="${u.id}" data-status="approve">स्वीकृत करें</button>
                    <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-mem" data-id="${u.id}" data-status="reject">अस्वीकृत</button>
                  </div>
                </div>`
                )
                .join("")
            : `<p class="be-hint">कोई लंबित सदस्यता आवेदन नहीं है।</p>`
        }
      </div>
      <div class="be-card">
        <h3 class="be-card__title">स्वीकृत सक्रिय सदस्य (${approved.length})</h3>
        <div class="be-table-wrap"><table class="be-table"><thead><tr><th>सदस्य सं.</th><th>नाम</th><th>राज्य / जिला</th><th>दिनांक</th></tr></thead><tbody>
          ${approved.map((u) => `<tr><td><b>${esc(u.memberNo)}</b></td><td>${esc(u.name)}</td><td>${esc(u.location?.district)}, ${esc(u.location?.state)}</td><td>${esc(u.memberSince)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>
    </div>
  `;
}

function modDirectory(db, params) {
  const fState = params.state || "";
  const list = db.users.filter((u) => !fState || u.location?.state === fState);
  return `
    <div class="be-stack">
      ${adminModuleHead("लोकेशन-वाइज सदस्य निर्देशिका (All India)", "members", "सदस्य सूची देखें ↗")}
      <form class="be-row" data-form="adm-dir-filter">
        <select name="state" style="min-height:40px;padding:0 12px;border:1px solid var(--be-border-strong);border-radius:10px">
          <option value="">सभी 28 राज्य व 8 UT</option>
          ${INDIA_STATES.map((s) => `<option value="${esc(s.name)}" ${fState === s.name ? "selected" : ""}>${esc(s.hi)} (${esc(s.name)})</option>`).join("")}
        </select>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm">फ़िल्टर करें</button>
      </form>
      <div class="be-table-wrap"><table class="be-table"><thead><tr><th>नाम</th><th>मोबाइल</th><th>गोत्र</th><th>राज्य</th><th>जिला</th><th>ब्लॉक / स्थानीय</th></tr></thead><tbody>
        ${list.map((u) => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.mobile)}</td><td>${esc(u.gotra || "—")}</td><td>${esc(u.location?.state || "—")}</td><td>${esc(u.location?.district || "—")}</td><td>${esc([u.location?.block, u.location?.localArea].filter(Boolean).join(", ") || "—")}</td></tr>`).join("")}
      </tbody></table></div>
    </div>
  `;
}

function modIdCards(db) {
  const members = db.users.filter((u) => u.isMember && u.memberStatus === "approved");
  return `
    <div class="be-stack">
      ${adminModuleHead(`डिजिटल QR ID कार्ड सूची (${members.length})`, "idcard", "ID कार्ड देखें ↗")}
      <div class="be-alert be-alert--info">
        <span>🪪 <b>State-wise Unique ID प्रणाली सक्रिय:</b> अब हर नए सदस्य को उसके राज्य के Code से यूनिक ID मिलता है (जैसे <code>BE-UP-0001</code>, <code>BE-BR-0001</code>, <code>BE-OD-0001</code>, <code>BE-MH-0001</code>)। पहले से जारी सभी पुराने <code>BE-IND-XXXX</code> कार्ड पूर्णतः सुरक्षित हैं और प्रोफ़ाइल में राज्य बदलने पर पुराना ID नहीं बदलता।</span>
      </div>
      <div class="be-table-wrap"><table class="be-table"><thead><tr><th>पहचान संख्या</th><th>नाम</th><th>पद</th><th>सत्यापन</th></tr></thead><tbody>
        ${members
          .map(
            (u) => `<tr><td><b>${esc(u.memberNo)}</b></td><td>${esc(u.name)}</td><td>${esc(u.role)}</td>
            <td><button type="button" class="be-btn be-btn--sm be-btn--gold" data-act="nav" data-screen="verify" data-code="${esc(u.memberNo)}">QR सत्यापन खोलें</button></td></tr>`
          )
          .join("")}
      </tbody></table></div>
    </div>
  `;
}

// ============================================================================
// F. ORGANIZATION & COMMITTEES MANAGEMENT
// ============================================================================
function modOrg(db, params = {}) {
  const org = db.orgProfile || {};
  const editComId = params.editComId || "";
  const committees = [...(db.committees || [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  return `
    <div class="be-stack">
      ${adminModuleHead("संगठन विवरण एवं समितियाँ (Organization Management)", "home", "User होम देखें ↗")}
      <form class="be-card be-stack-sm" data-form="adm-save-org">
        <h3 class="be-card__title">1. मुख्य संगठन प्रोफ़ाइल</h3>
        <div class="be-grid-2">
          <div class="be-field"><label>संगठन का नाम (हिंदी) *</label><input name="name" value="${esc(org.name || "")}" required /></div>
          <div class="be-field"><label>English Name</label><input name="nameEn" value="${esc(org.nameEn || "")}" /></div>
          <div class="be-field"><label>पंजीकरण संख्या (Reg. No.)</label><input name="regNo" value="${esc(org.regNo || "")}" /></div>
          <div class="be-field"><label>स्थापना वर्ष</label><input name="founded" value="${esc(org.founded || "")}" /></div>
          <div class="be-field"><label>संपर्क फ़ोन</label><input name="phone" value="${esc(org.phone || "")}" /></div>
          <div class="be-field"><label>ईमेल</label><input name="email" type="email" value="${esc(org.email || "")}" /></div>
          <div class="be-field"><label>पता</label><input name="address" value="${esc(org.address || "")}" /></div>
          <div class="be-field"><label>वेबसाइट URL</label><input name="website" value="${esc(org.website || "")}" /></div>
          <div class="be-field"><label>Facebook URL</label><input name="facebook" value="${esc(org.facebook || "")}" /></div>
          <div class="be-field"><label>YouTube URL</label><input name="youtube" value="${esc(org.youtube || "")}" /></div>
          <div class="be-field"><label>Instagram URL</label><input name="instagram" value="${esc(org.instagram || "")}" /></div>
        </div>
        <div class="be-field"><label>उद्देश्य / मिशन (Mission Statement)</label><textarea name="mission">${esc(org.mission || "")}</textarea></div>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">संगठन विवरण सेव करें</button>
      </form>

      <form class="be-card be-stack-sm" data-form="adm-add-com">
        <h3 class="be-card__title">2. नई समिति / प्रकोष्ठ जोड़ें</h3>
        <div class="be-grid-2">
          <div class="be-field"><label>समिति का नाम *</label><input name="name" placeholder="उदा. युवा कार्यकारिणी" required /></div>
          <div class="be-field"><label>स्तर</label><select name="level">${ORG_LEVELS.map((l) => `<option value="${l.id}">${esc(l.hi)}</option>`).join("")}</select></div>
        </div>
        <div class="be-field"><label>विवरण</label><input name="description" placeholder="समिति का कार्य एवं उद्देश्य" /></div>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">+ समिति जोड़ें</button>
      </form>

      ${committees
        .map((c) =>
          editComId === c.id
            ? `<form class="be-card be-stack-sm" data-form="adm-save-com" style="border:2px solid var(--be-gold)">
                <input type="hidden" name="id" value="${esc(c.id)}" />
                <div class="be-grid-2">
                  <div class="be-field"><label>नाम *</label><input name="name" value="${esc(c.name)}" required /></div>
                  <div class="be-field"><label>स्तर</label><select name="level">${ORG_LEVELS.map((l) => `<option value="${l.id}" ${c.level === l.id ? "selected" : ""}>${esc(l.hi)}</option>`).join("")}</select></div>
                </div>
                <div class="be-field"><label>विवरण</label><input name="description" value="${esc(c.description || "")}" /></div>
                <div class="be-row"><button type="submit" class="be-btn be-btn--green be-btn--sm">सेव करें</button><button type="button" class="be-btn be-btn--sm" data-act="admin-mod" data-mod="org">रद्द</button></div>
              </form>`
            : `<div class="be-card be-stack-sm">
                <div class="be-row-between">
                  <div><b>${esc(c.name)}</b> <span class="be-chip be-chip--gold">${esc(c.level)}</span> <span class="be-chip ${c.active ? "be-chip--green" : "be-chip--red"}">${c.active ? "ON" : "OFF"}</span><br/><small class="be-hint">${esc(c.description || "")}</small></div>
                  <div class="be-row">
                    ${orderBtns("committees", c.id)}
                    <button type="button" class="be-btn be-btn--sm" data-act="adm-edit-com" data-id="${c.id}">Edit</button>
                    <button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-com" data-id="${c.id}">${c.active ? "OFF" : "ON"}</button>
                    <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-del-com" data-id="${c.id}">हटाएँ</button>
                  </div>
                </div>
                <div style="border-top:1px solid var(--be-border);padding-top:8px">
                  <small><b>सदस्य आवंटन (${(c.members || []).length}):</b></small>
                  ${(c.members || []).map((m, mi) => `<div class="be-row-between" style="font-size:12.5px;padding:4px 0"><span><b>${esc(m.name)}</b> — ${esc(m.role)} ${m.area ? `(${esc(m.area)})` : ""}</span><button type="button" class="be-btn be-btn--danger be-btn--sm" style="min-height:26px;padding:0 8px" data-act="adm-rm-com-member" data-cid="${c.id}" data-idx="${mi}">×</button></div>`).join("")}
                  <form class="be-row" data-form="adm-add-com-member" style="margin-top:6px;flex-wrap:wrap">
                    <input type="hidden" name="cid" value="${esc(c.id)}" />
                    <input name="name" placeholder="सदस्य का नाम *" required style="min-height:34px;padding:0 8px;border:1px solid var(--be-border-strong);border-radius:8px;flex:1;min-width:120px" />
                    <input name="role" placeholder="भूमिका (जैसे अध्यक्ष) *" required style="min-height:34px;padding:0 8px;border:1px solid var(--be-border-strong);border-radius:8px;flex:1;min-width:110px" />
                    <input name="area" placeholder="क्षेत्र" style="min-height:34px;padding:0 8px;border:1px solid var(--be-border-strong);border-radius:8px;width:120px" />
                    <button type="submit" class="be-btn be-btn--green be-btn--sm">+ सदस्य जोड़ें</button>
                  </form>
                </div>
              </div>`
        )
        .join("")}
    </div>
  `;
}

function modLeaders(db, params) {
  const tab = params.tab || "pending";
  const tabs = [["pending", "लंबित"], ["approved", "स्वीकृत"], ["info", "जानकारी माँगी"], ["rejected", "अस्वीकृत"], ["suspended", "निलंबित"], ["revoked", "निरस्त"]];
  const list = db.leaderApps.filter((a) => a.status === tab);
  return `
    <div class="be-stack">
      ${adminModuleHead("पदाधिकारी आवेदन प्रबंधन", "leaders", "पदाधिकारी देखें ↗")}
      <div class="be-tabs">
        ${tabs.map(([k, l]) => `<button type="button" class="be-tab ${k === tab ? "is-active" : ""}" data-act="adm-ltab" data-tab="${k}">${l} (${db.leaderApps.filter((a) => a.status === k).length})</button>`).join("")}
      </div>
      ${
        list.length
          ? list
              .map(
                (a) => `<div class="be-card">
                <div class="be-row-between">
                  <div><b>${esc(a.userName)}</b> (+91 ${esc(a.mobile)})<br/><span class="be-chip be-chip--gold">${esc(a.designation)}</span> <span class="be-chip">${esc(a.level)}</span></div>
                  <b>${esc(a.officerNo || a.id)}</b>
                </div>
                <p class="be-hint" style="margin:6px 0">📍 ${esc(a.area)} · ${esc(a.bio)}</p>
                <div class="be-row">
                  ${a.status !== "approved" ? `<button type="button" class="be-btn be-btn--green be-btn--sm" data-act="adm-lapp" data-id="${a.id}" data-status="approved">स्वीकृत करें व नियुक्ति पत्र जारी</button>` : ""}
                  ${a.status === "pending" ? `<button type="button" class="be-btn be-btn--sm" data-act="adm-lapp" data-id="${a.id}" data-status="info">जानकारी माँगें</button>` : ""}
                  ${a.status !== "rejected" ? `<button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-lapp" data-id="${a.id}" data-status="rejected">अस्वीकृत</button>` : ""}
                  ${a.status === "approved" ? `<button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-lapp" data-id="${a.id}" data-status="revoked">पद निरस्त</button>` : ""}
                </div>
              </div>`
              )
              .join("")
          : `<p class="be-hint">इस श्रेणी में कोई आवेदन नहीं है।</p>`
      }
    </div>
  `;
}

function modOfficers(db) {
  const officers = db.leaderApps.filter((a) => a.status === "approved");
  return `
    <div class="be-stack">
      ${adminModuleHead(`नियुक्त सक्रिय पदाधिकारी (${officers.length})`, "leaders", "पदाधिकारी देखें ↗")}
      <div class="be-table-wrap"><table class="be-table"><thead><tr><th>नियुक्ति सं.</th><th>नाम</th><th>पद</th><th>कार्यक्षेत्र</th><th>कार्रवाई</th></tr></thead><tbody>
        ${officers
          .map(
            (a) => `<tr><td><b>${esc(a.officerNo)}</b></td><td>${esc(a.userName)}</td><td>${esc(a.designation)}</td><td>${esc(a.area)}</td>
            <td><button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-lapp" data-id="${a.id}" data-status="suspended">निलंबित</button></td></tr>`
          )
          .join("")}
      </tbody></table></div>
    </div>
  `;
}

function modLeaderRequests(db) {
  return `
    <div class="be-stack">
      ${adminModuleHead(`पदाधिकारी सहायता अनुरोध (${db.leaderRequests.length})`)}
      ${
        db.leaderRequests.length
          ? db.leaderRequests
              .map(
                (r) => `<div class="be-card">
                <div class="be-row-between"><b>${esc(r.userName)} · ${esc(r.type)}</b><span class="be-chip ${r.status === "resolved" ? "be-chip--green" : "be-chip--saffron"}">${esc(r.status)}</span></div>
                <p class="be-hint" style="margin:6px 0">${esc(r.note)}</p>
                ${
                  r.status !== "resolved"
                    ? `<form class="be-row" data-form="adm-lreq-reply"><input type="hidden" name="id" value="${esc(r.id)}" /><input name="reply" placeholder="उत्तर लिखें..." required style="flex:1;min-height:36px;padding:0 10px;border:1px solid var(--be-border-strong);border-radius:8px" /><button type="submit" class="be-btn be-btn--green be-btn--sm">हल चिह्नित करें</button></form>`
                    : `<p style="font-size:12.5px;color:#147A46">उत्तर: ${esc(r.reply)}</p>`
                }
              </div>`
              )
              .join("")
          : `<p class="be-hint">कोई अनुरोध नहीं है।</p>`
      }
    </div>
  `;
}

function modDesignations(db, params = {}) {
  const editId = params.editDesigId || "";
  const sorted = [...db.designations].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
  return `
    <div class="be-stack">
      ${adminModuleHead("पदनाम (Designations) प्रबंधन", "leaders", "पदाधिकारी देखें ↗")}
      <form class="be-card be-row" data-form="adm-add-desig" style="flex-wrap:wrap">
        <input name="name" placeholder="नया पदनाम लिखें (उदा. युवा प्रकोष्ठ अध्यक्ष)" required style="flex:1;min-width:180px;min-height:40px;padding:0 12px;border:1px solid var(--be-border-strong);border-radius:10px" />
        <select name="level" style="min-height:40px;padding:0 10px;border:1px solid var(--be-border-strong);border-radius:10px">
          ${ORG_LEVELS.map((l) => `<option value="${l.id}">${esc(l.id)}</option>`).join("")}
        </select>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm">+ जोड़ें</button>
      </form>
      <div class="be-table-wrap"><table class="be-table"><thead><tr><th>क्रम</th><th>पदनाम</th><th>स्तर</th><th>स्थिति</th><th>नियंत्रण</th></tr></thead><tbody>
        ${sorted
          .map((d) =>
            editId === d.id
              ? `<tr><td colspan="5">
                  <form class="be-row" data-form="adm-save-desig" style="flex-wrap:wrap">
                    <input type="hidden" name="id" value="${esc(d.id)}" />
                    <input name="name" value="${esc(d.name)}" required style="flex:1;min-width:160px;min-height:36px;padding:0 10px;border:1px solid var(--be-border-strong);border-radius:8px" />
                    <select name="level" style="min-height:36px;padding:0 8px;border:1px solid var(--be-border-strong);border-radius:8px">
                      ${ORG_LEVELS.map((l) => `<option value="${l.id}" ${d.level === l.id ? "selected" : ""}>${esc(l.id)}</option>`).join("")}
                    </select>
                    <button type="submit" class="be-btn be-btn--green be-btn--sm">सेव करें</button>
                    <button type="button" class="be-btn be-btn--sm" data-act="admin-mod" data-mod="designations">रद्द</button>
                  </form>
                </td></tr>`
              : `<tr>
                <td class="be-row" style="gap:4px">${orderBtns("designations", d.id)}</td>
                <td><b>${esc(d.name)}</b></td><td>${esc(d.level)}</td>
                <td><span class="be-chip ${d.active ? "be-chip--green" : "be-chip--red"}">${d.active ? "ON" : "OFF"}</span></td>
                <td class="be-row">
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-edit-desig" data-id="${d.id}">Edit</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-desig" data-id="${d.id}">${d.active ? "OFF" : "ON"}</button>
                  <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-del-desig" data-id="${d.id}">हटाएँ</button>
                </td></tr>`
          )
          .join("")}
      </tbody></table></div>
    </div>
  `;
}

function modHierarchy(db) {
  return `
    <div class="be-stack">
      ${adminModuleHead("संगठन संरचना व कस्टम लोकेशन जोड़ें (All India)")}
      <p class="be-hint">मूल डेटाबेस में सभी 28 राज्य व 8 केंद्र शासित प्रदेश पहले से हैं। नीचे से अतिरिक्त जिला/ब्लॉक/पंचायत जोड़ सकते हैं।</p>
      <form class="be-card be-grid-3" data-form="adm-add-loc">
        <div class="be-field"><label>राज्य *</label><select name="state" required>${INDIA_STATES.map((s) => `<option value="${esc(s.name)}">${esc(s.hi)}</option>`).join("")}</select></div>
        <div class="be-field"><label>जिला *</label><input name="district" placeholder="उदा. नया जिला नाम" required /></div>
        <div class="be-field"><label>तहसील / ब्लॉक (वैकल्पिक)</label><input name="block" placeholder="ब्लॉक का नाम" /></div>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">+ क्षेत्र जोड़ें</button>
      </form>
      <div class="be-card"><h3 class="be-card__title">कस्टम जोड़े गए क्षेत्र (${(db.customLocations || []).length})</h3>
        ${(db.customLocations || []).map((l, i) => `<div class="be-row-between" style="padding:6px 0;border-bottom:1px solid var(--be-border)"><span>${esc(l.state)} → ${esc(l.district)} ${l.block ? "→ " + esc(l.block) : ""}</span><button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-del-loc" data-idx="${i}">हटाएँ</button></div>`).join("") || `<p class="be-hint">कोई कस्टम क्षेत्र नहीं जोड़ा गया।</p>`}
      </div>
    </div>
  `;
}

// ============================================================================
// B. BANNER MANAGEMENT (Upload/Preset, Link, Order, Preview, ON/OFF, Edit/Del)
// ============================================================================
function modBanners(db, params = {}) {
  const editId = params.editBannerId || "";
  const sorted = [...db.banners].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  return `
    <div class="be-stack">
      ${adminModuleHead("बैनर प्रबंधन (Banner Management)", "home", "User होम पर देखें ↗")}
      <form class="be-card be-stack-sm" data-form="adm-add-banner">
        <h3 class="be-card__title">+ नया बैनर जोड़ें</h3>
        <div class="be-grid-2">
          <div class="be-field"><label>स्थान</label><select name="placement"><option value="carousel">होम स्लाइडर (Carousel)</option><option value="header">हेडर टिकर (Ticker)</option></select></div>
          <div class="be-field"><label>टैग</label><input name="tag" placeholder="उदा. विशेष सूचना" /></div>
          <div class="be-field"><label>शीर्षक *</label><input name="title" required placeholder="बैनर शीर्षक लिखें..." /></div>
          <div class="be-field"><label>क्लिक लिंक URL (वैकल्पिक)</label><input name="linkUrl" type="url" placeholder="https://..." /></div>
        </div>
        <div class="be-field"><label>विवरण / उप-शीर्षक</label><input name="sub" placeholder="संक्षिप्त विवरण" /></div>
        <div class="be-grid-2">
          <div class="be-field"><label>प्रीसेट इमेज</label><select name="image"><option value="./assets/banner-hero.jpg">भगवा-मैरून कमल बैनर</option><option value="./assets/banner-education.jpg">शिक्षा व पुस्तक बैनर</option><option value="./assets/banner-unity.jpg">दीपक व एकता बैनर</option></select></div>
          <div class="be-field"><label>या नई इमेज अपलोड करें</label><input name="imageFile" type="file" accept="image/*" /></div>
        </div>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">+ बैनर प्रकाशित करें</button>
      </form>
      ${sorted
        .map((b) =>
          editId === b.id
            ? `<form class="be-card be-stack-sm" data-form="adm-save-banner" style="border:2px solid var(--be-gold)">
                <h3 class="be-card__title">✏️ बैनर संपादित करें</h3>
                <input type="hidden" name="id" value="${esc(b.id)}" />
                <div class="be-grid-2">
                  <div class="be-field"><label>स्थान</label><select name="placement"><option value="carousel" ${b.placement === "carousel" ? "selected" : ""}>होम स्लाइडर</option><option value="header" ${b.placement === "header" ? "selected" : ""}>हेडर टिकर</option></select></div>
                  <div class="be-field"><label>टैग</label><input name="tag" value="${esc(b.tag || "")}" /></div>
                  <div class="be-field"><label>शीर्षक *</label><input name="title" value="${esc(b.title)}" required /></div>
                  <div class="be-field"><label>लिंक URL</label><input name="linkUrl" type="url" value="${esc(b.linkUrl || "")}" /></div>
                </div>
                <div class="be-field"><label>विवरण</label><input name="sub" value="${esc(b.sub || "")}" /></div>
                <div class="be-grid-2">
                  <div class="be-field"><label>प्रीसेट इमेज</label><select name="image">
                    <option value="${esc(b.image)}" selected>वर्तमान इमेज रखें</option>
                    <option value="./assets/banner-hero.jpg">भगवा-मैरून कमल बैनर</option>
                    <option value="./assets/banner-education.jpg">शिक्षा व पुस्तक बैनर</option>
                    <option value="./assets/banner-unity.jpg">दीपक व एकता बैनर</option>
                  </select></div>
                  <div class="be-field"><label>या नई इमेज अपलोड करें</label><input name="imageFile" type="file" accept="image/*" /></div>
                </div>
                <div class="be-row"><button type="submit" class="be-btn be-btn--green be-btn--sm">सेव करें</button><button type="button" class="be-btn be-btn--sm" data-act="admin-mod" data-mod="banners">रद्द</button></div>
              </form>`
            : `<div class="be-card be-row-between">
                <div class="be-row" style="flex:1;min-width:200px">
                  ${safeUrl(b.image) ? `<img src="${esc(safeUrl(b.image))}" alt="" style="width:72px;height:44px;object-fit:cover;border-radius:8px;flex-shrink:0" />` : ""}
                  <div><span class="be-chip be-chip--gold">${esc(b.placement)}</span> <span class="be-chip ${b.active ? "be-chip--green" : "be-chip--red"}">${b.active ? "ON" : "OFF"}</span> <b>${esc(b.title)}</b><br/><small class="be-hint">${esc(b.sub || "")} ${b.linkUrl ? `· 🔗` : ""}</small></div>
                </div>
                <div class="be-row">
                  ${orderBtns("banners", b.id)}
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-preview-banner" data-id="${b.id}">Preview</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-edit-banner" data-id="${b.id}">Edit</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-banner" data-id="${b.id}">${b.active ? "OFF" : "ON"}</button>
                  <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-del-banner" data-id="${b.id}">हटाएँ</button>
                </div>
              </div>`
        )
        .join("")}
    </div>
  `;
}

// ============================================================================
// C. POST & CONTENT MANAGEMENT (Create, Edit, Featured, Pin, Draft/Publish, Order)
// ============================================================================
function modPosts(db, params = {}) {
  const q = String(params.q || "").toLowerCase();
  const status = String(params.status || "");
  const kind = String(params.kind || "");
  const editId = params.editPostId || "";
  const cats = (db.categories || []).filter((c) => c.active && (c.scope === "post" || c.scope === "both"));
  const list = [...db.posts]
    .filter((p) => (!status || p.status === status) && (!kind || p.kind === kind) && (!q || `${p.title} ${p.authorName} ${p.body}`.toLowerCase().includes(q)))
    .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (a.order ?? 999) - (b.order ?? 999) || b.createdAt - a.createdAt);

  return `
    <div class="be-stack">
      ${adminModuleHead(`पोस्ट एवं कंटेंट प्रबंधन (${list.length} / ${db.posts.length})`, "home", "User फ़ीड में देखें ↗")}
      <form class="be-card be-stack-sm" data-form="create-post">
        <h3 class="be-card__title">+ नई पोस्ट / घोषणा / वीडियो बनाएँ</h3>
        <div class="be-grid-3">
          <div class="be-field"><label>प्रकार</label><select name="kind"><option value="post">सामान्य पोस्ट</option><option value="announcement">घोषणा</option><option value="video">वीडियो</option></select></div>
          <div class="be-field"><label>श्रेणी</label><select name="category"><option value="">— सामान्य —</option>${cats.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join("")}</select></div>
          <div class="be-field"><label>स्थिति</label><select name="status"><option value="published">Published (तुरंत लाइव)</option><option value="draft">Draft (ड्राफ्ट)</option><option value="pending">Pending</option></select></div>
        </div>
        <div class="be-field"><label>शीर्षक *</label><input name="title" required placeholder="शीर्षक लिखें..." /></div>
        <div class="be-field"><label>विवरण *</label><textarea name="body" required style="min-height:70px"></textarea></div>
        <div class="be-grid-2">
          <div class="be-field"><label>वीडियो लिंक (YouTube/FB)</label><input name="videoUrl" type="url" placeholder="https://youtu.be/..." /></div>
          <div class="be-field"><label>इमेज अपलोड</label><input name="imageFile" type="file" accept="image/*" /></div>
        </div>
        <label class="be-row" style="font-size:13px"><input type="checkbox" name="featured" style="width:18px;height:18px" /> ★ Featured (मुख्य पोस्ट के रूप में दिखाएँ)</label>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">+ पोस्ट प्रकाशित करें</button>
      </form>

      <form class="be-row" data-form="adm-posts-filter" style="flex-wrap:wrap">
        <input name="q" value="${esc(params.q || "")}" placeholder="शीर्षक या लेखक खोजें..." style="flex:1;min-width:160px;min-height:38px;padding:0 12px;border:1px solid var(--be-border-strong);border-radius:10px" />
        <select name="status" style="min-height:38px;padding:0 10px;border:1px solid var(--be-border-strong);border-radius:10px"><option value="">सभी स्थिति</option><option value="published" ${status === "published" ? "selected" : ""}>published</option><option value="draft" ${status === "draft" ? "selected" : ""}>draft</option><option value="pending" ${status === "pending" ? "selected" : ""}>pending</option><option value="hidden" ${status === "hidden" ? "selected" : ""}>hidden</option></select>
        <select name="kind" style="min-height:38px;padding:0 10px;border:1px solid var(--be-border-strong);border-radius:10px"><option value="">सभी प्रकार</option><option value="announcement" ${kind === "announcement" ? "selected" : ""}>घोषणा</option><option value="post" ${kind === "post" ? "selected" : ""}>पोस्ट</option><option value="video" ${kind === "video" ? "selected" : ""}>वीडियो</option></select>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm">फ़िल्टर</button>
      </form>

      ${list
        .map((p) =>
          editId === p.id
            ? `<form class="be-card be-stack-sm" data-form="adm-save-post" style="border:2px solid var(--be-gold)">
                <input type="hidden" name="id" value="${esc(p.id)}" />
                <div class="be-grid-3">
                  <div class="be-field"><label>प्रकार</label><select name="kind"><option value="post" ${p.kind === "post" ? "selected" : ""}>पोस्ट</option><option value="announcement" ${p.kind === "announcement" ? "selected" : ""}>घोषणा</option><option value="video" ${p.kind === "video" ? "selected" : ""}>वीडियो</option></select></div>
                  <div class="be-field"><label>श्रेणी</label><select name="category"><option value="">— सामान्य —</option>${cats.map((c) => `<option value="${esc(c.name)}" ${p.category === c.name ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div>
                  <div class="be-field"><label>स्थिति</label><select name="status"><option value="published" ${p.status === "published" ? "selected" : ""}>published</option><option value="draft" ${p.status === "draft" ? "selected" : ""}>draft</option><option value="pending" ${p.status === "pending" ? "selected" : ""}>pending</option><option value="hidden" ${p.status === "hidden" ? "selected" : ""}>hidden</option></select></div>
                </div>
                <div class="be-field"><label>शीर्षक *</label><input name="title" value="${esc(p.title)}" required /></div>
                <div class="be-field"><label>विवरण *</label><textarea name="body" required>${esc(p.body)}</textarea></div>
                <div class="be-grid-2">
                  <div class="be-field"><label>वीडियो लिंक</label><input name="videoUrl" value="${esc(p.videoUrl || "")}" /></div>
                  <div class="be-field"><label>नई इमेज बदलें</label><input name="imageFile" type="file" accept="image/*" /></div>
                </div>
                <label class="be-row" style="font-size:13px"><input type="checkbox" name="featured" ${p.featured ? "checked" : ""} style="width:18px;height:18px" /> ★ Featured Post</label>
                <div class="be-row"><button type="submit" class="be-btn be-btn--green be-btn--sm">सेव करें</button><button type="button" class="be-btn be-btn--sm" data-act="admin-mod" data-mod="posts">रद्द</button></div>
              </form>`
            : `<div class="be-card be-row-between">
                <div style="flex:1;min-width:200px">
                  <b>${esc(p.title)}</b>
                  <div class="be-row" style="margin:4px 0;gap:5px">
                    <span class="be-chip ${p.status === "published" ? "be-chip--green" : "be-chip--saffron"}">${esc(p.status)}</span>
                    ${p.featured ? `<span class="be-chip be-chip--saffron">★ Featured</span>` : ""}
                    ${p.pinned ? `<span class="be-chip be-chip--gold">Pinned</span>` : ""}
                    <span class="be-chip">${esc(p.kind)}</span>
                  </div>
                  <small class="be-muted">${esc(p.authorName)} · ${(p.likes || []).length} लाइक · ${(p.comments || []).length} कमेंट</small>
                </div>
                <div class="be-row">
                  ${orderBtns("posts", p.id)}
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-edit-post" data-id="${p.id}">Edit</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-post-featured" data-id="${p.id}">${p.featured ? "Unfeature" : "★ Feature"}</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-pin-post" data-id="${p.id}">${p.pinned ? "Unpin" : "Pin"}</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-post" data-id="${p.id}">${p.status === "published" ? "Hide" : "Publish"}</button>
                  <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="delete-post" data-id="${p.id}">हटाएँ</button>
                </div>
              </div>`
        )
        .join("")}
    </div>
  `;
}

// ============================================================================
// D. COMPLETE LISTING MANAGEMENT
// ============================================================================
function modListing(db, params = {}) {
  const editId = params.editListingId || "";
  const q = String(params.q || "").toLowerCase();
  const cat = String(params.category || "");
  const cats = (db.categories || []).filter((c) => c.active && (c.scope === "listing" || c.scope === "both"));
  const items = [...(db.listings || [])]
    .filter((l) => (!cat || l.category === cat) && (!q || `${l.title} ${l.description} ${l.location}`.toLowerCase().includes(q)))
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  return `
    <div class="be-stack">
      ${adminModuleHead(`लिस्टिंग प्रबंधन (Listing Management — ${items.length})`, "listings", "User लिस्टिंग्स देखें ↗")}
      <form class="be-card be-stack-sm" data-form="adm-add-listing">
        <h3 class="be-card__title">+ नई लिस्टिंग जोड़ें</h3>
        <div class="be-grid-2">
          <div class="be-field"><label>शीर्षक *</label><input name="title" required placeholder="उदा. निःशुल्क पुस्तक बैंक" /></div>
          <div class="be-field"><label>श्रेणी *</label><select name="category">${cats.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join("")}</select></div>
          <div class="be-field"><label>उप-श्रेणी (Subcategory)</label><input name="subcategory" placeholder="उदा. मार्गदर्शन" /></div>
          <div class="be-field"><label>टैग / शुल्क</label><input name="priceOrTag" placeholder="उदा. निःशुल्क सेवा" /></div>
          <div class="be-field"><label>स्थान</label><input name="location" placeholder="शहर / राज्य / All India" /></div>
          <div class="be-field"><label>संपर्क (ईमेल/फ़ोन)</label><input name="contact" placeholder="संपर्क विवरण" /></div>
          <div class="be-field"><label>दस्तावेज़ URL (वैकल्पिक)</label><input name="docUrl" type="url" placeholder="https://..." /></div>
          <div class="be-field"><label>दस्तावेज़ नाम</label><input name="docLabel" placeholder="PDF / फॉर्म देखें" /></div>
          <div class="be-field"><label>इमेज अपलोड</label><input name="imageFile" type="file" accept="image/*" /></div>
          <div class="be-field"><label>स्वीकृति स्थिति</label><select name="status"><option value="approved">Approved (स्वीकृत)</option><option value="pending">Pending (समीक्षाधीन)</option><option value="rejected">Rejected</option></select></div>
        </div>
        <div class="be-field"><label>विवरण *</label><textarea name="description" required style="min-height:70px"></textarea></div>
        <label class="be-row" style="font-size:13px"><input type="checkbox" name="published" checked style="width:18px;height:18px" /> तुरंत User Panel पर प्रकाशित करें</label>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">+ लिस्टिंग जोड़ें</button>
      </form>

      <form class="be-row" data-form="adm-filter-listings" style="flex-wrap:wrap">
        <input name="q" value="${esc(params.q || "")}" placeholder="लिस्टिंग खोजें..." style="flex:1;min-width:160px;min-height:38px;padding:0 12px;border:1px solid var(--be-border-strong);border-radius:10px" />
        <select name="category" style="min-height:38px;padding:0 10px;border:1px solid var(--be-border-strong);border-radius:10px"><option value="">सभी श्रेणियाँ</option>${cats.map((c) => `<option value="${esc(c.name)}" ${cat === c.name ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm">फ़िल्टर</button>
      </form>

      ${items
        .map((l) =>
          editId === l.id
            ? `<form class="be-card be-stack-sm" data-form="adm-save-listing" style="border:2px solid var(--be-gold)">
                <input type="hidden" name="id" value="${esc(l.id)}" />
                <div class="be-grid-2">
                  <div class="be-field"><label>शीर्षक *</label><input name="title" value="${esc(l.title)}" required /></div>
                  <div class="be-field"><label>श्रेणी</label><select name="category">${cats.map((c) => `<option value="${esc(c.name)}" ${l.category === c.name ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div>
                  <div class="be-field"><label>उप-श्रेणी</label><input name="subcategory" value="${esc(l.subcategory || "")}" /></div>
                  <div class="be-field"><label>टैग / शुल्क</label><input name="priceOrTag" value="${esc(l.priceOrTag || "")}" /></div>
                  <div class="be-field"><label>स्थान</label><input name="location" value="${esc(l.location || "")}" /></div>
                  <div class="be-field"><label>संपर्क</label><input name="contact" value="${esc(l.contact || "")}" /></div>
                  <div class="be-field"><label>दस्तावेज़ URL</label><input name="docUrl" value="${esc(l.docUrl || "")}" /></div>
                  <div class="be-field"><label>नई इमेज बदलें</label><input name="imageFile" type="file" accept="image/*" /></div>
                </div>
                <div class="be-field"><label>विवरण *</label><textarea name="description" required>${esc(l.description || "")}</textarea></div>
                <div class="be-row"><button type="submit" class="be-btn be-btn--green be-btn--sm">सेव करें</button><button type="button" class="be-btn be-btn--sm" data-act="admin-mod" data-mod="listing">रद्द</button></div>
              </form>`
            : `<div class="be-card be-row-between">
                <div style="flex:1;min-width:200px">
                  <b>${esc(l.title)}</b>
                  <div class="be-row" style="margin:4px 0;gap:5px">
                    <span class="be-chip be-chip--gold">${esc(l.category)}</span>
                    <span class="be-chip ${l.status === "approved" ? "be-chip--green" : l.status === "rejected" ? "be-chip--red" : "be-chip--saffron"}">${esc(l.status)}</span>
                    <span class="be-chip ${l.published ? "be-chip--green" : ""}">${l.published ? "Published" : "Unpublished"}</span>
                  </div>
                  <small class="be-muted">${esc(l.location || "")} ${l.contact ? `· ${esc(l.contact)}` : ""}</small>
                </div>
                <div class="be-row">
                  ${orderBtns("listings", l.id)}
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-edit-listing" data-id="${l.id}">Edit</button>
                  <button type="button" class="be-btn be-btn--green be-btn--sm" data-act="adm-status-listing" data-id="${l.id}" data-status="approved">Approve</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-status-listing" data-id="${l.id}" data-status="rejected">Reject</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-listing" data-id="${l.id}">${l.published ? "Unpublish" : "Publish"}</button>
                  <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-del-listing" data-id="${l.id}">हटाएँ</button>
                </div>
              </div>`
        )
        .join("")}
    </div>
  `;
}

// ============================================================================
// G. CATEGORIES, ANNOUNCEMENTS, GALLERY, HOME SECTIONS & MENU, BRANDING
// ============================================================================
function modCategories(db, params = {}) {
  const editId = params.editCatId || "";
  const sorted = [...(db.categories || [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  return `
    <div class="be-stack">
      ${adminModuleHead(`श्रेणियाँ एवं उप-श्रेणियाँ (Categories — ${sorted.length})`, "listings", "User लिस्टिंग्स देखें ↗")}
      <form class="be-card be-stack-sm" data-form="adm-add-cat">
        <div class="be-grid-3">
          <div class="be-field"><label>श्रेणी नाम *</label><input name="name" required placeholder="उदा. रोजगार सहायता" /></div>
          <div class="be-field"><label>उपयोग</label><select name="scope"><option value="both">दोनों (Listing + Post)</option><option value="listing">केवल Listing</option><option value="post">केवल Post</option></select></div>
          <div class="be-field"><label>उप-श्रेणियाँ (comma से अलग)</label><input name="subcategories" placeholder="क, ख, ग" /></div>
        </div>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">+ श्रेणी जोड़ें</button>
      </form>
      ${sorted
        .map((c) =>
          editId === c.id
            ? `<form class="be-card be-stack-sm" data-form="adm-save-cat" style="border:2px solid var(--be-gold)">
                <input type="hidden" name="id" value="${esc(c.id)}" />
                <div class="be-grid-3">
                  <div class="be-field"><label>नाम *</label><input name="name" value="${esc(c.name)}" required /></div>
                  <div class="be-field"><label>उपयोग</label><select name="scope"><option value="both" ${c.scope === "both" ? "selected" : ""}>दोनों</option><option value="listing" ${c.scope === "listing" ? "selected" : ""}>Listing</option><option value="post" ${c.scope === "post" ? "selected" : ""}>Post</option></select></div>
                  <div class="be-field"><label>उप-श्रेणियाँ</label><input name="subcategories" value="${esc((c.subcategories || []).join(", "))}" /></div>
                </div>
                <div class="be-row"><button type="submit" class="be-btn be-btn--green be-btn--sm">सेव करें</button><button type="button" class="be-btn be-btn--sm" data-act="admin-mod" data-mod="categories">रद्द</button></div>
              </form>`
            : `<div class="be-card be-row-between">
                <div><b>${esc(c.name)}</b> <span class="be-chip">${esc(c.scope)}</span> <span class="be-chip ${c.active ? "be-chip--green" : "be-chip--red"}">${c.active ? "ON" : "OFF"}</span><br/><small class="be-hint">${esc((c.subcategories || []).join(" · ") || "—")}</small></div>
                <div class="be-row">
                  ${orderBtns("categories", c.id)}
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-edit-cat" data-id="${c.id}">Edit</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-cat" data-id="${c.id}">${c.active ? "OFF" : "ON"}</button>
                  <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-del-cat" data-id="${c.id}">हटाएँ</button>
                </div>
              </div>`
        )
        .join("")}
    </div>
  `;
}

function modContent(db, params = {}) {
  const editId = params.editAnnId || "";
  const sorted = [...(db.announcements || [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  return `
    <div class="be-stack">
      ${adminModuleHead(`आधिकारिक घोषणाएँ एवं नोटिस बोर्ड (${sorted.length})`, "home", "User नोटिस देखें ↗")}
      <form class="be-card be-stack-sm" data-form="adm-add-ann">
        <div class="be-grid-2">
          <div class="be-field"><label>शीर्षक *</label><input name="title" required placeholder="घोषणा का शीर्षक" /></div>
          <div class="be-field"><label>बैज</label><input name="badge" value="महत्वपूर्ण" /></div>
        </div>
        <div class="be-field"><label>संदेश *</label><textarea name="body" required style="min-height:66px"></textarea></div>
        <div class="be-field"><label>लिंक URL (वैकल्पिक)</label><input name="linkUrl" type="url" placeholder="https://..." /></div>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">+ घोषणा जोड़ें</button>
      </form>
      ${sorted
        .map((a) =>
          editId === a.id
            ? `<form class="be-card be-stack-sm" data-form="adm-save-ann" style="border:2px solid var(--be-gold)">
                <input type="hidden" name="id" value="${esc(a.id)}" />
                <div class="be-grid-2">
                  <div class="be-field"><label>शीर्षक *</label><input name="title" value="${esc(a.title)}" required /></div>
                  <div class="be-field"><label>बैज</label><input name="badge" value="${esc(a.badge || "")}" /></div>
                </div>
                <div class="be-field"><label>संदेश *</label><textarea name="body" required>${esc(a.body)}</textarea></div>
                <div class="be-field"><label>लिंक</label><input name="linkUrl" value="${esc(a.linkUrl || "")}" /></div>
                <div class="be-row"><button type="submit" class="be-btn be-btn--green be-btn--sm">सेव करें</button><button type="button" class="be-btn be-btn--sm" data-act="admin-mod" data-mod="content">रद्द</button></div>
              </form>`
            : `<div class="be-card be-row-between">
                <div><span class="be-chip be-chip--gold">${esc(a.badge)}</span> <span class="be-chip ${a.active ? "be-chip--green" : "be-chip--red"}">${a.active ? "ON" : "OFF"}</span> <b>${esc(a.title)}</b><br/><small class="be-hint">${esc(a.body)}</small></div>
                <div class="be-row">
                  ${orderBtns("announcements", a.id)}
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-edit-ann" data-id="${a.id}">Edit</button>
                  <button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-ann" data-id="${a.id}">${a.active ? "OFF" : "ON"}</button>
                  <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-del-ann" data-id="${a.id}">हटाएँ</button>
                </div>
              </div>`
        )
        .join("")}
    </div>
  `;
}

function modGallery(db, params = {}) {
  const editId = params.editGalId || "";
  const isOn = Boolean(db.settings?.galleryEnabled);
  const sorted = [...(db.gallery || [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  return `
    <div class="be-stack">
      ${adminModuleHead(`गैलरी एवं मीडिया प्रबंधन (${sorted.length})`, isOn ? "gallery" : "", isOn ? "User गैलरी देखें ↗" : "")}
      <div class="be-card" style="border-left:4px solid ${isOn ? "#147A46" : "#9A3412"};background:${isOn ? "#F0FDF4" : "#FFFBEB"}">
        <div class="be-row-between" style="gap:10px;flex-wrap:wrap">
          <div>
            <b style="color:#4A0B13">🖼️ Gallery Module स्थिति: ${isOn ? "चालू (ON — User Panel में सक्रिय)" : "बंद (OFF — User Panel से छिपा है)"}</b>
            <p class="be-hint" style="margin:4px 0 0">Gallery का कोई भी मौजूदा डेटा या कोड Delete नहीं होता। आवश्यकता पड़ने पर आप इसे कभी भी वापस ON कर सकते हैं।</p>
          </div>
          <button type="button" class="be-btn ${isOn ? "be-btn--danger" : "be-btn--green"} be-btn--sm" data-act="adm-toggle-gallery-module">
            ${isOn ? "OFF करें (User से छिपाएँ)" : "ON करें (User में दिखाएँ)"}
          </button>
        </div>
      </div>
      <form class="be-card be-stack-sm" data-form="adm-add-gal">
        <div class="be-grid-2">
          <div class="be-field"><label>शीर्षक *</label><input name="title" required /></div>
          <div class="be-field"><label>एल्बम</label><input name="album" value="संगठन झलक" /></div>
          <div class="be-field"><label>प्रीसेट इमेज</label><select name="image"><option value="./assets/banner-hero.jpg">मुख्य बैनर</option><option value="./assets/banner-education.jpg">शिक्षा</option><option value="./assets/banner-unity.jpg">एकता</option></select></div>
          <div class="be-field"><label>या नई फ़ोटो अपलोड</label><input name="imageFile" type="file" accept="image/*" /></div>
        </div>
        <div class="be-field"><label>कैप्शन</label><input name="caption" /></div>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">+ गैलरी में जोड़ें</button>
      </form>
      <div class="be-gal-grid" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">
        ${sorted
          .map((g) =>
            editId === g.id
              ? `<form class="be-card be-stack-sm" data-form="adm-save-gal" style="border:2px solid var(--be-gold)">
                  <input type="hidden" name="id" value="${esc(g.id)}" />
                  <div class="be-field"><label>शीर्षक</label><input name="title" value="${esc(g.title)}" required /></div>
                  <div class="be-field"><label>एल्बम</label><input name="album" value="${esc(g.album || "")}" /></div>
                  <div class="be-field"><label>कैप्शन</label><input name="caption" value="${esc(g.caption || "")}" /></div>
                  <div class="be-field"><label>नई इमेज</label><input name="imageFile" type="file" accept="image/*" /></div>
                  <div class="be-row"><button type="submit" class="be-btn be-btn--green be-btn--sm">सेव</button><button type="button" class="be-btn be-btn--sm" data-act="admin-mod" data-mod="gallery">रद्द</button></div>
                </form>`
              : `<div class="be-card be-stack-sm">
                  <img src="${esc(safeUrl(g.image) || "./assets/banner-hero.jpg")}" alt="${esc(g.title)}" style="width:100%;height:120px;object-fit:cover;border-radius:10px" />
                  <b>${esc(g.title)}</b>
                  <small class="be-hint">${esc(g.album)} · ${g.active ? "ON" : "OFF"}</small>
                  <div class="be-row">
                    ${orderBtns("gallery", g.id)}
                    <button type="button" class="be-btn be-btn--sm" data-act="adm-edit-gal" data-id="${g.id}">Edit</button>
                    <button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-gal" data-id="${g.id}">${g.active ? "OFF" : "ON"}</button>
                    <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-del-gal" data-id="${g.id}">×</button>
                  </div>
                </div>`
          )
          .join("")}
      </div>
    </div>
  `;
}

function modHomeSections(db) {
  const secs = [...(db.homeSections || [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const menus = [...(db.menuItems || [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  return `
    <div class="be-stack">
      ${adminModuleHead("होम पेज सेक्शन एवं मेनू नियंत्रण", "home", "User होम देखें ↗")}
      <p class="be-hint">किसी भी सेक्शन को OFF करते ही वह User Homepage से तुरंत हट जाएगा। क्रम ▲ / ▼ से बदलें।</p>
      <div class="be-card be-stack-sm">
        <h3 class="be-card__title">1. User Homepage Sections (9 सेक्शन)</h3>
        ${secs
          .map(
            (s) => `<form class="be-row-between" data-form="adm-save-hsec" style="padding:10px 0;border-bottom:1px solid var(--be-border);flex-wrap:wrap">
              <input type="hidden" name="id" value="${esc(s.id)}" />
              <div style="flex:1;min-width:200px">
                <b>${esc(s.label)}</b> <span class="be-chip ${s.enabled ? "be-chip--green" : "be-chip--red"}">${s.enabled ? "ON" : "OFF"}</span>
                <input name="title" value="${esc(s.title || "")}" placeholder="शीर्षक बदलें" style="display:block;width:100%;max-width:300px;min-height:34px;margin-top:4px;padding:0 10px;border:1px solid var(--be-border-strong);border-radius:8px" />
              </div>
              <div class="be-row">
                ${orderBtns("homeSections", s.id)}
                <button type="submit" class="be-btn be-btn--green be-btn--sm">Save</button>
                <button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-hsec" data-id="${s.id}">${s.enabled ? "ON → OFF" : "OFF → ON"}</button>
              </div>
            </form>`
          )
          .join("")}
      </div>

      <div class="be-card be-stack-sm">
        <h3 class="be-card__title">2. त्वरित सेवा टाइल्स / मेनू आइटम</h3>
        ${menus
          .map(
            (m) => `<form class="be-row-between" data-form="adm-save-menu" style="padding:10px 0;border-bottom:1px solid var(--be-border);flex-wrap:wrap">
              <input type="hidden" name="id" value="${esc(m.id)}" />
              <div class="be-row" style="flex:1;min-width:220px;flex-wrap:wrap">
                <input name="label" value="${esc(m.label)}" style="min-height:34px;width:130px;padding:0 8px;border:1px solid var(--be-border-strong);border-radius:8px" />
                <input name="sub" value="${esc(m.sub || "")}" style="min-height:34px;width:150px;padding:0 8px;border:1px solid var(--be-border-strong);border-radius:8px" />
                <span class="be-chip ${m.enabled ? "be-chip--green" : "be-chip--red"}">${m.enabled ? "ON" : "OFF"}</span>
              </div>
              <div class="be-row">
                ${orderBtns("menuItems", m.id)}
                <button type="submit" class="be-btn be-btn--green be-btn--sm">Save</button>
                <button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-menu" data-id="${m.id}">${m.enabled ? "OFF" : "ON"}</button>
              </div>
            </form>`
          )
          .join("")}
      </div>
    </div>
  `;
}

function modBranding(db) {
  const s = db.settings;
  return `
    <div class="be-stack">
      ${adminModuleHead("लोगो, ब्रांडिंग, फ़ुटर एवं संपर्क सेटिंग्स", "home", "लोगो/फ़ुटर देखें ↗")}
      <form class="be-card be-stack-sm" data-form="adm-save-branding">
        <div class="be-row" style="gap:14px">
          <img src="${esc(safeUrl(s.logoUrl) || "./assets/emblem-round.png")}" alt="Logo" style="width:68px;height:68px;border-radius:50%;border:2px solid #D4AF37;object-fit:cover" />
          <div class="be-field" style="flex:1">
            <label>वेबसाइट लोगो बदलें (स्वतः Compress होगा)</label>
            <input name="logoFile" type="file" accept="image/*" />
          </div>
        </div>
        <div class="be-grid-2">
          <div class="be-field"><label>ऐप नाम (हिंदी) *</label><input name="appName" value="${esc(s.appName || "")}" required /></div>
          <div class="be-field"><label>English Name</label><input name="appNameEn" value="${esc(s.appNameEn || "")}" /></div>
          <div class="be-field"><label>टैगलाइन (Tagline)</label><input name="tagline" value="${esc(s.tagline || "")}" /></div>
          <div class="be-field"><label>हेल्पलाइन फ़ोन</label><input name="helplinePhone" value="${esc(s.helplinePhone || "")}" /></div>
          <div class="be-field"><label>कार्यालय पता</label><input name="officeAddress" value="${esc(s.officeAddress || "")}" /></div>
          <div class="be-field"><label>सपोर्ट ईमेल</label><input name="supportEmail" type="email" value="${esc(s.supportEmail || "")}" /></div>
          <div class="be-field"><label>WhatsApp सपोर्ट नंबर</label><input name="supportWhatsApp" value="${esc(s.supportWhatsApp || "")}" /></div>
          <div class="be-field"><label>लाइव वेबसाइट लिंक</label><input name="appDownloadUrl" value="${esc(s.appDownloadUrl || "")}" /></div>
        </div>
        <div class="be-field"><label>फ़ुटर टेक्स्ट (Footer Copyright Note)</label><input name="footerNote" value="${esc(s.footerNote || "")}" /></div>
        <div class="be-field"><label>शेयर संदेश</label><textarea name="shareMessage">${esc(s.shareMessage || "")}</textarea></div>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">ब्रांडिंग सेव करें</button>
      </form>
    </div>
  `;
}

function modSharePoster(db) {
  const s = db.settings;
  return `
    <div class="be-stack">
      ${adminModuleHead("शेयर पोस्टर एवं संदेश सेटिंग्स")}
      <form class="be-card be-stack-sm" data-form="adm-poster-cfg">
        <div class="be-field"><label>शेयर संदेश (WhatsApp / Social Share)</label><textarea name="shareMessage">${esc(s.shareMessage)}</textarea></div>
        <div class="be-field"><label>ऐप डाउनलोड / लाइव लिंक (Optional)</label><input name="appDownloadUrl" value="${esc(s.appDownloadUrl || "")}" placeholder="https://brahminekta.in" /></div>
        <div class="be-row">
          <button type="submit" class="be-btn be-btn--primary be-btn--sm">सेटिंग सेव करें</button>
          <button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="share-app">पोस्टर प्रीव्यू देखें</button>
        </div>
      </form>
    </div>
  `;
}

function modModeration(db) {
  const queue = db.posts.filter((p) => p.status === "pending" || (p.reports || []).length > 0);
  const pListings = (db.listings || []).filter((l) => l.status === "pending");
  return `
    <div class="be-stack">
      ${adminModuleHead(`मॉडरेशन क्यू (${queue.length} पोस्ट · ${pListings.length} लिस्टिंग)`)}
      ${queue.map((p) => `<div class="be-card"><div class="be-row-between"><b>${esc(p.title)}</b><span class="be-chip be-chip--red">रिपोर्ट्स: ${(p.reports || []).length}</span></div><p class="be-hint" style="margin:6px 0">${esc(p.body)}</p><div class="be-row"><button type="button" class="be-btn be-btn--green be-btn--sm" data-act="adm-toggle-post" data-id="${p.id}">Approve / Publish</button><button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="delete-post" data-id="${p.id}">हटाएँ</button></div></div>`).join("") || `<p class="be-hint">पोस्ट मॉडरेशन क्यू बिल्कुल साफ़ है!</p>`}
      ${pListings.map((l) => `<div class="be-card"><div class="be-row-between"><b>लिस्टिंग: ${esc(l.title)}</b><span class="be-chip be-chip--saffron">pending</span></div><div class="be-row" style="margin-top:8px"><button type="button" class="be-btn be-btn--green be-btn--sm" data-act="adm-status-listing" data-id="${l.id}" data-status="approved">Approve</button><button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-status-listing" data-id="${l.id}" data-status="rejected">Reject</button></div></div>`).join("")}
    </div>
  `;
}

function modComments(db) {
  const all = [];
  for (const p of db.posts) {
    for (const c of p.comments || []) all.push({ p, c });
  }
  return `
    <div class="be-stack">
      ${adminModuleHead(`कमेंट प्रबंधन (${all.length})`)}
      ${all.length ? all.map(({ p, c }) => `<div class="be-card be-row-between"><div><b>${esc(c.name)}</b> <small class="be-muted">(${esc(p.title)})</small><p>${c.removed ? "<i>(हटाया गया)</i>" : esc(c.text)}</p></div><div class="be-row">${!c.removed ? `<button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-cmt" data-pid="${p.id}" data-cid="${c.id}">${c.hidden ? "Unhide" : "Hide"}</button><button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-rm-cmt" data-pid="${p.id}" data-cid="${c.id}">हटाएँ</button>` : ""}</div></div>`).join("") : `<p class="be-hint">कोई कमेंट नहीं है।</p>`}
    </div>
  `;
}

function modNotify(db) {
  return `
    <div class="be-stack">
      ${adminModuleHead("सूचनाएँ एवं लक्षित ब्रॉडकास्ट", "notifications", "User सूचनाएँ देखें ↗")}
      <div class="be-card be-card--warm" style="padding:10px 12px">
        <div class="be-row-between" style="flex-wrap:wrap;gap:8px">
          <div style="font-size:12px">
            <b style="color:#6B141E">🙏 User Registration Welcome Message (WhatsApp / SMS)</b><br/>
            <span class="be-hint">ON/OFF, संदेश टेक्स्ट संपादन, Live Preview और Status Log देखें।</span>
          </div>
          <button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="admin-mod" data-mod="settings">Welcome Message सेटिंग्स →</button>
        </div>
      </div>
      <form class="be-card be-stack-sm" data-form="adm-send-notif">
        <div class="be-grid-2">
          <div class="be-field"><label>शीर्षक *</label><input name="title" required placeholder="सूचना शीर्षक" /></div>
          <div class="be-field"><label>लक्षित समूह</label>
            <select name="target">
              <option value="all">सभी उपयोगकर्ता (All India)</option>
              <option value="role:member">केवल सक्रिय सदस्य</option>
              <option value="role:officer">केवल पदाधिकारी</option>
              ${INDIA_STATES.slice(0, 14).map((s) => `<option value="state:${esc(s.name)}">राज्य: ${esc(s.hi)}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="be-field"><label>संदेश *</label><textarea name="body" required placeholder="घोषणा का विवरण..."></textarea></div>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">ब्रॉडकास्ट भेजें</button>
      </form>
      ${db.notifications.slice(0, 20).map((n) => `<div class="be-card be-row-between"><div><b>${esc(n.title)}</b> <span class="be-chip">${esc(n.target)}</span><p class="be-hint">${esc(n.body)}</p></div><button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-del-notif" data-id="${esc(n.id)}">हटाएँ</button></div>`).join("")}
    </div>
  `;
}

function modProblems(db) {
  return `
    <div class="be-stack">
      ${adminModuleHead(`शिकायत / रिपोर्ट प्रबंधन (${db.reports.length})`)}
      ${db.reports
        .map(
          (r) => `<div class="be-card">
          <div class="be-row-between"><b>${esc(r.id)} · ${esc(r.subject)}</b><span class="be-chip">${esc(r.status)}</span></div>
          <p class="be-hint">${esc(r.userName)} · ${esc(r.category)} · ${esc(r.location)}</p>
          <p style="margin:6px 0;font-size:13.5px">${esc(r.description)}</p>
          <form class="be-row" data-form="adm-rpt-update">
            <input type="hidden" name="id" value="${esc(r.id)}" />
            <select name="status" style="min-height:36px;border-radius:8px;border:1px solid var(--be-border-strong);padding:0 8px">
              <option value="pending" ${r.status === "pending" ? "selected" : ""}>pending</option>
              <option value="in_progress" ${r.status === "in_progress" ? "selected" : ""}>in_progress</option>
              <option value="resolved" ${r.status === "resolved" ? "selected" : ""}>resolved</option>
            </select>
            <input name="adminNote" value="${esc(r.adminNote || "")}" placeholder="कार्यालय टिप्पणी लिखें..." style="flex:1;min-height:36px;border-radius:8px;border:1px solid var(--be-border-strong);padding:0 10px" />
            <button type="submit" class="be-btn be-btn--green be-btn--sm">अपडेट करें</button>
          </form>
        </div>`
        )
        .join("") || `<p class="be-hint">अभी कोई शिकायत नहीं है।</p>`}
    </div>
  `;
}

function modActivity(db) {
  return `
    <div class="be-stack">
      ${adminModuleHead("गतिविधि सारांश (Activity Reports)")}
      <div class="be-table-wrap"><table class="be-table"><thead><tr><th>समय</th><th>उपयोगकर्ता</th><th>स्थिति</th><th>टिप्पणी</th></tr></thead><tbody>
        ${db.loginLog.slice(0, 30).map((l) => `<tr><td>${new Date(l.at).toLocaleString("en-IN")}</td><td>${esc(l.mobile)}</td><td><span class="be-chip ${l.ok ? "be-chip--green" : "be-chip--red"}">${l.ok ? "OK" : "FAIL"}</span></td><td>${esc(l.note)}</td></tr>`).join("")}
      </tbody></table></div>
    </div>
  `;
}

function modHelp(db) {
  const s = db.settings;
  return `
    <div class="be-stack">
      ${adminModuleHead("सहायता एवं WhatsApp नंबर सेटिंग्स", "help", "सहायता पेज देखें ↗")}
      <form class="be-card be-stack-sm" data-form="adm-help-cfg">
        <div class="be-field"><label>सपोर्ट WhatsApp नंबर (country code सहित)</label><input name="supportWhatsApp" value="${esc(s.supportWhatsApp)}" required /></div>
        <div class="be-field"><label>सपोर्ट ईमेल</label><input name="supportEmail" type="email" value="${esc(s.supportEmail)}" /></div>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">अपडेट करें</button>
      </form>
    </div>
  `;
}

function modRoles(db) {
  const u = currentUser();
  const isSuper = u?.adminRole === "super";
  const roles = ["sub", "content", "moderation", "approval"];
  const keyMods = ["dashboard", "users", "membership", "org", "leaders", "officers", "banners", "posts", "listing", "categories", "content", "gallery", "homesections", "branding", "moderation", "comments", "notify", "problems", "settings", "security", "audit", "backup"];
  return `
    <div class="be-stack">
      ${adminModuleHead("एडमिन रोल एवं परमिशन मैट्रिक्स (RBAC)")}
      <p class="be-hint">Super Admin के पास हमेशा सभी अधिकार रहते हैं। ${isSuper ? "आप अन्य रोल्स के अधिकार ON/OFF कर सकते हैं।" : "केवल Super Admin बदलाव कर सकते हैं।"}</p>
      <div class="be-table-wrap"><table class="be-table"><thead><tr><th>मॉड्यूल</th>${roles.map((r) => `<th>${esc(ADMIN_ROLES[r].label)}</th>`).join("")}</tr></thead><tbody>
        ${keyMods
          .map(
            (m) => `<tr><td><b>${esc(ADMIN_MODULES_META.find((x) => x.id === m)?.hi || m)}</b></td>
            ${roles
              .map((r) => {
                const on = (db.rolePerms?.[r] || []).includes(m);
                return `<td><button type="button" class="be-btn be-btn--sm ${on ? "be-btn--green" : ""}" data-act="adm-role-perm" data-role="${r}" data-modid="${m}" ${!isSuper ? "disabled" : ""}>${on ? "✓ ON" : "OFF"}</button></td>`;
              })
              .join("")}</tr>`
          )
          .join("")}
      </tbody></table></div>
    </div>
  `;
}

function modSubAdmins(db) {
  const admins = db.users.filter((u) => u.adminRole);
  return `
    <div class="be-stack">
      ${adminModuleHead(`प्रशासक एवं उप-प्रशासक खाते (${admins.length})`)}
      <form class="be-card be-row" data-form="adm-assign-role" style="flex-wrap:wrap">
        <select name="userId" style="flex:1;min-height:40px;border-radius:10px;border:1px solid var(--be-border-strong);padding:0 10px">
          ${db.users.filter((u) => u.adminRole !== "super").map((u) => `<option value="${u.id}">${esc(u.name)} (${esc(u.mobile)})</option>`).join("")}
        </select>
        <select name="adminRole" style="min-height:40px;border-radius:10px;border:1px solid var(--be-border-strong);padding:0 10px">
          <option value="">No Admin Access</option>
          <option value="sub">Sub Admin</option>
          <option value="content">Content Manager</option>
          <option value="moderation">Moderation Manager</option>
          <option value="approval">Approval Manager</option>
        </select>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm">अपडेट रोल</button>
      </form>
      <div class="be-table-wrap"><table class="be-table"><thead><tr><th>नाम</th><th>मोबाइल</th><th>रोल</th></tr></thead><tbody>
        ${admins.map((a) => `<tr><td><b>${esc(a.name)}</b></td><td>${esc(a.mobile)}</td><td><span class="be-chip be-chip--gold">${esc(ADMIN_ROLES[a.adminRole]?.label || a.adminRole)}</span></td></tr>`).join("")}
      </tbody></table></div>
    </div>
  `;
}

function modSecurity(db) {
  const cloud = isCloudMode();
  return `
    <div class="be-stack">
      ${adminModuleHead("लॉगिन सुरक्षा एवं PIN / Email रीसेट क्यू")}
      <div class="be-alert be-alert--info">
        <b>सुरक्षा नियम:</b>
        <span>• Cloud Mode में Admin के लिए <code>emailVerified: true</code> अनिवार्य है।<br/>• प्रत्येक Admin कार्रवाई <b>Audit Log</b> में दर्ज होती है।${cloud ? "<br/>• SMS OTP / Blaze Cloud Functions = <b>PAID SERVICE REQUIRED – NOT ACTIVATED</b>." : ""}</span>
      </div>
      <form class="be-card be-stack-sm" data-form="adm-change-own-pin">
        <h3 class="be-card__title">🔐 अपना Admin सुरक्षा PIN बदलें</h3>
        <p class="be-hint">कमजोर या सरल PIN (जैसे 1234, 0000, मोबाइल अंक) सुरक्षा नीति के कारण स्वतः अस्वीकार हो जाते हैं।</p>
        <div class="be-grid-3">
          <div class="be-field"><label>वर्तमान PIN *</label><input name="oldPin" type="password" inputmode="numeric" minlength="4" maxlength="6" required /></div>
          <div class="be-field"><label>नया मजबूत PIN *</label><input name="newPin" type="password" inputmode="numeric" minlength="4" maxlength="6" required /></div>
          <div class="be-field"><label>नए PIN की पुष्टि *</label><input name="confirmPin" type="password" inputmode="numeric" minlength="4" maxlength="6" required /></div>
        </div>
        <button type="submit" class="be-btn be-btn--maroon be-btn--sm" style="justify-self:start">PIN बदलें (Audit Log सहित)</button>
      </form>
      <div class="be-card">
        <h3 class="be-card__title">लंबित रीसेट अनुरोध (${db.pinRequests.filter((r) => r.status === "pending").length})</h3>
        ${
          db.pinRequests.length
            ? db.pinRequests
                .map(
                  (r) => `<div class="be-row-between" style="padding:10px 0;border-bottom:1px solid var(--be-border)">
                  <div><b>${esc(r.userName || "User")}</b> (+91 ${esc(r.mobile)})<br/><small class="be-hint">${esc(r.reason)} · स्थिति: ${esc(r.status)}</small></div>
                  ${
                    r.status === "pending"
                      ? cloud
                        ? `<span class="be-chip be-chip--saffron">Firebase Console में प्रबंधित करें</span>`
                        : `<form class="be-row" data-form="adm-reset-pin"><input type="hidden" name="userId" value="${esc(r.userId)}" /><input type="hidden" name="reqId" value="${esc(r.id)}" /><input name="tempPin" type="text" maxlength="6" minlength="4" placeholder="नया अस्थायी PIN" required style="width:130px;min-height:36px;padding:0 10px;border:1px solid var(--be-border-strong);border-radius:8px" /><button type="submit" class="be-btn be-btn--maroon be-btn--sm">रीसेट करें</button></form>`
                      : `<span class="be-chip be-chip--green">Resolved</span>`
                  }
                </div>`
                )
                .join("")
            : `<p class="be-hint">अभी कोई रीसेट अनुरोध नहीं है।</p>`
        }
      </div>
    </div>
  `;
}

function modSettings(db) {
  const s = db.settings;
  const wCfg = getWelcomeSettings(s);
  const wStats = getWelcomeStats();
  const wLogs = getWelcomeLogs().slice(0, 8);
  const samplePreview = buildWelcomeMessage(wCfg.welcomeTemplate, { name: "पंडित राजेश शर्मा" });
  const toggles = [
    ["membershipEnabled", "निःशुल्क सदस्यता चालू रखें", "बंद करने पर नए सदस्य आवेदन नहीं कर सकेंगे"],
    ["membershipAutoApprove", "सदस्यता स्वतः स्वीकृति (Auto-Approve)", "ON होने पर तुरंत QR ID कार्ड जारी होता है"],
    ["leaderApplyEnabled", "पदाधिकारी आवेदन चालू रखें", "नए Leader आवेदन स्वीकार करें"],
    ["leaderPostReviewRequired", "पदाधिकारी पोस्ट के लिए Admin समीक्षा", "ON होने पर Leader की पोस्ट पहले Pending में जाएगी"],
    ["globalFeedEnabled", "होम सामुदायिक फ़ीड दिखाएँ", "सभी प्रकाशित पोस्ट होम पर दिखें"],
    ["headerTickerEnabled", "हेडर स्क्रॉलिंग सूचना पट्टी (Ticker)", "डिफ़ॉल्ट रूप से OFF ताकि हेडर साफ़ रहे"],
    ["installButtonEnabled", "हेडर में चमकदार INSTALL NOW बटन", "ON/OFF पल्सिंग PWA इंस्टॉल बटन"],
    ["sharePosterEnabled", "पोस्टर शेयरिंग सुविधा", "QR सहित शेयर पोस्टर जनरेट करें"],
  ];
  return `
    <div class="be-stack">
      ${adminModuleHead("ऐप सेटिंग्स (ON/OFF)", "home", "User होम देखें ↗")}
      <div class="be-card">
        ${toggles
          .map(
            ([k, lbl, sub]) => `
          <div class="be-switch-row">
            <div><b>${lbl}</b><br/><small class="be-hint">${sub}</small></div>
            <button type="button" class="be-toggle" role="switch" aria-checked="${s[k] ? "true" : "false"}" data-act="adm-toggle-setting" data-key="${k}" aria-label="${lbl}"></button>
          </div>`
          )
          .join("")}
      </div>

      <form class="be-card be-card--warm be-stack-sm" data-form="adm-welcome-cfg" id="adm-welcome-cfg-card">
        <div class="be-row-between" style="flex-wrap:wrap;gap:6px">
          <h3 class="be-card__title" style="margin:0">🙏 Welcome Message System (WhatsApp / SMS)</h3>
          <span class="be-chip ${wCfg.welcomeEnabled ? "be-chip--green" : ""}">${wCfg.welcomeEnabled ? "ON · सक्रिय" : "OFF · बंद"}</span>
        </div>

        <div class="be-switch-row">
          <div><b>Welcome Message सिस्टम चालू (Master ON/OFF)</b><br/><small class="be-hint">बंद करने पर Registration के बाद Welcome Popup नहीं खुलेगा</small></div>
          <button type="button" class="be-toggle" role="switch" aria-checked="${wCfg.welcomeEnabled ? "true" : "false"}" data-act="adm-toggle-setting" data-key="welcomeEnabled" aria-label="Welcome Message ON/OFF"></button>
        </div>
        <div class="be-switch-row">
          <div><b>WhatsApp विकल्प (Official wa.me · Free)</b><br/><small class="be-hint">User सहमति के बाद आधिकारिक WhatsApp पर संदेश खोलें</small></div>
          <button type="button" class="be-toggle" role="switch" aria-checked="${wCfg.welcomeWhatsAppEnabled ? "true" : "false"}" data-act="adm-toggle-setting" data-key="welcomeWhatsAppEnabled" aria-label="WhatsApp Welcome ON/OFF"></button>
        </div>
        <div class="be-switch-row">
          <div><b>SMS Fallback विकल्प (Device sms: · Free App Side)</b><br/><small class="be-hint">WhatsApp उपलब्ध न होने पर डिवाइस के SMS ऐप से भेजने का विकल्प</small></div>
          <button type="button" class="be-toggle" role="switch" aria-checked="${wCfg.welcomeSmsEnabled ? "true" : "false"}" data-act="adm-toggle-setting" data-key="welcomeSmsEnabled" aria-label="SMS Welcome ON/OFF"></button>
        </div>

        <div class="be-field">
          <label for="adm-welcome-tpl">Welcome Message टेक्स्ट (संपादन योग्य — <code>{name}</code> वैकल्पिक है)</label>
          <textarea id="adm-welcome-tpl" name="welcomeTemplate" rows="9" style="font-size:12.5px;line-height:1.5">${esc(wCfg.welcomeTemplate)}</textarea>
          <small class="be-hint">🔒 <b>सुरक्षा नियम:</b> User का PIN, Password या OTP कभी Welcome Message में नहीं भेजा जा सकता (System इसे स्वतः ब्लॉक करता है)।</small>
        </div>

        <div class="be-field">
          <label>📱 लाइव पूर्वावलोकन (उदाहरण: पंडित राजेश शर्मा जी के लिए)</label>
          <div class="be-welcome-preview" id="adm-welcome-preview">${esc(samplePreview)}</div>
        </div>

        <div class="be-row" style="flex-wrap:wrap;gap:8px">
          <button type="submit" class="be-btn be-btn--primary be-btn--sm">💾 Welcome Message सेव करें</button>
          <button type="button" class="be-btn be-btn--sm" data-act="adm-welcome-reset-tpl">↩️ डिफ़ॉल्ट टेक्स्ट वापस लाएँ</button>
        </div>

        <div class="be-table-wrap" style="margin-top:4px">
          <table class="be-table" style="font-size:11.5px">
            <thead><tr><th>चैनल / सेवा</th><th>प्रकार / लागत</th><th>स्थिति</th></tr></thead>
            <tbody>
              <tr><td>In-App Welcome Card + Notification</td><td>Auto · <b>₹0 Free</b></td><td><span class="be-chip be-chip--green">सक्रिय</span></td></tr>
              <tr><td>Click-to-WhatsApp (<code>wa.me</code> + Consent)</td><td>Manual · <b>₹0 Free</b></td><td><span class="be-chip ${wCfg.welcomeWhatsAppEnabled ? "be-chip--green" : ""}">${wCfg.welcomeWhatsAppEnabled ? "सक्रिय (Manual)" : "बंद"}</span></td></tr>
              <tr><td>SMS App Link (<code>sms:</code> + Consent)</td><td>Manual · <b>₹0 App Side</b></td><td><span class="be-chip ${wCfg.welcomeSmsEnabled ? "be-chip--green" : ""}">${wCfg.welcomeSmsEnabled ? "सक्रिय (Manual)" : "बंद"}</span></td></tr>
              <tr><td>WhatsApp Business Cloud API</td><td><b>Automatic</b> · Meta + Paid</td><td><span class="be-chip be-chip--gold">PENDING (बंद)</span></td></tr>
              <tr><td>SMS Gateway (MSG91/Fast2SMS + DLT)</td><td><b>Automatic</b> · Paid Credits</td><td><span class="be-chip be-chip--gold">PENDING (बंद)</span></td></tr>
            </tbody>
          </table>
        </div>

        <div>
          <b style="font-size:12px;color:#6B141E">📊 Delivery Status सारांश एवं Failed / Retry लॉग:</b>
          <div class="be-welcome-stat-grid" style="margin-top:6px">
            <div class="be-welcome-stat"><b>${wStats.in_app_shown}</b><small>In-App</small></div>
            <div class="be-welcome-stat"><b>${wStats.pending_auto_api}</b><small>Auto Pending</small></div>
            <div class="be-welcome-stat"><b>${wStats.whatsapp_opened}</b><small>WA Manual</small></div>
            <div class="be-welcome-stat"><b>${wStats.sms_opened}</b><small>SMS Manual</small></div>
            <div class="be-welcome-stat"><b>${wStats.duplicate_blocked}</b><small>Dup रोका</small></div>
            <div class="be-welcome-stat"><b>${wStats.failed}</b><small>असफल/Retry</small></div>
          </div>
          ${
            wLogs.length
              ? `<div class="be-table-wrap" style="margin-top:8px"><table class="be-table" style="font-size:11px"><thead><tr><th>समय</th><th>नाम / नंबर</th><th>चैनल</th><th>स्थिति / एक्शन</th></tr></thead><tbody>
                  ${wLogs.map((l) => `<tr><td>${new Date(l.at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td><td>${esc(l.name || "—")}<br/><small>${l.mobile ? "+91 " + esc(l.mobile) : ""}</small></td><td>${esc(l.channel)}</td><td><span class="be-chip ${(WELCOME_STATUS_META[l.status] || {}).cls || ""}" style="font-size:10px">${esc((WELCOME_STATUS_META[l.status] || {}).label || l.status)}</span>${["failed", "pending_auto_api"].includes(l.status) && l.mobile ? ` <button type="button" class="be-btn be-btn--sm" style="margin-top:4px;font-size:10px;padding:2px 6px" data-act="adm-welcome-retry" data-name="${esc(l.name || "")}" data-mobile="${esc(l.mobile)}">↻ Retry</button>` : ""}</td></tr>`).join("")}
                </tbody></table></div>`
              : `<p class="be-hint" style="font-size:11px;margin-top:6px">अभी कोई Welcome Message लॉग नहीं है। नए पंजीकरण के बाद यहाँ स्थिति दिखाई देगी।</p>`
          }
        </div>
      </form>

      <form class="be-card be-stack-sm" data-form="adm-cloudinary-cfg">
        <h3 class="be-card__title">☁️ Cloudinary Free Plan नियंत्रण</h3>
        <div class="be-grid-2">
          <div class="be-field"><label>Cloud Name</label><input name="cloudName" value="${esc(s.uploadCfg?.cloudName || "")}" /></div>
          <div class="be-field"><label>Unsigned Upload Preset</label><input name="uploadPreset" value="${esc(s.uploadCfg?.uploadPreset || "")}" /></div>
          <div class="be-field"><label>Monthly Upload Guard (MB)</label><input name="maxMonthlyUploadMb" type="number" value="${esc(s.uploadCfg?.maxMonthlyUploadMb || 500)}" /></div>
          <div class="be-field"><label>स्थिति</label><select name="cloudinaryEnabled"><option value="false" ${!s.uploadCfg?.cloudinaryEnabled ? "selected" : ""}>OFF (Local Compressed)</option><option value="true" ${s.uploadCfg?.cloudinaryEnabled ? "selected" : ""}>ON (Own Cloudinary Free)</option></select></div>
        </div>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">सेव करें</button>
      </form>
    </div>
  `;
}

function modAudit(db) {
  return `
    <div class="be-stack">
      ${adminModuleHead(`एडमिन ऑडिट लॉग (${db.auditLogs.length})`)}
      <div class="be-table-wrap"><table class="be-table"><thead><tr><th>समय</th><th>कर्ता</th><th>रोल</th><th>कार्य</th><th>लक्ष्य</th></tr></thead><tbody>
        ${db.auditLogs.slice(0, 80).map((a) => `<tr><td>${new Date(a.at).toLocaleString("en-IN")}</td><td><b>${esc(a.actorName)}</b></td><td>${esc(a.actorRole)}</td><td>${esc(a.action)}</td><td>${esc(a.target || "—")}</td></tr>`).join("")}
      </tbody></table></div>
    </div>
  `;
}

function modBackup(db) {
  const u = currentUser();
  const isSuper = u?.adminRole === "super";
  const cs = getCloudStatus();
  const usage = estimateStorageUsage();
  return `
    <div class="be-stack">
      ${adminModuleHead(`बैकअप, Restore एवं Local → Cloud माइग्रेशन (v${APP_CONFIG.VERSION})`)}
      <div class="be-card be-card--warm">
        <h3 class="be-card__title">1. डेटाबेस सारांश व डाउनलोड (Export)</h3>
        <p class="be-hint" style="margin-bottom:10px">
          Users: <b>${db.users.length}</b> · Banners: <b>${db.banners.length}</b> · Posts: <b>${db.posts.length}</b> · Listings: <b>${(db.listings || []).length}</b> · Categories: <b>${(db.categories || []).length}</b> · Announcements: <b>${(db.announcements || []).length}</b> · Gallery: <b>${(db.gallery || []).length}</b> · Committees: <b>${(db.committees || []).length}</b>
        </p>
        <div class="be-row">
          <button type="button" class="be-btn be-btn--primary" data-act="export-json">${icon("download", 18)} पूर्ण JSON बैकअप डाउनलोड</button>
          <button type="button" class="be-btn be-btn--green" data-act="export-csv">${icon("file", 18)} सदस्य सूची CSV डाउनलोड</button>
        </div>
      </div>

      <form class="be-card be-stack-sm" data-form="adm-restore-json">
        <h3 class="be-card__title">2. JSON बैकअप Restore (केवल Super Admin)</h3>
        <div class="be-row" style="flex-wrap:wrap">
          <input type="file" name="backupFile" accept=".json,application/json" required ${!isSuper ? "disabled" : ""} />
          <button type="submit" class="be-btn be-btn--maroon be-btn--sm" ${!isSuper ? "disabled" : ""}>Restore करें</button>
        </div>
      </form>

      <div class="be-card be-stack-sm">
        <h3 class="be-card__title">3. Local → Firebase Spark Cloud माइग्रेशन</h3>
        <p class="be-hint">${cs.mode === "cloud" ? "Firebase Spark कॉन्फ़िग सक्रिय है! नीचे क्लिक करके सभी कलेक्शन Firestore में सुरक्षित माइग्रेट करें।" : "अभी Firebase Spark कॉन्फ़िग (<code>js/firebase-config.js</code>) नहीं जुड़ा है। कनेक्ट होते ही यह बटन सक्रिय होगा।"}</p>
        <div><button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="adm-migrate-cloud" ${!(isSuper && cs.mode === "cloud") ? "disabled" : ""}>☁️ Local → Firestore Cloud माइग्रेट करें</button></div>
      </div>

      <div class="be-card">
        <h3 class="be-card__title">4. System Status</h3>
        <div class="be-row-between"><span>वर्तमान मोड</span><b>${cs.mode === "cloud" ? "Firebase Spark Cloud" : "Local Standalone"}</b></div>
        <div class="be-row-between"><span>लोकल कैश आकार</span><b>${usage.kb} KB / 5 MB</b></div>
      </div>
    </div>
  `;
}
