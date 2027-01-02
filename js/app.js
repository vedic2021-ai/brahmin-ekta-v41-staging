/* ============================================================================
   BRAHMIN EKTA (ब्राह्मण एकता) — Main Application Controller
   Wires: 28 User Screens + QR Verify + 28 Admin Modules + Real PWA Install
   + All India Location Cascade + Canvas QR/PDF Engine + Web Crypto Auth
   ============================================================================ */

import { APP_CONFIG } from "./config.js";
import { esc, uid, cleanMobile, isValidMobile, hashPin, verifyPinHash, validatePin, MAX_PIN_ATTEMPTS, LOCKOUT_MS } from "./utils/crypto.js";
import { uploadImageWithGuard, parseYouTubeId, parseFacebookVideoUrl, inspectVideoUrl, formatBytes } from "./utils/media.js";
import {
  DEFAULT_WELCOME_TEMPLATE,
  WELCOME_STATUS_META,
  buildWelcomeMessage,
  buildWhatsAppWelcomeUrl,
  buildSmsWelcomeUrl,
  containsSensitivePlaceholder,
  getWelcomeSettings,
  getUserWelcomeConsent,
  setUserWelcomeConsent,
  recordWelcomeEvent,
  getLatestWelcomeForUser,
  isValidWhatsAppMobile,
  hasWelcomeBeenTriggered,
  markWelcomeTriggered,
} from "./utils/welcome.js";
import {
  renderIdCardCanvas,
  renderAppointmentLetterCanvas,
  renderSharePosterCanvas,
  downloadCanvasPng,
  downloadCanvasPdf,
  printCanvasDoc,
} from "./utils/docs.js";
import { getDistrictsForState, getBlocksForDistrict, formatLocation } from "./data/india-locations.js";
import {
  initStore,
  subscribe,
  getDb,
  getSession,
  navigate,
  setView,
  setAdminMod,
  currentUser,
  isMember,
  approvedLeaderApp,
  canAccessAdmin,
  hasAdminMod,
  lookupMobile,
  loginWithPin,
  registerUser,
  getSecurityQuestionForMobile,
  verifySecurityQuestionAndResetPin,
  changeOwnPin,
  submitPinResetRequest,
  adminResetUserPin,
  setupFirstSuperAdmin,
  logout,
  updateProfile,
  applyMembership,
  adminUpdateMembership,
  submitLeaderApp,
  adminUpdateLeaderApp,
  submitLeaderRequest,
  createPost,
  toggleLike,
  addComment,
  reportPost,
  deletePost,
  submitReport,
  adminUpdateReport,
  markAllNotifsRead,
  mutate,
  resetDemoDatabase,
  exportFullBackupJson,
  exportUsersCsv,
  setOnlineStatus,
  isCloudMode,
  verifyByCodeCloud,
  subscribePostComments,
  updateBanner,
  updateDesignation,
  updatePostFields,
  updateCommentStatus,
  syncCloudDoc,
  deleteCloudDoc,
  syncPublicSettings,
  importBackupJson,
  migrateLocalToCloud,
  parseHashRoute,
  isAdminHash,
  moveItemOrder,
  adminUpdateUser,
  adminCreateMember,
  deleteNotification,
  getHistoryDepth,
  resetHistoryDepth,
  addListing,
  submitUserListing,
  submitUserListingAsync,
  toggleListingLike,
  addListingComment,
  subscribeListingComments,
  deleteListingComment,
  saveMainOffice,
  saveMainOfficeAsync,
  toggleMainOffice,
  toggleMainOfficeAsync,
  displayMemberCode,
  addPoll,
  updatePoll,
  deletePoll,
  castPollVote,
  togglePollStatus,
  togglePollResults,
  adminAppointOfficer,
  adminUpdateOfficer,
  moveOfficerOrder,
  removeOfficer,
  saveContactSettings,
  updateListing,
  deleteListing,
  addCategory,
  updateCategory,
  deleteCategory,
  addAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  addGalleryItem,
  updateGalleryItem,
  deleteGalleryItem,
  setGalleryEnabled,
  addCommittee,
  updateCommittee,
  deleteCommittee,
  updateOrgProfile,
  updateHomeSection,
  updateMenuItem,
  setCloudSessionUser,
  onStorageError,
  reloadFromLocalStorage,
  refreshDataFromSource,
  getAppointmentLetterForUser,
  adminSaveAppointmentLetter,
  adminIssueAppointmentLetter,
  adminRevokeAppointmentLetter,
  adminDeleteAppointmentLetter,
  adminSaveFullMember,
} from "./services/store.js";
import {
  fbSignInWithEmail,
  fbRegisterWithEmail,
  fbSignInWithGoogle,
  fbSendPasswordReset,
  fbGetAdminSecurityDoc,
  fbSaveAdminPinHash,
  fbUpdateAdminPinLock,
} from "./services/firebase-adapter.js";

import {
  modeStripHtml,
  adminStripHtml,
  adminHeaderHtml,
  headerHtml,
  installBannerHtml,
  bottomNavHtml,
  footerHtml,
  installGuideModalHtml,
  bannerModalHtml,
  listingDetailModalHtml,
  galleryModalHtml,
  adminUserViewModalHtml,
  adminUserEditModalHtml,
  videoPreviewMarkup,
} from "./components/ui.js";
import { renderSplash, renderLogin, renderPin, renderNewPin, renderRegister, renderUpdatePin, renderAdminLogin } from "./screens/auth.js";
import { renderHome, renderListings, renderGallery, renderMembersDirectory, renderNotifications, renderPostDetail, renderCreatePost, renderMyList } from "./screens/home.js";
import { renderProfile, renderAccount, renderMembership, renderEditProfile, renderSettings, renderHelp } from "./screens/profile.js";
import { renderIdCard, renderOfficerCard, renderAppointment, renderRoleHelp, renderVerify } from "./screens/cards.js";
import { renderLeaders, renderLeaderApply, renderLeaderReview, renderLeaderSuccess, renderLeaderContact } from "./screens/leaders.js";
import { renderReports, renderReportForm } from "./screens/reports.js";
import { renderAdminPanel } from "./admin/admin.js";

// Runtime UI state (ephemeral)
let ui = {
  slideIdx: 0,
  playingVideoId: "",
  adminDrawerOpen: false,
  leaderDraft: null,
  createDraft: { title: "", description: "", videoUrl: "" },
  modal: null, // { type: 'install'|'banner'|'share'|'listing'|'gallery'|'adm-user-view'|'adm-user-edit', data? }
  modalHistoryActive: false,
  skipNextPopState: false,
  navHistory: [],
  adminHistory: [],
  deferredPrompt: null,
  isInstalled: false,
  isIos: /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream,
  lastTimer: null,
  adminPinState: {
    loaded: false,
    loading: false,
    pinExists: false,
    pinObj: null,
    pinAttempts: 0,
    lockedUntil: 0,
    resetMode: false,
    unlocked: false,
    error: "",
  },
};

const ADMIN_TRUSTED_KEY = "be_admin_trusted_v1";

function saveAdminTrustedDevice(user, { unlocked = false } = {}) {
  try {
    const now = Date.now();
    const payload = {
      mobile: APP_CONFIG.ADMIN_FIXED_MOBILE || "8328891527",
      email: String(user?.email || "").toLowerCase(),
      verifiedAt: now,
      trustedUntil: now + 30 * 24 * 3600 * 1000,
      unlockedUntil: unlocked ? now + 12 * 3600 * 1000 : 0,
    };
    localStorage.setItem(ADMIN_TRUSTED_KEY, JSON.stringify(payload));
  } catch (_) {}
}

function readAdminTrustedDevice() {
  try {
    const raw = localStorage.getItem(ADMIN_TRUSTED_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || Number(obj.trustedUntil || 0) <= Date.now()) return null;
    return obj;
  } catch (_) {
    return null;
  }
}

function lockAdminTrustedDevice() {
  try {
    const cur = readAdminTrustedDevice();
    if (!cur) return false;
    cur.unlockedUntil = 0;
    localStorage.setItem(ADMIN_TRUSTED_KEY, JSON.stringify(cur));
    return true;
  } catch (_) {
    return false;
  }
}

function clearAdminTrustedDevice() {
  try { localStorage.removeItem(ADMIN_TRUSTED_KEY); } catch (_) {}
}

async function loadCloudAdminPinState({ triggerStartRender = true } = {}) {
  if (!isCloudMode() || !canAccessAdmin(currentUser())) return;
  if (ui.adminPinState.loading) return;
  ui.adminPinState.loading = true;
  ui.adminPinState.error = "";
  if (triggerStartRender) renderApp();
  let timeoutId = null;
  try {
    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error("Firebase सर्वर से कनेक्शन समय समाप्त हुआ। कृपया पुनः प्रयास करें।")), 10000);
    });
    const doc = await Promise.race([fbGetAdminSecurityDoc(), timeoutPromise]);
    ui.adminPinState.pinExists = Boolean(doc?.adminPinObj?.hash && doc?.adminPinObj?.salt);
    ui.adminPinState.pinObj = doc?.adminPinObj || null;
    ui.adminPinState.pinAttempts = Number(doc?.pinAttempts || 0);
    ui.adminPinState.lockedUntil = Number(doc?.lockedUntil || 0);
    ui.adminPinState.error = "";
    ui.adminPinState.loaded = true;
    const trusted = readAdminTrustedDevice();
    const u = currentUser();
    if (
      ui.adminPinState.pinExists &&
      trusted &&
      trusted.email === String(u?.email || "").toLowerCase() &&
      Number(trusted.unlockedUntil || 0) > Date.now() &&
      ui.adminPinState.lockedUntil <= Date.now()
    ) {
      ui.adminPinState.unlocked = true;
      const curS = getSession();
      if (curS.screen === "adminlogin" && curS.view !== "admin") {
        setAdminMod(curS.adminMod || "dashboard", {}, { pushHistory: false, replaceHistory: true, instant: true });
      }
    }
  } catch (err) {
    console.error("[BRAHMIN EKTA Admin PIN Load Error]", err?.message || err);
    ui.adminPinState.error = String(err?.message || "Admin PIN स्थिति लोड करने में त्रुटि हुई।");
    ui.adminPinState.loaded = true;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    ui.adminPinState.loading = false;
    renderApp();
  }
}

function openModal(modalObj) {
  ui.modal = modalObj;
  if (!ui.modalHistoryActive && window.history?.pushState) {
    try {
      window.history.pushState(
        { ...(window.history.state || {}), beModal: true },
        "",
        window.location.href
      );
      ui.modalHistoryActive = true;
    } catch (_) {}
  }
  renderModal();
}

function closeModal({ fromPopState = false } = {}) {
  if (!ui.modal && !ui.modalHistoryActive) return;
  ui.modal = null;
  renderModal();
  if (ui.modalHistoryActive) {
    ui.modalHistoryActive = false;
    if (!fromPopState && window.history.state?.beModal) {
      ui.skipNextPopState = true;
      try { window.history.back(); } catch (_) { ui.skipNextPopState = false; }
    }
  }
}

// Detect standalone installed PWA mode (real browser signals first!)
function checkInstalled() {
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    window.navigator.standalone === true ||
    document.referrer.includes("android-app://");
  ui.isInstalled = Boolean(isStandalone);
  if (isStandalone) {
    try { localStorage.setItem("be_pwa_installed_v1", "1"); } catch (_) {}
  }
}

function toast(msg, ms = 2600) {
  const root = document.getElementById("toast-root");
  if (!root) return;
  root.innerHTML = "";
  const el = document.createElement("div");
  el.className = "be-toast";
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 220);
  }, ms);
}

function downloadText(filename, content, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const STAGING_LIVE_SHARE_URL = "https://vedic2021-ai.github.io/brahmin-ekta-v41-staging/";
const DEFAULT_OFFICIAL_SHARE_MSG = [
  "🚩 ब्राह्मण एकता (BRAHMIN EKTA)",
  "",
  "🙏 आइए, ब्राह्मण समाज की एकता, संगठन और उत्थान के संकल्प से जुड़ें! एक निःशुल्क अखिल भारतीय डिजिटल मंच, जहाँ समाज की जानकारी, पदाधिकारी निर्देशिका, डिजिटल QR ID कार्ड और संगठन की गतिविधियाँ एक ही प्लेटफॉर्म पर उपलब्ध होंगी।",
  "",
  "संगठन अनेक, लक्ष्य एक! एकता ही हमारा बल!",
  "",
  "🏛️ Powered by OMM SHREE VEDIC PARIWAR FOUNDATION",
  "",
  "👉 आज ही निःशुल्क जुड़ें:",
  "{{URL}}",
  "",
  "#BrahminEkta #ब्राह्मणएकता #एकताहीहमाराबल",
].join("\n");

function getOfficialShareUrl(db) {
  const configured = String(db?.settings?.appDownloadUrl || "").trim();
  // Never emit the un-deployed placeholder domain brahmin-ekta-in.web.app!
  if (/^https?:\/\//i.test(configured) && !/brahmin-ekta-in\.web\.app/i.test(configured)) {
    return configured.endsWith("/") ? configured : configured;
  }
  return APP_CONFIG.OFFICIAL_DOMAIN || STAGING_LIVE_SHARE_URL;
}

function buildFullShareMessage(db, urlOverride = "") {
  const shareUrl = urlOverride || getOfficialShareUrl(db);
  const raw = String(db?.settings?.shareMessage || "").trim();
  // Auto-upgrade legacy short message or broken domain placeholder
  const tpl = (!raw || /अखिल भारतीय डिजिटल प्लेटफॉर्म से निःशुल्क जुड़ें/.test(raw) || /brahmin-ekta-in\.web\.app/i.test(raw))
    ? DEFAULT_OFFICIAL_SHARE_MSG
    : raw;
  if (tpl.includes("{{URL}}")) return tpl.replaceAll("{{URL}}", shareUrl);
  if (tpl.includes(shareUrl)) return tpl;
  return `${tpl}\n\n👉 आज ही निःशुल्क जुड़ें:\n${shareUrl}`;
}

async function copyTextReliable(text) {
  const value = String(text || "");
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch (_) {}
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = value;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, value.length);
    const ok = document.execCommand("copy");
    ta.remove();
    return Boolean(ok);
  } catch (_) {
    return false;
  }
}

function readLocationFromForm(form, prefix) {
  const fd = new FormData(form);
  return {
    state: String(fd.get(`${prefix}_state`) || "").trim(),
    district: String(fd.get(`${prefix}_district`) || "").trim(),
    block: String(fd.get(`${prefix}_block`) || "").trim(),
    localArea: String(fd.get(`${prefix}_localArea`) || "").trim(),
  };
}

// ============================================================================
// REAL PWA REGISTRATION & INSTALL PROMPT HANDLING
// ============================================================================
function setupPwa() {
  checkInstalled();
  if ("serviceWorker" in navigator) {
    let swRefreshed = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (swRefreshed) return;
      swRefreshed = true;
      toast(`✨ नया संस्करण (v${APP_CONFIG.VERSION}) तैयार है — ताज़ा लोड किया गया।`);
    });
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js", { updateViaCache: "none" })
        .then((reg) => {
          console.log(`[BRAHMIN EKTA] Service Worker v${APP_CONFIG.VERSION} registered.`);
          reg.update?.().catch(() => {});
        })
        .catch((err) => {
          console.warn("[BRAHMIN EKTA] Service Worker note:", err?.message || err);
        });
    });
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    ui.deferredPrompt = e;
    ui.isInstalled = false;
    try { localStorage.removeItem("be_pwa_installed_v1"); } catch (_) {}
    console.log("[BRAHMIN EKTA] Real PWA beforeinstallprompt captured!");
    const ae = document.activeElement;
    const isTypingInForm = ae && ["INPUT", "TEXTAREA", "SELECT"].includes(ae.tagName) && ae.closest("form");
    if (!isTypingInForm) renderApp();
  });

  window.addEventListener("appinstalled", () => {
    ui.deferredPrompt = null;
    ui.isInstalled = true;
    try { localStorage.setItem("be_pwa_installed_v1", "1"); } catch (_) {}
    ui.modal = null;
    toast("🎉 बधाई! ब्राह्मण एकता ऐप सफलतापूर्वक इंस्टॉल हो गया।");
    renderApp();
  });

  window.matchMedia("(display-mode: standalone)").addEventListener("change", () => {
    checkInstalled();
    renderApp();
  });
}

async function triggerRealInstall() {
  checkInstalled();
  if (ui.isInstalled) {
    openModal({ type: "install", data: { isAdmin: false } });
    return;
  }
  if (ui.deferredPrompt) {
    ui.deferredPrompt.prompt();
    const { outcome } = await ui.deferredPrompt.userChoice;
    if (outcome === "accepted") {
      toast("इंस्टॉलेशन प्रारंभ हुआ...");
    } else {
      toast("आप कभी भी Install बटन से इंस्टॉल कर सकते हैं।");
    }
    ui.deferredPrompt = null;
    ui.modal = null;
    renderApp();
  } else {
    openModal({ type: "install", data: { isAdmin: false } });
  }
}

async function triggerAdminInstall() {
  checkInstalled();
  if (ui.isInstalled) {
    toast("✅ यह ऐप पहले से इंस्टॉल है!");
    openModal({ type: "install", data: { isAdmin: true } });
    return;
  }
  if (ui.deferredPrompt) {
    try {
      await ui.deferredPrompt.prompt();
      const { outcome } = await ui.deferredPrompt.userChoice;
      if (outcome === "accepted") {
        toast("📲 Admin App इंस्टॉलेशन प्रारंभ हुआ...");
      } else {
        toast("आप कभी भी Admin Header के INSTALL बटन से इंस्टॉल कर सकते हैं।");
      }
      ui.deferredPrompt = null;
      ui.modal = null;
      renderApp();
      return;
    } catch (_) {
      ui.deferredPrompt = null;
    }
  }
  openModal({ type: "install", data: { isAdmin: true } });
}

// ============================================================================
// RENDER ENGINE
// ============================================================================
function renderScreen(screen, params) {
  switch (screen) {
    case "splash": return renderSplash();
    case "login": return renderLogin(params);
    case "pin": return renderPin(params);
    case "newpin": return renderNewPin(params);
    case "register": return renderRegister(params);
    case "upin": return renderUpdatePin();
    case "adminlogin": return renderAdminLogin(params);
    case "home": return renderHome({ slideIdx: ui.slideIdx, playingVideoId: ui.playingVideoId });
    case "listings": return renderListings(params, ui.playingVideoId);
    case "gallery": return renderGallery(params);
    case "members": return renderMembersDirectory(params);
    case "notifications": return renderNotifications();
    case "post": return renderPostDetail(params, ui.playingVideoId);
    case "create": return renderCreatePost(params, ui.createDraft);
    case "mylist": return renderMyList();
    case "profile": return renderProfile();
    case "account": return renderAccount();
    case "membership": return renderMembership();
    case "editprofile": return renderEditProfile(params);
    case "settings": return renderSettings();
    case "help": return renderHelp();
    case "idcard": return renderIdCard();
    case "officercard": return renderOfficerCard();
    case "appointment": return renderAppointment();
    case "rolehelp": return renderRoleHelp(params.kind || "member");
    case "verify": return renderVerify(params);
    case "leaders": return renderLeaders(params);
    case "lapply": return renderLeaderApply({ ...params, draft: ui.leaderDraft || {} });
    case "lreview": return renderLeaderReview({ draft: ui.leaderDraft });
    case "lsuccess": return renderLeaderSuccess(params);
    case "lcontact": return renderLeaderContact();
    case "reports": return renderReports();
    case "report": return renderReportForm();
    default: return renderHome({ slideIdx: ui.slideIdx, playingVideoId: ui.playingVideoId });
  }
}

function renderModal() {
  const root = document.getElementById("modal-root");
  if (!root) return;
  if (!ui.modal) {
    root.innerHTML = "";
    return;
  }
  if (ui.modal.type === "install") {
    root.innerHTML = installGuideModalHtml({
      canPrompt: Boolean(ui.deferredPrompt),
      isIos: ui.isIos,
      isInstalled: ui.isInstalled,
      isAdmin: Boolean(ui.modal.data?.isAdmin),
    });
  } else if (ui.modal.type === "banner") {
    root.innerHTML = bannerModalHtml(ui.modal.data);
  } else if (ui.modal.type === "listing") {
    root.innerHTML = listingDetailModalHtml(ui.modal.data);
  } else if (ui.modal.type === "gallery") {
    root.innerHTML = galleryModalHtml(ui.modal.data);
  } else if (ui.modal.type === "adm-user-view") {
    root.innerHTML = adminUserViewModalHtml(ui.modal.data);
  } else if (ui.modal.type === "adm-user-edit") {
    root.innerHTML = adminUserEditModalHtml(ui.modal.data, currentUser());
  } else if (ui.modal.type === "adm-appt-preview") {
    const al = ui.modal.data?.letter || {};
    root.innerHTML = `
      <div class="be-modal-backdrop" data-act="close-modal">
        <div class="be-modal" role="dialog" aria-modal="true" style="max-width:680px" data-stop-prop>
          <div class="be-modal__head">
            <h3>📜 नियुक्ति पत्र पूर्वावलोकन (${esc(al.letterNo || "")})</h3>
            <button type="button" class="be-modal__close" data-act="close-modal">×</button>
          </div>
          <div class="be-modal__body be-card-preview">
            <canvas id="modal-appt-canvas" width="900" height="1240" style="max-width:100%;width:520px;border-radius:8px;border:1px solid var(--be-border)"></canvas>
          </div>
          <div class="be-modal__foot">
            <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="print-doc" data-cid="modal-appt-canvas" data-title="Appointment Letter - ${esc(al.letterNo || "")}">🖨️ प्रिंट / PDF</button>
            <button type="button" class="be-btn be-btn--maroon be-btn--sm" data-act="dl-modal-appt-pdf" data-code="${esc(al.letterNo || "Appointment-Letter")}">PDF डाउनलोड</button>
            <button type="button" class="be-btn be-btn--sm" data-act="close-modal">बंद करें</button>
          </div>
        </div>
      </div>
    `;
  } else if (ui.modal.type === "share") {
    const db = getDb();
    const shareUrl = getOfficialShareUrl(db);
    const shareTitle = `${db.settings.appName || "ब्राह्मण एकता"} (${db.settings.appNameEn || "BRAHMIN EKTA"})`;
    const msg = buildFullShareMessage(db, shareUrl);
    const shortIntro = "आइए, ब्राह्मण समाज की एकता, संगठन और उत्थान के संकल्प से जुड़ें! निःशुल्क सदस्यता, पदाधिकारी निर्देशिका व डिजिटल QR ID कार्ड।";
    const waHref = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    const fbHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(msg)}`;
    const tgHref = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(msg)}`;
    root.innerHTML = `
      <div class="be-modal-backdrop" data-act="close-modal">
        <div class="be-modal" role="dialog" aria-modal="true" style="max-width:460px" data-stop-prop>
          <div class="be-modal__head">
            <h3>📤 ${esc(shareTitle)} शेयर करें</h3>
            <button type="button" class="be-modal__close" data-act="close-modal">×</button>
          </div>
          <div class="be-modal__body be-stack-sm">
            <div style="border:1.5px solid #D4AF37;border-radius:14px;overflow:hidden;background:#FFFDF9;box-shadow:0 6px 18px rgba(74,11,19,0.09)" data-share-preview-card="true">
              <img src="./assets/og-share-v452.jpg" alt="ब्राह्मण एकता (BRAHMIN EKTA) Preview Banner" style="width:100%;aspect-ratio:1200/630;object-fit:cover;display:block" />
              <div style="padding:10px 12px">
                <div style="font-size:10.5px;font-weight:700;color:#C24E06;letter-spacing:0.02em;word-break:break-all">${esc(shareUrl)}</div>
                <b style="display:block;color:#4A0B13;font-size:14px;margin-top:2px">ब्राह्मण एकता (BRAHMIN EKTA) — संगठन अनेक, लक्ष्य एक!</b>
                <p style="font-size:11.5px;color:#574043;margin:4px 0 0;line-height:1.45">${esc(shortIntro)}</p>
              </div>
            </div>
            <div style="white-space:pre-line;font-size:11.5px;line-height:1.5;background:#FFF4E4;border:1px solid var(--be-border);border-radius:10px;padding:10px;max-height:150px;overflow-y:auto;color:#3A1D1F" data-share-msg-box="true">${esc(msg)}</div>
            <details style="font-size:11.5px">
              <summary style="cursor:pointer;font-weight:700;color:#6B141E;padding:4px 0">🖼️ शेयर पोस्टर (PNG) देखें / डाउनलोड करें ▾</summary>
              <div style="text-align:center;margin-top:8px">
                <canvas id="canvas-share-poster" width="720" height="960" style="max-width:260px;width:100%;border-radius:10px"></canvas>
                <div style="margin-top:6px"><button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="dl-poster">पोस्टर डाउनलोड (PNG)</button></div>
              </div>
            </details>
          </div>
          <div class="be-modal__foot" style="flex-wrap:wrap;gap:6px">
            <a class="be-btn be-btn--green be-btn--sm" href="${esc(waHref)}" target="_blank" rel="noopener" data-share-wa="true">📲 WhatsApp</a>
            <a class="be-btn be-btn--sm" style="background:#1877F2;color:#fff;border-color:#1877F2" href="${esc(fbHref)}" target="_blank" rel="noopener" data-share-fb="true">Facebook</a>
            <a class="be-btn be-btn--sm" style="background:#229ED9;color:#fff;border-color:#229ED9" href="${esc(tgHref)}" target="_blank" rel="noopener" data-share-tg="true">Telegram</a>
            <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="native-share-app">शेयर करें</button>
            <button type="button" class="be-btn be-btn--sm" data-act="copy-share-link">📋 कॉपी करें</button>
          </div>
        </div>
      </div>
    `;
    const c = document.getElementById("canvas-share-poster");
    if (c) renderSharePosterCanvas(c, { message: "संगठन अनेक, लक्ष्य एक! • एकता ही हमारा बल!\nPowered by OMM SHREE VEDIC PARIWAR FOUNDATION", url: shareUrl });
  } else if (ui.modal.type === "welcome") {
    const db = getDb();
    const d = ui.modal.data || {};
    const wCfg = getWelcomeSettings(db.settings);
    const shareUrl = getOfficialShareUrl(db);
    const msg = buildWelcomeMessage(wCfg.welcomeTemplate, { name: d.name || "", appUrl: shareUrl });
    const mobile = cleanMobile(d.mobile || "");
    const hasMobile = isValidWhatsAppMobile(mobile);
    const waUrl = hasMobile ? buildWhatsAppWelcomeUrl(mobile, msg) : "";
    const smsUrl = hasMobile ? buildSmsWelcomeUrl(mobile, msg) : "";
    const consent = Boolean(d.consent);
    const statusKey = d.status || "in_app_shown";
    const sMeta = WELCOME_STATUS_META[statusKey] || WELCOME_STATUS_META.in_app_shown;
    const logo = db.settings?.logoUrl || "./assets/emblem-round.png";
    root.innerHTML = `
      <div class="be-modal-backdrop" data-act="welcome-skip">
        <div class="be-modal" role="dialog" aria-modal="true" aria-label="BRAHMIN EKTA Welcome Message" style="max-width:460px;overflow:hidden" data-stop-prop>
          <div class="be-welcome-modal-hero">
            <img src="${esc(logo)}" alt="BRAHMIN EKTA" />
            <div style="min-width:0;flex:1">
              <div style="font-size:11px;font-weight:700;color:#FDE68A;letter-spacing:0.04em">🎉 REGISTRATION सफल</div>
              <h3 style="margin:2px 0 0;color:#fff;font-size:17px">${esc(db.settings?.appName || "ब्राह्मण एकता")} में स्वागत है!</h3>
            </div>
            <button type="button" class="be-modal__close" style="color:#fff" data-act="welcome-skip" aria-label="बंद करें">×</button>
          </div>
          <div class="be-modal__body be-stack-sm">
            <div class="be-row-between" style="flex-wrap:wrap;gap:6px">
              <span class="be-chip ${sMeta.cls}" data-welcome-status="${esc(statusKey)}">${esc(sMeta.label)}</span>
              ${hasMobile ? `<small class="be-hint">📱 +91 ${esc(mobile)}</small>` : `<small class="be-hint">📱 नंबर Profile में जोड़ें</small>`}
            </div>

            <div class="be-welcome-msg-box" data-welcome-message-box="true">${esc(msg)}</div>

            <label class="be-welcome-consent ${d.consentError ? "be-welcome-consent--error" : ""}" id="welcome-consent-label">
              <input type="checkbox" id="welcome-consent-chk" ${consent ? "checked" : ""} />
              <span>
                <b>सहमति:</b> मैं इस Welcome Message को अपने WhatsApp या SMS ऐप में खोलने/भेजने की सहमति देता/देती हूँ।
                <small>🔒 <b>सुरक्षा गारंटी:</b> आपका PIN कभी WhatsApp या SMS में नहीं भेजा जाता।</small>
              </span>
            </label>

            ${d.errorMsg ? `<div class="be-alert be-alert--danger" style="font-size:11.5px"><span>${esc(d.errorMsg)}</span></div>` : ""}

            <div class="be-alert be-alert--info" style="font-size:11px;padding:7px 10px;margin:0">
              <b>ℹ️ ईमानदार Delivery स्थिति:</b>
              <span>Automatic WhatsApp API व SMS Gateway अभी <b>PENDING (बंद)</b> हैं — नीचे के बटन केवल आपके डिवाइस में <b>Manual</b> रूप से WhatsApp/SMS ऐप खोलते हैं (कोई Paid API चालू नहीं है)।</span>
            </div>

            <div class="be-welcome-actions">
              ${
                wCfg.welcomeWhatsAppEnabled && waUrl
                  ? `<button type="button" class="be-btn be-btn--green be-btn--sm" data-act="welcome-send-wa">📲 WhatsApp खोलें (Manual)</button>`
                  : `<button type="button" class="be-btn be-btn--sm" disabled title="WhatsApp विकल्प उपलब्ध नहीं या नंबर नहीं है">📲 WhatsApp अनुपलब्ध</button>`
              }
              ${
                wCfg.welcomeSmsEnabled && smsUrl
                  ? `<button type="button" class="be-btn be-btn--gold-outline be-btn--sm" data-act="welcome-send-sms">💬 SMS खोलें (Manual)</button>`
                  : `<button type="button" class="be-btn be-btn--sm" disabled>💬 SMS अनुपलब्ध</button>`
              }
            </div>

            <div class="be-row-between" style="flex-wrap:wrap;gap:8px;width:100%">
              <button type="button" class="be-btn be-btn--sm" data-act="welcome-copy-msg">📋 संदेश कॉपी करें</button>
              <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="welcome-skip">${d.fromProfile ? "बंद करें" : d.toLogin ? "लॉगिन पेज पर आगे बढ़ें →" : "होम पेज पर आगे बढ़ें →"}</button>
            </div>
            <p class="be-hint" style="font-size:10.5px;text-align:center;margin:0">WhatsApp/SMS ऐप खुलने के बाद कृपया Send बटन स्वयं दबाएँ। <b>PIN कभी नहीं भेजा जाता।</b></p>
          </div>
        </div>
      </div>
    `;
  } else if (ui.modal.type === "admin-access-link") {
    const baseUrl = (typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null")
      ? `${window.location.origin}${window.location.pathname}`
      : "https://vedic2021-ai.github.io/brahmin-ekta-v41-staging/";
    const cleanBase = baseUrl.endsWith("/") ? baseUrl : baseUrl.replace(/index\.html$/i, "");
    const adminUrl = `${cleanBase}#admin`;
    const userUrl = cleanBase;
    root.innerHTML = `
      <div class="be-modal-backdrop" data-act="close-modal">
        <div class="be-modal" role="dialog" aria-modal="true" aria-label="Admin Access Link" style="max-width:460px" data-stop-prop>
          <div class="be-modal__head">
            <h3>🔗 अलग Admin Access Link</h3>
            <button type="button" class="be-modal__close" data-act="close-modal">×</button>
          </div>
          <div class="be-modal__body be-stack-sm">
            <div class="be-alert be-alert--info" style="font-size:12px">
              <b>🛡️ सुरक्षा नोट:</b>
              <span>यह केवल Admin Panel का अलग Direct URL है। इसे खोलने पर भी <b>Verified Admin पहचान व आपका 4-Digit Admin PIN</b> आवश्यक रहेगा — किसी सामान्य यूज़र को प्रवेश नहीं मिलेगा।</span>
            </div>
            <div class="be-field">
              <label>Admin Access Link (अलग URL):</label>
              <div style="font-size:12.5px;background:#FFF4E4;border:1.5px solid #D4AF37;border-radius:10px;padding:10px;word-break:break-all;font-weight:700;color:#6B141E" data-admin-access-url="${esc(adminUrl)}">${esc(adminUrl)}</div>
            </div>
            <div class="be-field">
              <label>सामान्य User Panel Link (तुलना हेतु):</label>
              <div style="font-size:11.5px;background:#F8FAFC;border:1px solid var(--be-border);border-radius:8px;padding:8px;word-break:break-all;color:#475569">${esc(userUrl)}</div>
            </div>
          </div>
          <div class="be-modal__foot">
            <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="copy-admin-access-link" data-url="${esc(adminUrl)}">📋 कॉपी करें</button>
            <button type="button" class="be-btn be-btn--green be-btn--sm" data-act="share-admin-access-link" data-url="${esc(adminUrl)}">📲 शेयर करें</button>
            <button type="button" class="be-btn be-btn--sm" data-act="close-modal">बंद करें</button>
          </div>
        </div>
      </div>
    `;
  }
}

function openWelcomeModalForUser(user, { consent = false, fromProfile = false, force = false, toLogin = false, channel = "in_app" } = {}) {
  const db = getDb();
  const wCfg = getWelcomeSettings(db.settings);
  if (!wCfg.welcomeEnabled && !fromProfile) {
    recordWelcomeEvent({
      userId: user?.id || "",
      name: user?.name || "",
      mobile: user?.mobile || "",
      channel: "system",
      status: "disabled",
      consent: false,
      note: "Admin ने Welcome Message OFF रखा है",
    });
    return false;
  }
  const cleanM = cleanMobile(user?.mobile || "");
  if (!fromProfile && !force && hasWelcomeBeenTriggered(user?.id || "", cleanM)) {
    recordWelcomeEvent({
      userId: user?.id || "",
      name: user?.name || "",
      mobile: cleanM,
      channel: "system",
      status: "duplicate_blocked",
      consent: Boolean(consent),
      note: "Duplicate Welcome Message रोका गया",
    });
    return false;
  }
  const consentKey = user?.id || cleanM;
  const effectiveConsent = consent || getUserWelcomeConsent(consentKey);
  if (consentKey && consent) setUserWelcomeConsent(consentKey, true);
  const existing = fromProfile ? getLatestWelcomeForUser(user?.id, cleanM) : null;
  if (!fromProfile) {
    markWelcomeTriggered(user?.id || "", cleanM);
    recordWelcomeEvent({
      userId: user?.id || "",
      name: user?.name || "",
      mobile: cleanM,
      channel,
      status: "in_app_shown",
      consent: effectiveConsent,
      note: effectiveConsent ? "Registration पर In-App दिखाया (Manual Consent ON)" : "Registration पर In-App दिखाया",
    });
    recordWelcomeEvent({
      userId: user?.id || "",
      name: user?.name || "",
      mobile: cleanM,
      channel: "whatsapp_api",
      status: "pending_auto_api",
      consent: effectiveConsent,
      note: "Automatic WhatsApp/SMS API बंद है (Paid API अनुमति अपेक्षित)",
    });
  }
  ui.modal = {
    type: "welcome",
    data: {
      userId: user?.id || "",
      name: user?.name || "",
      mobile: cleanM,
      consent: effectiveConsent,
      consentError: false,
      errorMsg: "",
      status: existing?.status || "in_app_shown",
      fromProfile,
      toLogin,
    },
  };
  renderModal();
  return true;
}

async function hydrateCanvases(screen) {
  const u = currentUser();
  const verifyBase = window.location.origin && window.location.origin !== "null" ? window.location.origin : "https://brahminekta.app";
  const cardUser = u ? { ...u, memberNo: u.memberNo || displayMemberCode(u) } : null;
  if (screen === "profile" && u) {
    const la = approvedLeaderApp(u);
    const cMem = document.getElementById("canvas-profile-member-card");
    if (cMem) await renderIdCardCanvas(cMem, cardUser, { isOfficer: false, leaderApp: null, verifyBaseUrl: verifyBase });
    const cOff = document.getElementById("canvas-profile-officer-card");
    if (cOff && la) await renderIdCardCanvas(cOff, cardUser, { isOfficer: true, leaderApp: la, verifyBaseUrl: verifyBase });
    const cAppt = document.getElementById("canvas-profile-appt-letter");
    if (cAppt) {
      const appt = getAppointmentLetterForUser(u.id);
      if (appt) await renderAppointmentLetterCanvas(cAppt, cardUser, appt, verifyBase);
    }
  } else if (screen === "idcard" && u) {
    const la = approvedLeaderApp(u);
    const c = document.getElementById("canvas-member-card");
    if (c) await renderIdCardCanvas(c, cardUser, { isOfficer: false, leaderApp: null, verifyBaseUrl: verifyBase });
    const cOff = document.getElementById("canvas-id-officer-card");
    if (cOff && la) await renderIdCardCanvas(cOff, cardUser, { isOfficer: true, leaderApp: la, verifyBaseUrl: verifyBase });
    const cAppt = document.getElementById("canvas-id-appt-letter");
    if (cAppt) {
      const appt = getAppointmentLetterForUser(u.id);
      if (appt && appt.status !== "revoked") await renderAppointmentLetterCanvas(cAppt, cardUser, appt, verifyBase);
    }
  } else if (screen === "officercard" && u) {
    const la = approvedLeaderApp(u);
    const c = document.getElementById("canvas-officer-card");
    if (c && la) await renderIdCardCanvas(c, cardUser, { isOfficer: true, leaderApp: la, verifyBaseUrl: verifyBase });
  } else if (screen === "appointment" && u) {
    const appt = getAppointmentLetterForUser(u.id);
    const c = document.getElementById("canvas-appt-letter");
    if (c && appt) await renderAppointmentLetterCanvas(c, cardUser, appt, verifyBase);
  }
}

function renderApp() {
  const root = document.getElementById("app");
  if (!root) return;
  const s = getSession();
  const u = currentUser();
  const isPublicScreen = ["splash", "login", "pin", "newpin", "register", "adminlogin", "verify"].includes(s.screen);
  if (!u && !isPublicScreen) {
    s.screen = "login";
  } else if (u && s.view !== "admin" && ["splash", "login", "pin", "register"].includes(s.screen)) {
    s.screen = "home";
  }
  const isCloud = isCloudMode();
  const isAdminPortalUser = Boolean(canAccessAdmin(u) && (s.view === "admin" || s.screen === "adminlogin"));
  const view = isAdminPortalUser && (!isCloud || ui.adminPinState.unlocked) ? "admin" : (canAccessAdmin(u) && s.view === "admin" ? "admin" : "user");
  const needsAdminPinGate = Boolean(isAdminPortalUser && isCloud && !ui.adminPinState.unlocked);
  if (needsAdminPinGate && !ui.adminPinState.loaded && !ui.adminPinState.loading) {
    Promise.resolve().then(() => loadCloudAdminPinState({ triggerStartRender: false }));
  }
  const isAdminRoute = view === "admin" || s.screen === "adminlogin";
  const showAdminDash = view === "admin" && !needsAdminPinGate;
  const isAuthScreen = !u && ["splash", "login", "pin", "newpin", "register", "adminlogin"].includes(s.screen);

  root.classList.toggle("is-admin-portal", isAdminRoute);
  document.title = isAdminRoute
    ? "Admin Console | BRAHMIN EKTA (ब्राह्मण एकता)"
    : `${getDb().settings.appName || "ब्राह्मण एकता"} | ${getDb().settings.appNameEn || "BRAHMIN EKTA"}`;

  root.innerHTML = isAdminRoute
    ? `
      ${adminStripHtml(showAdminDash ? "admin" : "login")}
      ${adminHeaderHtml({ view: showAdminDash ? "admin" : "user", isInstalled: ui.isInstalled })}
      <main class="be-main ${showAdminDash ? "is-admin" : "is-auth"}">
        ${
          showAdminDash
            ? renderAdminPanel({ activeMod: s.adminMod, drawerOpen: ui.adminDrawerOpen, params: s.params })
            : renderScreen("adminlogin", { ...s.params, ...ui.adminPinState })
        }
      </main>
    `
    : `
      ${modeStripHtml(view)}
      ${headerHtml({ screen: s.screen, view, isInstalled: ui.isInstalled })}
      ${!isAuthScreen || s.screen === "splash" ? installBannerHtml(ui.isInstalled) : ""}
      <main class="be-main ${isAuthScreen ? "is-auth" : ""}">
        ${renderScreen(s.screen, s.params)}
      </main>
      ${u && !isAuthScreen ? bottomNavHtml(s.screen) : ""}
    `;

  renderModal();
  if (!isAdminRoute) {
    hydrateCanvases(s.screen);
  }
}

// ============================================================================
// GLOBAL CLICK DELEGATION
// ============================================================================
document.addEventListener("click", async (e) => {
  const stopEl = e.target.closest("[data-stop-prop]");
  const btn = e.target.closest("[data-act]");
  if (!btn) return;
  if (btn.classList.contains("be-modal-backdrop") && stopEl) return;

  const act = btn.dataset.act;
  const db = getDb();

  try {
    switch (act) {
      case "smart-back": {
        if (ui.modal) { closeModal(); break; }
        const fallback = btn.dataset.fallback || (currentUser() ? "home" : "splash");
        ui.playingVideoId = "";
        if (ui.navHistory.length > 0 && getHistoryDepth() > 0 && window.history.state?.beRoute) {
          ui.navHistory.pop();
          window.history.back();
        } else {
          const prev = ui.navHistory.pop();
          if (prev && prev.screen && prev.screen !== getSession().screen) {
            navigate(prev.screen, prev.params || {}, "user");
          } else {
            navigate(fallback, {}, "user");
          }
        }
        break;
      }
      case "adm-back": {
        if (ui.modal) { closeModal(); break; }
        ui.adminDrawerOpen = false;
        const curMod = getSession().adminMod || "dashboard";
        let prevMod = "";
        while (ui.adminHistory.length > 0) {
          const cand = ui.adminHistory.pop();
          if (cand && cand !== curMod) { prevMod = cand; break; }
        }
        setAdminMod(prevMod || "dashboard", {});
        break;
      }
      case "adm-preview-user": {
        const scr = btn.dataset.screen || "home";
        ui.adminDrawerOpen = false;
        ui.playingVideoId = "";
        navigate(scr, {}, "user");
        break;
      }
      case "nav": {
        const curS = getSession();
        const scr = btn.dataset.screen;
        if (curS.screen === "create" && scr === "create") {
          const tEl = document.getElementById("ul-title");
          const dEl = document.getElementById("ul-desc");
          const vEl = document.getElementById("ul-video");
          ui.createDraft = {
            title: tEl ? tEl.value : (ui.createDraft?.title || ""),
            description: dEl ? dEl.value : (ui.createDraft?.description || ""),
            videoUrl: vEl ? vEl.value : (ui.createDraft?.videoUrl || ""),
          };
        } else if (curS.screen !== "create" && scr === "create") {
          // Keep fresh draft on direct open unless user just switched tabs
          ui.createDraft = { title: "", description: "", videoUrl: "" };
        }
        if (curS.view === "user" && curS.screen && curS.screen !== scr && !["adminlogin"].includes(scr)) {
          ui.navHistory.push({ screen: curS.screen, params: curS.params || {} });
          if (ui.navHistory.length > 30) ui.navHistory.shift();
        }
        const p = {};
        if (btn.dataset.mobile) p.mobile = btn.dataset.mobile;
        if (btn.dataset.code) p.code = btn.dataset.code;
        if (btn.dataset.listingType) p.type = btn.dataset.listingType;
        if (btn.dataset.kind) p.kind = btn.dataset.kind;
        if (btn.dataset.keepDraft) p.draft = ui.leaderDraft;
        ui.playingVideoId = "";
        if (scr === "adminlogin") {
          if (canAccessAdmin(currentUser())) setAdminMod("dashboard");
          else navigate("adminlogin", p, "user");
        } else {
          navigate(scr, p, "user");
        }
        break;
      }
      case "go-users-site": {
        ui.adminDrawerOpen = false;
        ui.playingVideoId = "";
        navigate(currentUser() ? "home" : "splash", {}, "user");
        break;
      }
      case "go-admin-home": {
        ui.adminDrawerOpen = false;
        if (canAccessAdmin(currentUser())) setAdminMod("dashboard");
        else navigate("adminlogin", {}, "user");
        break;
      }
      case "logout-keep-admin":
        ui.navHistory = [];
        ui.adminHistory = [];
        clearAdminTrustedDevice();
        ui.adminPinState = { loaded: false, loading: false, pinExists: false, pinObj: null, pinAttempts: 0, lockedUntil: 0, resetMode: false, unlocked: false, error: "" };
        logout({ stayOnAdmin: true });
        toast("आप लॉगआउट हो गए। अब अधिकृत Admin खाते से लॉगिन करें।");
        break;
      case "set-view":
        setView(btn.dataset.view);
        break;
      case "admin-mod": {
        const prevMod = getSession().adminMod || "dashboard";
        const nextMod = btn.dataset.mod || "dashboard";
        if (getSession().view === "admin" && prevMod !== nextMod) {
          ui.adminHistory.push(prevMod);
          if (ui.adminHistory.length > 30) ui.adminHistory.shift();
        }
        ui.adminDrawerOpen = false;
        setAdminMod(nextMod);
        break;
      }
      case "toggle-admin-drawer":
        ui.adminDrawerOpen = !ui.adminDrawerOpen;
        renderApp();
        break;
      case "admin-pwa-install":
        await triggerAdminInstall();
        break;
      case "pwa-install":
        if (ui.deferredPrompt && !ui.isInstalled) {
          await triggerRealInstall();
        } else {
          openModal({ type: "install", data: { isAdmin: false } });
        }
        break;
      case "pwa-prompt-now":
        await triggerRealInstall();
        break;
      case "close-modal":
        closeModal();
        break;
      case "open-welcome-modal": {
        const u = currentUser();
        if (u) openWelcomeModalForUser(u, { fromProfile: true });
        break;
      }
      case "toggle-welcome-consent": {
        const u = currentUser();
        if (!u) break;
        const key = u.id || cleanMobile(u.mobile || "");
        const next = !getUserWelcomeConsent(key);
        setUserWelcomeConsent(key, next);
        renderApp();
        toast(next ? "✅ Welcome Message सहमति सक्रिय की गई।" : "सहमति बंद कर दी गई।");
        break;
      }
      case "welcome-send-wa": {
        const d = ui.modal?.data;
        if (!d) break;
        if (!d.consent) {
          d.consentError = true;
          d.errorMsg = "कृपया पहले ऊपर दिए गए Consent Checkbox पर टिक करके सहमति दें।";
          renderModal();
          break;
        }
        const msg = buildWelcomeMessage(getWelcomeSettings(getDb().settings).welcomeTemplate, { name: d.name || "", appUrl: getOfficialShareUrl(getDb()) });
        const waUrl = buildWhatsAppWelcomeUrl(d.mobile, msg);
        if (!waUrl) {
          d.status = "failed";
          d.errorMsg = "वैध 10-अंकीय WhatsApp नंबर नहीं मिला। कृपया संदेश कॉपी करके या SMS से भेजें।";
          recordWelcomeEvent({ userId: d.userId, name: d.name, mobile: d.mobile, channel: "whatsapp", status: "failed", consent: true, note: "Invalid mobile" });
          renderModal();
          break;
        }
        try {
          const w = window.open(waUrl, "_blank", "noopener,noreferrer");
          if (!w) {
            d.status = "failed";
            d.errorMsg = "ब्राउज़र ने Popup ब्लॉक किया। कृपया नीचे 'संदेश कॉपी करें' दबाएँ या Popup Allow करके पुनः प्रयास करें।";
            recordWelcomeEvent({ userId: d.userId, name: d.name, mobile: d.mobile, channel: "whatsapp", status: "failed", consent: true, note: "Popup blocked" });
          } else {
            d.status = "whatsapp_opened";
            d.errorMsg = "";
            recordWelcomeEvent({ userId: d.userId, name: d.name, mobile: d.mobile, channel: "whatsapp", status: "whatsapp_opened", consent: true, note: "Official wa.me opened" });
            toast("📲 WhatsApp खोला गया! कृपया Send बटन दबाकर संदेश भेजें।");
          }
        } catch (err) {
          d.status = "failed";
          d.errorMsg = "WhatsApp खोलने में त्रुटि आई। कृपया 'संदेश कॉपी करें' या SMS Fallback चुनें।";
          recordWelcomeEvent({ userId: d.userId, name: d.name, mobile: d.mobile, channel: "whatsapp", status: "failed", consent: true, note: String(err?.message || err) });
        }
        renderModal();
        break;
      }
      case "welcome-send-sms": {
        const d = ui.modal?.data;
        if (!d) break;
        if (!d.consent) {
          d.consentError = true;
          d.errorMsg = "कृपया पहले ऊपर दिए गए Consent Checkbox पर टिक करके सहमति दें।";
          renderModal();
          break;
        }
        const msg = buildWelcomeMessage(getWelcomeSettings(getDb().settings).welcomeTemplate, { name: d.name || "", appUrl: getOfficialShareUrl(getDb()) });
        const smsUrl = buildSmsWelcomeUrl(d.mobile, msg);
        if (!smsUrl) {
          d.status = "failed";
          d.errorMsg = "वैध 10-अंकीय मोबाइल नंबर उपलब्ध नहीं है।";
          recordWelcomeEvent({ userId: d.userId, name: d.name, mobile: d.mobile, channel: "sms", status: "failed", consent: true, note: "Invalid mobile" });
          renderModal();
          break;
        }
        try {
          window.location.href = smsUrl;
          d.status = "sms_opened";
          d.errorMsg = "";
          recordWelcomeEvent({ userId: d.userId, name: d.name, mobile: d.mobile, channel: "sms", status: "sms_opened", consent: true, note: "Device sms: link opened" });
          toast("💬 SMS ऐप खोला गया! कृपया अपने डिवाइस से Send करें।");
        } catch (_) {
          d.status = "failed";
          d.errorMsg = "SMS ऐप नहीं खुल सका। कृपया 'संदेश कॉपी करें' बटन इस्तेमाल करें।";
          recordWelcomeEvent({ userId: d.userId, name: d.name, mobile: d.mobile, channel: "sms", status: "failed", consent: true, note: "sms: launch failed" });
        }
        renderModal();
        break;
      }
      case "welcome-copy-msg": {
        const d = ui.modal?.data;
        if (!d) break;
        const msg = buildWelcomeMessage(getWelcomeSettings(getDb().settings).welcomeTemplate, { name: d.name || "", appUrl: getOfficialShareUrl(getDb()) });
        const ok = await copyTextReliable(msg);
        if (ok) {
          d.status = "copied";
          d.errorMsg = "";
          recordWelcomeEvent({ userId: d.userId, name: d.name, mobile: d.mobile, channel: "copy", status: "copied", consent: d.consent, note: "Clipboard copy fallback" });
          toast("📋 Welcome Message सफलतापूर्वक कॉपी हुआ!");
        } else {
          d.status = "failed";
          d.errorMsg = "क्लिपबोर्ड कॉपी विफल रहा। कृपया टेक्स्ट को चुनकर मैनुअल कॉपी करें।";
          recordWelcomeEvent({ userId: d.userId, name: d.name, mobile: d.mobile, channel: "copy", status: "failed", consent: d.consent, note: "Clipboard failed" });
        }
        renderModal();
        break;
      }
      case "welcome-skip": {
        const d = ui.modal?.data;
        if (d && d.status === "in_app_shown" && !d.fromProfile && !d.consent) {
          recordWelcomeEvent({ userId: d.userId, name: d.name, mobile: d.mobile, channel: "in_app", status: "skipped", consent: false, note: "User closed modal without consent" });
        }
        closeModal();
        renderApp();
        break;
      }
      case "adm-welcome-reset-tpl": {
        const ta = document.getElementById("adm-welcome-tpl");
        const prev = document.getElementById("adm-welcome-preview");
        if (ta) ta.value = DEFAULT_WELCOME_TEMPLATE;
        if (prev) prev.textContent = buildWelcomeMessage(DEFAULT_WELCOME_TEMPLATE, { name: "पंडित राजेश शर्मा" });
        toast("↩️ डिफ़ॉल्ट Welcome Message टेक्स्ट वापस आ गया — सेव करना न भूलें।");
        break;
      }
      case "adm-welcome-retry": {
        const mob = cleanMobile(btn.dataset.mobile || "");
        const nm = String(btn.dataset.name || "").trim();
        if (!isValidMobile(mob)) {
          toast("⛔ वैध 10-अंकीय मोबाइल नंबर उपलब्ध नहीं है।");
          break;
        }
        openWelcomeModalForUser({ id: "", name: nm, mobile: mob }, { fromProfile: true, force: true });
        toast("↻ Retry के लिए Welcome Message खोला गया।");
        break;
      }
      case "fill-demo": {
        const m = btn.dataset.mobile;
        const info = await lookupMobile(m);
        navigate("pin", { mobile: m, userName: info.user?.name || "", lockedUntil: info.user?.lockedUntil || 0 });
        setTimeout(() => {
          const inp = document.getElementById("pin-input");
          if (inp) inp.value = btn.dataset.pin || "";
        }, 60);
        break;
      }
      case "fill-admin-demo": {
        const mEl = document.getElementById("adm-mobile");
        const pEl = document.getElementById("adm-pin");
        if (mEl) mEl.value = btn.dataset.mobile || "";
        if (pEl) pEl.value = btn.dataset.pin || "";
        break;
      }
      case "toggle-pwd": {
        const inp = document.getElementById(btn.dataset.target || "");
        if (inp) {
          const show = inp.type === "password";
          inp.type = show ? "text" : "password";
          btn.textContent = show ? "🙈" : "👁️";
          btn.setAttribute("aria-label", show ? "PIN/पासवर्ड छिपाएँ" : "PIN/पासवर्ड दिखाएँ");
        }
        break;
      }
      case "admin-full-signout":
        ui.navHistory = [];
        ui.adminHistory = [];
        clearAdminTrustedDevice();
        ui.adminPinState = { loaded: false, loading: false, pinExists: false, pinObj: null, pinAttempts: 0, lockedUntil: 0, resetMode: false, unlocked: false, error: "" };
        logout({ stayOnAdmin: true });
        toast("Admin Google खाते से पूर्ण साइन-आउट हो गया। अब दोबारा Google सत्यापन आवश्यक होगा।");
        break;
      case "logout":
        if (isCloudMode() && getSession().view === "admin" && canAccessAdmin(currentUser()) && readAdminTrustedDevice()) {
          // Trusted Device: Lock Admin Panel back to Single 4-Digit PIN (NO forced Google re-verification!)
          ui.adminDrawerOpen = false;
          ui.adminHistory = [];
          lockAdminTrustedDevice();
          ui.adminPinState.unlocked = false;
          ui.adminPinState.resetMode = false;
          ui.adminPinState.error = "";
          navigate("adminlogin", {}, "user");
          toast("🔒 Admin Panel लॉक हुआ। इस Trusted Device पर दोबारा केवल 4-Digit PIN से लॉगिन करें।");
          break;
        }
        ui.navHistory = [];
        ui.adminHistory = [];
        clearAdminTrustedDevice();
        ui.adminPinState = { loaded: false, loading: false, pinExists: false, pinObj: null, pinAttempts: 0, lockedUntil: 0, resetMode: false, unlocked: false, error: "" };
        logout();
        toast("आप सफलतापूर्वक लॉगआउट हो गए।");
        break;
      case "slide-prev": {
        const len = Math.max(1, db.banners.filter((b) => b.placement === "carousel" && b.active).length);
        ui.slideIdx = (ui.slideIdx - 1 + len) % len;
        renderApp();
        break;
      }
      case "slide-next": {
        const len = Math.max(1, db.banners.filter((b) => b.placement === "carousel" && b.active).length);
        ui.slideIdx = (ui.slideIdx + 1) % len;
        renderApp();
        break;
      }
      case "slide-go":
        ui.slideIdx = Number(btn.dataset.idx) || 0;
        renderApp();
        break;
      case "open-banner": {
        const b = db.banners.find((x) => x.id === btn.dataset.id);
        if (b) openModal({ type: "banner", data: b });
        break;
      }
      case "join-membership":
        applyMembership();
        toast(db.settings.membershipAutoApprove ? "🎉 बधाई! आपकी निःशुल्क सदस्यता सक्रिय हो गई!" : "आपका सदस्यता आवेदन जमा हुआ।");
        break;
      case "mark-all-read":
        markAllNotifsRead();
        toast("सभी सूचनाएँ पढ़ी हुई चिह्नित की गईं।");
        break;
      case "play-video":
        ui.playingVideoId = btn.dataset.id;
        renderApp();
        break;
      case "stop-video":
        ui.playingVideoId = "";
        renderApp();
        break;
      case "like-post":
        toggleLike(btn.dataset.id);
        break;
      case "open-post":
        subscribePostComments(btn.dataset.id);
        navigate("post", { postId: btn.dataset.id });
        break;
      case "reply-comment":
        subscribePostComments(btn.dataset.post);
        navigate("post", { postId: btn.dataset.post, replyTo: btn.dataset.cid });
        break;
      case "cancel-reply":
        navigate("post", { postId: getSession().params.postId });
        break;
      case "report-post":
        reportPost(btn.dataset.id);
        toast("पोस्ट समीक्षा के लिए एडमिन मॉडरेशन क्यू में भेजी गई।");
        break;
      case "delete-post":
        if (confirm("क्या आप यह पोस्ट हमेशा के लिए हटाना चाहते हैं?")) {
          deletePost(btn.dataset.id);
          toast("पोस्ट हटाई गई।");
        }
        break;
      case "share-post": {
        const p = db.posts.find((x) => x.id === btn.dataset.id);
        if (p) {
          const base = (window.location?.origin && window.location.origin !== "null" && !/^https?:\/\/(localhost|127\.0\.0\.1)/i.test(window.location.origin))
            ? `${window.location.origin}${window.location.pathname}`
            : getOfficialShareUrl(db);
          const shareUrl = `${base}#post?id=${encodeURIComponent(p.id)}`;
          const siteName = db.settings.appName || "ब्राह्मण एकता";
          const text = `🚩 ${p.title}\n${String(p.body || "").slice(0, 160)}\n\nसंगठन अनेक, लक्ष्य एक! एकता ही हमारा बल!\n🏛️ Powered by OMM SHREE VEDIC PARIWAR FOUNDATION\n\n👉 आज ही निःशुल्क जुड़ें:\n${shareUrl}\n\n#BrahminEkta #ब्राह्मणएकता #एकताहीहमाराबल`;
          if (navigator.share) {
            try {
              await navigator.share({ title: `${p.title} — ${siteName}`, text, url: shareUrl });
              toast("पोस्ट शेयर किया गया!");
              break;
            } catch (err) {
              if (err?.name === "AbortError") break;
            }
          }
          const ok = await copyTextReliable(text);
          toast(ok ? "✅ पोस्ट लिंक व संदेश कॉपी हो गया!" : "शेयर लिंक कॉपी नहीं हो सका — कृपया पुनः प्रयास करें।");
        }
        break;
      }
      case "share-app":
        openModal({ type: "share" });
        break;
      case "native-share-app": {
        const shareUrl = getOfficialShareUrl(db);
        const title = `${db.settings.appName || "ब्राह्मण एकता"} (${db.settings.appNameEn || "BRAHMIN EKTA"})`;
        const text = buildFullShareMessage(db, shareUrl);
        if (navigator.share) {
          try {
            await navigator.share({ title, text, url: shareUrl });
            toast("शेयर सफल!");
            break;
          } catch (err) {
            if (err?.name === "AbortError") break;
          }
        }
        const ok = await copyTextReliable(text);
        toast(ok ? "✅ पूरा शेयर मैसेज व लिंक कॉपी हो गया!" : "कृपया ऊपर दिए गए लिंक को कॉपी करें।");
        break;
      }
      case "dl-poster": {
        const c = document.getElementById("canvas-share-poster");
        if (c) downloadCanvasPng(c, "Brahmin-Ekta-Share-Poster.png");
        toast("पोस्टर डाउनलोड हुआ!");
        break;
      }
      case "copy-share-link": {
        const url = getOfficialShareUrl(db);
        const ok = await copyTextReliable(buildFullShareMessage(db, url));
        toast(ok ? "✅ पूरा शेयर मैसेज और चालू लिंक कॉपी हो गया!" : "लिंक कॉपी नहीं हो सका — कृपया लिंक मैन्युअल कॉपी करें।");
        break;
      }
      case "share-appointment": {
        const code = String(btn.dataset.code || "").trim();
        const u = currentUser();
        const appt = getAppointmentLetterForUser(u?.id);
        const shareUrl = `${getOfficialShareUrl(db)}#verify?code=${encodeURIComponent(code || appt?.letterNo || "")}`;
        const text = `📜 BRAHMIN EKTA — आधिकारिक नियुक्ति पत्र\nनाम: ${u?.name || ""}\nपद: ${appt?.designation || ""}\nसंदर्भ संख्या: ${code || appt?.letterNo || ""}\n\nQR सत्यापन लिंक:\n${shareUrl}\n\n🏛️ Powered by OMM SHREE VEDIC PARIWAR FOUNDATION`;
        if (navigator.share) {
          try { await navigator.share({ title: "BRAHMIN EKTA नियुक्ति पत्र", text, url: shareUrl }); toast("नियुक्ति पत्र शेयर किया गया!"); break; } catch (err) { if (err?.name === "AbortError") break; }
        }
        const ok = await copyTextReliable(text);
        toast(ok ? "✅ नियुक्ति पत्र विवरण व सत्यापन लिंक कॉपी हुआ!" : "कॉपी नहीं हो सका।");
        break;
      }
      case "share-member-card": {
        const u = currentUser();
        if (!u) break;
        const code = u.memberNo || displayMemberCode(u);
        const shareUrl = getOfficialShareUrl();
        const text = `🚩 ब्राह्मण एकता (BRAHMIN EKTA)\n\nमेरा डिजिटल सदस्यता कार्ड:\nनाम: ${u.name || "सदस्य"}\nID: ${code}\nगोत्र: ${u.gotra || "—"}\n\nसंगठन अनेक, लक्ष्य एक! • एकता ही हमारा बल!\n🔗 ${shareUrl}`;
        if (navigator.share) {
          try { await navigator.share({ title: "BRAHMIN EKTA Membership Card", text, url: shareUrl }); toast("सदस्यता कार्ड शेयर किया गया!"); break; } catch (err) { if (err?.name === "AbortError") break; }
        }
        const ok = await copyTextReliable(text);
        toast(ok ? "✅ सदस्यता कार्ड विवरण कॉपी हुआ!" : "कॉपी नहीं हो सका।");
        break;
      }
      case "dl-card-png": {
        const k = btn.dataset.kind;
        const map = {
          member: ["canvas-member-card", "Brahmin-Ekta-Member-ID.png"],
          "profile-member": ["canvas-profile-member-card", "Brahmin-Ekta-Member-ID.png"],
          officer: ["canvas-officer-card", "Brahmin-Ekta-Officer-ID.png"],
          "profile-officer": ["canvas-profile-officer-card", "Brahmin-Ekta-Officer-ID.png"],
          "id-officer": ["canvas-id-officer-card", "Brahmin-Ekta-Officer-ID.png"],
          appointment: ["canvas-appt-letter", "Brahmin-Ekta-Appointment-Letter.png"],
          "profile-appt": ["canvas-profile-appt-letter", "Brahmin-Ekta-Appointment-Letter.png"],
          "id-appt": ["canvas-id-appt-letter", "Brahmin-Ekta-Appointment-Letter.png"],
        };
        const [cid, fname] = map[k] || [];
        const c = cid ? document.getElementById(cid) : null;
        if (c) { downloadCanvasPng(c, fname); toast(`${fname} डाउनलोड शुरू हुआ!`); }
        break;
      }
      case "dl-card-pdf": {
        const k = btn.dataset.kind;
        const map = {
          member: ["canvas-member-card", "Brahmin-Ekta-Member-ID.pdf", true],
          "profile-member": ["canvas-profile-member-card", "Brahmin-Ekta-Member-ID.pdf", true],
          officer: ["canvas-officer-card", "Brahmin-Ekta-Officer-ID.pdf", true],
          "profile-officer": ["canvas-profile-officer-card", "Brahmin-Ekta-Officer-ID.pdf", true],
          "id-officer": ["canvas-id-officer-card", "Brahmin-Ekta-Officer-ID.pdf", true],
          appointment: ["canvas-appt-letter", "Brahmin-Ekta-Appointment-Letter.pdf", false],
          "profile-appt": ["canvas-profile-appt-letter", "Brahmin-Ekta-Appointment-Letter.pdf", false],
          "id-appt": ["canvas-id-appt-letter", "Brahmin-Ekta-Appointment-Letter.pdf", false],
        };
        const [cid, fname, land] = map[k] || [];
        const c = document.getElementById(cid);
        if (c) { downloadCanvasPdf(c, fname, land); toast(`${fname} PDF डाउनलोड हुआ!`); }
        break;
      }
      case "confirm-leader-app": {
        if (!ui.leaderDraft) break;
        const app = submitLeaderApp(ui.leaderDraft);
        ui.leaderDraft = null;
        navigate("lsuccess", { app });
        toast("🎉 पदाधिकारी आवेदन जमा हुआ!");
        break;
      }
      case "reset-demo":
        if (confirm("क्या आप लोकल डेमो डेटाबेस को प्रारंभिक स्थिति में रीसेट करना चाहते हैं?")) {
          await resetDemoDatabase();
          toast("लोकल डेटाबेस रीसेट हो गया।");
        }
        break;
      // ---- ADMIN ACTIONS ----
      case "adm-mem":
        adminUpdateMembership(btn.dataset.id, btn.dataset.status);
        toast("उपयोगकर्ता स्थिति अपडेट हुई।");
        break;
      case "adm-ltab":
        setAdminMod("leaders", { tab: btn.dataset.tab });
        break;
      case "adm-lapp": {
        const note = btn.dataset.status === "info" ? (prompt("आवेदक से क्या जानकारी माँगनी है?") || "कृपया अतिरिक्त विवरण साझा करें।") : "";
        adminUpdateLeaderApp(btn.dataset.id, btn.dataset.status, note);
        toast("पदाधिकारी आवेदन अपडेट हुआ।");
        break;
      }
      case "adm-edit-desig":
        setAdminMod("designations", { editDesigId: btn.dataset.id });
        break;
      case "adm-toggle-desig": {
        const x = db.designations.find((z) => z.id === btn.dataset.id);
        if (x) updateDesignation(x.id, { active: !x.active });
        break;
      }
      case "adm-del-desig":
        mutate((d) => { d.designations = d.designations.filter((z) => z.id !== btn.dataset.id); }, "पदनाम हटाया", btn.dataset.id);
        deleteCloudDoc("designations", btn.dataset.id);
        toast("पदनाम हटाया गया।");
        break;
      case "adm-del-loc": {
        const removed = db.customLocations?.[Number(btn.dataset.idx)];
        mutate((d) => { d.customLocations.splice(Number(btn.dataset.idx), 1); }, "कस्टम क्षेत्र हटाया");
        if (removed) {
          const id = `${removed.state}_${removed.district}_${removed.block || "all"}`.replace(/\W+/g, "_").toLowerCase();
          deleteCloudDoc("customLocations", id);
        }
        toast("कस्टम क्षेत्र हटाया गया।");
        break;
      }
      case "adm-edit-banner":
        setAdminMod("banners", { editBannerId: btn.dataset.id });
        break;
      case "adm-toggle-banner": {
        const b = db.banners.find((x) => x.id === btn.dataset.id);
        if (b) updateBanner(b.id, { active: !b.active });
        break;
      }
      case "adm-del-banner":
        mutate((d) => { d.banners = d.banners.filter((x) => x.id !== btn.dataset.id); }, "बैनर हटाया", btn.dataset.id);
        deleteCloudDoc("banners", btn.dataset.id);
        toast("बैनर हटाया गया।");
        break;
      case "adm-pin-post": {
        const p = db.posts.find((x) => x.id === btn.dataset.id);
        if (p) updatePostFields(p.id, { pinned: !p.pinned });
        break;
      }
      case "adm-toggle-post": {
        const p = db.posts.find((x) => x.id === btn.dataset.id);
        if (p) updatePostFields(p.id, { status: p.status === "published" ? "hidden" : "published" });
        break;
      }
      case "adm-toggle-cmt":
        updateCommentStatus(btn.dataset.pid, btn.dataset.cid, "toggle");
        break;
      case "adm-rm-cmt":
        updateCommentStatus(btn.dataset.pid, btn.dataset.cid, "remove");
        break;
      case "adm-del-notif":
        deleteNotification(btn.dataset.id);
        toast("सूचना हटाई गई।");
        break;
      case "adm-toggle-setting": {
        const key = btn.dataset.key;
        mutate((d) => { d.settings[key] = !d.settings[key]; }, `सेटिंग ${key} बदली`);
        syncPublicSettings();
        toast("सेटिंग अपडेट हुई।");
        break;
      }
      case "adm-role-perm": {
        const role = btn.dataset.role;
        const modid = btn.dataset.modid;
        mutate((d) => {
          d.rolePerms[role] = d.rolePerms[role] || [];
          const idx = d.rolePerms[role].indexOf(modid);
          if (idx >= 0) d.rolePerms[role].splice(idx, 1);
          else d.rolePerms[role].push(modid);
        }, `RBAC बदला: ${role} → ${modid}`);
        syncCloudDoc("rolePerms", role, { mods: db.rolePerms[role] });
        break;
      }
      case "adm-migrate-cloud": {
        if (!confirm("क्या आप स्थानीय बैनर, पदनाम, पोस्ट, कमेंट्स व पब्लिक सेटिंग्स Firebase Spark Firestore में माइग्रेट करना चाहते हैं?")) break;
        btn.disabled = true;
        try {
          const count = await migrateLocalToCloud();
          toast(`✅ सफलतापूर्वक ${count} डॉक्यूमेंट्स Firestore में माइग्रेट हुए!`);
        } finally {
          btn.disabled = false;
        }
        break;
      }
      case "export-json":
        downloadText("brahmin-ekta-backup.json", exportFullBackupJson(), "application/json");
        toast("पूर्ण JSON बैकअप डाउनलोड हुआ!");
        break;
      case "export-csv":
        downloadText("brahmin-ekta-members.csv", exportUsersCsv(), "text/csv;charset=utf-8");
        toast("सदस्य सूची CSV डाउनलोड हुई!");
        break;
      // ---- v4.1.0 USER & ADMIN ACTIONS ----
      case "open-admin-access-link":
        openModal({ type: "admin-access-link" });
        break;
      case "copy-admin-access-link": {
        const url = btn.dataset.url || `${window.location.origin}${window.location.pathname}#admin`;
        const ok = await copyTextReliable(url);
        toast(ok ? "✅ अलग Admin Access Link कॉपी हो गया!" : "कॉपी नहीं हो सका — ऊपर से मैनुअल कॉपी करें।");
        break;
      }
      case "share-admin-access-link": {
        const url = btn.dataset.url || `${window.location.origin}${window.location.pathname}#admin`;
        const text = `🛡️ BRAHMIN EKTA Admin Console Access Link (PIN व सत्यापन आवश्यक):\n${url}`;
        if (navigator.share) {
          try { await navigator.share({ title: "BRAHMIN EKTA Admin Link", text, url }); toast("Admin Link शेयर किया गया!"); break; } catch (err) { if (err?.name === "AbortError") break; }
        }
        const ok = await copyTextReliable(text);
        toast(ok ? "✅ Admin Link व संदेश कॉपी हो गया!" : "कॉपी नहीं हो सका।");
        break;
      }
      case "open-listing": {
        const l = (db.listings || []).find((x) => x.id === btn.dataset.id);
        if (l) {
          subscribeListingComments(l.id);
          openModal({ type: "listing", data: l });
        }
        break;
      }
      case "del-listing-cmt": {
        if (confirm("क्या आप यह कमेंट हटाना चाहते हैं?")) {
          deleteListingComment(btn.dataset.lid, btn.dataset.cid);
          if (ui.modal?.type === "listing" && ui.modal.data?.id === btn.dataset.lid) {
            ui.modal.data = getDb().listings.find((x) => x.id === btn.dataset.lid) || ui.modal.data;
            renderModal();
          }
          toast("कमेंट हटाया गया।");
        }
        break;
      }
      case "open-gallery-img": {
        const g = (db.gallery || []).find((x) => x.id === btn.dataset.id);
        if (g) openModal({ type: "gallery", data: g });
        break;
      }
      case "filter-gallery":
        navigate("gallery", { album: btn.dataset.album || "" });
        break;
      case "adm-move": {
        const coll = btn.dataset.coll;
        const dir = Number(btn.dataset.dir) || -1;
        const orderKey = coll === "designations" ? "rank" : "order";
        let neighborId = "";
        if (coll === "listings") {
          const cards = [...(btn.closest(".be-stack")?.querySelectorAll("[data-adm-listing-id]") || [])];
          const curIdx = cards.findIndex((el) => el.dataset.admListingId === btn.dataset.id);
          const adjIdx = curIdx + dir;
          if (curIdx >= 0 && adjIdx >= 0 && adjIdx < cards.length) {
            neighborId = cards[adjIdx].dataset.admListingId || "";
          }
        }
        moveItemOrder(coll, btn.dataset.id, dir, orderKey, neighborId);
        toast("क्रम अपडेट हुआ!");
        break;
      }
      case "adm-view-user": {
        const usr = db.users.find((x) => x.id === btn.dataset.id);
        if (usr) openModal({ type: "adm-user-view", data: usr });
        break;
      }
      case "adm-edit-user": {
        const usr = db.users.find((x) => x.id === btn.dataset.id);
        if (usr) openModal({ type: "adm-user-edit", data: usr });
        break;
      }
      case "adm-user-status":
        adminUpdateUser(btn.dataset.id, { status: btn.dataset.status });
        toast("उपयोगकर्ता स्थिति अपडेट हुई!");
        break;
      case "adm-preview-banner": {
        const b = db.banners.find((x) => x.id === btn.dataset.id);
        if (b) openModal({ type: "banner", data: b });
        break;
      }
      case "adm-edit-post":
        setAdminMod("posts", { editPostId: btn.dataset.id });
        break;
      case "adm-toggle-post-featured": {
        const p = db.posts.find((x) => x.id === btn.dataset.id);
        if (p) updatePostFields(p.id, { featured: !p.featured });
        toast("Featured स्थिति अपडेट हुई!");
        break;
      }
      case "adm-edit-listing":
        setAdminMod("listing", {
          mode: btn.dataset.mode || getSession().params?.mode || "all",
          sourceType: getSession().params?.sourceType || "org",
          editListingId: btn.dataset.id,
        });
        break;
      case "adm-toggle-listing": {
        const l = (db.listings || []).find((x) => x.id === btn.dataset.id);
        if (l) updateListing(l.id, { published: !l.published });
        toast("लिस्टिंग प्रकाशन स्थिति अपडेट हुई!");
        break;
      }
      case "adm-toggle-live-mode": {
        const l = (db.listings || []).find((x) => x.id === btn.dataset.id);
        if (l && l.listingType === "live") {
          const nextMode = l.videoMode === "recorded" ? "live" : "recorded";
          updateListing(l.id, { videoMode: nextMode });
          toast(nextMode === "live" ? "🔴 वीडियो अब LIVE मोड में है!" : "🎬 वीडियो अब RECORDED मोड में है (रिकॉर्डिंग सुरक्षित)!");
        }
        break;
      }
      case "adm-status-listing":
        updateListing(btn.dataset.id, { status: btn.dataset.status });
        toast(`लिस्टिंग → ${btn.dataset.status}`);
        break;
      case "adm-del-listing":
        deleteListing(btn.dataset.id);
        toast("लिस्टिंग हटाई गई।");
        break;
      case "adm-refresh-data": {
        btn.disabled = true;
        const origTxt = btn.innerHTML;
        btn.innerHTML = "⏳ अपडेट हो रहा है...";
        const res = await refreshDataFromSource();
        btn.disabled = false;
        btn.innerHTML = origTxt;
        if (res.ok) {
          toast(res.message, 4200);
        } else {
          toast(`⚠️ ${res.error || "डेटा रीफ़्रेश नहीं हो सका।"}`, 4500);
        }
        renderApp();
        break;
      }
      case "print-doc": {
        const c = document.getElementById(btn.dataset.cid || "canvas-appt-letter");
        if (c) printCanvasDoc(c, btn.dataset.title || "BRAHMIN EKTA Document");
        break;
      }
      case "dl-modal-appt-pdf": {
        const c = document.getElementById("modal-appt-canvas");
        if (c) {
          downloadCanvasPdf(c, `Brahmin-Ekta-${btn.dataset.code || "Appointment-Letter"}.pdf`, false);
          toast("✅ नियुक्ति पत्र PDF डाउनलोड शुरू हुआ!");
        }
        break;
      }
      case "adm-edit-appt":
        setAdminMod("appointments", { editApptId: btn.dataset.id });
        break;
      case "adm-issue-appt":
        adminIssueAppointmentLetter(btn.dataset.id);
        toast("✅ नियुक्ति पत्र जारी किया गया व User Profile में उपलब्ध!");
        break;
      case "adm-revoke-appt": {
        const reason = window.prompt("नियुक्ति पत्र निरस्त करने का कारण लिखें (वैकल्पिक):", "प्रशासक द्वारा निरस्त");
        if (reason === null) break;
        adminRevokeAppointmentLetter(btn.dataset.id, reason);
        toast("⛔ नियुक्ति पत्र निरस्त किया गया।");
        break;
      }
      case "adm-del-appt":
        adminDeleteAppointmentLetter(btn.dataset.id);
        toast("नियुक्ति पत्र हटाया गया।");
        break;
      case "adm-ula-filter":
        setAdminMod("userlistingapproval", {
          tab: btn.dataset.tab || "pending",
          kind: btn.dataset.kind || "all",
          q: btn.dataset.q || "",
          page: btn.dataset.page || "1",
        });
        break;
      case "adm-ula-edit":
        setAdminMod("userlistingapproval", {
          tab: btn.dataset.tab || getSession().params?.tab || "pending",
          kind: getSession().params?.kind || "all",
          q: getSession().params?.q || "",
          page: getSession().params?.page || "1",
          editListingId: btn.dataset.id,
        });
        break;
      case "adm-ula-approve":
        updateListing(btn.dataset.id, { status: "approved", published: true, active: true });
        toast("✅ यूज़र लिस्टिंग स्वीकृत व User Listing पेज पर प्रकाशित!");
        setAdminMod("userlistingapproval", { tab: btn.dataset.tab || getSession().params?.tab || "pending", kind: getSession().params?.kind || "all", q: getSession().params?.q || "", page: getSession().params?.page || "1" });
        break;
      case "adm-ula-reject":
        updateListing(btn.dataset.id, { status: "rejected", published: false });
        toast("⛔ यूज़र लिस्टिंग अस्वीकृत की गई (सार्वजनिक से छिपी रहेगी)।");
        setAdminMod("userlistingapproval", { tab: btn.dataset.tab || getSession().params?.tab || "pending", kind: getSession().params?.kind || "all", q: getSession().params?.q || "", page: getSession().params?.page || "1" });
        break;
      case "adm-mm-edit": {
        const uObj = (getDb().users || []).find((x) => x.id === btn.dataset.id);
        if (uObj) openModal({ type: "adm-user-edit", data: uObj });
        break;
      }
      case "adm-mm-letter": {
        closeModal();
        const existing = (getDb().appointmentLetters || []).find((x) => x.userId === btn.dataset.id);
        if (existing) setAdminMod("appointments", { editApptId: existing.id });
        else setAdminMod("appointments", { preselectUserId: btn.dataset.id });
        break;
      }
      case "adm-mm-page":
        setAdminMod("membershipmgmt", { ...(getSession().params || {}), page: btn.dataset.page || "1" });
        break;
      case "adm-preview-appt": {
        const al = (getDb().appointmentLetters || []).find((x) => x.id === btn.dataset.id);
        if (!al) break;
        const uObj = (getDb().users || []).find((x) => x.id === al.userId) || { name: al.userName, memberNo: al.memberNo, location: {} };
        openModal({ type: "adm-appt-preview", data: { letter: al, user: uObj } });
        setTimeout(async () => {
          const cv = document.getElementById("modal-appt-canvas");
          if (cv) {
            const verifyBase = getDb().settings?.appDownloadUrl || window.location.origin;
            await renderAppointmentLetterCanvas(cv, uObj, al, verifyBase);
          }
        }, 30);
        break;
      }
      case "adm-edit-cat":
        setAdminMod("categories", { editCatId: btn.dataset.id });
        break;
      case "adm-toggle-cat": {
        const c = (db.categories || []).find((x) => x.id === btn.dataset.id);
        if (c) updateCategory(c.id, { active: !c.active });
        break;
      }
      case "adm-del-cat":
        deleteCategory(btn.dataset.id);
        toast("श्रेणी हटाई गई।");
        break;
      case "adm-edit-ann":
        setAdminMod("content", { editAnnId: btn.dataset.id });
        break;
      case "adm-toggle-ann": {
        const a = (db.announcements || []).find((x) => x.id === btn.dataset.id);
        if (a) updateAnnouncement(a.id, { active: !a.active });
        break;
      }
      case "adm-del-ann":
        deleteAnnouncement(btn.dataset.id);
        toast("घोषणा हटाई गई।");
        break;
      case "adm-edit-gal":
        setAdminMod("gallery", { editGalId: btn.dataset.id });
        break;
      case "adm-toggle-gal": {
        const g = (db.gallery || []).find((x) => x.id === btn.dataset.id);
        if (g) updateGalleryItem(g.id, { active: !g.active });
        break;
      }
      case "adm-toggle-gallery-module": {
        const next = setGalleryEnabled(!getDb().settings?.galleryEnabled);
        toast(next ? "✅ Gallery Module ON किया गया (User Panel में सक्रिय)।" : "✅ Gallery Module OFF किया गया (User Panel में छिपा, डेटा सुरक्षित)।");
        break;
      }
      case "adm-del-gal":
        deleteGalleryItem(btn.dataset.id);
        toast("गैलरी फ़ोटो हटाया गया।");
        break;
      case "adm-edit-com":
        setAdminMod("org", { editComId: btn.dataset.id });
        break;
      case "adm-toggle-com": {
        const c = (db.committees || []).find((x) => x.id === btn.dataset.id);
        if (c) updateCommittee(c.id, { active: !c.active });
        break;
      }
      case "adm-del-com":
        deleteCommittee(btn.dataset.id);
        toast("समिति हटाई गई।");
        break;
      case "adm-rm-com-member": {
        const c = (db.committees || []).find((x) => x.id === btn.dataset.cid);
        if (c) {
          const members = [...(c.members || [])];
          members.splice(Number(btn.dataset.idx), 1);
          updateCommittee(c.id, { members });
          toast("समिति सदस्य हटाया गया।");
        }
        break;
      }
      case "adm-toggle-hsec": {
        const sec = (db.homeSections || []).find((s) => s.id === btn.dataset.id);
        if (sec) updateHomeSection(sec.id, { enabled: !sec.enabled });
        toast("होम सेक्शन स्थिति अपडेट हुई!");
        break;
      }
      case "adm-toggle-menu": {
        const m = (db.menuItems || []).find((x) => x.id === btn.dataset.id);
        if (m) updateMenuItem(m.id, { enabled: !m.enabled });
        toast("मेनू आइटम स्थिति अपडेट हुई!");
        break;
      }
      case "google-signin": {
        const res = await fbSignInWithGoogle();
        if (res?.profile) {
          let pendingWa = "";
          try { pendingWa = cleanMobile(sessionStorage.getItem("be_pending_wa_v1") || ""); sessionStorage.removeItem("be_pending_wa_v1"); } catch (_) {}
          const isNewUser = Date.now() - Number(res.profile.createdAt || 0) < 30000;
          setCloudSessionUser(res.profile, "user");
          navigate("home", {}, "user");
          toast(pendingWa ? `🙏 स्वागत है, ${res.profile.name}! WhatsApp (+91 ${pendingWa}) सत्यापित खाते के लिए याद रखा गया।` : `🙏 स्वागत है, ${res.profile.name}!`);
          if (isNewUser) {
            openWelcomeModalForUser({ ...res.profile, mobile: res.profile.mobile || pendingWa }, { channel: "in_app" });
          }
        }
        break;
      }
      case "google-admin-signin": {
        const res = await fbSignInWithGoogle();
        if (!res?.emailVerified) throw new Error("⛔ Admin लॉगिन के लिए Verified Google ईमेल अनिवार्य है।");
        if (!canAccessAdmin(res.profile)) throw new Error(`⛔ केवल अधिकृत Admin नंबर (${APP_CONFIG.ADMIN_FIXED_MOBILE_DISPLAY}) एवं Verified Admin खाते को ही अनुमति है।`);
        setCloudSessionUser(res.profile, "admin");
        saveAdminTrustedDevice(res.profile, { unlocked: false });
        ui.adminPinState.unlocked = false;
        ui.adminPinState.resetMode = false;
        ui.adminPinState.loaded = false;
        ui.adminPinState.error = "";
        await loadCloudAdminPinState({ triggerStartRender: true });
        toast(ui.adminPinState.pinExists ? "🛡️ पहचान सत्यापित! अब अपना 4-अंकीय Admin PIN दर्ज करें।" : "✅ पहचान सत्यापित! कृपया पहली बार अपना नया 4-अंकीय Admin PIN स्वयं सेट करें।");
        break;
      }
      case "admin-retry-pin-load":
        ui.adminPinState.loaded = false;
        ui.adminPinState.error = "";
        await loadCloudAdminPinState({ triggerStartRender: true });
        break;
      case "admin-pin-reset": {
        const res = await fbSignInWithGoogle();
        if (!res?.emailVerified || !canAccessAdmin(res.profile)) {
          throw new Error("⛔ PIN रीसेट केवल अधिकृत Verified Admin Google खाते से ही संभव है।");
        }
        ui.adminPinState.resetMode = true;
        ui.adminPinState.unlocked = false;
        renderApp();
        toast("🔓 पहचान पुनः सत्यापित! अब अपना नया 4-अंकीय Admin PIN सेट करें।");
        break;
      }
      // ---- v4.1.2 USER & ADMIN COMPLETE UPDATE ACTIONS ----
      case "like-listing": {
        toggleListingLike(btn.dataset.id);
        if (ui.modal?.type === "listing" && ui.modal.data?.id === btn.dataset.id) {
          ui.modal.data = getDb().listings.find((x) => x.id === btn.dataset.id) || ui.modal.data;
          renderModal();
        }
        break;
      }
      case "share-listing": {
        const l = (db.listings || []).find((x) => x.id === btn.dataset.id);
        if (l) {
          const base = (window.location?.origin && window.location.origin !== "null" && !/^https?:\/\/(localhost|127\.0\.0\.1)/i.test(window.location.origin))
            ? `${window.location.origin}${window.location.pathname}`
            : getOfficialShareUrl(db);
          const shareUrl = `${base}#listing?id=${encodeURIComponent(l.id)}`;
          const siteName = db.settings.appName || "ब्राह्मण एकता";
          const text = `🚩 ${l.title}\n${String(l.description || "").slice(0, 160)}\n\nसंगठन अनेक, लक्ष्य एक! एकता ही हमारा बल!\n🏛️ Powered by OMM SHREE VEDIC PARIWAR FOUNDATION\n\n👉 आज ही निःशुल्क जुड़ें:\n${shareUrl}\n\n#BrahminEkta #ब्राह्मणएकता #एकताहीहमाराबल`;
          if (navigator.share) {
            try { await navigator.share({ title: l.title, text, url: shareUrl }); toast("लिस्टिंग शेयर की गई!"); break; } catch (err) { if (err?.name === "AbortError") break; }
          }
          const ok = await copyTextReliable(text);
          toast(ok ? "✅ लिस्टिंग लिंक व संदेश कॉपी हुआ!" : "कॉपी नहीं हो सका।");
        }
        break;
      }
      case "vote-poll":
        try {
          await castPollVote(btn.dataset.pid, btn.dataset.oid);
          toast("✅ आपका मत सुरक्षित रूप से सर्वर पर दर्ज हो गया!");
        } catch (err) {
          toast(`⚠️ ${err?.message || "वोट दर्ज नहीं हो सका। कृपया दोबारा प्रयास करें।"}`, 4500);
        }
        break;
      case "adm-design-tab":
        setAdminMod("design", { tab: btn.dataset.tab || "branding" });
        break;
      case "adm-design-edit-banner":
        setAdminMod("design", { tab: btn.dataset.tab || "banners", editBannerId: btn.dataset.id });
        break;
      case "adm-mo-toggle":
        try {
          await toggleMainOfficeAsync(btn.dataset.key || "published");
          toast("✅ Main Office Listing स्थिति सर्वर पर अपडेट हुई!");
        } catch (err) {
          toast(`⚠️ अपडेट विफल: ${err?.message || "कृपया दोबारा प्रयास करें।"}`, 4500);
        }
        break;
      case "adm-lst-mode":
        setAdminMod("listing", { mode: btn.dataset.mode || "text", sourceType: getSession().params?.sourceType || "org" });
        break;
      case "adm-lst-src":
        setAdminMod("listing", { mode: btn.dataset.mode || "text", sourceType: btn.dataset.src || "org", mq: getSession().params?.mq || "" });
        break;
      case "adm-lst-search-member": {
        const q = document.getElementById("lst-member-search")?.value || "";
        setAdminMod("listing", { mode: btn.dataset.mode || "text", sourceType: "behalf", mq: q });
        break;
      }
      case "adm-approve-listing":
        updateListing(btn.dataset.id, { status: "approved", published: true, active: true });
        toast("✅ लिस्टिंग Approve एवं Live Publish हो गई!");
        break;
      case "adm-quick-appoint":
        setAdminMod("officers", { preselectUserId: btn.dataset.id });
        toast("सदस्य चुना गया — पदनाम चुनकर 'पदाधिकारी नियुक्त करें' दबाएँ।");
        break;
      case "adm-off-search": {
        const q = document.getElementById("off-member-q")?.value || "";
        setAdminMod("officers", { q });
        break;
      }
      case "adm-edit-officer":
        setAdminMod("officers", { editOfficerId: btn.dataset.id });
        break;
      case "adm-officer-move":
        moveOfficerOrder(btn.dataset.id, Number(btn.dataset.dir) || -1);
        toast("✅ पदाधिकारी क्रम अपडेट हुआ और User Panel पर सेव हो गया!");
        break;
      case "adm-remove-officer":
        removeOfficer(btn.dataset.id);
        toast("पदाधिकारी पद हटाया गया (ID Card पुनः सदस्य)।");
        break;
      case "adm-poll-add-opt": {
        const listEl = document.getElementById("poll-options-list");
        if (!listEl) break;
        const rows = listEl.querySelectorAll("[data-opt-row]");
        const idx = rows.length;
        const div = document.createElement("div");
        div.className = "be-poll-opt-row";
        div.setAttribute("data-opt-row", "");
        div.innerHTML = `
          <input type="hidden" name="optId[]" value="" />
          <input type="hidden" name="optExistingPhoto[]" value="" />
          <span class="be-poll-opt-num">#${idx + 1}</span>
          <div class="be-poll-opt-thumb"><span>📷</span></div>
          <div class="be-poll-opt-fields">
            <input name="optName[]" value="" placeholder="उम्मीदवार / विकल्प का नाम *" required />
            <input class="be-poll-opt-file" name="optPhoto_${idx}" data-opt-file type="file" accept="image/jpeg,image/png,image/webp" title="उम्मीदवार फ़ोटो (JPG/PNG/WebP)" />
          </div>
          <button type="button" class="be-btn be-btn--danger be-btn--sm be-poll-rm-btn" data-act="adm-poll-rm-opt" title="उम्मीदवार हटाएँ">✕</button>
        `;
        listEl.appendChild(div);
        const cntEl = document.getElementById("poll-opt-count");
        if (cntEl) cntEl.textContent = String(listEl.querySelectorAll("[data-opt-row]").length);
        div.querySelector('input[name="optName[]"]')?.focus();
        break;
      }
      case "adm-poll-rm-opt": {
        const listEl = document.getElementById("poll-options-list");
        const row = btn.closest("[data-opt-row]");
        if (!listEl || !row) break;
        const rows = listEl.querySelectorAll("[data-opt-row]");
        if (rows.length <= 2) {
          toast("⚠️ कम से कम 2 उम्मीदवार आवश्यक हैं।");
          break;
        }
        row.remove();
        listEl.querySelectorAll("[data-opt-row]").forEach((r, i) => {
          const num = r.querySelector(".be-poll-opt-num");
          if (num) num.textContent = `#${i + 1}`;
        });
        const cntEl = document.getElementById("poll-opt-count");
        if (cntEl) cntEl.textContent = String(listEl.querySelectorAll("[data-opt-row]").length);
        break;
      }
      case "adm-edit-poll":
        setAdminMod("polls", { editPollId: btn.dataset.id });
        break;
      case "adm-poll-toggle":
        togglePollStatus(btn.dataset.id);
        toast("Poll स्थिति अपडेट हुई!");
        break;
      case "adm-poll-results":
        togglePollResults(btn.dataset.id);
        toast("Poll परिणाम दृश्यता बदली गई!");
        break;
      case "adm-poll-del":
        deletePoll(btn.dataset.id);
        toast("Election / Poll हटाया गया।");
        break;
    }
  } catch (err) {
    toast(err?.message || "त्रुटि आई, कृपया पुनः प्रयास करें।");
  }
});

// Live YouTube / Facebook Video Link Preview (User & Admin Listing Forms)
document.addEventListener("input", (e) => {
  if (e.target.id === "ul-video") {
    const box = document.getElementById("ul-video-preview");
    if (box) box.innerHTML = videoPreviewMarkup(e.target.value);
    if (ui.createDraft) ui.createDraft.videoUrl = e.target.value;
    return;
  }
  if (e.target.id === "adm-video-url") {
    const box = document.getElementById("adm-video-preview");
    if (box) box.innerHTML = videoPreviewMarkup(e.target.value);
    return;
  }
  if (e.target.id === "adm-live-url") {
    const box = document.getElementById("adm-live-preview");
    if (box) box.innerHTML = videoPreviewMarkup(e.target.value);
    return;
  }
  if (e.target.id === "adm-welcome-tpl") {
    const prev = document.getElementById("adm-welcome-preview");
    if (prev) prev.textContent = buildWelcomeMessage(e.target.value, { name: "पंडित राजेश शर्मा" });
    return;
  }
});

// ============================================================================
// CASCADING ALL INDIA LOCATION + LIVE IMAGE PREVIEW HANDLERS
// ============================================================================
document.addEventListener("change", (e) => {
  if (e.target.id === "welcome-consent-chk" && ui.modal?.type === "welcome" && ui.modal.data) {
    const checked = Boolean(e.target.checked);
    ui.modal.data.consent = checked;
    ui.modal.data.consentError = false;
    if (checked) ui.modal.data.errorMsg = "";
    const key = ui.modal.data.userId || cleanMobile(ui.modal.data.mobile || "");
    if (key) setUserWelcomeConsent(key, checked);
    renderModal();
    return;
  }
  // Live Profile Photo Preview + Validation (JPG/PNG/WebP, max 5 MB)
  if (e.target.id === "ep-photo") {
    const file = e.target.files?.[0];
    const statusEl = document.getElementById("ep-photo-status");
    const previewEl = document.getElementById("ep-photo-preview");
    if (!file) return;
    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowed.includes(String(file.type || "").toLowerCase()) && !/\.(jpe?g|png|webp)$/i.test(file.name || "")) {
      e.target.value = "";
      if (statusEl) { statusEl.style.display = "block"; statusEl.style.color = "#C82333"; statusEl.textContent = "⛔ केवल JPG, PNG या WebP फ़ोटो चुनें।"; }
      toast("⛔ केवल JPG, PNG या WebP फ़ोटो चुनें।");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      e.target.value = "";
      if (statusEl) { statusEl.style.display = "block"; statusEl.style.color = "#C82333"; statusEl.textContent = "⛔ फ़ोटो 5 MB से छोटी होनी चाहिए।"; }
      toast("⛔ फ़ोटो 5 MB से छोटी होनी चाहिए।");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (previewEl) previewEl.innerHTML = `<img src="${reader.result}" alt="Preview" />`;
      if (statusEl) { statusEl.style.display = "block"; statusEl.style.color = "#147A46"; statusEl.textContent = `✅ फ़ोटो तैयार (${formatBytes(file.size)}) — 'परिवर्तन सुरक्षित करें' दबाएँ।`; }
    };
    reader.readAsDataURL(file);
    return;
  }

  // Gotra Unknown checkbox toggle in Registration & Edit Profile forms (Point 2)
  if (e.target.id === "reg-gotra-unknown" || e.target.id === "ep-gotra-unknown") {
    const gInp = document.getElementById(e.target.id === "ep-gotra-unknown" ? "ep-gotra" : "reg-gotra");
    if (gInp) {
      if (e.target.checked) {
        gInp.dataset.prevGotra = gInp.value !== "ज्ञात नहीं" ? gInp.value : "";
        gInp.value = "ज्ञात नहीं";
        gInp.readOnly = true;
      } else {
        gInp.readOnly = false;
        gInp.value = gInp.dataset.prevGotra || "";
      }
    }
    return;
  }

  // Live Poll Candidate Thumbnail Preview
  if (e.target.matches("[data-opt-file]")) {
    const file = e.target.files?.[0];
    const row = e.target.closest("[data-opt-row]");
    const thumbEl = row?.querySelector(".be-poll-opt-thumb");
    if (!file || !thumbEl) return;
    if (file.size > 5 * 1024 * 1024) {
      e.target.value = "";
      toast("⛔ उम्मीदवार फ़ोटो 5 MB से छोटी होनी चाहिए।");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      thumbEl.innerHTML = `<img src="${reader.result}" alt="" />`;
    };
    reader.readAsDataURL(file);
    return;
  }

  // Generic Live Image Preview for Listing Add/Edit, Thumbnail, Main Office & User Create
  if (e.target.matches("input[type='file'][data-preview-target]")) {
    const file = e.target.files?.[0];
    const targetId = e.target.dataset.previewTarget;
    const slot = targetId ? document.getElementById(targetId) : null;
    if (!file || !slot) return;
    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowed.includes(String(file.type || "").toLowerCase()) && !/\.(jpe?g|png|webp)$/i.test(file.name || "")) {
      e.target.value = "";
      slot.innerHTML = `<small style="color:#C82333">⛔ केवल JPG, PNG या WebP फ़ोटो चुनें।</small>`;
      toast("⛔ केवल JPG, PNG या WebP फ़ोटो चुनें।");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      e.target.value = "";
      slot.innerHTML = `<small style="color:#C82333">⛔ फ़ोटो 5 MB से छोटी होनी चाहिए।</small>`;
      toast("⛔ फ़ोटो 5 MB से छोटी होनी चाहिए।");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      slot.innerHTML = `<div class="be-img-prev-card"><img src="${reader.result}" alt="Preview" /><span>✅ चयनित (${formatBytes(file.size)}) — Save करने पर सुरक्षित होगी</span></div>`;
    };
    reader.readAsDataURL(file);
    return;
  }

  const sel = e.target.closest("[data-loc-change]");
  if (!sel) return;
  const prefix = sel.dataset.prefix;
  const db = getDb();
  const stateEl = document.getElementById(`${prefix}-state`);
  const distEl = document.getElementById(`${prefix}-district`);
  const blockEl = document.getElementById(`${prefix}-block`);
  const areaEl = document.getElementById(`${prefix}-area`);
  const blockListEl = document.getElementById(`${prefix}-blocks-list`);
  if (!stateEl || !distEl) return;

  if (sel.dataset.locChange === "state") {
    const st = stateEl.value;
    const districts = st ? getDistrictsForState(st, db.customLocations || []) : [];
    distEl.disabled = !st;
    distEl.value = "";
    distEl.innerHTML = `<option value="">${st ? "— जिला चुनें —" : "पहले राज्य चुनें"}</option>` +
      districts.map((d) => `<option value="${esc(d)}">${esc(d)}</option>`).join("");
    if (blockEl) blockEl.value = "";
    if (areaEl) areaEl.value = "";
    if (blockListEl) blockListEl.innerHTML = "";
  } else if (sel.dataset.locChange === "district") {
    if (blockEl) blockEl.value = "";
    if (areaEl) areaEl.value = "";
    if (blockListEl) {
      const blocks = getBlocksForDistrict(stateEl.value, distEl.value, db.customLocations || []);
      blockListEl.innerHTML = blocks.map((b) => `<option value="${esc(b)}"></option>`).join("");
    }
  }
});

// ============================================================================
// FORM SUBMISSIONS
// ============================================================================
document.addEventListener("submit", async (e) => {
  const form = e.target.closest("form[data-form]");
  if (!form) return;
  e.preventDefault();
  const type = form.dataset.form;
  const fd = new FormData(form);
  const db = getDb();

  try {
    switch (type) {
      case "mobile-lookup": {
        const res = await lookupMobile(fd.get("mobile"));
        if (res.exists) {
          navigate("pin", { mobile: res.mobile, userName: res.user.name, lockedUntil: res.user.lockedUntil || 0 });
        } else {
          navigate("register", { mobile: res.mobile });
        }
        break;
      }
      case "pin-login": {
        await loginWithPin(fd.get("mobile"), fd.get("pin"));
        toast("🙏 स्वागत है! सफलतापूर्वक लॉगिन हुआ।");
        break;
      }
      case "email-login": {
        const res = await fbSignInWithEmail(fd.get("email"), fd.get("password"));
        setCloudSessionUser(res.profile, "user");
        navigate("home", {}, "user");
        toast(res.emailVerified ? "🙏 स्वागत है!" : "लॉगिन हुआ! कृपया अपना ईमेल Verify करें।");
        break;
      }
      case "email-register": {
        if (String(fd.get("password")) !== String(fd.get("confirmPassword"))) {
          throw new Error("दोनों पासवर्ड एक जैसे होने चाहिए।");
        }
        const location = readLocationFromForm(form, "regloc");
        const res = await fbRegisterWithEmail({
          email: fd.get("email"),
          password: fd.get("password"),
          name: fd.get("name"),
          mobile: fd.get("mobile"),
          gotra: fd.get("gotra"),
          bloodGroup: fd.get("bloodGroup"),
          location,
          wantsJoin: Boolean(form.querySelector('[name="joinMembership"]')?.checked),
        });
        const consent = Boolean(form.querySelector('[name="welcomeConsent"]')?.checked);
        setCloudSessionUser(res.profile, "user");
        navigate("home", {}, "user");
        toast("🎉 पंजीकरण सफल! Verification Email भेजा गया है।");
        openWelcomeModalForUser(res.profile, { consent, channel: "in_app" });
        break;
      }
      case "email-reset":
        await fbSendPasswordReset(fd.get("email"));
        toast("📧 पासवर्ड रीसेट लिंक आपके ईमेल पर भेज दिया गया है।");
        navigate("login");
        break;
      case "admin-email-login": {
        const res = await fbSignInWithEmail(fd.get("email"), fd.get("password"));
        if (!res.emailVerified) throw new Error("⛔ Admin लॉगिन के लिए Email Verification अनिवार्य है।");
        if (!canAccessAdmin(res.profile)) throw new Error("⛔ इस खाते को Admin Panel की अनुमति नहीं है।");
        setCloudSessionUser(res.profile, "admin");
        setAdminMod("dashboard");
        toast("🛡️ Admin Console में स्वागत है!");
        break;
      }
      case "admin-first-setup": {
        const location = readLocationFromForm(form, "saloc");
        await setupFirstSuperAdmin({
          name: fd.get("name"),
          mobile: fd.get("mobile"),
          pin: fd.get("pin"),
          confirmPin: fd.get("confirmPin"),
          location,
        });
        setAdminMod("dashboard", {}, { replaceHistory: true });
        toast("🎉 प्रथम Super Admin खाता बन गया! Admin Console खुला।");
        break;
      }
      case "user-pin-login": {
        const wa = cleanMobile(fd.get("mobile"));
        const p = String(fd.get("pin") || "").trim();
        if (!isValidMobile(wa)) throw new Error("कृपया 10 अंकों का वैध भारतीय WhatsApp नंबर दर्ज करें।");
        if (!/^\d{4,6}$/.test(p)) throw new Error("कृपया अपना 4 अंकों का PIN दर्ज करें।");
        const usr = await loginWithPin(wa, p);
        try { sessionStorage.removeItem("be_reg_success_v1"); } catch (_) {}
        toast(`🙏 स्वागत है, ${usr?.name || "सदस्य"}!`);
        break;
      }
      case "user-wa-continue": {
        const wa = cleanMobile(fd.get("mobile"));
        const p = String(fd.get("pin") || "").trim();
        if (!isValidMobile(wa)) throw new Error("कृपया 10 अंकों का वैध भारतीय WhatsApp नंबर दर्ज करें।");
        if (!/^\d{4,6}$/.test(p)) throw new Error("कृपया 4 से 6 अंकों का PIN दर्ज करें।");
        try { sessionStorage.setItem("be_pending_wa_v1", wa); } catch (_) {}
        renderApp();
        toast(`📱 WhatsApp +91 ${wa} सत्यापित लिंक के लिए तैयार! अब नीचे "Google से तुरंत लॉगिन करें" दबाएँ।`);
        break;
      }
      case "admin-pin-setup": {
        const u = currentUser();
        if (!isCloudMode() || !canAccessAdmin(u)) throw new Error("⛔ केवल अधिकृत Verified Admin ही PIN सेट कर सकते हैं।");
        const np = String(fd.get("newPin") || "").trim();
        const cp = String(fd.get("confirmPin") || "").trim();
        if (!/^\d{4}$/.test(np)) throw new Error("Admin PIN ठीक 4 अंकों का होना चाहिए (केवल संख्या)।");
        const err = validatePin(np, cp, APP_CONFIG.ADMIN_FIXED_MOBILE);
        if (err) throw new Error(err);
        const pinObj = await hashPin(np);
        await fbSaveAdminPinHash({ mobile: APP_CONFIG.ADMIN_FIXED_MOBILE, pinObj });
        ui.adminPinState = { loaded: true, loading: false, pinExists: true, pinObj, pinAttempts: 0, lockedUntil: 0, resetMode: false, unlocked: true, error: "" };
        saveAdminTrustedDevice(u, { unlocked: true });
        setAdminMod("dashboard");
        toast("🎉 आपका नया 4-अंकीय Admin PIN सुरक्षित सेव हो गया! Admin Console खुला।");
        break;
      }
      case "admin-pin-unlock": {
        const u = currentUser();
        if (!isCloudMode() || !canAccessAdmin(u)) throw new Error("⛔ अनधिकृत प्रवेश अस्वीकृत।");
        const enteredMob = cleanMobile(fd.get("mobile"));
        if (enteredMob !== APP_CONFIG.ADMIN_FIXED_MOBILE) {
          throw new Error(`⛔ केवल स्थायी अधिकृत Admin नंबर ${APP_CONFIG.ADMIN_FIXED_MOBILE_DISPLAY} को ही अनुमति है।`);
        }
        if (ui.adminPinState.lockedUntil > Date.now()) {
          throw new Error("⛔ लगातार गलत प्रयासों के कारण Admin PIN अस्थायी रूप से लॉक है।");
        }
        const enteredPin = String(fd.get("pin") || "").trim();
        const ok = await verifyPinHash(enteredPin, ui.adminPinState.pinObj);
        if (!ok) {
          const attempts = Number(ui.adminPinState.pinAttempts || 0) + 1;
          const lockedUntil = attempts >= MAX_PIN_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0;
          ui.adminPinState.pinAttempts = attempts;
          ui.adminPinState.lockedUntil = lockedUntil;
          await fbUpdateAdminPinLock({ pinAttempts: attempts, lockedUntil }).catch(() => {});
          renderApp();
          throw new Error(lockedUntil
            ? "⛔ 5 गलत PIN प्रयास — 15 मिनट का सुरक्षा लॉकआउट सक्रिय!"
            : `❌ गलत PIN! शेष प्रयास: ${MAX_PIN_ATTEMPTS - attempts}/5`);
        }
        ui.adminPinState.pinAttempts = 0;
        ui.adminPinState.lockedUntil = 0;
        ui.adminPinState.unlocked = true;
        saveAdminTrustedDevice(u, { unlocked: true });
        await fbUpdateAdminPinLock({ pinAttempts: 0, lockedUntil: 0 }).catch(() => {});
        setAdminMod("dashboard");
        toast("🛡️ Admin Console में स्वागत है!");
        break;
      }
      case "admin-login": {
        const mob = cleanMobile(fd.get("mobile"));
        if (mob !== APP_CONFIG.ADMIN_FIXED_MOBILE) {
          throw new Error(`⛔ केवल स्थायी अधिकृत Admin नंबर ${APP_CONFIG.ADMIN_FIXED_MOBILE_DISPLAY} को ही अनुमति है।`);
        }
        const adm = await loginWithPin(mob, fd.get("pin"));
        if (!canAccessAdmin(adm)) {
          logout({ stayOnAdmin: true });
          throw new Error("⛔ इस खाते को Admin Panel की अनुमति नहीं है।");
        }
        setAdminMod("dashboard");
        toast("🛡️ Admin Console में स्वागत है!");
        break;
      }
      case "register": {
        const location = readLocationFromForm(form, "regloc");
        const consent = Boolean(form.querySelector('[name="welcomeConsent"]')?.checked);
        const gotraUnknown = Boolean(form.querySelector('[name="gotraUnknown"]')?.checked);
        const gotraVal = gotraUnknown ? "ज्ञात नहीं" : String(fd.get("gotra") || "").trim();
        if (!gotraVal) throw new Error("कृपया अपना गोत्र दर्ज करें या 'गोत्र ज्ञात नहीं है' पर टिक करें।");
        if (!location.state || !location.district) throw new Error("कृपया अपना राज्य और जिला चुनें।");
        const created = await registerUser({
          mobile: fd.get("mobile"),
          name: fd.get("name"),
          gotra: gotraVal,
          bloodGroup: fd.get("bloodGroup"),
          bio: fd.get("bio"),
          location,
          pin: fd.get("pin"),
          confirmPin: fd.get("confirmPin"),
          securityQuestion: fd.get("secQuestion"),
          securityAnswer: fd.get("secAnswer"),
          joinMembership: form.querySelector('[name="joinMembership"]')?.checked,
          signOutAfter: true,
        });
        const regMob = cleanMobile(created?.mobile || fd.get("mobile"));
        try { sessionStorage.setItem("be_reg_success_v1", regMob); } catch (_) {}
        navigate("login", { mobile: regMob, regSuccess: true }, "user");
        toast("आपका पंजीकरण सफलतापूर्वक पूरा हो गया है। अब अपने WhatsApp नंबर और PIN से लॉगिन करें।");
        openWelcomeModalForUser(created, { consent, toLogin: true, channel: "in_app" });
        break;
      }
      case "forgot-pin-lookup": {
        const mob = cleanMobile(fd.get("mobile"));
        if (!isValidMobile(mob)) throw new Error("कृपया 10 अंकों का वैध भारतीय WhatsApp नंबर दर्ज करें।");
        const info = getSecurityQuestionForMobile(mob);
        if (!info || !info.exists) {
          throw new Error("यह WhatsApp नंबर पंजीकृत नहीं है। कृपया पहले नया पंजीकरण (Register) करें।");
        }
        navigate("newpin", { step: "verify", mobile: mob, question: info.question }, "user");
        break;
      }
      case "forgot-pin-reset": {
        await verifySecurityQuestionAndResetPin({
          mobile: fd.get("mobile"),
          answer: fd.get("secAnswer"),
          newPin: fd.get("newPin"),
          confirmPin: fd.get("confirmPin"),
        });
        const mob = cleanMobile(fd.get("mobile"));
        toast("आपका PIN सफलतापूर्वक बदल गया है। अब नए PIN से Login करें।");
        navigate("login", { mobile: mob }, "user");
        break;
      }
      case "pin-reset-req": {
        const sq = String(fd.get("secQuestion") || "").trim();
        const sa = String(fd.get("secAnswer") || "").trim();
        const baseReason = String(fd.get("reason") || "").trim();
        const fullReason = sq ? `${baseReason} | Security Q: ${sq} (Ans: ${sa})` : baseReason;
        await submitPinResetRequest(fd.get("mobile"), fullReason.slice(0, 480));
        toast("✅ PIN रीसेट अनुरोध Admin सत्यापन Queue में सुरक्षित भेजा गया।");
        navigate("login", { mobile: cleanMobile(fd.get("mobile")) }, "user");
        break;
      }
      case "change-pin":
        await changeOwnPin(fd.get("oldPin"), fd.get("newPin"), fd.get("confirmPin"));
        toast("✅ आपका सुरक्षा PIN सफलतापूर्वक अपडेट हुआ।");
        navigate("account");
        break;
      case "adm-change-own-pin": {
        if (isCloudMode()) {
          const oldP = String(fd.get("oldPin") || "").trim();
          const newP = String(fd.get("newPin") || "").trim();
          const cnfP = String(fd.get("confirmPin") || "").trim();
          if (ui.adminPinState.pinObj) {
            const ok = await verifyPinHash(oldP, ui.adminPinState.pinObj);
            if (!ok) throw new Error("❌ वर्तमान Admin PIN गलत है।");
          }
          if (!/^\d{4}$/.test(newP)) throw new Error("नया Admin PIN ठीक 4 अंकों का होना चाहिए।");
          const err = validatePin(newP, cnfP, APP_CONFIG.ADMIN_FIXED_MOBILE);
          if (err) throw new Error(err);
          const pinObj = await hashPin(newP);
          await fbSaveAdminPinHash({ mobile: APP_CONFIG.ADMIN_FIXED_MOBILE, pinObj });
          ui.adminPinState.pinObj = pinObj;
          ui.adminPinState.pinExists = true;
        } else {
          await changeOwnPin(fd.get("oldPin"), fd.get("newPin"), fd.get("confirmPin"));
        }
        form.reset();
        toast("✅ Admin 4-अंकीय सुरक्षा PIN सफलतापूर्वक बदल गया!");
        setAdminMod("security");
        break;
      }
      case "edit-profile": {
        const location = readLocationFromForm(form, "eploc");
        let photo = form.querySelector('[name="removePhoto"]')?.checked ? "" : undefined;
        const f = form.querySelector('[name="photoFile"]')?.files?.[0];
        if (f) {
          const up = await uploadImageWithGuard(
            f,
            { ...(db.settings.uploadCfg || {}), maxDim: 480, quality: 0.78, maxBytes: 5 * 1024 * 1024 },
            (used) => {
              mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; });
            }
          );
          photo = up.url;
          toast(`फ़ोटो तैयार (${formatBytes(up.compressedBytes)} — ${up.provider})`);
        }
        updateProfile({
          name: fd.get("name"),
          gotra: fd.get("gotra"),
          bloodGroup: fd.get("bloodGroup"),
          bio: fd.get("bio"),
          location,
          ...(photo !== undefined ? { photo } : {}),
        });
        toast("प्रोफ़ाइल सुरक्षित हो गया!");
        navigate("profile");
        break;
      }
      case "verify-code": {
        const code = String(fd.get("code") || "").trim();
        const cloudResult = await verifyByCodeCloud(code);
        navigate("verify", { code, cloudResult });
        break;
      }
      case "filter-leaders":
        navigate("leaders", { q: fd.get("q"), state: fd.get("state"), level: fd.get("level") });
        break;
      case "leader-apply": {
        const location = readLocationFromForm(form, "laloc");
        ui.leaderDraft = {
          designation: String(fd.get("designation") || ""),
          level: String(fd.get("level") || "District"),
          location,
          area: formatLocation(location),
          bio: String(fd.get("bio") || "").trim(),
        };
        navigate("lreview");
        break;
      }
      case "leader-request":
        submitLeaderRequest(fd.get("type"), fd.get("note"));
        toast("आपका अनुरोध केंद्रीय कार्यालय को भेजा गया।");
        form.reset();
        break;
      case "submit-report": {
        const r = submitReport({
          category: fd.get("category"),
          subject: fd.get("subject"),
          description: fd.get("description"),
        });
        toast(`शिकायत दर्ज हुई: ${r.id}`);
        navigate("reports");
        break;
      }
      case "add-comment":
        addComment(fd.get("postId"), fd.get("text"), fd.get("parentId") || "");
        navigate("post", { postId: fd.get("postId") });
        toast("कमेंट जोड़ा गया!");
        break;
      case "create-post": {
        let image = "";
        const f = form.querySelector('[name="imageFile"]')?.files?.[0];
        if (f) {
          const up = await uploadImageWithGuard(f, db.settings.uploadCfg, (used) => {
            mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; });
          });
          image = up.url;
        }
        const vUrl = String(fd.get("videoUrl") || "").trim();
        const yt = parseYouTubeId(vUrl);
        const fb = !yt ? parseFacebookVideoUrl(vUrl) : "";
        if (vUrl && !yt && !fb) throw new Error("कृपया वैध YouTube या Facebook वीडियो लिंक दर्ज करें।");
        const p = createPost({
          kind: fd.get("kind"),
          title: fd.get("title"),
          body: fd.get("body"),
          image,
          videoUrl: vUrl,
          videoType: yt ? "youtube" : fb ? "facebook" : "",
        });
        const wantCat = String(fd.get("category") || "").trim();
        const wantStatus = String(fd.get("status") || "").trim();
        const wantFeat = Boolean(form.querySelector('[name="featured"]')?.checked);
        const patch = {};
        if (wantCat) patch.category = wantCat;
        if (getSession().view === "admin" && ["published", "draft", "pending", "hidden"].includes(wantStatus)) patch.status = wantStatus;
        if (wantFeat) patch.featured = true;
        if (Object.keys(patch).length) updatePostFields(p.id, patch);
        toast(p.status === "pending" ? "पोस्ट समीक्षा हेतु Admin को भेजी गई।" : "पोस्ट सफलतापूर्वक सेव हुई!");
        if (getSession().view === "admin") setAdminMod("posts");
        else navigate("home");
        break;
      }
      // ---- USER FILTER FORMS ----
      case "filter-listings":
        navigate("listings", { q: fd.get("q") || "", category: fd.get("category") || "" });
        break;
      case "filter-members":
        navigate("members", { q: fd.get("q") || "", state: fd.get("state") || "" });
        break;
      // ---- ADMIN FORMS ----
      case "adm-add-user": {
        const location = readLocationFromForm(form, "admaddloc");
        const created = await adminCreateMember({
          name: fd.get("name"),
          mobile: fd.get("mobile"),
          pin: fd.get("pin"),
          confirmPin: fd.get("confirmPin"),
          gotra: fd.get("gotra"),
          bloodGroup: fd.get("bloodGroup"),
          bio: fd.get("bio"),
          role: fd.get("role") || "member",
          approveMember: Boolean(form.querySelector('[name="approveMember"]')?.checked),
          location,
        });
        toast(`✅ नया सदस्य जोड़ा गया: ${created.name}${created.memberNo ? ` (${created.memberNo})` : ""}`);
        setAdminMod("users", {});
        break;
      }
      case "adm-user-search":
        setAdminMod("users", { q: fd.get("q") || "", state: fd.get("state") || "", status: fd.get("status") || "", role: fd.get("role") || "" });
        break;
      case "adm-save-user": {
        const location = readLocationFromForm(form, "auloc");
        adminUpdateUser(String(fd.get("userId")), {
          name: fd.get("name"),
          mobile: fd.get("mobile"),
          gotra: fd.get("gotra"),
          bloodGroup: fd.get("bloodGroup"),
          bio: fd.get("bio"),
          status: fd.get("status") || undefined,
          role: fd.get("role") || undefined,
          adminRole: form.querySelector('[name="adminRole"]') ? String(fd.get("adminRole") || "") : undefined,
          location,
        });
        closeModal();
        toast("✅ उपयोगकर्ता विवरण अपडेट हुआ!");
        break;
      }
      case "adm-dir-filter":
        setAdminMod("directory", { state: fd.get("state") });
        break;
      case "adm-posts-filter":
        setAdminMod("posts", { q: fd.get("q"), status: fd.get("status") || "", kind: fd.get("kind") || "" });
        break;
      case "adm-save-post": {
        const patch = {
          kind: String(fd.get("kind") || "post"),
          category: String(fd.get("category") || ""),
          status: String(fd.get("status") || "published"),
          title: String(fd.get("title") || "").trim(),
          body: String(fd.get("body") || "").trim(),
          videoUrl: String(fd.get("videoUrl") || "").trim(),
          featured: Boolean(form.querySelector('[name="featured"]')?.checked),
        };
        const f = form.querySelector('[name="imageFile"]')?.files?.[0];
        if (f) {
          const up = await uploadImageWithGuard(f, db.settings.uploadCfg, (used) => mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; }));
          patch.image = up.url;
        }
        updatePostFields(String(fd.get("id")), patch);
        setAdminMod("posts");
        toast("✅ पोस्ट अपडेट हुई!");
        break;
      }
      case "adm-add-desig": {
        const desig = { id: uid("des"), name: String(fd.get("name")).trim(), level: fd.get("level"), rank: db.designations.length + 1, active: true };
        mutate((d) => { d.designations.push(desig); }, "नया पदनाम जोड़ा", desig.name);
        syncCloudDoc("designations", desig.id, desig);
        toast("पदनाम जोड़ा गया!");
        break;
      }
      case "adm-save-desig": {
        updateDesignation(String(fd.get("id")), { name: String(fd.get("name")).trim(), level: String(fd.get("level")) });
        setAdminMod("designations");
        toast("पदनाम अपडेट किया गया!");
        break;
      }
      case "adm-add-loc": {
        const cl = { state: fd.get("state"), district: String(fd.get("district")).trim(), block: String(fd.get("block") || "").trim() };
        mutate((d) => {
          d.customLocations = d.customLocations || [];
          d.customLocations.push(cl);
        }, "कस्टम लोकेशन जोड़ी", `${cl.state} / ${cl.district}`);
        const id = `${cl.state}_${cl.district}_${cl.block || "all"}`.replace(/\W+/g, "_").toLowerCase();
        syncCloudDoc("customLocations", id, cl);
        toast("नया क्षेत्र जोड़ा गया!");
        break;
      }
      case "adm-add-banner": {
        let image = String(fd.get("image") || "");
        const f = form.querySelector('[name="imageFile"]')?.files?.[0];
        if (f) {
          const up = await uploadImageWithGuard(f, db.settings.uploadCfg, (used) => mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; }));
          image = up.url;
        }
        const placement = String(fd.get("placement") || "carousel");
        const bn = { id: uid("bn"), placement, tag: fd.get("tag") || "सूचना", title: String(fd.get("title")).trim(), sub: String(fd.get("sub") || "").trim(), detail: String(fd.get("sub") || "").trim(), linkUrl: String(fd.get("linkUrl") || "").trim(), image: image || (placement === "header" ? "" : "./assets/banner-hero.jpg"), active: true, order: 0 };
        mutate((d) => { d.banners.unshift(bn); }, "नया बैनर जोड़ा", bn.title);
        syncCloudDoc("banners", bn.id, bn);
        toast("बैनर प्रकाशित हुआ!");
        if (getSession().adminMod === "design") {
          setAdminMod("design", { tab: placement === "side" ? "side" : placement === "header" ? "ticker" : "banners" });
        }
        break;
      }
      case "adm-save-banner": {
        const placement = String(fd.get("placement") || "carousel");
        const patch = {
          placement,
          tag: String(fd.get("tag") || "सूचना").trim(),
          title: String(fd.get("title")).trim(),
          sub: String(fd.get("sub") || "").trim(),
          detail: String(fd.get("sub") || "").trim(),
          linkUrl: String(fd.get("linkUrl") || "").trim(),
          image: String(fd.get("image") || ""),
        };
        const f = form.querySelector('[name="imageFile"]')?.files?.[0];
        if (f) {
          const up = await uploadImageWithGuard(f, db.settings.uploadCfg, (used) => mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; }));
          patch.image = up.url;
        }
        updateBanner(String(fd.get("id")), patch);
        if (getSession().adminMod === "design") {
          setAdminMod("design", { tab: placement === "side" ? "side" : placement === "header" ? "ticker" : "banners" });
        } else {
          setAdminMod("banners");
        }
        toast("बैनर अपडेट किया गया!");
        break;
      }
      case "adm-add-listing": {
        let image = "";
        const f = form.querySelector('[name="imageFile"]')?.files?.[0];
        if (f) {
          const up = await uploadImageWithGuard(f, db.settings.uploadCfg, (used) => mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; }));
          image = up.url;
        }
        addListing({
          title: fd.get("title"),
          category: fd.get("category"),
          subcategory: fd.get("subcategory"),
          priceOrTag: fd.get("priceOrTag"),
          location: fd.get("location"),
          contact: fd.get("contact"),
          docUrl: fd.get("docUrl"),
          docLabel: fd.get("docLabel"),
          description: fd.get("description"),
          status: fd.get("status") || "approved",
          published: Boolean(form.querySelector('[name="published"]')?.checked),
          image,
        });
        toast("✅ नई लिस्टिंग जोड़ी गई!");
        break;
      }
      case "adm-save-listing": {
        const existingType = String(fd.get("existingListingType") || "");
        const vUrlRaw = String(fd.get("videoUrl") || "").trim();
        const vInfo = inspectVideoUrl(vUrlRaw);
        if (!vInfo.empty && !vInfo.valid) throw new Error("कृपया वैध YouTube या Facebook वीडियो लिंक दर्ज करें।");
        if (existingType === "live" && !vInfo.valid) throw new Error("कृपया वैध YouTube Live / Recorded या Facebook वीडियो लिंक दर्ज करें।");
        const patch = {
          title: String(fd.get("title") || "").trim(),
          description: String(fd.get("description") || "").trim(),
          location: String(fd.get("location") || "").trim(),
          videoUrl: vInfo.valid ? vInfo.normalizedUrl : "",
          videoType: vInfo.valid ? vInfo.provider : "",
        };
        if (existingType === "live") {
          patch.listingType = "live";
          patch.videoMode = fd.get("videoMode") === "recorded" ? "recorded" : "live";
        } else if (vInfo.valid) {
          patch.listingType = "video";
        }
        if (form.querySelector('[name="authorDisplayName"]')) patch.authorDisplayName = String(fd.get("authorDisplayName") || "").trim();
        if (form.querySelector('[name="aspectRatio"]')) patch.aspectRatio = String(fd.get("aspectRatio") || "16:9");
        if (form.querySelector('[name="category"]')) patch.category = String(fd.get("category") || "").trim();
        if (form.querySelector('[name="subcategory"]')) patch.subcategory = String(fd.get("subcategory") || "").trim();
        if (form.querySelector('[name="priceOrTag"]')) patch.priceOrTag = String(fd.get("priceOrTag") || "").trim();
        if (form.querySelector('[name="contact"]')) patch.contact = String(fd.get("contact") || "").trim();
        if (form.querySelector('[name="docUrl"]')) patch.docUrl = String(fd.get("docUrl") || "").trim();
        if (form.querySelector('[name="removeImage"]')?.checked) {
          patch.image = "";
        }
        const f = form.querySelector('[name="imageFile"]')?.files?.[0];
        if (f) {
          const up = await uploadImageWithGuard(f, { ...(db.settings.uploadCfg || {}), maxBytes: 5 * 1024 * 1024 }, (used) => mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; }));
          patch.image = up.url;
          if (existingType !== "live" && existingType !== "video" && !vInfo.valid) patch.listingType = "photo";
        }
        const retMod = String(fd.get("returnMod") || "listing");
        const retTab = String(fd.get("returnTab") || "");
        const retMode = String(fd.get("returnMode") || getSession().params?.mode || (existingType === "live" ? "live" : "all"));
        updateListing(String(fd.get("id")), patch);
        if (retMod === "userlistingapproval") {
          setAdminMod("userlistingapproval", { tab: retTab || getSession().params?.tab || "pending", kind: getSession().params?.kind || "all", q: getSession().params?.q || "", page: getSession().params?.page || "1" });
        } else {
          setAdminMod("listing", { mode: retMode });
        }
        toast("✅ लिस्टिंग अपडेट हुई!");
        break;
      }
      case "adm-filter-listings":
        setAdminMod("listing", { q: fd.get("q") || "", category: fd.get("category") || "" });
        break;
      case "adm-add-cat":
        addCategory({ name: fd.get("name"), scope: fd.get("scope"), subcategories: fd.get("subcategories") });
        toast("नई श्रेणी जोड़ी गई!");
        break;
      case "adm-save-cat":
        updateCategory(String(fd.get("id")), { name: fd.get("name"), scope: fd.get("scope"), subcategories: fd.get("subcategories") });
        setAdminMod("categories");
        toast("श्रेणी अपडेट हुई!");
        break;
      case "adm-add-ann":
        addAnnouncement({ title: fd.get("title"), badge: fd.get("badge"), body: fd.get("body"), linkUrl: fd.get("linkUrl") });
        toast("नई घोषणा जोड़ी गई!");
        break;
      case "adm-save-ann":
        updateAnnouncement(String(fd.get("id")), { title: fd.get("title"), badge: fd.get("badge"), body: fd.get("body"), linkUrl: fd.get("linkUrl") });
        setAdminMod("content");
        toast("घोषणा अपडेट हुई!");
        break;
      case "adm-add-gal": {
        let image = String(fd.get("image") || "./assets/banner-hero.jpg");
        const f = form.querySelector('[name="imageFile"]')?.files?.[0];
        if (f) {
          const up = await uploadImageWithGuard(f, db.settings.uploadCfg, (used) => mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; }));
          image = up.url;
        }
        addGalleryItem({ title: fd.get("title"), album: fd.get("album"), caption: fd.get("caption"), image });
        toast("गैलरी फ़ोटो जोड़ा गया!");
        break;
      }
      case "adm-save-gal": {
        const patch = { title: fd.get("title"), album: fd.get("album"), caption: fd.get("caption") };
        const f = form.querySelector('[name="imageFile"]')?.files?.[0];
        if (f) {
          const up = await uploadImageWithGuard(f, db.settings.uploadCfg, (used) => mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; }));
          patch.image = up.url;
        }
        updateGalleryItem(String(fd.get("id")), patch);
        setAdminMod("gallery");
        toast("गैलरी अपडेट हुई!");
        break;
      }
      case "adm-save-org":
        updateOrgProfile({
          name: String(fd.get("name") || "").trim(),
          nameEn: String(fd.get("nameEn") || "").trim(),
          regNo: String(fd.get("regNo") || "").trim(),
          founded: String(fd.get("founded") || "").trim(),
          phone: String(fd.get("phone") || "").trim(),
          email: String(fd.get("email") || "").trim(),
          address: String(fd.get("address") || "").trim(),
          website: String(fd.get("website") || "").trim(),
          facebook: String(fd.get("facebook") || "").trim(),
          youtube: String(fd.get("youtube") || "").trim(),
          instagram: String(fd.get("instagram") || "").trim(),
          mission: String(fd.get("mission") || "").trim(),
        });
        toast("✅ संगठन विवरण सेव हुआ!");
        break;
      case "adm-add-com":
        addCommittee({ name: fd.get("name"), level: fd.get("level"), description: fd.get("description") });
        toast("नई समिति जोड़ी गई!");
        break;
      case "adm-save-com":
        updateCommittee(String(fd.get("id")), { name: fd.get("name"), level: fd.get("level"), description: fd.get("description") });
        setAdminMod("org");
        toast("समिति अपडेट हुई!");
        break;
      case "adm-add-com-member": {
        const cid = String(fd.get("cid"));
        const c = (db.committees || []).find((x) => x.id === cid);
        if (c) {
          const members = [...(c.members || []), { name: String(fd.get("name")).trim(), role: String(fd.get("role")).trim(), area: String(fd.get("area") || "").trim() }];
          updateCommittee(cid, { members });
          toast("समिति सदस्य जोड़ा गया!");
        }
        break;
      }
      case "adm-save-hsec":
        updateHomeSection(String(fd.get("id")), { title: String(fd.get("title") || "").trim() });
        toast("होम सेक्शन शीर्षक सेव हुआ!");
        break;
      case "adm-save-menu":
        updateMenuItem(String(fd.get("id")), { label: String(fd.get("label") || "").trim(), sub: String(fd.get("sub") || "").trim() });
        toast("मेनू आइटम सेव हुआ!");
        break;
      case "adm-save-branding": {
        let logoUrl = db.settings.logoUrl;
        const f = form.querySelector('[name="logoFile"]')?.files?.[0];
        if (f) {
          const up = await uploadImageWithGuard(f, db.settings.uploadCfg, (used) => mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; }));
          logoUrl = up.url;
        }
        mutate((d) => {
          d.settings.logoUrl = logoUrl;
          d.settings.appName = String(fd.get("appName") || "").trim();
          d.settings.appNameEn = String(fd.get("appNameEn") || "").trim();
          d.settings.tagline = String(fd.get("tagline") || "").trim();
          d.settings.helplinePhone = String(fd.get("helplinePhone") || "").trim();
          d.settings.officeAddress = String(fd.get("officeAddress") || "").trim();
          d.settings.supportEmail = String(fd.get("supportEmail") || "").trim();
          d.settings.supportWhatsApp = String(fd.get("supportWhatsApp") || "").replace(/\D/g, "");
          d.settings.appDownloadUrl = String(fd.get("appDownloadUrl") || "").trim();
          d.settings.footerNote = String(fd.get("footerNote") || "").trim();
          d.settings.shareMessage = String(fd.get("shareMessage") || "").trim();
        }, "ब्रांडिंग एवं संपर्क अपडेट किया गया");
        syncPublicSettings();
        toast("✅ ब्रांडिंग एवं लोगो अपडेट हुआ!");
        break;
      }
      case "adm-send-notif": {
        const n = { id: uid("nt"), title: String(fd.get("title")).trim(), body: String(fd.get("body")).trim(), target: fd.get("target"), kind: "broadcast", createdAt: Date.now(), readBy: [] };
        mutate((d) => { d.notifications.unshift(n); }, "ब्रॉडकास्ट सूचना भेजी", n.title);
        syncCloudDoc("notifications", n.id, n);
        toast("ब्रॉडकास्ट सूचना सभी लक्षित उपयोगकर्ताओं को भेज दी गई!");
        break;
      }
      case "adm-rpt-update":
        adminUpdateReport(fd.get("id"), fd.get("status"), fd.get("adminNote"));
        toast("शिकायत स्थिति अपडेट हुई!");
        break;
      case "adm-lreq-reply": {
        const rid = String(fd.get("id"));
        const reply = String(fd.get("reply")).trim();
        mutate((d) => {
          const r = d.leaderRequests.find((x) => x.id === rid);
          if (r) { r.status = "resolved"; r.reply = reply; }
        }, "पदाधिकारी अनुरोध हल किया", rid);
        syncCloudDoc("leaderRequests", rid, { status: "resolved", reply });
        toast("अनुरोध हल चिह्नित किया गया!");
        break;
      }
      case "adm-poster-cfg":
        mutate((d) => {
          d.settings.shareMessage = String(fd.get("shareMessage")).trim();
          d.settings.appDownloadUrl = String(fd.get("appDownloadUrl") || "").trim();
        }, "शेयर पोस्टर सेटिंग अपडेट");
        syncPublicSettings();
        toast("शेयर पोस्टर सेटिंग सेव हुई!");
        break;
      case "adm-help-cfg":
        mutate((d) => {
          d.settings.supportWhatsApp = cleanMobile(fd.get("supportWhatsApp")) ? `91${cleanMobile(fd.get("supportWhatsApp"))}` : String(fd.get("supportWhatsApp")).replace(/\D/g, "");
          d.settings.supportEmail = String(fd.get("supportEmail") || "").trim();
        }, "सपोर्ट नंबर अपडेट");
        syncPublicSettings();
        toast("सहायता सेटिंग सेव हुई!");
        break;
      case "adm-assign-role": {
        const targetId = String(fd.get("userId"));
        const newRole = String(fd.get("adminRole") || "");
        mutate((d) => {
          const target = d.users.find((u) => u.id === targetId);
          if (target && target.adminRole !== "super") target.adminRole = newRole;
        }, "एडमिन रोल अपडेट", targetId);
        const tgt = db.users.find((u) => u.id === targetId);
        if (tgt && tgt.adminRole !== "super") syncCloudDoc("users", targetId, { adminRole: newRole });
        toast("प्रशासक रोल अपडेट हुआ!");
        break;
      }
      case "adm-reset-pin":
        await adminResetUserPin(fd.get("userId"), fd.get("tempPin"), fd.get("reqId"));
        toast("✅ अस्थायी PIN सेट किया गया और Audit Log में दर्ज हुआ।");
        break;
      case "adm-restore-json": {
        const file = form.querySelector('[name="backupFile"]')?.files?.[0];
        if (!file) throw new Error("कृपया JSON बैकअप फ़ाइल चुनें।");
        const txt = await file.text();
        const res = importBackupJson(txt);
        toast(`✅ बैकअप Restore हुआ (${res.banners} बैनर, ${res.designations} पदनाम, ${res.posts} पोस्ट — ${res.mode})`);
        break;
      }
      case "adm-welcome-cfg": {
        const tpl = String(fd.get("welcomeTemplate") || "").trim();
        if (tpl.length < 10) throw new Error("कृपया कम से कम 10 अक्षरों का वैध Welcome Message लिखें।");
        if (tpl.length > 2000) throw new Error("Welcome Message 2000 अक्षरों से अधिक नहीं हो सकता।");
        if (containsSensitivePlaceholder(tpl)) {
          throw new Error("⛔ सुरक्षा रोक: Welcome Message में {pin}, {password}, {otp} या किसी PIN/Password का उल्लेख नहीं किया जा सकता।");
        }
        mutate((d) => {
          d.settings.welcomeTemplate = tpl === DEFAULT_WELCOME_TEMPLATE ? "" : tpl;
          d.settings.welcomeUpdatedAt = Date.now();
        }, "Welcome Message टेक्स्ट अपडेट किया गया");
        syncPublicSettings();
        toast("✅ Welcome Message सुरक्षित सेव हो गया!");
        break;
      }
      case "adm-cloudinary-cfg":
        mutate((d) => {
          d.settings.uploadCfg.cloudName = String(fd.get("cloudName") || "").trim();
          d.settings.uploadCfg.uploadPreset = String(fd.get("uploadPreset") || "").trim();
          d.settings.uploadCfg.maxMonthlyUploadMb = Math.max(10, Number(fd.get("maxMonthlyUploadMb") || 500));
          d.settings.uploadCfg.cloudinaryEnabled = fd.get("cloudinaryEnabled") === "true";
        }, "Cloudinary Free Guard सेटिंग अपडेट");
        toast("Cloudinary सीमाएँ सुरक्षित की गईं!");
        break;
      // ---- v4.1.2 NEW FORM HANDLERS ----
      case "user-submit-listing": {
        const rawType = String(fd.get("listingType") || "text");
        if (rawType === "photo") {
          throw new Error("⛔ सामान्य यूज़र को लिस्टिंग में फ़ोटो अपलोड करने की अनुमति नहीं है। केवल TEXT या VIDEO LINK सबमिट करें।");
        }
        const listingType = rawType === "video" ? "video" : "text";
        const vUrlRaw = String(fd.get("videoUrl") || "").trim();
        const vInfo = listingType === "video" ? inspectVideoUrl(vUrlRaw) : null;
        if (listingType === "video" && !vInfo?.valid) {
          throw new Error("कृपया वैध YouTube या Facebook वीडियो लिंक दर्ज करें (उदा. https://youtu.be/... या https://www.facebook.com/watch/?v=...)।");
        }
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        try {
          await submitUserListingAsync({
            listingType,
            title: fd.get("title"),
            description: fd.get("description"),
            videoUrl: listingType === "video" ? vInfo.normalizedUrl : "",
            videoType: listingType === "video" ? vInfo.provider : "",
          });
          ui.createDraft = { title: "", description: "", videoUrl: "" };
          toast("✅ लिस्टिंग सुरक्षित रूप से सेव हुई! Admin Approval (Pending) के बाद सार्वजनिक होगी।");
          form.reset();
          navigate("create", { type: listingType });
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
        break;
      }
      case "adm-save-appt": {
        const saved = adminSaveAppointmentLetter({
          id: String(fd.get("id") || "").trim(),
          userId: String(fd.get("userId") || "").trim(),
          designation: String(fd.get("designation") || "").trim(),
          level: String(fd.get("level") || "District").trim(),
          orgName: String(fd.get("orgName") || "").trim(),
          issueDate: String(fd.get("issueDate") || "").trim(),
          area: String(fd.get("area") || "").trim(),
          authorizedBy: String(fd.get("authorizedBy") || "").trim(),
          authorizedTitle: String(fd.get("authorizedTitle") || "").trim(),
          status: String(fd.get("status") || "issued").trim(),
          note: String(fd.get("note") || "").trim(),
        });
        setAdminMod("appointments");
        toast(saved.status === "issued" ? `✅ नियुक्ति पत्र जारी (${saved.letterNo})!` : `✅ नियुक्ति पत्र सेव हुआ (${saved.letterNo})!`);
        break;
      }
      case "adm-ula-search":
        setAdminMod("userlistingapproval", {
          tab: String(fd.get("tab") || "pending"),
          kind: String(fd.get("kind") || "all"),
          q: String(fd.get("q") || "").trim(),
          page: "1",
        });
        break;
      case "adm-mm-search":
        setAdminMod("membershipmgmt", {
          q: String(fd.get("q") || "").trim(),
          state: String(fd.get("state") || ""),
          mstatus: String(fd.get("mstatus") || ""),
          mrole: String(fd.get("mrole") || ""),
          page: "1",
        });
        break;
      case "adm-save-full-member": {
        const uidVal = String(fd.get("userId") || "");
        const location = readLocationFromForm(form, "auloc");
        let photo = form.querySelector('[name="removePhoto"]')?.checked ? "" : undefined;
        const pf = form.querySelector('[name="photoFile"]')?.files?.[0];
        if (pf) {
          const up = await uploadImageWithGuard(pf, { ...(db.settings.uploadCfg || {}), maxBytes: 5 * 1024 * 1024 }, (used) => mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; }));
          photo = up.url;
        }
        adminSaveFullMember(uidVal, {
          name: fd.get("name"),
          mobile: fd.get("mobile"),
          gotra: fd.get("gotra"),
          bloodGroup: fd.get("bloodGroup"),
          bio: fd.get("bio"),
          ...(photo !== undefined ? { photo } : {}),
          memberStatus: fd.get("memberStatus") || undefined,
          status: fd.get("status") || undefined,
          role: fd.get("role") || undefined,
          adminRole: form.querySelector('[name="adminRole"]') ? String(fd.get("adminRole") || "") : undefined,
          officerDesignation: String(fd.get("officerDesignation") || "").trim(),
          officerLevel: String(fd.get("officerLevel") || "District"),
          officerArea: String(fd.get("officerArea") || "").trim(),
          issueLetter: Boolean(form.querySelector('[name="issueLetter"]')?.checked),
          officerMode: form.querySelector('[name="removeOfficer"]')?.checked ? "remove" : "",
          location,
        });
        closeModal();
        toast("✅ सदस्य विवरण, ID, फ़ोटो और पद अपडेट होकर सुरक्षित हुए!");
        break;
      }
      case "add-listing-comment": {
        const lid = String(fd.get("listingId"));
        addListingComment(lid, fd.get("text"));
        if (ui.modal?.type === "listing" && ui.modal.data?.id === lid) {
          ui.modal.data = getDb().listings.find((x) => x.id === lid) || ui.modal.data;
          renderModal();
        }
        toast("✅ कमेंट जोड़ा गया!");
        break;
      }
      case "adm-save-mainoffice": {
        const curMo = getDb().mainOffice || {};
        let image = form.querySelector('[name="removeImage"]')?.checked ? "" : (curMo.image || "");
        const f = form.querySelector('[name="imageFile"]')?.files?.[0];
        if (f) {
          const up = await uploadImageWithGuard(f, db.settings.uploadCfg, (used) => mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; }));
          image = up.url;
        }
        const vUrlRaw = String(fd.get("videoUrl") || "").trim();
        const vInfo = inspectVideoUrl(vUrlRaw);
        if (!vInfo.empty && !vInfo.valid) throw new Error("कृपया वैध YouTube या Facebook वीडियो लिंक दर्ज करें।");
        await saveMainOfficeAsync({
          title: String(fd.get("title") || "").trim(),
          body: String(fd.get("body") || "").trim(),
          image,
          aspectRatio: String(fd.get("aspectRatio") || "16:9"),
          videoUrl: vInfo.valid ? vInfo.normalizedUrl : "",
          videoType: vInfo.valid ? vInfo.provider : "",
        });
        toast("✅ Main Office Listing सर्वर पर सेव हुई और सभी Users के Home Page पर लाइव है!");
        break;
      }
      case "adm-add-listing-v2": {
        const listingType = String(fd.get("listingType") || "text");
        const sourceType = String(fd.get("sourceType") || "org");
        const targetUserId = String(fd.get("targetUserId") || "");
        const authorDisplayName = String(fd.get("authorDisplayName") || "").trim();
        if (sourceType === "org" && !authorDisplayName) {
          throw new Error("कृपया Display Name / प्रस्तुतकर्ता नाम अवश्य लिखें।");
        }
        if (sourceType === "behalf" && !targetUserId && !authorDisplayName) {
          throw new Error("कृपया कोई मौजूदा सदस्य चुनें या Display Name लिखें।");
        }
        let image = "";
        const f = form.querySelector('[name="imageFile"]')?.files?.[0];
        if (f) {
          const up = await uploadImageWithGuard(f, { ...(db.settings.uploadCfg || {}), maxBytes: 5 * 1024 * 1024 }, (used) => mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; }));
          image = up.url;
        }
        if (listingType === "photo" && !image) {
          throw new Error("कृपया Photo Listing के लिए एक फ़ोटो अपलोड करें।");
        }
        const isVideoLike = listingType === "video" || listingType === "live";
        const vUrlRaw = String(fd.get("videoUrl") || "").trim();
        const vInfo = isVideoLike ? inspectVideoUrl(vUrlRaw) : null;
        if (isVideoLike && !vInfo?.valid) {
          throw new Error("कृपया वैध YouTube या Facebook वीडियो लिंक दर्ज करें।");
        }
        const videoMode = listingType === "live"
          ? (fd.get("videoMode") === "recorded" ? "recorded" : "live")
          : "";
        const created = addListing({
          listingType,
          videoMode,
          sourceType,
          isDemo: false,
          targetUserId,
          authorDisplayName,
          title: fd.get("title"),
          description: fd.get("description"),
          videoUrl: isVideoLike ? vInfo.normalizedUrl : "",
          videoType: isVideoLike ? vInfo.provider : "",
          image,
          aspectRatio: String(fd.get("aspectRatio") || "16:9"),
          location: fd.get("location"),
          status: "approved",
          published: fd.get("published") !== "false",
        });
        toast(
          listingType === "live"
            ? (videoMode === "live" ? `🔴 LIVE LISTING (${created.aspectRatio}) प्रकाशित हुई!` : `🎬 RECORDED VIDEO (${created.aspectRatio}) सेव हुआ!`)
            : created.sourceType === "org"
            ? `✅ संगठन की ओर से (${created.authorDisplayName}) लिस्टिंग सेव हुई!`
            : created.sourceType === "behalf"
            ? `✅ सदस्य (${created.authorDisplayName}) की ओर से लिस्टिंग सेव हुई!`
            : `✅ ${listingType === "photo" ? "Photo Listing" : "लिस्टिंग"} सेव हुई!`
        );
        setAdminMod("listing", { mode: listingType, sourceType });
        break;
      }
      case "adm-appoint-officer": {
        let photo = "";
        const f = form.querySelector('[name="photoFile"]')?.files?.[0];
        if (f) {
          const up = await uploadImageWithGuard(f, db.settings.uploadCfg, (used) => mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; }));
          photo = up.url;
        }
        const off = adminAppointOfficer({
          userId: String(fd.get("userId") || ""),
          designation: String(fd.get("designation") || ""),
          level: String(fd.get("level") || "District"),
          bio: String(fd.get("bio") || ""),
          photo,
        });
        toast(`✅ ${off.userName} को '${off.designation}' नियुक्त किया गया! ID Card स्वतः अपडेट हुआ।`);
        setAdminMod("officers", {});
        break;
      }
      case "adm-save-officer": {
        const patch = {
          userName: String(fd.get("userName") || "").trim(),
          designation: String(fd.get("designation") || "").trim(),
          level: String(fd.get("level") || "District"),
          bio: String(fd.get("bio") || "").trim(),
        };
        const f = form.querySelector('[name="photoFile"]')?.files?.[0];
        if (f) {
          const up = await uploadImageWithGuard(f, db.settings.uploadCfg, (used) => mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; }));
          patch.photo = up.url;
        }
        adminUpdateOfficer(String(fd.get("appId")), patch);
        setAdminMod("officers", {});
        toast("✅ पदाधिकारी प्रोफ़ाइल व फ़ोटो अपडेट हुई!");
        break;
      }
      case "adm-add-poll":
      case "adm-save-poll": {
        const rows = Array.from(form.querySelectorAll("[data-opt-row]"));
        const options = [];
        for (const row of rows) {
          const nm = String(row.querySelector('input[name="optName[]"]')?.value || "").trim();
          if (!nm) continue;
          const existingId = String(row.querySelector('input[name="optId[]"]')?.value || "").trim();
          let photo = String(row.querySelector('input[name="optExistingPhoto[]"]')?.value || "").trim();
          const f = row.querySelector('input[data-opt-file]')?.files?.[0];
          if (f) {
            const up = await uploadImageWithGuard(
              f,
              { ...(db.settings.uploadCfg || {}), maxDim: 400, quality: 0.76, maxBytes: 5 * 1024 * 1024 },
              (used) => mutate((d) => { d.settings.uploadCfg.usedMbThisMonth = used; })
            );
            photo = up.url;
          }
          options.push({ ...(existingId ? { id: existingId } : {}), name: nm, photo });
        }
        const startStr = String(fd.get("startAtInput") || "").trim();
        const endStr = String(fd.get("endAtInput") || "").trim();
        const parsedStart = startStr ? new Date(startStr).getTime() : 0;
        const parsedEnd = endStr ? new Date(endStr).getTime() : 0;
        const durHrs = Math.max(1, Number(fd.get("durationHours") || 24));
        const showResults = Boolean(form.querySelector('[name="showResults"]')?.checked);

        if (type === "adm-save-poll") {
          const pollId = String(fd.get("pollId") || "");
          const startAt = parsedStart > 0 && !Number.isNaN(parsedStart) ? parsedStart : Date.now();
          const endAt = parsedEnd > startAt && !Number.isNaN(parsedEnd) ? parsedEnd : startAt + durHrs * 3600000;
          updatePoll(pollId, {
            heading: String(fd.get("heading") || "").trim(),
            subject: String(fd.get("subject") || "").trim(),
            question: String(fd.get("question") || "").trim(),
            startAt,
            endAt,
            durationHours: durHrs,
            showResults,
            options,
          });
          toast(`✅ Election / Poll अपडेट हुआ (${options.length} उम्मीदवार)!`);
        } else {
          addPoll({
            heading: fd.get("heading"),
            subject: fd.get("subject"),
            question: fd.get("question"),
            startAt: parsedStart > 0 && !Number.isNaN(parsedStart) ? parsedStart : 0,
            customEndAt: parsedEnd > 0 && !Number.isNaN(parsedEnd) ? parsedEnd : 0,
            durationHours: durHrs,
            showResults,
            options,
          });
          toast(`✅ Election / Poll प्रकाशित हुआ (${options.length} उम्मीदवार)!`);
        }
        setAdminMod("polls", {});
        break;
      }
      case "adm-save-contact":
        saveContactSettings({
          officeAddress: fd.get("officeAddress"),
          helplinePhone: fd.get("helplinePhone"),
          supportWhatsApp: fd.get("supportWhatsApp"),
          supportEmail: fd.get("supportEmail"),
        });
        toast("✅ Address व Contact जानकारी अपडेट हुई (केवल User Profile Page पर दिखेगी)।");
        break;
    }
  } catch (err) {
    toast(err?.message || "प्रक्रिया विफल हुई।");
  }
});

// ============================================================================
// BOOTSTRAP
// ============================================================================
async function boot() {
  setupPwa();
  await initStore();
  subscribe(renderApp);

  window.addEventListener("online", () => {
    setOnlineStatus(true);
    toast(isCloudMode() ? "🟢 ऑनलाइन — Firebase Cloud सिंक सक्रिय।" : "🟢 इंटरनेट वापस आया।");
  });
  window.addEventListener("offline", () => {
    setOnlineStatus(false);
    toast("📴 आप ऑफ़लाइन हैं — कैश्ड डेटा उपलब्ध है।");
  });

  const VALID_USER_SCREENS = new Set([
    "splash", "login", "pin", "newpin", "register", "upin",
    "home", "listings", "gallery", "members", "notifications",
    "post", "create", "mylist", "profile", "account", "membership",
    "editprofile", "settings", "help", "idcard", "officercard",
    "appointment", "rolehelp", "verify", "leaders", "lapply",
    "lreview", "lsuccess", "lcontact", "reports", "report",
  ]);
  const PUBLIC_SCREENS = new Set(["splash", "login", "pin", "newpin", "register", "verify", "adminlogin"]);

  function applyHashRoute({ isInitial = false, state = null, fromPop = false } = {}) {
    // 1. If a modal was open and Back was pressed, close modal first and stay on page!
    if (fromPop && (ui.modal || ui.modalHistoryActive) && !state?.beModal) {
      closeModal({ fromPopState: true });
      return;
    }

    const effectiveHash = (window.location.hash || "").trim() || (/(?:^|\/)admin(?:\/|$)/i.test(window.location.pathname || "") ? "#admin" : "");
    const { path, query } = parseHashRoute(effectiveHash);
    const u = currentUser();
    const s = getSession();

    // 2. Public QR Verify route
    if (path === "verify") {
      const code = query.get("code") || state?.params?.code || "";
      const opts = { pushHistory: false, replaceHistory: isInitial };
      if (code && isCloudMode()) {
        verifyByCodeCloud(code).then((cloudResult) => navigate("verify", { code, cloudResult }, "user", opts));
      } else {
        navigate("verify", { code }, "user", opts);
      }
      return;
    }

    // 3. Admin routes (#admin, #admin/, #admin/dashboard, #admin/banners, ...)
    if (path === "admin" || path.startsWith("admin/")) {
      if (canAccessAdmin(u)) {
        const reqMod = path.startsWith("admin/") ? path.slice(6).split("/")[0] : "";
        const targetMod = reqMod && hasAdminMod(u, reqMod) ? reqMod : (reqMod ? "dashboard" : (state?.adminMod || s.adminMod || "dashboard"));
        // Deep-link safety: if user opened #admin/banners directly with no history, insert #admin/dashboard underneath!
        if (isInitial && targetMod !== "dashboard" && !window.history.state?.beRoute) {
          try {
            window.history.replaceState(
              { beRoute: true, view: "admin", screen: "home", adminMod: "dashboard", params: {} },
              "",
              window.location.pathname + window.location.search + "#admin/dashboard"
            );
            window.history.pushState(
              { beRoute: true, view: "admin", screen: "home", adminMod: targetMod, params: {} },
              "",
              window.location.pathname + window.location.search + `#admin/${encodeURIComponent(targetMod)}`
            );
          } catch (_) {}
          setAdminMod(targetMod, state?.params || {}, { pushHistory: false, instant: true });
          return;
        }
        setAdminMod(targetMod, state?.params || {}, { pushHistory: false, replaceHistory: isInitial, instant: true });
      } else {
        resetHistoryDepth();
        navigate("adminlogin", {}, "user", { pushHistory: false, replaceHistory: isInitial, instant: true });
      }
      return;
    }

    // 4. Listing deep route (#listing?id=<id> or #listing/<id>)
    if (path === "listing" || path.startsWith("listing/")) {
      const lstId = decodeURIComponent((path.startsWith("listing/") ? path.slice(8).split("/")[0] : query.get("id")) || "");
      if (!u) {
        navigate("login", {}, "user", { pushHistory: false, replaceHistory: isInitial, instant: true });
        return;
      }
      navigate("listings", {}, "user", { pushHistory: false, replaceHistory: isInitial, instant: true });
      if (lstId) {
        const found = (getDb().listings || []).find((x) => x.id === lstId);
        if (found) {
          subscribeListingComments(found.id);
          openModal({ type: "listing", data: found });
        } else {
          toast("लिस्टिंग लोड हो रही है या उपलब्ध नहीं है।");
        }
      }
      return;
    }

    // 4b. Post detail deep route (#post/<id> or #post?id=<id>)
    if (path.startsWith("post/") || (path === "post" && query.get("id"))) {
      const postId = decodeURIComponent((path.startsWith("post/") ? path.slice(5).split("/")[0] : query.get("id")) || "");
      if (!u) {
        navigate("login", {}, "user", { pushHistory: false, replaceHistory: isInitial, instant: true });
        return;
      }
      if (isInitial && !window.history.state?.beRoute) {
        try {
          window.history.replaceState(
            { beRoute: true, view: "user", screen: "home", adminMod: "dashboard", params: {} },
            "",
            window.location.pathname + window.location.search + "#home"
          );
          window.history.pushState(
            { beRoute: true, view: "user", screen: "post", adminMod: "dashboard", params: { postId } },
            "",
            window.location.pathname + window.location.search + `#post/${encodeURIComponent(postId)}`
          );
        } catch (_) {}
      }
      if (postId) subscribePostComments(postId);
      navigate("post", { ...(state?.params || {}), postId }, "user", { pushHistory: false, instant: true });
      return;
    }

    // 5. Explicit User screen hashes (#home, #listings, #gallery, #members, #profile, etc.)
    const topSeg = path.split("/")[0];
    if (topSeg && VALID_USER_SCREENS.has(topSeg)) {
      if (!u && !PUBLIC_SCREENS.has(topSeg)) {
        navigate("login", {}, "user", { pushHistory: false, replaceHistory: isInitial, instant: true });
        return;
      }
      if (isInitial && u && topSeg !== "home" && !PUBLIC_SCREENS.has(topSeg) && !window.history.state?.beRoute) {
        try {
          window.history.replaceState(
            { beRoute: true, view: "user", screen: "home", adminMod: "dashboard", params: {} },
            "",
            window.location.pathname + window.location.search + "#home"
          );
          window.history.pushState(
            { beRoute: true, view: "user", screen: topSeg, adminMod: "dashboard", params: state?.params || {} },
            "",
            window.location.pathname + window.location.search + `#${encodeURIComponent(topSeg)}`
          );
        } catch (_) {}
        navigate(topSeg, state?.params || {}, "user", { pushHistory: false, instant: true });
        return;
      }
      navigate(topSeg, state?.params || {}, "user", { pushHistory: false, replaceHistory: isInitial, instant: true });
      return;
    }

    // 6. Root URL ("" or "#"): ALWAYS clear stale Admin screen/view state and show User Home/Splash!
    const targetScreen = u ? "home" : "splash";
    navigate(targetScreen, {}, "user", { pushHistory: false, replaceHistory: isInitial, instant: true });
  }

  applyHashRoute({ isInitial: true, state: window.history.state });
  window.addEventListener("popstate", (ev) => {
    if (ui.skipNextPopState) {
      ui.skipNextPopState = false;
      return;
    }
    applyHashRoute({ state: ev.state, fromPop: true });
  });
  window.addEventListener("hashchange", () => {
    if (ui.skipNextPopState) return;
    if (!window.history.state?.beModal) applyHashRoute({ state: window.history.state, fromPop: false });
  });

  onStorageError((msg) => toast(`⚠️ ${msg}`, 5000));
  window.addEventListener("storage", (ev) => {
    if (ev.key === "brahmin_ekta_db_v2") {
      if (reloadFromLocalStorage()) {
        renderApp();
      }
    }
  });

  // Gentle auto-rotation for home carousel (every 6s)
  ui.lastTimer = setInterval(() => {
    const s = getSession();
    if (s.view === "user" && s.screen === "home" && !ui.modal) {
      const len = getDb().banners.filter((b) => b.placement === "carousel" && b.active).length;
      if (len > 1) {
        ui.slideIdx = (ui.slideIdx + 1) % len;
        const track = document.querySelector(".be-carousel__track");
        if (track) track.style.transform = `translateX(-${ui.slideIdx * 100}%)`;
        document.querySelectorAll(".be-carousel__dots button").forEach((dot, i) => {
          dot.classList.toggle("is-active", i === ui.slideIdx);
        });
      }
    }
  }, 6000);
}

boot();
