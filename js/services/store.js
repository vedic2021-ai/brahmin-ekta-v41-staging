/* ============================================================================
   BRAHMIN EKTA v4.0.0 — Central Reactive Dual-Mode Store
   - Dual-Mode Architecture:
       * CLOUD MODE (when js/firebase-config.js is configured):
         Real Firebase Spark Free Auth + Cloud Firestore onSnapshot live sync.
         Firestore is the SINGLE SOURCE OF TRUTH for roles & adminRole.
         Client-side First Super Admin setup is HARD-BLOCKED in Cloud Mode.
       * LOCAL MODE (when js/firebase-config.js is empty):
         Honest Standalone Local Storage mode (NO fake cloud sync claims!).
   - Real Web Crypto PBKDF2-SHA256 PIN hashing (ZERO plain-text PINs)
   - 5-attempt lockout with 15-min timer (local UX guard in Cloud Mode;
     real brute-force limiting handled by Firebase Auth rate limits)
   - Full Admin RBAC + Inline CRUD + Audit Log + CSV/JSON Backup & Restore
     + One-Click Local -> Cloud Migration + Spark 80% Quota Monitor
   ============================================================================ */

import {
  hashPin,
  verifyPinHash,
  hashMobileIndex,
  hashTextSha256,
  cleanMobile,
  isValidMobile,
  validatePin,
  validateUserSimplePin,
  uid,
  MAX_PIN_ATTEMPTS,
  LOCKOUT_MS,
} from "../utils/crypto.js";
import { inspectVideoUrl } from "../utils/media.js";
import {
  ADMIN_ROLES,
  SEED_DESIGNATIONS,
  SEED_BANNERS,
  SEED_POSTS,
  SEED_NOTIFICATIONS,
  SEED_SETTINGS,
  SEED_ORG_PROFILE,
  SEED_COMMITTEES,
  SEED_CATEGORIES,
  SEED_LISTINGS,
  SEED_ANNOUNCEMENTS,
  SEED_GALLERY,
  SEED_HOME_SECTIONS,
  SEED_MENU_ITEMS,
  SEED_MAIN_OFFICE,
  SEED_POLLS,
} from "../data/seed.js";
import { formatLocation, getStateByCode, getStateByName } from "../data/india-locations.js";
import {
  isFirebaseConfigured,
  initFirebaseSpark,
  clearCloudListeners,
  fbOnAuthChanged,
  fbGetUserProfile,
  fbRegisterUser,
  fbSignInUser,
  fbChangePassword,
  fbSignOut,
  fbSubscribePublic,
  fbSubscribeUser,
  fbSubscribeComments,
  fbAddComment,
  fbUpdateComment,
  fbDeleteComment,
  fbPutDoc,
  fbPatchDoc,
  fbDeleteDoc,
  fbPutPublicVerification,
  fbPutPublicOfficer,
  fbDeletePublicOfficer,
  fbCastPollVote,
  fbGetMyPollVote,
  fbSubscribeMyPollVote,
  fbSubscribePollTally,
  fbInitPollTallies,
  fbAddListingComment,
  fbSubscribeListingComments,
  fbDeleteListingComment,
  fbVerifyPublicCode,
  fbWriteAuditLog,
  fbSubmitPinResetRequest,
  fbMigrateLocalToCloud,
  getSparkMetrics,
  SPARK_QUOTA_LIMITS,
} from "./firebase-adapter.js";

const STORAGE_KEY = "brahmin_ekta_db_v2";
const SESSION_KEY = "brahmin_ekta_session_v2";
const CLOUD_LOCK_KEY = "brahmin_ekta_cloud_locks_v4";

let listeners = new Set();
let db = null;
let session = { userId: null, view: "user", screen: "home", adminMod: "dashboard", params: {} };
let cloudStatus = {
  mode: isFirebaseConfigured() ? "cloud" : "local",
  state: isFirebaseConfigured() ? "initializing" : "standalone",
  online: typeof navigator !== "undefined" ? navigator.onLine !== false : true,
  lastSyncAt: 0,
  error: "",
};

let _authUnsub = null;
let _commentSubs = new Set();
let _pollTallySubs = new Map(); // pollId -> unsub
let _myVoteSubs = new Map();    // `${pollId}:${uid}` -> unsub
let _pollTallies = {};          // pollId -> { optionId: count } | null
let _myPollVotes = {};          // `${pollId}:${uid}` -> optionId | ""
let _votingInFlight = new Set(); // `${pollId}:${uid}`
let _cloudTestOverride = null; // Node unit test override for isCloudMode

export { getSparkMetrics, SPARK_QUOTA_LIMITS };

export function __setCloudModeOverride(val) {
  _cloudTestOverride = val;
  cloudStatus.mode = isCloudMode() ? "cloud" : "local";
}

export function isCloudMode() {
  if (_cloudTestOverride !== null) return Boolean(_cloudTestOverride);
  return isFirebaseConfigured();
}

export function getCloudStatus() {
  return { ...cloudStatus, mode: isCloudMode() ? "cloud" : "local", metrics: getSparkMetrics() };
}

export function setOnlineStatus(online) {
  cloudStatus.online = Boolean(online);
  if (cloudStatus.online && isCloudMode() && cloudStatus.state === "offline") {
    cloudStatus.state = "connected";
    cloudStatus.error = "";
  } else if (!cloudStatus.online && isCloudMode()) {
    cloudStatus.state = "offline";
  }
  emit(false);
}

function emit(persist = true) {
  if (persist) save();
  for (const fn of listeners) fn(db, session);
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getDb() { return db; }
export function getSession() { return session; }

let _storageErrHandler = null;
export function onStorageError(fn) { _storageErrHandler = typeof fn === "function" ? fn : null; }

function readLocalStorage(key) {
  try { return typeof localStorage !== "undefined" ? localStorage.getItem(key) : null; }
  catch { return null; }
}

function writeLocalStorage(key, val) {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(key, val);
    return true;
  } catch (e) {
    console.warn("LocalStorage quota warning:", e);
    if (_storageErrHandler) {
      _storageErrHandler("ब्राउज़र स्टोरेज भर गया है (Quota Full)! कृपया पुरानी बड़ी फ़ोटो हटाएँ या Firebase कनेक्ट करें।");
    }
    return false;
  }
}

export function resolveStateCode(location) {
  const raw = typeof location === "string" ? location : (location?.state || "");
  const st = getStateByCode(raw) || getStateByName(raw);
  return st?.code || "IND";
}

export function generateStateMemberNo(location) {
  const code = resolveStateCode(location);
  const prefix = `BE-${code}-`;
  if (!db.stateMemberSeq || typeof db.stateMemberSeq !== "object") db.stateMemberSeq = {};
  const existingNums = new Set();
  let maxForCode = Number(db.stateMemberSeq[code] || 0);
  for (const u of db.users || []) {
    const no = String(u.memberNo || "").toUpperCase();
    if (!no) continue;
    existingNums.add(no);
    if (no.startsWith(prefix)) {
      const n = parseInt(no.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxForCode) maxForCode = n;
    }
  }
  let seq = maxForCode + 1;
  let candidate = `${prefix}${String(seq).padStart(4, "0")}`;
  while (existingNums.has(candidate)) {
    seq += 1;
    candidate = `${prefix}${String(seq).padStart(4, "0")}`;
  }
  db.stateMemberSeq[code] = seq;
  db.nextMemberSeq = Math.max(Number(db.nextMemberSeq || 1), (db.users || []).length + 1);
  return candidate;
}

export function generateStateOfficerNo(location) {
  const code = resolveStateCode(location);
  const prefix = `BE-OFF-${code}-`;
  const existing = new Set();
  let maxNum = 0;
  for (const a of db.leaderApps || []) {
    const no = String(a.officerNo || "").toUpperCase();
    if (no) existing.add(no);
    if (no.startsWith(prefix)) {
      const n = parseInt(no.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  for (const l of db.appointmentLetters || []) {
    const no = String(l.letterNo || "").toUpperCase();
    if (no) existing.add(no);
    if (no.startsWith(prefix)) {
      const n = parseInt(no.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  let seq = Math.max(maxNum + 1, Number(db.nextOfficerSeq || 1));
  let candidate = `${prefix}${String(seq).padStart(4, "0")}`;
  while (existing.has(candidate)) {
    seq += 1;
    candidate = `${prefix}${String(seq).padStart(4, "0")}`;
  }
  db.nextOfficerSeq = seq + 1;
  return candidate;
}

export function save() {
  // In Cloud Mode, localStorage is ONLY a lightweight cache (never primary DB for roles/PINs).
  try {
    if (isCloudMode()) {
      const safeSession = { ...session, view: session.view === "admin" ? "user" : session.view };
      writeLocalStorage(SESSION_KEY, JSON.stringify(safeSession));
      writeLocalStorage(STORAGE_KEY, JSON.stringify(db));
    } else {
      const okDb = writeLocalStorage(STORAGE_KEY, JSON.stringify(db));
      writeLocalStorage(SESSION_KEY, JSON.stringify(session));
      return okDb;
    }
  } catch (e) {
    console.warn("Save warning:", e);
    if (_storageErrHandler) _storageErrHandler("डेटा सेव करने में त्रुटि आई। कृपया पुनः प्रयास करें।");
    return false;
  }
  return true;
}

export function estimateStorageUsage() {
  try {
    const raw = readLocalStorage(STORAGE_KEY) || "";
    const bytes = new Blob([raw]).size;
    return {
      bytes,
      kb: (bytes / 1024).toFixed(1),
      mb: (bytes / (1024 * 1024)).toFixed(2),
      maxMbLocal: 5.0,
      pctLocal: Math.min(100, Math.round((bytes / (5 * 1024 * 1024)) * 100)),
      docsApprox:
        (db?.users?.length || 0) +
        (db?.posts?.length || 0) +
        (db?.banners?.length || 0) +
        (db?.leaderApps?.length || 0) +
        (db?.reports?.length || 0) +
        (db?.notifications?.length || 0),
    };
  } catch {
    return { bytes: 0, kb: "0", mb: "0.00", maxMbLocal: 5.0, pctLocal: 0, docsApprox: 0 };
  }
}

async function buildInitialDb() {
  return {
    version: 5,
    nextMemberSeq: 1,
    stateMemberSeq: {},
    nextOfficerSeq: 1,
    nextReportSeq: 1,
    appointmentLetters: [],
    users: [],
    mobileIndex: {},
    orgProfile: structuredClone(SEED_ORG_PROFILE),
    committees: structuredClone(SEED_COMMITTEES),
    designations: structuredClone(SEED_DESIGNATIONS),
    customLocations: [],
    leaderApps: [],
    leaderRequests: [],
    categories: structuredClone(SEED_CATEGORIES),
    listings: structuredClone(SEED_LISTINGS),
    banners: structuredClone(SEED_BANNERS),
    posts: structuredClone(SEED_POSTS),
    announcements: structuredClone(SEED_ANNOUNCEMENTS),
    gallery: structuredClone(SEED_GALLERY),
    homeSections: structuredClone(SEED_HOME_SECTIONS),
    menuItems: structuredClone(SEED_MENU_ITEMS),
    notifications: structuredClone(SEED_NOTIFICATIONS),
    reports: [],
    pinRequests: [],
    loginLog: [],
    auditLogs: [
      { id: uid("au"), actorName: "System", actorRole: "system", action: "ब्राह्मण एकता v4.1.0 प्रारंभ हुआ (Separate User & Admin Control Center)", target: "Database", at: Date.now() },
    ],
    rolePerms: Object.fromEntries(
      Object.entries(ADMIN_ROLES).map(([k, v]) => [k, v.mods ? [...v.mods] : ["*"]])
    ),
    settings: structuredClone(SEED_SETTINGS),
  };
}

function getCloudLockMap() {
  try { return JSON.parse(readLocalStorage(CLOUD_LOCK_KEY) || "{}"); }
  catch { return {}; }
}
function saveCloudLockMap(map) {
  writeLocalStorage(CLOUD_LOCK_KEY, JSON.stringify(map));
}

function markSynced() {
  cloudStatus.lastSyncAt = Date.now();
  cloudStatus.state = cloudStatus.online ? "connected" : "offline";
  cloudStatus.error = "";
}

function reportCloudErr(err) {
  cloudStatus.error = err?.message || String(err || "Cloud sync error");
  console.warn("[BRAHMIN EKTA Cloud Sync]:", cloudStatus.error);
  emit(false);
}

function runCloud(promise) {
  if (!isCloudMode()) return Promise.resolve();
  return promise
    .then(() => { markSynced(); emit(true); })
    .catch((err) => { reportCloudErr(err); });
}

function upsertById(arr, item) {
  const idx = arr.findIndex((x) => x.id === item.id);
  if (idx >= 0) arr[idx] = { ...arr[idx], ...item };
  else arr.push(item);
}

function clearPollSubscriptions() {
  for (const entry of _pollTallySubs.values()) { try { (entry?.unsub || entry)(); } catch (_) {} }
  _pollTallySubs.clear();
  for (const fn of _myVoteSubs.values()) { try { fn(); } catch (_) {} }
  _myVoteSubs.clear();
}

export function isPollVoteInFlight(pollId) {
  const uidNow = session?.userId || "";
  return Boolean(pollId && uidNow && _votingInFlight.has(`${pollId}:${uidNow}`));
}

function hydratePollWithSync(rawPoll) {
  if (!rawPoll || !rawPoll.id) return rawPoll;
  const pid = rawPoll.id;
  const tally = _pollTallies[pid]; // undefined | null | { optionId: count }
  const voters = { ...(rawPoll.voters && typeof rawPoll.voters === "object" ? rawPoll.voters : {}) };
  const uidNow = session?.userId || "";
  if (uidNow && Object.prototype.hasOwnProperty.call(_myPollVotes, `${pid}:${uidNow}`)) {
    const chosen = _myPollVotes[`${pid}:${uidNow}`];
    if (chosen) voters[uidNow] = chosen;
    else delete voters[uidNow];
  }
  const options = Array.isArray(rawPoll.options)
    ? rawPoll.options.map((o) => ({
        ...o,
        votes: tally && typeof tally === "object" && Object.prototype.hasOwnProperty.call(tally, o.id)
          ? Number(tally[o.id] || 0)
          : Number(o.votes || 0),
      }))
    : [];
  return {
    ...rawPoll,
    options,
    voters,
    tallyRestricted: tally === null,
    tallyLoaded: tally !== undefined,
  };
}

function reapplyPollHydration(emitFlag = false) {
  if (!db || !Array.isArray(db.polls)) return;
  db.polls = db.polls.map((p) => hydratePollWithSync(p));
  if (emitFlag) { markSynced(); emit(true); }
}

function syncPollSubscriptions(pollsList) {
  if (!isCloudMode() || !Array.isArray(pollsList)) return;
  const activeIds = new Set(pollsList.map((p) => p?.id).filter(Boolean));
  // Cleanup stale tally subscriptions
  for (const [pid, entry] of _pollTallySubs.entries()) {
    if (!activeIds.has(pid)) {
      try { (entry?.unsub || entry)(); } catch (_) {}
      _pollTallySubs.delete(pid);
    }
  }
  const uidNow = session?.userId || "";
  // Cleanup stale ballot subscriptions (or ones for previous user)
  for (const [key, unsub] of _myVoteSubs.entries()) {
    const [pid, kUid] = key.split(":");
    if (!activeIds.has(pid) || kUid !== uidNow) {
      try { unsub(); } catch (_) {}
      _myVoteSubs.delete(key);
    }
  }
  for (const p of pollsList) {
    if (!p?.id) continue;
    const pid = p.id;
    const optionIds = (p.options || []).map((o) => o?.id).filter(Boolean);
    const sig = `${pid}|${optionIds.join(",")}|${p.showResults ? 1 : 0}|${p.status || "active"}`;
    const prev = _pollTallySubs.get(pid);
    if (!prev || prev.sig !== sig) {
      if (prev?.unsub) { try { prev.unsub(); } catch (_) {} }
      const unsub = fbSubscribePollTally(pid, optionIds, (tallyMap) => {
        _pollTallies[pid] = tallyMap;
        reapplyPollHydration(true);
      });
      _pollTallySubs.set(pid, { sig, unsub });
    }
    if (uidNow) {
      const vKey = `${pid}:${uidNow}`;
      if (!_myVoteSubs.has(vKey)) {
        const unsub = fbSubscribeMyPollVote(pid, uidNow, (ballot) => {
          _myPollVotes[vKey] = ballot?.optionId || "";
          reapplyPollHydration(true);
        });
        _myVoteSubs.set(vKey, unsub);
      }
    }
  }
}

function bindCloudSubscriptions() {
  clearCloudListeners();
  clearPollSubscriptions();
  _commentSubs.clear();

  fbSubscribePublic({
    onBanners: (list) => {
      if (list.length) db.banners = list;
      markSynced(); emit(true);
    },
    onDesignations: (list) => {
      if (list.length) db.designations = list;
      markSynced(); emit(true);
    },
    onCustomLocations: (list) => {
      db.customLocations = list;
      markSynced(); emit(true);
    },
    onSettings: (s) => {
      const next = { ...db.settings, ...s };
      if (!next.shareMessage || /अखिल भारतीय डिजिटल प्लेटफॉर्म से निःशुल्क जुड़ें|brahmin-ekta-in\.web\.app/i.test(String(next.shareMessage))) {
        next.shareMessage = SEED_SETTINGS.shareMessage;
      }
      if (/brahmin-ekta-in\.web\.app/i.test(String(next.appDownloadUrl || ""))) {
        next.appDownloadUrl = "";
      }
      db.settings = next;
      markSynced(); emit(true);
    },
    onOrgProfile: (op) => {
      db.orgProfile = { ...(db.orgProfile || {}), ...op };
      markSynced(); emit(true);
    },
    onMainOffice: (mo) => {
      db.mainOffice = { ...structuredClone(SEED_MAIN_OFFICE), ...(db.mainOffice || {}), ...mo, id: "main_office" };
      markSynced(); emit(true);
    },
    onPosts: (list) => {
      // Preserve loaded subcollection comments per post
      const prevMap = new Map((db.posts || []).map((p) => [p.id, p.comments || []]));
      db.posts = list.map((p) => ({
        ...p,
        likes: Array.isArray(p.likes) ? p.likes : [],
        reports: Array.isArray(p.reports) ? p.reports : [],
        comments: Array.isArray(p.comments) && p.comments.length ? p.comments : (prevMap.get(p.id) || []),
      }));
      markSynced(); emit(true);
    },
    onListings: (list) => {
      // Preserve loaded subcollection comments and never wipe Admin's pending/rejected queue!
      const prevMap = new Map((db.listings || []).map((l) => [l.id, l.comments || []]));
      const isAdm = canAccessAdmin(currentUser());
      const keepExtra = (db.listings || []).filter((l) =>
        isAdm
          ? !(l.published && l.status === "approved")
          : l.authorId === session.userId && !(l.published && l.status === "approved")
      );
      const merged = new Map();
      list.forEach((l) =>
        merged.set(l.id, {
          ...l,
          likes: Array.isArray(l.likes) ? l.likes : [],
          comments: Array.isArray(l.comments) && l.comments.length ? l.comments : (prevMap.get(l.id) || []),
        })
      );
      keepExtra.forEach((l) => {
        if (!merged.has(l.id)) merged.set(l.id, l);
      });
      db.listings = [...merged.values()];
      markSynced(); emit(true);
    },
    onAnnouncements: (list) => {
      db.announcements = list;
      markSynced(); emit(true);
    },
    onGallery: (list) => {
      db.gallery = list;
      markSynced(); emit(true);
    },
    onCategories: (list) => {
      if (list.length) db.categories = list;
      markSynced(); emit(true);
    },
    onCommittees: (list) => {
      db.committees = list;
      markSynced(); emit(true);
    },
    onPolls: (list) => {
      db.polls = list.map((p) => hydratePollWithSync(p));
      syncPollSubscriptions(db.polls);
      markSynced(); emit(true);
    },
  });

  if (_authUnsub) { try { _authUnsub(); } catch (_) {} }
  _authUnsub = fbOnAuthChanged(async (fbUser) => {
    if (!fbUser) {
      session.userId = null;
      _myPollVotes = {};
      clearPollSubscriptions();
      syncPollSubscriptions(db.polls || []);
      if (session.view === "admin") session.view = "user";
      markSynced(); emit(true);
      return;
    }
    try {
      const profile = await fbGetUserProfile(fbUser.uid);
      if (!profile || profile.status === "suspended") {
        await fbSignOut();
        session.userId = null;
        _myPollVotes = {};
        session.view = "user";
        emit(true);
        return;
      }
      upsertById(db.users, profile);
      session.userId = profile.id;
      syncPollSubscriptions(db.polls || []);
      const isAdm = canAccessAdmin(profile);
      fbSubscribeUser(profile.id, isAdm, {
        onMe: (me) => { upsertById(db.users, me); markSynced(); emit(true); },
        onNotifications: (list) => { db.notifications = list; markSynced(); emit(true); },
        onApprovedLeaders: (list) => {
          const others = db.leaderApps.filter((a) => a.status !== "approved");
          db.leaderApps = [...list, ...others.filter((o) => !list.some((l) => l.id === o.id))];
          markSynced(); emit(true);
        },
        onMyLeaderApps: (list) => {
          const approved = db.leaderApps.filter((a) => a.status === "approved");
          db.leaderApps = [...list, ...approved.filter((o) => !list.some((x) => x.id === o.id))];
          markSynced(); emit(true);
        },
        onMyListings: (list) => {
          const pub = (db.listings || []).filter((l) => l.published && l.status === "approved");
          const merged = new Map();
          pub.forEach((l) => merged.set(l.id, l));
          list.forEach((l) => merged.set(l.id, l));
          db.listings = [...merged.values()];
          markSynced(); emit(true);
        },
        onMyAppointmentLetters: (list) => {
          db.appointmentLetters = list;
          markSynced(); emit(true);
        },
        onReports: (list) => { db.reports = list; markSynced(); emit(true); },
        onAllUsers: (list) => { db.users = list; markSynced(); emit(true); },
        onAllLeaderApps: (list) => { db.leaderApps = list; markSynced(); emit(true); },
        onLeaderRequests: (list) => { db.leaderRequests = list; markSynced(); emit(true); },
        onPinRequests: (list) => { db.pinRequests = list; markSynced(); emit(true); },
        onAuditLogs: (list) => { db.auditLogs = list; markSynced(); emit(true); },
        onLoginLog: (list) => { db.loginLog = list; markSynced(); emit(true); },
        onAllPosts: (list) => {
          const prevMap = new Map((db.posts || []).map((p) => [p.id, p.comments || []]));
          db.posts = list.map((p) => ({
            ...p,
            likes: Array.isArray(p.likes) ? p.likes : [],
            reports: Array.isArray(p.reports) ? p.reports : [],
            comments: Array.isArray(p.comments) && p.comments.length ? p.comments : (prevMap.get(p.id) || []),
          }));
          markSynced(); emit(true);
        },
        onAllListings: (list) => {
          const prevMap = new Map((db.listings || []).map((l) => [l.id, l.comments || []]));
          db.listings = list.map((l) => ({
            ...l,
            likes: Array.isArray(l.likes) ? l.likes : [],
            comments: Array.isArray(l.comments) && l.comments.length ? l.comments : (prevMap.get(l.id) || []),
          }));
          markSynced(); emit(true);
        },
        onAllAppointmentLetters: (list) => { db.appointmentLetters = list; markSynced(); emit(true); },
        onAllPolls: (list) => {
          db.polls = list.map((p) => hydratePollWithSync(p));
          syncPollSubscriptions(db.polls);
          markSynced(); emit(true);
        },
        onAllAnnouncements: (list) => { db.announcements = list; markSynced(); emit(true); },
        onAllGallery: (list) => { db.gallery = list; markSynced(); emit(true); },
      });
      markSynced(); emit(true);
    } catch (err) {
      reportCloudErr(err);
    }
  });
}

export function subscribePostComments(postId) {
  if (!isCloudMode() || !postId || _commentSubs.has(postId)) return;
  _commentSubs.add(postId);
  fbSubscribeComments(postId, (comments) => {
    const p = db.posts.find((x) => x.id === postId);
    if (p) {
      p.comments = comments;
      markSynced(); emit(false);
    }
  }, canAccessAdmin(currentUser())).catch((err) => {
    _commentSubs.delete(postId);
    reportCloudErr(err);
  });
}

export function subscribeListingComments(listingId) {
  const key = `lst:${listingId}`;
  if (!isCloudMode() || !listingId || _commentSubs.has(key)) return;
  _commentSubs.add(key);
  fbSubscribeListingComments(listingId, (comments) => {
    const l = (db.listings || []).find((x) => x.id === listingId);
    if (l) {
      l.comments = comments;
      markSynced(); emit(false);
    }
  }, canAccessAdmin(currentUser())).catch((err) => {
    _commentSubs.delete(key);
    reportCloudErr(err);
  });
}

export function deleteListingComment(listingId, commentId) {
  const l = (db.listings || []).find((x) => x.id === listingId);
  if (!l || !Array.isArray(l.comments)) return;
  const u = currentUser();
  const c = l.comments.find((z) => z.id === commentId);
  if (!c || !u) return;
  if (!canAccessAdmin(u) && c.userId !== u.id) {
    throw new Error("केवल Admin या कमेंट लिखने वाले सदस्य ही इसे हटा सकते हैं।");
  }
  l.comments = l.comments.filter((z) => z.id !== commentId);
  if (isCloudMode()) runCloud(fbDeleteListingComment(listingId, commentId));
  addAudit("लिस्टिंग कमेंट हटाया", `${listingId}/${commentId}`);
  emit();
}

export function hasSuperAdmin() {
  return Boolean(db && Array.isArray(db.users) && db.users.some((u) => u.adminRole === "super"));
}

export async function setupFirstSuperAdmin({ name, mobile, pin, confirmPin, location }) {
  // CRITICAL SECURITY RULE: In Cloud Mode, client-side Super Admin creation is HARD-BLOCKED!
  if (isCloudMode()) {
    throw new Error(
      "⛔ सुरक्षा नियम: Cloud Mode में वेब फ़ॉर्म से Super Admin नहीं बनाया जा सकता। कृपया Firebase Console -> Firestore -> users/{uid} में adminRole: 'super' सेट करें (देखें docs/PHASE3_MANUAL_FIREBASE_SETUP.md)।"
    );
  }
  if (hasSuperAdmin()) {
    throw new Error("Super Admin पहले से स्थापित है। कृपया सामान्य Admin Login करें।");
  }
  const m = cleanMobile(mobile);
  if (!isValidMobile(m)) throw new Error("वैध 10-अंकीय मोबाइल नंबर दर्ज करें।");
  if (!String(name || "").trim() || name.trim().length < 2) throw new Error("कृपया पूरा नाम दर्ज करें।");
  if (!location?.state || !location?.district) throw new Error("कृपया राज्य और जिला चुनें।");
  const pinErr = validatePin(pin, confirmPin, m);
  if (pinErr) throw new Error(pinErr);

  const mHash = await hashMobileIndex(m);
  const pHash = await hashPin(pin);
  const id = uid("adm");
  const adminUser = {
    id,
    name: name.trim(),
    mobile: m,
    mobileHash: mHash,
    pinHash: pHash,
    role: "admin",
    adminRole: "super",
    status: "active",
    isMember: true,
    memberNo: generateStateMemberNo(location),
    memberStatus: "approved",
    memberSince: new Date().toLocaleDateString("en-IN"),
    gotra: "",
    bloodGroup: "",
    bio: "प्रथम मुख्य प्रशासक, ब्राह्मण एकता",
    photo: "",
    location: {
      state: location.state,
      district: location.district,
      block: String(location.block || "").trim(),
      localArea: String(location.localArea || "").trim(),
    },
    pinAttempts: 0,
    lockedUntil: 0,
    createdAt: Date.now(),
  };
  db.users.push(adminUser);
  db.mobileIndex[mHash] = id;
  addAudit("प्रथम Super Admin खाता स्थापित किया गया", adminUser.name);
  session.userId = id;
  session.view = "admin";
  session.adminMod = "dashboard";
  emit();
  return adminUser;
}

export async function initStore() {
  const FRESH_EPOCH = "v4.4.0-fresh-1";
  const FRESH_KEY = "be_fresh_reset_epoch";
  let didFreshReset = false;
  try {
    if (readLocalStorage(FRESH_KEY) !== FRESH_EPOCH) {
      didFreshReset = true;
      // Clear stale user sessions, locks, welcome logs, dedupe & forgot-PIN test artifacts
      const clearLocal = [
        SESSION_KEY, CLOUD_LOCK_KEY,
        "be_secq_meta_v1", "be_welcome_logs_v1", "be_welcome_dedupe_v1",
        "be_welcome_consent_v1",
      ];
      for (const k of clearLocal) {
        try { localStorage.removeItem(k); } catch (_) {}
      }
      try {
        sessionStorage.removeItem("be_reg_success_v1");
        sessionStorage.removeItem("be_pending_wa_v1");
      } catch (_) {}
    }
    const raw = readLocalStorage(STORAGE_KEY);
    if (raw) db = JSON.parse(raw);
    if (!didFreshReset) {
      const rawSes = readLocalStorage(SESSION_KEY);
      if (rawSes) session = { ...session, ...JSON.parse(rawSes) };
    }
  } catch (e) {
    console.warn("Failed reading saved local state:", e);
  }
  if (!db || !Array.isArray(db.users)) {
    db = await buildInitialDb();
    save();
  }
  if (didFreshReset) {
    // Strictly keep Admin accounts & real Admin/Org/Main Office listings; purge old test users & fake/user listings
    db.users = (db.users || []).filter((u) => u && (u.role === "admin" || u.adminRole === "super"));
    const keptUserIds = new Set(db.users.map((u) => u.id));
    db.mobileIndex = Object.fromEntries(
      Object.entries(db.mobileIndex || {}).filter(([, uid]) => keptUserIds.has(uid))
    );
    db.listings = (db.listings || []).filter(
      (l) => l && !l.isDemo && !["lst1", "lst2"].includes(l.id) && l.sourceType !== "user"
    );
    db.posts = (db.posts || []).filter((p) => p && p.id !== "p2");
    db.loginLog = [];
    db.pinRequests = [];
    db.reports = [];
    db.leaderApps = (db.leaderApps || []).filter((a) => keptUserIds.has(a.userId));
    db.leaderRequests = [];
    db.appointmentLetters = (db.appointmentLetters || []).filter((a) => keptUserIds.has(a.userId));
    if (!db.mainOffice) db.mainOffice = structuredClone(SEED_MAIN_OFFICE);
    if (!db.settings || typeof db.settings !== "object") db.settings = structuredClone(SEED_SETTINGS);
    session = { userId: null, view: "user", screen: "splash", adminMod: "dashboard", params: {} };
    writeLocalStorage(FRESH_KEY, FRESH_EPOCH);
    save();
  }
  // Ensure defaults exist on older caches + safe one-time v4.1.3 clean Home migration
  db.customLocations = db.customLocations || [];
  db.orgProfile = { ...structuredClone(SEED_ORG_PROFILE), ...(db.orgProfile || {}) };
  if (!Array.isArray(db.committees)) db.committees = structuredClone(SEED_COMMITTEES);
  if (!Array.isArray(db.categories)) db.categories = structuredClone(SEED_CATEGORIES);
  if (!Array.isArray(db.listings)) db.listings = structuredClone(SEED_LISTINGS);
  if (!Array.isArray(db.announcements)) db.announcements = structuredClone(SEED_ANNOUNCEMENTS);
  if (!Array.isArray(db.gallery)) db.gallery = structuredClone(SEED_GALLERY);
  let didUiMigrate = false;
  if (db.uiRev !== "ux-r2" && db.uiRev !== "ux-r3") {
    db.homeSections = structuredClone(SEED_HOME_SECTIONS);
    db.menuItems = structuredClone(SEED_MENU_ITEMS);
    db.uiVersion = "4.1.2";
    db.uiRev = "ux-r2";
    didUiMigrate = true;
  }
  if (!Array.isArray(db.homeSections)) db.homeSections = structuredClone(SEED_HOME_SECTIONS);
  for (const sec of SEED_HOME_SECTIONS) {
    if (!db.homeSections.some((s) => s.id === sec.id)) db.homeSections.push(structuredClone(sec));
  }
  if (db.uiRev !== "ux-r3") {
    if (!db.settings) db.settings = structuredClone(SEED_SETTINGS);
    db.settings.galleryEnabled = false;
    const gSec = db.homeSections.find((s) => s.id === "gallerySection");
    if (gSec) gSec.enabled = false;
    const cta = db.homeSections.find((s) => s.id === "listCtaStrip");
    if (cta) {
      cta.enabled = true;
      cta.order = 2;
      for (const s of db.homeSections) {
        if (s.id === "carousel") s.order = 1;
        else if (s.id !== "listCtaStrip" && (s.order ?? 99) >= 2 && s.order < 20) s.order = (s.order || 2) + 1;
      }
    }
    if (Array.isArray(db.menuItems)) {
      const mGal = db.menuItems.find((m) => m.screen === "gallery" || m.id === "m_gal");
      if (mGal) mGal.enabled = false;
    }
    db.uiRev = "ux-r3";
    didUiMigrate = true;
  }
  if (db.uiRev !== "ux-r4") {
    if (!db.settings) db.settings = structuredClone(SEED_SETTINGS);
    db.settings.tagline = "संगठन अनेक, लक्ष्य एक! • एकता ही हमारा बल!";
    db.uiRev = "ux-r4";
    didUiMigrate = true;
  }
  if (!Array.isArray(db.menuItems)) db.menuItems = structuredClone(SEED_MENU_ITEMS);
  if (!db.mainOffice || typeof db.mainOffice !== "object") db.mainOffice = structuredClone(SEED_MAIN_OFFICE);
  if (!Array.isArray(db.polls)) db.polls = structuredClone(SEED_POLLS);
  if (!db.stateMemberSeq || typeof db.stateMemberSeq !== "object") db.stateMemberSeq = {};
  if (!Array.isArray(db.appointmentLetters)) db.appointmentLetters = [];
  if (didUiMigrate) save();
  // Ensure every approved leaderApp has a contiguous order integer
  const approvedApps = (db.leaderApps || []).filter((a) => a.status === "approved");
  if (approvedApps.some((a) => typeof a.order !== "number")) {
    approvedApps.forEach((a, i) => { a.order = i + 1; });
  }
  // Ensure every listing has v4.1.3 defaults (likes, comments, sourceType, listingType, contiguous order)
  const listingsArr = db.listings || [];
  for (let i = 0; i < listingsArr.length; i++) {
    const l = listingsArr[i];
    if (!Array.isArray(l.likes)) l.likes = [];
    if (!Array.isArray(l.comments)) l.comments = [];
    if (!l.listingType) l.listingType = l.videoUrl ? "video" : l.image ? "photo" : "text";
    if (!l.sourceType) l.sourceType = "admin";
    if (!l.aspectRatio) l.aspectRatio = "16:9";
    if (typeof l.order !== "number" || Number.isNaN(l.order) || l.order <= 0) l.order = i + 1;
  }
  db.rolePerms = db.rolePerms || Object.fromEntries(
    Object.entries(ADMIN_ROLES).map(([k, v]) => [k, v.mods ? [...v.mods] : ["*"]])
  );
  db.settings = { ...structuredClone(SEED_SETTINGS), ...(db.settings || {}) };

  if (isCloudMode()) {
    cloudStatus.mode = "cloud";
    cloudStatus.state = "initializing";
    try {
      await initFirebaseSpark();
      bindCloudSubscriptions();
      cloudStatus.state = cloudStatus.online ? "connected" : "offline";
      cloudStatus.error = "";
    } catch (err) {
      cloudStatus.state = "error";
      cloudStatus.error = err?.message || "Firebase प्रारंभ करने में त्रुटि";
      console.warn("[BRAHMIN EKTA Firebase init]:", cloudStatus.error);
    }
  } else {
    cloudStatus.mode = "local";
    cloudStatus.state = "standalone";
    if (session.userId && !db.users.some((u) => u.id === session.userId)) {
      session.userId = null;
      session.view = "user";
      session.screen = "login";
    }
  }

  if (!session.userId && !["splash", "login", "register", "newpin", "verify", "adminlogin"].includes(session.screen)) {
    session.screen = "splash";
  }
  return { db, session };
}

/** Normalize any URL hash (#admin, #admin/, #Admin, #admin?ref=1, #admin/users, #verify?code=...) */
export function parseHashRoute(rawHash = "") {
  const raw = String(rawHash || "").trim();
  const noHash = raw.startsWith("#") ? raw.slice(1) : raw;
  const [pathPart = "", queryPart = ""] = noHash.split("?");
  const path = pathPart.toLowerCase().replace(/^\/+/, "").replace(/\/+$/, "");
  const query = new URLSearchParams(queryPart);
  return { path, query };
}

export function isAdminHash(rawHash = "") {
  const { path } = parseHashRoute(rawHash);
  return path === "admin" || path.startsWith("admin/");
}

export function sanitizeHistoryParams(params = {}) {
  if (!params || typeof params !== "object") return {};
  const allow = [
    "postId", "code", "q", "state", "status", "role", "kind", "category",
    "album", "level", "tab", "replyTo", "mobile", "userName", "type",
    "mode", "sourceType", "mq", "preselectUserId", "editOfficerId", "displayName",
    "editBannerId", "editPostId", "editListingId", "editCatId",
    "editAnnId", "editGalId", "editComId", "editDesigId", "editPollId",
    "page", "mstatus", "mrole", "editApptId", "editMemberId",
  ];
  const out = {};
  for (const k of allow) {
    if (params[k] !== undefined && params[k] !== null && params[k] !== "") {
      out[k] = String(params[k]);
    }
  }
  return out;
}

export function buildHashForState(view, screen, adminMod, params = {}) {
  if (view === "admin") {
    return `#admin/${encodeURIComponent(adminMod || "dashboard")}`;
  }
  if (screen === "adminlogin") return "#admin";
  if (screen === "verify") {
    return params?.code ? `#verify?code=${encodeURIComponent(params.code)}` : "#verify";
  }
  if (screen === "post" && params?.postId) {
    return `#post/${encodeURIComponent(params.postId)}`;
  }
  return `#${encodeURIComponent(screen || "splash")}`;
}

let _historyDepth = 0;
export function getHistoryDepth() {
  return _historyDepth;
}
export function resetHistoryDepth() {
  _historyDepth = 0;
}

function syncBrowserHistory({ replace = false, push = true } = {}) {
  if (typeof window === "undefined" || !window.history?.pushState) return;
  const targetHash = buildHashForState(session.view, session.screen, session.adminMod, session.params);
  const fullUrl = window.location.pathname + window.location.search + targetHash;
  const stateObj = {
    beRoute: true,
    view: session.view,
    screen: session.screen,
    adminMod: session.adminMod,
    params: sanitizeHistoryParams(session.params),
  };
  try {
    if (replace) {
      window.history.replaceState(stateObj, "", fullUrl);
    } else if (push && window.location.hash !== targetHash) {
      window.history.pushState(stateObj, "", fullUrl);
      _historyDepth += 1;
    } else if (push && !window.history.state?.beRoute) {
      window.history.replaceState(stateObj, "", fullUrl);
    }
  } catch (_) {
    try {
      if (window.location.hash !== targetHash) window.location.hash = targetHash;
    } catch (__) {}
  }
}

export function clearHashToRoot(fallbackHash = "#home") {
  if (typeof window !== "undefined") {
    const target = fallbackHash || "#home";
    try {
      window.history.pushState(
        { beRoute: true, view: "user", screen: target.replace(/^#/, "") || "home", adminMod: "dashboard", params: {} },
        "",
        window.location.pathname + window.location.search + target
      );
      _historyDepth += 1;
    } catch (_) {
      try { window.location.hash = target; } catch (__) {}
    }
  }
}

export function resetDemoDatabase() {
  if (isCloudMode()) {
    throw new Error("Cloud Mode में संपूर्ण डेटाबेस रीसेट यहाँ से बंद है। कृपया Firebase Console या Backup Restore इस्तेमाल करें।");
  }
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(SESSION_KEY);
  } catch (_) {}
  return initStore().then(() => {
    session = { userId: null, view: "user", screen: "login", adminMod: "dashboard", params: {} };
    _historyDepth = 0;
    syncBrowserHistory({ replace: true });
    emit();
  });
}

// Navigation helpers (with real browser history pushState support)
export function navigate(screen, params = {}, view = null, opts = {}) {
  const pushHistory = opts.pushHistory !== false;
  const replaceHistory = Boolean(opts.replaceHistory);
  if (view) session.view = view;
  session.screen = screen;
  session.params = params;
  if (pushHistory || replaceHistory) {
    syncBrowserHistory({ replace: replaceHistory, push: pushHistory });
  }
  emit();
  if (typeof window !== "undefined") window.scrollTo?.({ top: 0, behavior: opts.instant ? "auto" : "smooth" });
}

export function setView(view, opts = {}) {
  const pushHistory = opts.pushHistory !== false;
  session.view = view;
  if (view === "admin" && !canAccessAdmin(currentUser())) {
    session.view = "user";
    session.screen = "adminlogin";
  }
  if (session.view === "user" && session.screen === "adminlogin") {
    session.screen = currentUser() ? "home" : "splash";
  }
  if (pushHistory) {
    syncBrowserHistory({ replace: Boolean(opts.replaceHistory), push: true });
  }
  emit();
}

export function setAdminMod(mod, params = {}, opts = {}) {
  const pushHistory = opts.pushHistory !== false;
  const replaceHistory = Boolean(opts.replaceHistory);
  const u = currentUser();
  if (!canAccessAdmin(u)) {
    session.view = "user";
    session.screen = "adminlogin";
    if (pushHistory || replaceHistory) syncBrowserHistory({ replace: replaceHistory, push: pushHistory });
    emit();
    return;
  }
  session.adminMod = mod || "dashboard";
  session.view = "admin";
  session.params = params;
  if (pushHistory || replaceHistory) {
    syncBrowserHistory({ replace: replaceHistory, push: pushHistory });
  }
  emit();
  if (typeof window !== "undefined") window.scrollTo?.({ top: 0, behavior: opts.instant ? "auto" : "smooth" });
}

export function currentUser() {
  return db?.users?.find((u) => u.id === session.userId) || null;
}

export function userById(id) {
  return db?.users?.find((u) => u.id === id) || null;
}

export function isMember(u) {
  return Boolean(u && u.isMember && u.memberStatus === "approved");
}

export function displayMemberCode(u) {
  if (!u) return "";
  if (u.memberNo && String(u.memberNo).trim()) return String(u.memberNo).trim().toUpperCase();
  const st = u.location?.state ? (getStateByName(u.location.state)?.code || getStateByCode(u.location.state)?.code || "IN") : "IN";
  const tail = String(u.id || u.mobile || "USER").replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase().padStart(4, "0");
  return `BE-${st}-R${tail}`;
}

export function approvedLeaderApp(u) {
  if (!u) return null;
  return db.leaderApps.find((a) => a.userId === u.id && a.status === "approved") || null;
}

export function isOfficer(u) {
  return Boolean(u && (u.role === "officer" || u.role === "admin") && approvedLeaderApp(u));
}

export function canCreatePost(u) {
  if (!u) return false;
  return u.role === "admin" || Boolean(approvedLeaderApp(u));
}

export function canAccessAdmin(u) {
  return Boolean(u && u.adminRole && ADMIN_ROLES[u.adminRole]);
}

export function hasAdminMod(u, modId) {
  if (!canAccessAdmin(u)) return false;
  if (u.adminRole === "super") return true;
  const list = db.rolePerms?.[u.adminRole] || ADMIN_ROLES[u.adminRole]?.mods || [];
  if (list.includes("*") || list.includes(modId)) return true;
  if (modId === "userlistingapproval") return list.includes("listing") || list.includes("moderation");
  if (modId === "membershipmgmt") return list.includes("users") || list.includes("membership");
  return false;
}

export function addAudit(action, target = "") {
  const actor = currentUser();
  const entry = {
    id: uid("au"),
    actorId: actor?.id || "system",
    actorName: actor?.name || "System",
    actorRole: actor?.adminRole || actor?.role || "system",
    action,
    target,
    at: Date.now(),
  };
  db.auditLogs.unshift(entry);
  if (db.auditLogs.length > 300) db.auditLogs.length = 300;
  if (isCloudMode() && actor && canAccessAdmin(actor)) {
    runCloud(fbWriteAuditLog(entry));
  }
}

export function addNotification(title, body, target = "all", kind = "info") {
  const n = {
    id: uid("nt"),
    title,
    body,
    target,
    kind,
    createdAt: Date.now(),
    readBy: [],
  };
  db.notifications.unshift(n);
  if (isCloudMode() && canAccessAdmin(currentUser())) {
    runCloud(fbPutDoc("notifications", n.id, n));
  }
  return n;
}

export function unreadNotifCount(u) {
  if (!u) return 0;
  return db.notifications.filter((n) => isNotifForUser(n, u) && !(n.readBy || []).includes(u.id)).length;
}

export function isNotifForUser(n, u) {
  if (!u) return false;
  const t = n.target || "all";
  if (t === "all") return true;
  if (t === `user:${u.id}`) return true;
  if (t.startsWith("state:")) return u.location?.state === t.slice(6);
  if (t.startsWith("district:")) return u.location?.district === t.slice(9);
  if (t.startsWith("role:")) {
    const r = t.slice(5);
    return r === "member" ? isMember(u) : r === "officer" ? isOfficer(u) : u.role === r;
  }
  return false;
}

export function markAllNotifsRead() {
  const u = currentUser();
  if (!u) return;
  for (const n of db.notifications) {
    n.readBy = Array.isArray(n.readBy) ? n.readBy : [];
    if (isNotifForUser(n, u) && !n.readBy.includes(u.id)) {
      n.readBy.push(u.id);
      if (isCloudMode()) runCloud(fbPatchDoc("notifications", n.id, { readBy: [...n.readBy] }));
    }
  }
  emit();
}

// ============================================================================
// AUTHENTICATION (Dual-Mode: Firebase Auth Spark OR Local PBKDF2-SHA256)
// ============================================================================
export async function lookupMobile(mobile) {
  const m = cleanMobile(mobile);
  if (!isValidMobile(m)) throw new Error("कृपया 10 अंकों का वैध भारतीय मोबाइल नंबर दर्ज करें।");
  // Privacy: in Cloud Mode unauthenticated users cannot enumerate memberIndex; send cleanly to PIN screen.
  if (isCloudMode()) {
    const locks = getCloudLockMap();
    return { mobile: m, exists: true, user: { name: "", lockedUntil: locks[m]?.lockedUntil || 0 }, cloudPrivacyMode: true };
  }
  const mHash = await hashMobileIndex(m);
  const existingId = db.mobileIndex?.[mHash];
  const user = existingId ? userById(existingId) : db.users.find((u) => cleanMobile(u.mobile) === m);
  return { mobile: m, exists: Boolean(user), user: user || null };
}

export async function loginWithPin(mobile, pin) {
  const m = cleanMobile(mobile);
  if (!isValidMobile(m)) throw new Error("वैध 10-अंकीय मोबाइल नंबर दर्ज करें।");

  if (isCloudMode()) {
    const locks = getCloudLockMap();
    const rec = locks[m] || { attempts: 0, lockedUntil: 0 };
    if (rec.lockedUntil && rec.lockedUntil > Date.now()) {
      throw new Error("सुरक्षा कारणों से स्थानीय लॉक सक्रिय है। कृपया कुछ समय बाद प्रयास करें।");
    }
    try {
      const res = await fbSignInUser(m, pin);
      delete locks[m];
      saveCloudLockMap(locks);
      upsertById(db.users, res.profile);
      session.userId = res.uid;
      session.view = "user";
      session.screen = "home";
      markSynced();
      emit();
      return res.profile;
    } catch (err) {
      const code = err?.code || "";
      if (["auth/invalid-credential", "auth/wrong-password"].includes(code)) {
        rec.attempts = (rec.attempts || 0) + 1;
        if (rec.attempts >= MAX_PIN_ATTEMPTS) {
          rec.lockedUntil = Date.now() + LOCKOUT_MS;
          rec.attempts = 0;
          locks[m] = rec;
          saveCloudLockMap(locks);
          throw new Error("लगातार 5 गलत प्रयास। सुरक्षा के लिए 15 मिनट का अस्थायी लॉक लगा।");
        }
        locks[m] = rec;
        saveCloudLockMap(locks);
        throw new Error(`गलत WhatsApp नंबर या PIN! शेष प्रयास: ${MAX_PIN_ATTEMPTS - rec.attempts} (यदि पंजीकरण नहीं है तो पहले Register करें)`);
      }
      if (code === "auth/user-not-found") {
        throw new Error("यह WhatsApp नंबर पंजीकृत नहीं है। कृपया पहले नीचे नया पंजीकरण (Register) करें।");
      }
      if (code === "auth/too-many-requests") {
        throw new Error("सुरक्षा कारण: बहुत अधिक गलत प्रयास। कृपया कुछ देर बाद प्रयास करें।");
      }
      throw err;
    }
  }

  const info = await lookupMobile(m);
  if (!info.user) throw new Error("यह WhatsApp नंबर पंजीकृत नहीं है। कृपया पहले नीचे नया पंजीकरण (Register) करें।");
  const u = info.user;
  if (u.status === "suspended") throw new Error("आपका खाता अस्थायी रूप से निलंबित है। कृपया सहायता केंद्र से संपर्क करें।");
  if (u.lockedUntil && u.lockedUntil > Date.now()) {
    throw new Error("सुरक्षा कारणों से खाता लॉक है। कृपया कुछ समय बाद प्रयास करें।");
  }

  const ok = await verifyPinHash(pin, u.pinHash);
  if (!ok) {
    u.pinAttempts = (u.pinAttempts || 0) + 1;
    let note = `गलत PIN प्रयास (${u.pinAttempts}/${MAX_PIN_ATTEMPTS})`;
    if (u.pinAttempts >= MAX_PIN_ATTEMPTS) {
      u.lockedUntil = Date.now() + LOCKOUT_MS;
      u.pinAttempts = 0;
      note = "5 गलत प्रयास — 15 मिनट के लिए लॉक";
    }
    db.loginLog.unshift({ id: uid("lg"), userId: u.id, mobile: m, ok: false, note, at: Date.now() });
    emit();
    if (u.lockedUntil > Date.now()) {
      throw new Error("लगातार 5 गलत प्रयास। सुरक्षा के लिए आपका खाता 15 मिनट के लिए लॉक कर दिया गया है।");
    }
    throw new Error(`गलत PIN! शेष प्रयास: ${MAX_PIN_ATTEMPTS - u.pinAttempts}`);
  }

  u.pinAttempts = 0;
  u.lockedUntil = 0;
  db.loginLog.unshift({ id: uid("lg"), userId: u.id, mobile: m, ok: true, note: "सफल लॉगिन (PBKDF2-SHA256)", at: Date.now() });
  session.userId = u.id;
  session.view = "user";
  session.screen = "home";
  syncBrowserHistory({ push: true });
  emit();
  return u;
}

export async function registerUser({ mobile, name, gotra = "", bloodGroup = "", bio = "", location = {}, pin, confirmPin, joinMembership = true, signOutAfter = false, securityQuestion = "", securityAnswer = "" }) {
  const m = cleanMobile(mobile);
  if (!isValidMobile(m)) throw new Error("वैध 10-अंकीय WhatsApp मोबाइल नंबर दर्ज करें।");
  if (!String(name || "").trim() || name.trim().length < 2) throw new Error("कृपया अपना पूरा नाम दर्ज करें।");
  const pinErr = validateUserSimplePin(pin, confirmPin);
  if (pinErr) throw new Error(pinErr);

  const sq = String(securityQuestion || "क्या आपने BRAHMIN EKTA में स्वयं Registration किया है?").trim().slice(0, 180);
  const saNorm = String(securityAnswer || "").trim().toLowerCase() === "no" ? "no" : String(securityAnswer || "").trim().toLowerCase() === "yes" ? "yes" : "";
  const saHash = saNorm ? await hashTextSha256(`BE-SQ-V1:${m}:${saNorm}`) : "";
  const wantsJoin = Boolean(joinMembership && db.settings.membershipEnabled);

  if (isCloudMode()) {
    try {
      const res = await fbRegisterUser({ mobile: m, pin, name, gotra, bloodGroup, bio, location, wantsJoin });
      // Store question hint locally on this device (NEVER inside Firestore users/{uid} so rules stay strict!)
      if (sq && saHash) {
        try {
          const sqMap = JSON.parse(localStorage.getItem("be_secq_meta_v1") || "{}");
          sqMap[m] = { q: sq, h: saHash, updatedAt: Date.now() };
          localStorage.setItem("be_secq_meta_v1", JSON.stringify(sqMap));
        } catch (_) {}
      }
      upsertById(db.users, res.profile);
      if (signOutAfter) {
        await fbSignOut().catch(() => {});
        session.userId = null;
        session.view = "user";
        session.screen = "login";
      } else {
        session.userId = res.uid;
        session.view = "user";
        session.screen = "home";
      }
      markSynced();
      emit();
      return res.profile;
    } catch (err) {
      if (err?.code === "auth/email-already-in-use") {
        throw new Error("यह WhatsApp नंबर पहले से पंजीकृत है। कृपया नीचे लॉगिन पेज से लॉगिन करें।");
      }
      throw err;
    }
  }

  const mHash = await hashMobileIndex(m);
  if (db.mobileIndex[mHash] || db.users.some((u) => cleanMobile(u.mobile) === m)) {
    throw new Error("यह मोबाइल नंबर पहले से पंजीकृत है। डुप्लिकेट खाता बनाने की अनुमति नहीं है।");
  }

  const pHash = await hashPin(pin);
  const id = uid("usr");
  const autoApprove = Boolean(db.settings.membershipAutoApprove);
  const memberNo = wantsJoin && autoApprove ? generateStateMemberNo(location) : "";

  const newUser = {
    id,
    name: name.trim(),
    mobile: m,
    mobileHash: mHash,
    pinHash: pHash,
    securityQuestion: sq,
    securityAnswerHash: saHash,
    role: wantsJoin && autoApprove ? "member" : "public",
    adminRole: "",
    status: "active",
    isMember: wantsJoin && autoApprove,
    memberNo,
    memberStatus: wantsJoin ? (autoApprove ? "approved" : "pending") : "none",
    memberSince: wantsJoin && autoApprove ? new Date().toLocaleDateString("en-IN") : "",
    gotra: String(gotra || "").trim(),
    bloodGroup: String(bloodGroup || "").trim(),
    bio: String(bio || "").trim().slice(0, 600),
    photo: "",
    location: {
      state: location.state,
      district: location.district,
      block: String(location.block || "").trim(),
      localArea: String(location.localArea || "").trim(),
    },
    pinAttempts: 0,
    lockedUntil: 0,
    createdAt: Date.now(),
  };

  db.users.push(newUser);
  db.mobileIndex[mHash] = id;
  db.loginLog.unshift({ id: uid("lg"), userId: id, mobile: m, ok: true, note: "नया पंजीकरण (Hashed PIN)", at: Date.now() });
  addNotification(
    "स्वागत है!",
    wantsJoin && autoApprove
      ? `बधाई ${newUser.name}! आपकी निःशुल्क सदस्यता स्वीकृत हो गई है। सदस्य संख्या: ${memberNo}`
      : `नमस्ते ${newUser.name}, ब्राह्मण एकता में आपका स्वागत है।`,
    `user:${id}`,
    "welcome"
  );
  if (signOutAfter) {
    session.userId = null;
    session.view = "user";
    session.screen = "login";
  } else {
    session.userId = id;
    session.view = "user";
    session.screen = "home";
  }
  syncBrowserHistory({ push: true });
  emit();
  return newUser;
}

export function getSecurityQuestionForMobile(mobile) {
  const m = cleanMobile(mobile);
  if (!isValidMobile(m)) return null;
  if (isCloudMode()) {
    try {
      const sqMap = JSON.parse(localStorage.getItem("be_secq_meta_v1") || "{}");
      if (sqMap[m]?.q) return { exists: true, question: sqMap[m].q, mode: "cloud" };
    } catch (_) {}
    return { exists: true, question: "क्या आपने BRAHMIN EKTA में स्वयं Registration किया है?", mode: "cloud" };
  }
  const u = db.users.find((x) => cleanMobile(x.mobile) === m);
  if (!u) return { exists: false, question: "", mode: "local" };
  return {
    exists: true,
    question: u.securityQuestion || "क्या आपने BRAHMIN EKTA में स्वयं Registration किया है?",
    hasAnswer: Boolean(u.securityAnswerHash),
    mode: "local",
  };
}

export async function verifySecurityQuestionAndResetPin({ mobile, answer, newPin, confirmPin }) {
  const m = cleanMobile(mobile);
  if (!isValidMobile(m)) throw new Error("कृपया 10 अंकों का वैध WhatsApp नंबर दर्ज करें।");
  const normAns = String(answer || "").trim().toLowerCase();
  if (!["yes", "no"].includes(normAns)) throw new Error("कृपया Security Question का उत्तर (हाँ / नहीं) चुनें।");

  if (isCloudMode()) {
    throw new Error("🔒 सुरक्षा नियम: Cloud में केवल Yes/No चुनकर किसी खाते का PIN रीसेट नहीं किया जा सकता। कृपया नीचे Admin WhatsApp सत्यापन या Recovery अनुरोध भेजें।");
  }

  const u = db.users.find((x) => cleanMobile(x.mobile) === m);
  if (!u) throw new Error("यह WhatsApp नंबर पंजीकृत नहीं है। कृपया पहले नया पंजीकरण (Register) करें।");
  if (!u.securityAnswerHash) {
    throw new Error("इस खाते में Security Question उत्तर सहेजा नहीं गया है। कृपया Admin सहायता से सत्यापन करवाएँ।");
  }
  const providedHash = await hashTextSha256(`BE-SQ-V1:${m}:${normAns}`);
  if (providedHash !== u.securityAnswerHash) {
    db.loginLog.unshift({ id: uid("lg"), userId: u.id, mobile: m, ok: false, note: "गलत Security Question उत्तर (PIN Reset रोका गया)", at: Date.now() });
    emit();
    throw new Error("❌ Security Question का उत्तर गलत है! PIN रीसेट रोका गया।");
  }
  const err = validateUserSimplePin(newPin, confirmPin);
  if (err) throw new Error(err);

  u.pinHash = await hashPin(newPin);
  u.pinAttempts = 0;
  u.lockedUntil = 0;
  db.loginLog.unshift({ id: uid("lg"), userId: u.id, mobile: m, ok: true, note: "PIN Reset सफल (Hashed New PIN)", at: Date.now() });
  addAudit("उपयोगकर्ता ने Security Question सत्यापन के बाद PIN रीसेट किया", `${u.name} (${m})`);
  session.userId = null;
  emit();
  return u;
}

export async function changeOwnPin(oldPin, newPin, confirmPin) {
  const u = currentUser();
  if (!u) throw new Error("कृपया पहले लॉगिन करें।");
  const err = validatePin(newPin, confirmPin, u.mobile);
  if (err) throw new Error(err);

  if (isCloudMode()) {
    await fbChangePassword(u.mobile, oldPin, newPin);
    addAudit("उपयोगकर्ता ने अपना PIN बदला (Firebase Auth)", u.name);
    emit();
    return;
  }

  const ok = await verifyPinHash(oldPin, u.pinHash);
  if (!ok) throw new Error("वर्तमान PIN गलत है।");
  u.pinHash = await hashPin(newPin);
  addAudit("उपयोगकर्ता ने अपना PIN बदला", u.name);
  emit();
}

export async function submitPinResetRequest(mobile, reason) {
  const m = cleanMobile(mobile);
  if (!isValidMobile(m)) throw new Error("कृपया वैध 10-अंकीय मोबाइल नंबर दर्ज करें।");
  const cleanReason = String(reason || "PIN भूल गए हैं").trim();
  if (cleanReason.length < 5) throw new Error("कृपया कम से कम 5 अक्षरों का कारण लिखें।");

  if (isCloudMode()) {
    await fbSubmitPinResetRequest(m, cleanReason);
    markSynced();
    return;
  }

  const info = await lookupMobile(m);
  if (!info.user) throw new Error("यह मोबाइल नंबर हमारे रिकॉर्ड में नहीं मिला।");
  db.pinRequests.unshift({
    id: uid("pr"),
    userId: info.user.id,
    userName: info.user.name,
    mobile: info.mobile,
    reason: cleanReason,
    status: "pending",
    tempCodeHint: "",
    createdAt: Date.now(),
  });
  emit();
}

export async function adminResetUserPin(userId, newTempPin, reqId = "") {
  const actor = currentUser();
  if (!hasAdminMod(actor, "security") && !hasAdminMod(actor, "users")) {
    throw new Error("आपको PIN रीसेट करने की अनुमति नहीं है।");
  }
  if (isCloudMode()) {
    throw new Error(
      "Cloud Spark Free पर Admin दूसरे उपयोगकर्ता का Firebase Auth पासवर्ड नहीं बदल सकता (इसके लिए Blaze Cloud Functions / Admin SDK — PAID SERVICE REQUIRED – NOT ACTIVATED चाहिए)। आप Firebase Console -> Auth से उपयोगकर्ता प्रबंधित कर सकते हैं।"
    );
  }
  const target = userById(userId);
  if (!target) throw new Error("उपयोगकर्ता नहीं मिला।");
  const err = validatePin(newTempPin, null, target.mobile);
  if (err) throw new Error(err);
  target.pinHash = await hashPin(newTempPin);
  target.pinAttempts = 0;
  target.lockedUntil = 0;
  if (reqId) {
    const req = db.pinRequests.find((r) => r.id === reqId);
    if (req) req.status = "resolved";
  }
  addAudit(`ADMIN PIN RESET — केवल अस्थायी PIN सेट किया गया (Plain PIN लॉग में नहीं रखा गया)`, `${target.name} (${target.mobile})`);
  addNotification("PIN सुरक्षा सूचना", "प्रशासक द्वारा आपका PIN रीसेट किया गया है। लॉगिन के बाद कृपया नया PIN बदल लें।", `user:${target.id}`, "security");
  emit();
}

export function logout({ stayOnAdmin = false } = {}) {
  if (isCloudMode()) {
    fbSignOut().catch(() => {});
  }
  _commentSubs.clear();
  const onAdmin = stayOnAdmin || (typeof window !== "undefined" && isAdminHash(window.location?.hash));
  session.userId = null;
  session.view = "user";
  session.screen = onAdmin ? "adminlogin" : "login";
  session.params = {};
  _historyDepth = 0;
  syncBrowserHistory({ replace: true });
  emit();
}

// ============================================================================
// USER & MEMBERSHIP ACTIONS
// ============================================================================
export function updateProfile(patch) {
  const u = currentUser();
  if (!u) return;
  const safePatch = {};
  if (patch.name) { u.name = patch.name.trim(); safePatch.name = u.name; }
  if (patch.gotra !== undefined) { u.gotra = String(patch.gotra).trim(); safePatch.gotra = u.gotra; }
  if (patch.bloodGroup !== undefined) { u.bloodGroup = String(patch.bloodGroup).trim(); safePatch.bloodGroup = u.bloodGroup; }
  if (patch.bio !== undefined) { u.bio = String(patch.bio).trim(); safePatch.bio = u.bio; }
  if (patch.photo !== undefined) { u.photo = patch.photo; safePatch.photo = u.photo; }
  if (patch.location) { u.location = { ...u.location, ...patch.location }; safePatch.location = u.location; }
  if (isCloudMode() && Object.keys(safePatch).length) {
    runCloud(fbPatchDoc("users", u.id, safePatch));
  }
  emit();
}

export function applyMembership() {
  const u = currentUser();
  if (!u) return;
  if (!db.settings.membershipEnabled) throw new Error("वर्तमान में नई सदस्यता अस्थायी रूप से बंद है।");
  if (isMember(u)) return;

  if (isCloudMode()) {
    if (u.memberStatus === "pending") return;
    u.memberStatus = "pending";
    runCloud(fbPatchDoc("users", u.id, { memberStatus: "pending" }));
    emit();
    return;
  }

  if (db.settings.membershipAutoApprove) {
    u.isMember = true;
    u.memberStatus = "approved";
    u.memberNo = u.memberNo || generateStateMemberNo(u.location);
    u.memberSince = new Date().toLocaleDateString("en-IN");
    if (u.role === "public") u.role = "member";
    addNotification("सदस्यता स्वीकृत 🎉", `आपकी निःशुल्क सदस्यता स्वीकृत! कार्ड संख्या: ${u.memberNo}`, `user:${u.id}`, "success");
  } else {
    u.memberStatus = "pending";
    addNotification("सदस्यता आवेदन प्राप्त", "आपका आवेदन प्रशासक की स्वीकृति हेतु भेजा गया है।", `user:${u.id}`, "info");
  }
  emit();
}

export function adminUpdateMembership(userId, action) {
  const u = userById(userId);
  if (!u) return;
  let patch = {};
  if (action === "approve") {
    u.isMember = true;
    u.memberStatus = "approved";
    u.memberNo = u.memberNo || generateStateMemberNo(u.location);
    u.memberSince = u.memberSince || new Date().toLocaleDateString("en-IN");
    if (u.role === "public") u.role = "member";
    patch = { isMember: true, memberStatus: "approved", memberNo: u.memberNo, memberSince: u.memberSince, role: u.role };
    if (isCloudMode()) {
      runCloud(fbPutPublicVerification(u.memberNo, {
        type: "निःशुल्क सदस्यता कार्ड",
        name: u.name,
        designation: "सक्रिय सदस्य",
        area: formatLocation(u.location),
        since: u.memberSince,
        memberNo: u.memberNo,
      }));
    }
    addAudit("सदस्यता स्वीकृत", `${u.name} (${u.memberNo})`);
    addNotification("सदस्यता स्वीकृत 🎉", `आपकी डिजिटल सदस्यता स्वीकृत हो गई है। संख्या: ${u.memberNo}`, `user:${u.id}`, "success");
  } else if (action === "reject") {
    u.isMember = false;
    u.memberStatus = "rejected";
    patch = { isMember: false, memberStatus: "rejected" };
    addAudit("सदस्यता अस्वीकृत", u.name);
  } else if (action === "suspend") {
    u.status = "suspended";
    patch = { status: "suspended" };
    addAudit("खाता निलंबित", u.name);
  } else if (action === "activate") {
    u.status = "active";
    u.lockedUntil = 0;
    u.pinAttempts = 0;
    patch = { status: "active", lockedUntil: 0, pinAttempts: 0 };
    addAudit("खाता पुनः सक्रिय", u.name);
  }
  if (isCloudMode() && Object.keys(patch).length) {
    runCloud(fbPatchDoc("users", u.id, patch));
  }
  emit();
}

// ============================================================================
// LEADER / OFFICE BEARER ACTIONS
// ============================================================================
export function submitLeaderApp(data) {
  const u = currentUser();
  if (!u) throw new Error("कृपया पहले लॉगिन करें।");
  if (!String(u.photo || "").trim() || !String(u.gotra || "").trim() || !String(u.location?.state || "").trim() || !String(u.location?.district || "").trim()) {
    throw new Error("पदाधिकारी आवेदन से पहले कृपया अपनी प्रोफ़ाइल 100% जानकारी और फ़ोटो के साथ पूरा करें।");
  }
  if (!u) throw new Error("पदाधिकारी आवेदन के लिए पहले लॉगिन करें।");
  if (approvedLeaderApp(u)) {
    throw new Error("आप पहले से सक्रिय पदाधिकारी हैं। दोबारा आवेदन की आवश्यकता नहीं है।");
  }
  const existing = db.leaderApps.find((a) => a.userId === u.id && (a.status === "pending" || a.status === "info"));
  if (existing) {
    throw new Error(`आपका "${existing.designation}" आवेदन पहले से समीक्षाधीन (${existing.status.toUpperCase()}) है। नया डुप्लिकेट आवेदन स्वीकार नहीं किया जाएगा।`);
  }
  const app = {
    id: uid("la"),
    userId: u.id,
    userName: u.name,
    mobile: u.mobile,
    designation: data.designation,
    level: data.level,
    location: data.location,
    area: formatLocation(data.location),
    bio: data.bio || "",
    status: "pending",
    officerNo: "",
    adminNote: "",
    createdAt: Date.now(),
    approvedAt: 0,
  };
  db.leaderApps.unshift(app);
  if (isCloudMode()) runCloud(fbPutDoc("leaderApps", app.id, app));
  addNotification("पदाधिकारी आवेदन प्राप्त", `${app.designation} पद के लिए आपका आवेदन (${app.id}) समीक्षाधीन है।`, `user:${u.id}`, "info");
  emit();
  return app;
}

export function adminUpdateLeaderApp(appId, status, note = "") {
  const app = db.leaderApps.find((a) => a.id === appId);
  if (!app) return;
  const u = userById(app.userId);
  app.status = status;
  app.adminNote = note;
  const appPatch = { status, adminNote: note };
  if (status === "approved") {
    app.officerNo = app.officerNo || generateStateOfficerNo(app.location);
    app.approvedAt = Date.now();
    appPatch.officerNo = app.officerNo;
    appPatch.approvedAt = app.approvedAt;
    if (u) {
      if (u.role !== "admin") u.role = "officer";
      u.officerNo = app.officerNo;
      if (isCloudMode()) runCloud(fbPatchDoc("users", u.id, { role: u.role, officerNo: u.officerNo }));
      addNotification("पदाधिकारी नियुक्ति स्वीकृत 🎉", `बधाई! आपको ${app.designation} (${app.area}) नियुक्त किया गया है। पदाधिकारी ID कार्ड व नियुक्ति पत्र उपलब्ध हैं।`, `user:${u.id}`, "success");
    }
    // Auto-issue Official Appointment Letter if none is currently active for this user
    if (!db.appointmentLetters) db.appointmentLetters = [];
    const activeLetter = db.appointmentLetters.find((x) => x.userId === app.userId && x.status === "issued");
    if (!activeLetter) {
      const now = Date.now();
      const orgName = db.orgProfile?.name || db.settings?.appName || "ब्राह्मण एकता (BRAHMIN EKTA)";
      const appt = {
        id: uid("apt"),
        userId: app.userId,
        userName: app.userName || u?.name || "",
        mobile: app.mobile || u?.mobile || "",
        memberNo: u?.memberNo || "",
        letterNo: app.officerNo,
        designation: app.designation,
        level: app.level || "District",
        orgName,
        area: app.area || formatLocation(app.location),
        issueDate: new Date(now).toLocaleDateString("en-IN"),
        authorizedBy: currentUser()?.name || "मुख्य प्रशासक",
        authorizedTitle: "मुख्य प्रशासक, ब्राह्मण एकता",
        sealText: "आधिकारिक मुहर · ब्राह्मण एकता",
        note: note || `${orgName} में अधिकृत पदाधिकारी नियुक्ति पत्र`,
        status: "issued",
        revokeReason: "",
        createdBy: currentUser()?.name || "Admin",
        createdAt: now,
        updatedAt: now,
        issuedAt: now,
        revokedAt: 0,
      };
      db.appointmentLetters.unshift(appt);
      if (isCloudMode()) runCloud(fbPutDoc("appointmentLetters", appt.id, appt));
    }
    if (isCloudMode()) {
      runCloud(fbPutPublicVerification(app.officerNo, {
        type: "पदाधिकारी / नियुक्ति पत्र",
        name: app.userName,
        designation: app.designation,
        area: app.area,
        since: new Date(app.approvedAt).toLocaleDateString("en-IN"),
        memberNo: u?.memberNo || "",
      }));
    }
  } else if (["rejected", "suspended", "revoked"].includes(status)) {
    if (u && u.role === "officer") {
      u.role = "member";
      if (isCloudMode()) runCloud(fbPatchDoc("users", u.id, { role: "member" }));
    }
    if (status === "revoked" || status === "suspended") {
      const activeLetter = (db.appointmentLetters || []).find((x) => x.userId === app.userId && x.status === "issued");
      if (activeLetter) {
        activeLetter.status = "revoked";
        activeLetter.revokeReason = note || "प्रशासक द्वारा पद निरस्त";
        activeLetter.revokedAt = Date.now();
        activeLetter.updatedAt = Date.now();
        if (isCloudMode()) runCloud(fbPatchDoc("appointmentLetters", activeLetter.id, { status: "revoked", revokeReason: activeLetter.revokeReason, revokedAt: activeLetter.revokedAt, updatedAt: activeLetter.updatedAt }));
      }
    }
    if (u) addNotification("पदाधिकारी आवेदन अद्यतन", `आपके आवेदन (${app.designation}) की स्थिति: ${status}। ${note}`, `user:${u.id}`, "warning");
  } else if (status === "info" && u) {
    addNotification("अतिरिक्त जानकारी अपेक्षित", `${app.designation} आवेदन: ${note}`, `user:${u.id}`, "info");
  }
  if (isCloudMode()) runCloud(fbPatchDoc("leaderApps", app.id, appPatch));
  addAudit(`पदाधिकारी आवेदन → ${status}`, `${app.userName} (${app.designation})`);
  emit();
}

export function submitLeaderRequest(type, note) {
  const u = currentUser();
  if (!u) return;
  const req = {
    id: uid("lr"),
    userId: u.id,
    userName: u.name,
    type,
    note,
    status: "open",
    reply: "",
    createdAt: Date.now(),
  };
  db.leaderRequests.unshift(req);
  if (isCloudMode()) {
    runCloud(fbPutDoc("leaderRequests", req.id, {
      id: req.id,
      userId: req.userId,
      userName: String(req.userName || "").slice(0, 120),
      subject: String(type || "").slice(0, 200),
      message: String(note || "").slice(0, 2000),
      status: "open",
      adminNote: "",
      createdAt: req.createdAt,
    }));
  }
  emit();
}

// ============================================================================
// POSTS, LIKES, COMMENTS & REPLIES (Subcollection-safe in Cloud Mode!)
// ============================================================================
export function createPost({ title, body, image, videoUrl, videoType, kind = "post" }) {
  const u = currentUser();
  if (!canCreatePost(u)) throw new Error("पोस्ट बनाने के लिए स्वीकृत पदाधिकारी होना आवश्यक है।");
  const la = approvedLeaderApp(u);
  const needsReview = u.role !== "admin" && db.settings.leaderPostReviewRequired;
  const post = {
    id: uid("pst"),
    authorId: u.id,
    authorName: u.name,
    authorRole: u.role === "admin" ? "केंद्रीय कार्यालय" : `${la?.designation || "पदाधिकारी"} · ${u.location?.district || ""}`,
    kind,
    title: String(title || "").trim(),
    body: String(body || "").trim(),
    image: image || "",
    videoUrl: videoUrl || "",
    videoType: videoType || "",
    status: needsReview ? "pending" : "published",
    pinned: false,
    likes: [],
    comments: [],
    reports: [],
    createdAt: Date.now(),
  };
  db.posts.unshift(post);
  if (isCloudMode()) {
    const { comments, reports, ...cloudPost } = post;
    runCloud(fbPutDoc("posts", post.id, cloudPost));
  }
  addAudit("नई पोस्ट बनाई", post.title || post.id);
  emit();
  return post;
}

export function toggleLike(postId) {
  const u = currentUser();
  if (!u) return;
  const p = db.posts.find((x) => x.id === postId);
  if (!p) return;
  p.likes = Array.isArray(p.likes) ? p.likes : [];
  const idx = p.likes.indexOf(u.id);
  if (idx >= 0) p.likes.splice(idx, 1);
  else p.likes.push(u.id);
  if (isCloudMode()) runCloud(fbPatchDoc("posts", postId, { likes: [...p.likes] }));
  emit();
}

export function addComment(postId, text, parentId = "") {
  const u = currentUser();
  if (!u) return;
  const p = db.posts.find((x) => x.id === postId);
  if (!p || !String(text || "").trim()) return;
  const cmt = {
    id: uid("cm"),
    userId: u.id,
    name: u.name,
    text: String(text).trim().slice(0, 1000),
    parentId,
    hidden: false,
    removed: false,
    createdAt: Date.now(),
  };
  p.comments = Array.isArray(p.comments) ? p.comments : [];
  p.comments.push(cmt);
  if (isCloudMode()) runCloud(fbAddComment(postId, cmt));
  emit();
}

export function reportPost(postId, reason = "अनुचित सामग्री") {
  const u = currentUser();
  const p = db.posts.find((x) => x.id === postId);
  if (!p || !u) return;
  p.reports = p.reports || [];
  if (!p.reports.some((r) => r.userId === u.id)) {
    p.reports.push({ userId: u.id, reason, at: Date.now() });
    if (isCloudMode()) {
      const rptId = uid("rpt");
      runCloud(fbPutDoc("reports", rptId, {
        id: rptId,
        userId: u.id,
        userName: String(u.name || "").slice(0, 120),
        targetType: "post",
        targetId: String(postId).slice(0, 128),
        reason: String(reason || "अनुचित सामग्री").slice(0, 300),
        details: String(p.title || "").slice(0, 2000),
        status: "pending",
        adminNote: "",
        createdAt: Date.now(),
      }));
    }
  }
  emit();
}

export function deletePost(postId) {
  const p = db.posts.find((x) => x.id === postId);
  if (!p) return;
  const u = currentUser();
  if (p.authorId !== u?.id && !hasAdminMod(u, "posts") && !hasAdminMod(u, "moderation")) return;
  db.posts = db.posts.filter((x) => x.id !== postId);
  if (isCloudMode()) runCloud(fbDeleteDoc("posts", postId));
  addAudit("पोस्ट हटाई", p.title || p.id);
  emit();
}

// ============================================================================
// COMPLAINTS / REPORTS
// ============================================================================
export function submitReport({ category, subject, description }) {
  const u = currentUser();
  if (!u) throw new Error("कृपया पहले लॉगिन करें।");
  const id = isCloudMode() ? uid("rpt") : `BE-RPT-${db.nextReportSeq++}`;
  const rpt = {
    id,
    userId: u.id,
    userName: u.name,
    category,
    subject: String(subject || "").trim(),
    description: String(description || "").trim(),
    location: formatLocation(u.location),
    status: "pending",
    adminNote: "",
    createdAt: Date.now(),
  };
  db.reports.unshift(rpt);
  if (isCloudMode()) {
    runCloud(fbPutDoc("reports", rpt.id, {
      id: rpt.id,
      userId: u.id,
      userName: String(u.name || "").slice(0, 120),
      targetType: String(category || "complaint").slice(0, 40),
      targetId: "",
      reason: String(rpt.subject || "").slice(0, 300),
      details: String(rpt.description || "").slice(0, 2000),
      status: "pending",
      adminNote: "",
      createdAt: rpt.createdAt,
    }));
  }
  addNotification("शिकायत दर्ज", `आपकी शिकायत (${rpt.id}) प्राप्त हो गई है।`, `user:${u.id}`, "info");
  emit();
  return rpt;
}

export function adminUpdateReport(id, status, adminNote) {
  const r = db.reports.find((x) => x.id === id);
  if (!r) return;
  r.status = status;
  r.adminNote = adminNote;
  if (isCloudMode()) runCloud(fbPatchDoc("reports", id, { status, adminNote }));
  addNotification("शिकायत अद्यतन", `${r.id}: स्थिति अब "${status}" है। ${adminNote}`, `user:${r.userId}`, "info");
  addAudit(`शिकायत → ${status}`, r.id);
  emit();
}

// ============================================================================
// EXPLICIT ADMIN CRUD HELPERS (Dual-Mode Local + Firestore Cloud Sync)
// ============================================================================
export function updateBanner(id, patch) {
  const b = db.banners.find((x) => x.id === id);
  if (!b) return;
  Object.assign(b, patch);
  if (isCloudMode()) runCloud(fbPatchDoc("banners", id, patch));
  addAudit("बैनर अपडेट किया", b.title || id);
  emit();
}

export function updateDesignation(id, patch) {
  const d = db.designations.find((x) => x.id === id);
  if (!d) return;
  Object.assign(d, patch);
  if (isCloudMode()) runCloud(fbPatchDoc("designations", id, patch));
  addAudit("पदनाम अपडेट किया", d.name || id);
  emit();
}

export function updatePostFields(id, patch) {
  const p = db.posts.find((x) => x.id === id);
  if (!p) return;
  Object.assign(p, patch);
  if (isCloudMode()) runCloud(fbPatchDoc("posts", id, patch));
  addAudit("पोस्ट अपडेट की", p.title || id);
  emit();
}

export function updateCommentStatus(postId, commentId, action) {
  const p = db.posts.find((x) => x.id === postId);
  const c = p?.comments?.find((x) => x.id === commentId);
  if (!c) return;
  if (action === "toggle") {
    c.hidden = !c.hidden;
    if (isCloudMode()) runCloud(fbUpdateComment(postId, commentId, { hidden: c.hidden }));
    addAudit("कमेंट Hide/Unhide", commentId);
  } else if (action === "remove") {
    c.removed = true;
    c.text = "";
    if (isCloudMode()) runCloud(fbUpdateComment(postId, commentId, { removed: true, text: "" }));
    addAudit("कमेंट हटाया", commentId);
  }
  emit();
}

export function mutate(fn, auditMsg = "", auditTarget = "") {
  fn(db);
  if (auditMsg) addAudit(auditMsg, auditTarget);
  emit();
}

export function syncCloudDoc(coll, id, data) {
  if (isCloudMode()) runCloud(fbPutDoc(coll, id, data));
}
export function deleteCloudDoc(coll, id) {
  if (isCloudMode()) runCloud(fbDeleteDoc(coll, id));
}
export function syncPublicSettings() {
  if (isCloudMode() && db?.settings) {
    const { uploadCfg, ...pubSettings } = db.settings;
    runCloud(fbPutDoc("settings", "public", pubSettings));
  }
}

// ============================================================================
// QR VERIFICATION (Local + Cloud Public Non-PII Lookup)
// ============================================================================
export function verifyByCode(code) {
  const q = String(code || "").trim().toUpperCase();
  if (!q) return null;
  const al = (db.appointmentLetters || []).find((a) => (a.letterNo || "").toUpperCase() === q);
  if (al) {
    if (al.status === "revoked") {
      return { valid: false, revoked: true, code: al.letterNo, name: al.userName, reason: al.revokeReason || "यह नियुक्ति पत्र निरस्त किया जा चुका है।" };
    }
    if (al.status === "issued") {
      const u = userById(al.userId);
      return { valid: true, type: "आधिकारिक नियुक्ति पत्र", code: al.letterNo, name: al.userName, designation: al.designation, area: al.area, since: al.issueDate || "", memberNo: u?.memberNo || "" };
    }
  }
  const la = db.leaderApps.find((a) => (a.officerNo || "").toUpperCase() === q && a.status === "approved");
  if (la) {
    const u = userById(la.userId);
    return { valid: true, type: "पदाधिकारी / नियुक्ति पत्र", code: la.officerNo, name: la.userName, designation: la.designation, area: la.area, since: la.approvedAt ? new Date(la.approvedAt).toLocaleDateString("en-IN") : "", memberNo: u?.memberNo || "" };
  }
  const u = db.users.find((x) => (x.memberNo || "").toUpperCase() === q && x.isMember && x.memberStatus === "approved");
  if (u) {
    return { valid: true, type: "निःशुल्क सदस्यता कार्ड", code: u.memberNo, name: u.name, designation: "सक्रिय सदस्य", area: formatLocation(u.location), since: u.memberSince, memberNo: u.memberNo };
  }
  return { valid: false, code: q };
}

export async function verifyByCodeCloud(code) {
  const q = String(code || "").trim().toUpperCase();
  if (!q) return null;
  if (isCloudMode()) {
    try {
      const res = await fbVerifyPublicCode(q);
      if (res && res.valid) return res;
    } catch (err) {
      reportCloudErr(err);
    }
  }
  return verifyByCode(q);
}

// ============================================================================
// BACKUP EXPORT, SAFE JSON RESTORE & LOCAL -> CLOUD MIGRATION
// ============================================================================
export function exportFullBackupJson() {
  return JSON.stringify(
    {
      app: "BRAHMIN EKTA",
      version: 4,
      exportedAt: new Date().toISOString(),
      note: "All PINs are stored as PBKDF2-SHA256 salted hashes — zero plain-text credentials.",
      data: db,
    },
    null,
    2
  );
}

export function importBackupJson(jsonText) {
  const actor = currentUser();
  if (!actor || actor.adminRole !== "super") {
    throw new Error("केवल Super Admin बैकअप Restore कर सकते हैं।");
  }
  let parsed;
  try {
    parsed = JSON.parse(String(jsonText || ""));
  } catch {
    throw new Error("अमान्य JSON फ़ाइल। कृपया सही BRAHMIN EKTA बैकअप चुनें।");
  }
  const payload = parsed?.data || parsed;
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.designations) || !Array.isArray(payload.banners)) {
    throw new Error("JSON संरचना सही नहीं है (designations / banners अनुपस्थित)।");
  }
  // Security scan: reject any plain-text PIN / password fields inside imported backup
  const rawLower = JSON.stringify(payload);
  if (/"(plainPin|password|secret)"\s*:/.test(rawLower)) {
    throw new Error("सुरक्षा ब्लॉक: बैकअप फ़ाइल में plain password/secret फ़ील्ड पाया गया!");
  }
  if (Array.isArray(payload.users)) {
    for (const u of payload.users) {
      if ("pin" in u || "password" in u || "plainPin" in u) {
        throw new Error("सुरक्षा ब्लॉक: किसी user रिकॉर्ड में plain PIN मौजूद है!");
      }
    }
  }

  db.designations = payload.designations;
  db.banners = payload.banners;
  if (Array.isArray(payload.customLocations)) db.customLocations = payload.customLocations;
  if (Array.isArray(payload.posts)) db.posts = payload.posts;
  if (Array.isArray(payload.notifications)) db.notifications = payload.notifications;
  if (Array.isArray(payload.listings)) db.listings = payload.listings;
  if (Array.isArray(payload.categories)) db.categories = payload.categories;
  if (Array.isArray(payload.announcements)) db.announcements = payload.announcements;
  if (Array.isArray(payload.gallery)) db.gallery = payload.gallery;
  if (Array.isArray(payload.committees)) db.committees = payload.committees;
  if (Array.isArray(payload.homeSections)) db.homeSections = payload.homeSections;
  if (Array.isArray(payload.menuItems)) db.menuItems = payload.menuItems;
  if (payload.orgProfile && typeof payload.orgProfile === "object") db.orgProfile = { ...db.orgProfile, ...payload.orgProfile };
  if (payload.settings && typeof payload.settings === "object") {
    db.settings = { ...db.settings, ...payload.settings };
  }
  if (!isCloudMode()) {
    if (Array.isArray(payload.users) && payload.users.length) {
      db.users = payload.users;
      db.mobileIndex = payload.mobileIndex || db.mobileIndex;
    }
    if (Array.isArray(payload.leaderApps)) db.leaderApps = payload.leaderApps;
    if (Array.isArray(payload.reports)) db.reports = payload.reports;
    if (payload.rolePerms) db.rolePerms = payload.rolePerms;
    if (typeof payload.nextMemberSeq === "number") db.nextMemberSeq = payload.nextMemberSeq;
    if (typeof payload.nextOfficerSeq === "number") db.nextOfficerSeq = payload.nextOfficerSeq;
    if (typeof payload.nextReportSeq === "number") db.nextReportSeq = payload.nextReportSeq;
  }
  addAudit("JSON बैकअप Restore किया गया", `${parsed?.app || "Backup"} (${isCloudMode() ? "Public Content Only" : "Full Local"})`);
  emit();
  return {
    designations: db.designations.length,
    banners: db.banners.length,
    posts: db.posts.length,
    listings: db.listings.length,
    notifications: db.notifications.length,
    mode: isCloudMode() ? "cloud-safe" : "local-full",
  };
}

export async function migrateLocalToCloud() {
  const actor = currentUser();
  if (!actor || actor.adminRole !== "super") {
    throw new Error("केवल Super Admin माइग्रेशन चला सकते हैं।");
  }
  if (!isCloudMode()) {
    throw new Error("Firebase Spark कॉन्फ़िग (js/firebase-config.js) अभी खाली है। पहले अपना स्वतंत्र Firebase Spark प्रोजेक्ट जोड़ें।");
  }
  const count = await fbMigrateLocalToCloud(db, actor);
  markSynced();
  addAudit(`Local → Firebase Cloud माइग्रेशन पूर्ण (${count} docs)`, "Firestore Spark");
  emit();
  return count;
}

export function exportUsersCsv() {
  const head = ["MemberNo", "Name", "Mobile", "Role", "Status", "Gotra", "State", "District", "Block", "LocalArea"];
  const escCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = db.users.map((u) =>
    [u.memberNo, u.name, u.mobile, u.role, u.status, u.gotra, u.location?.state, u.location?.district, u.location?.block, u.location?.localArea]
      .map(escCsv)
      .join(",")
  );
  return [head.join(","), ...rows].join("\n");
}

// ============================================================================
// v4.1.0 COMPLETE A-TO-Z ADMIN CRUD HELPERS (Single Source of Truth)
// ============================================================================
export function moveItemOrder(collName, id, dir = -1, orderKey = "order", neighborId = "") {
  const arr = db[collName];
  if (!Array.isArray(arr)) return;
  const sorted = [...arr].sort((a, b) => (a[orderKey] ?? 999) - (b[orderKey] ?? 999));
  const idx = sorted.findIndex((x) => x.id === id);
  const swap = neighborId ? sorted.findIndex((x) => x.id === neighborId) : (idx + dir);
  if (idx < 0 || swap < 0 || swap >= sorted.length || idx === swap) return;
  [sorted[idx], sorted[swap]] = [sorted[swap], sorted[idx]];
  sorted.forEach((item, i) => { item[orderKey] = i + 1; });
  db[collName] = sorted;
  addAudit(`क्रम बदला (${collName})`, id);
  emit();
}

export function adminUpdateUser(userId, patch) {
  const actor = currentUser();
  if (!hasAdminMod(actor, "users")) throw new Error("आपको यूज़र संपादित करने की अनुमति नहीं है।");
  const target = userById(userId);
  if (!target) throw new Error("उपयोगकर्ता नहीं मिला।");
  if (target.adminRole === "super" && actor.adminRole !== "super") {
    throw new Error("केवल Super Admin ही Super Admin खाते को संपादित कर सकते हैं।");
  }
  const safe = {};
  if (patch.name && String(patch.name).trim()) { target.name = String(patch.name).trim(); safe.name = target.name; }
  if (patch.mobile !== undefined && String(patch.mobile).trim()) {
    const cm = cleanMobile(patch.mobile);
    if (!isValidMobile(cm)) throw new Error("कृपया वैध 10 अंकों का मोबाइल नंबर दर्ज करें।");
    if (db.users.some((x) => x.id !== target.id && x.mobile === cm)) {
      throw new Error("यह मोबाइल नंबर पहले से किसी अन्य सदस्य के खाते में दर्ज है।");
    }
    target.mobile = cm;
    safe.mobile = cm;
  }
  if (patch.gotra !== undefined) { target.gotra = String(patch.gotra).trim(); safe.gotra = target.gotra; }
  if (patch.bloodGroup !== undefined) { target.bloodGroup = String(patch.bloodGroup).trim(); safe.bloodGroup = target.bloodGroup; }
  if (patch.bio !== undefined) { target.bio = String(patch.bio).trim(); safe.bio = target.bio; }
  if (patch.location && typeof patch.location === "object") {
    target.location = { ...target.location, ...patch.location };
    safe.location = target.location;
  }
  if (patch.status && ["active", "inactive", "suspended"].includes(patch.status) && (target.adminRole !== "super" || patch.status === "active")) {
    target.status = patch.status; safe.status = target.status;
  }
  if (patch.role && ["public", "member", "officer", "admin"].includes(patch.role) && target.adminRole !== "super") {
    target.role = patch.role; safe.role = target.role;
  }
  if (patch.adminRole !== undefined && target.adminRole !== "super" && actor.adminRole === "super") {
    target.adminRole = String(patch.adminRole || ""); safe.adminRole = target.adminRole;
  }
  if (isCloudMode() && Object.keys(safe).length) runCloud(fbPatchDoc("users", userId, safe));
  addAudit("उपयोगकर्ता विवरण अपडेट किया गया", `${target.name} (${target.mobile})`);
  emit();
}

export async function adminCreateMember({
  name,
  mobile,
  pin,
  confirmPin,
  gotra = "",
  bloodGroup = "",
  bio = "",
  role = "member",
  approveMember = true,
  location = {},
}) {
  const actor = currentUser();
  if (!hasAdminMod(actor, "users")) throw new Error("आपको नया सदस्य जोड़ने की अनुमति नहीं है।");
  if (isCloudMode()) {
    throw new Error(
      "Cloud Spark Free पर Admin दूसरे उपयोगकर्ता का Firebase Auth खाता सीधे नहीं बना सकता (इसके लिए Blaze Admin SDK — PAID SERVICE REQUIRED – NOT ACTIVATED चाहिए)। नया सदस्य स्वयं User Panel → पंजीकरण से जुड़ सकता है।"
    );
  }
  const m = cleanMobile(mobile);
  if (!isValidMobile(m)) throw new Error("वैध 10-अंकीय मोबाइल नंबर दर्ज करें।");
  const cleanName = String(name || "").trim();
  if (cleanName.length < 2) throw new Error("कृपया पूरा नाम दर्ज करें।");
  if (!location?.state || !location?.district) throw new Error("कृपया राज्य और जिला अवश्य चुनें।");
  const pinErr = validatePin(pin, confirmPin, m);
  if (pinErr) throw new Error(pinErr);

  const mHash = await hashMobileIndex(m);
  if (db.mobileIndex[mHash] || db.users.some((u) => cleanMobile(u.mobile) === m)) {
    throw new Error("यह मोबाइल नंबर पहले से पंजीकृत है। डुप्लिकेट सदस्य नहीं जोड़ा जा सकता।");
  }

  const pHash = await hashPin(pin);
  const id = uid("usr");
  const safeRole = ["public", "member", "officer"].includes(role) ? role : "member";
  const isApproved = Boolean(approveMember);
  const memberNo = isApproved
    ? generateStateMemberNo(location)
    : "";

  const newUser = {
    id,
    name: cleanName,
    mobile: m,
    mobileHash: mHash,
    pinHash: pHash,
    role: isApproved && safeRole === "public" ? "member" : safeRole,
    adminRole: "",
    status: "active",
    isMember: isApproved,
    memberNo,
    memberStatus: isApproved ? "approved" : "none",
    memberSince: isApproved ? new Date().toLocaleDateString("en-IN") : "",
    gotra: String(gotra || "").trim(),
    bloodGroup: String(bloodGroup || "").trim(),
    bio: String(bio || "").trim(),
    photo: "",
    location: {
      state: location.state,
      district: location.district,
      block: String(location.block || "").trim(),
      localArea: String(location.localArea || "").trim(),
    },
    pinAttempts: 0,
    lockedUntil: 0,
    createdAt: Date.now(),
  };

  db.users.unshift(newUser);
  db.mobileIndex[mHash] = id;
  addAudit(
    "ADMIN नया सदस्य जोड़ा (PBKDF2 PIN Hashed)",
    `${newUser.name} (${newUser.mobile})${memberNo ? ` · ${memberNo}` : ""}`
  );
  addNotification(
    "स्वागत है!",
    isApproved
      ? `${newUser.name} जी, प्रशासक द्वारा आपकी निःशुल्क सदस्यता सक्रिय की गई है। सदस्य संख्या: ${memberNo}`
      : `${newUser.name} जी, ब्राह्मण एकता में आपका खाता तैयार कर दिया गया है।`,
    `user:${id}`,
    "welcome"
  );
  emit();
  return newUser;
}

export function deleteNotification(id) {
  const actor = currentUser();
  if (!hasAdminMod(actor, "notify")) throw new Error("आपको सूचना हटाने की अनुमति नहीं है।");
  db.notifications = (db.notifications || []).filter((n) => n.id !== id);
  if (isCloudMode()) runCloud(fbDeleteDoc("notifications", id));
  addAudit("सूचना हटाई गई", id);
  emit();
}

function syncPhotoListingToGallery(item) {
  if (!item) return;
  if (!Array.isArray(db.gallery)) db.gallery = [];
  if (!db.settings?.galleryEnabled) return;
  const existingIdx = db.gallery.findIndex((g) => g.linkedListingId === item.id);
  const shouldShowInGallery =
    item.listingType === "photo" &&
    Boolean(item.image) &&
    item.published &&
    item.status === "approved";

  if (shouldShowInGallery) {
    const galItem = {
      id: existingIdx >= 0 ? db.gallery[existingIdx].id : uid("gal"),
      linkedListingId: item.id,
      title: item.title || "फ़ोटो लिस्टिंग",
      album: item.sourceType === "org" ? "संगठन प्रकाशन" : (item.category || "लिस्टिंग फ़ोटो"),
      caption: item.description || "",
      image: item.image,
      aspectRatio: item.aspectRatio || "16:9",
      active: true,
      order: existingIdx >= 0 ? (db.gallery[existingIdx].order ?? 1) : 1,
      createdAt: item.createdAt || Date.now(),
    };
    if (existingIdx >= 0) db.gallery[existingIdx] = galItem;
    else db.gallery.unshift(galItem);
  } else if (existingIdx >= 0) {
    db.gallery.splice(existingIdx, 1);
  }
}

export function setGalleryEnabled(enabled) {
  const actor = currentUser();
  if (!hasAdminMod(actor, "gallery") && !canAccessAdmin(actor)) {
    throw new Error("आपको गैलरी सेटिंग बदलने की अनुमति नहीं है।");
  }
  const next = Boolean(enabled);
  db.settings.galleryEnabled = next;
  const gSec = (db.homeSections || []).find((s) => s.id === "gallerySection");
  if (gSec && !next) gSec.enabled = false;
  if (Array.isArray(db.menuItems)) {
    const mGal = db.menuItems.find((m) => m.screen === "gallery" || m.id === "m_gal");
    if (mGal) mGal.enabled = next;
  }
  if (isCloudMode()) runCloud(fbPatchDoc("settings", "public", { galleryEnabled: next }));
  addAudit("गैलरी मॉड्यूल स्थिति बदली", next ? "ON (User Panel में सक्रिय)" : "OFF (User Panel में छिपा, डेटा सुरक्षित)");
  emit();
  return next;
}

export function addListing(data) {
  const actor = currentUser();
  const isAdminActor = canAccessAdmin(actor);
  const sourceType = ["org", "admin", "behalf", "user"].includes(data.sourceType)
    ? data.sourceType
    : (isAdminActor ? "org" : "user");
  const isDemo = false;
  const listingType = ["text", "video", "photo", "live"].includes(data.listingType)
    ? data.listingType
    : (data.videoUrl ? "video" : data.image ? "photo" : "text");
  const videoMode = listingType === "live"
    ? (data.videoMode === "recorded" ? "recorded" : "live")
    : "";
  const aspectRatio = ["1:1", "16:9", "9:16"].includes(data.aspectRatio) ? data.aspectRatio : "16:9";

  // Linked member for "behalf" mode only
  const targetUser = sourceType === "behalf" && data.targetUserId ? userById(data.targetUserId) : null;
  const authorDisplayName = String(
    data.authorDisplayName ||
      targetUser?.name ||
      (sourceType === "org"
        ? (db.settings?.appName || "ब्राह्मण एकता संगठन")
        : sourceType === "admin"
        ? (db.settings?.appName || "ब्राह्मण एकता कार्यालय")
        : (actor?.name || "सदस्य"))
  ).trim();
  const targetLa = targetUser ? approvedLeaderApp(targetUser) : null;
  const authorRole = sourceType === "org"
    ? "संगठन की ओर से"
    : sourceType === "behalf"
    ? "Admin द्वारा प्रस्तुत"
    : sourceType === "admin"
    ? "आधिकारिक / Admin"
    : (approvedLeaderApp(actor)?.designation?.split("(")[0]?.trim() || "सदस्य");

  const item = {
    id: uid("lst"),
    title: String(data.title || "").trim(),
    category: String(data.category || (listingType === "live" ? "लाइव वीडियो" : sourceType === "org" ? "संगठन प्रकाशन" : "सामान्य")).trim(),
    subcategory: String(data.subcategory || "").trim(),
    description: String(data.description || "").trim(),
    contact: String(data.contact || "").trim(),
    location: String(data.location || (targetUser ? formatLocation(targetUser.location) : "")).trim(),
    priceOrTag: String(data.priceOrTag || "").trim(),
    listingType,
    videoMode,
    aspectRatio,
    image: listingType === "photo" || data.keepImage ? (data.image || "") : (data.image || ""),
    videoUrl: String(data.videoUrl || "").trim(),
    videoType: String(data.videoType || "").trim(),
    docUrl: String(data.docUrl || "").trim(),
    docLabel: String(data.docLabel || "").trim(),
    sourceType,
    isDemo,
    authorId: sourceType === "behalf" ? (targetUser?.id || "") : (sourceType === "org" ? "" : (actor?.id || "")),
    authorDisplayName,
    authorRole,
    createdByAdminId: isAdminActor ? (actor?.id || "") : "",
    createdByAdminName: isAdminActor ? (actor?.name || "Admin") : "",
    createdByAdminRole: isAdminActor ? (actor?.adminRole || "admin") : "",
    status: data.status || (isAdminActor ? "approved" : "pending"),
    published: isAdminActor ? (data.published !== false) : false,
    active: data.active !== false,
    likes: [],
    comments: [],
    order: 0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  db.listings.unshift(item);
  db.listings.forEach((l, i) => { l.order = i + 1; });
  syncPhotoListingToGallery(item);
  if (isCloudMode()) runCloud(fbPutDoc("listings", item.id, item));
  const auditTag = sourceType === "org"
    ? `संगठन की ओर से लिस्टिंग (${authorDisplayName}): ${item.title}`
    : sourceType === "behalf"
    ? `सदस्य की ओर से लिस्टिंग (${authorDisplayName}): ${item.title}`
    : `नई लिस्टिंग जोड़ी (${listingType})`;
  addAudit(auditTag, item.title);
  emit();
  return item;
}

export function submitUserListing({ listingType = "text", title = "", description = "", videoUrl = "", videoType = "" }) {
  const u = currentUser();
  if (!u) throw new Error("लिस्टिंग जमा करने के लिए पहले लॉगिन करें।");
  if (listingType === "photo") {
    throw new Error("⛔ सामान्य यूज़र को लिस्टिंग में फ़ोटो अपलोड करने की अनुमति नहीं है। केवल TEXT या VIDEO LINK (YouTube/Facebook) सबमिट करें।");
  }
  const safeType = listingType === "video" ? "video" : "text";
  const cleanTitle = String(title || "").trim();
  const cleanDesc = String(description || "").trim();
  if (cleanTitle.length < 3) throw new Error("कृपया कम से कम 3 अक्षरों का स्पष्ट शीर्षक (Heading) लिखें।");
  if (/^https?:\/\//i.test(cleanTitle) && cleanTitle.split(/\s+/).length === 1) {
    throw new Error("कृपया शीर्षक में केवल लिंक न डालें — स्पष्ट शीर्षक लिखें।");
  }
  if (!cleanDesc && safeType === "text") throw new Error("कृपया अपना संदेश / टेक्स्ट लिखें।");
  let finalVideoUrl = "";
  let finalVideoType = "";
  if (safeType === "video") {
    const vInfo = inspectVideoUrl(videoUrl);
    if (!vInfo.valid) {
      throw new Error("कृपया वैध YouTube या Facebook वीडियो लिंक दर्ज करें (उदा. https://youtu.be/... या https://www.facebook.com/watch/?v=...)।");
    }
    finalVideoUrl = vInfo.normalizedUrl;
    finalVideoType = vInfo.provider || String(videoType || "");
  }
  // Duplicate guard: prevent accidental double submission from rapid taps or resubmits
  const dup = (db.listings || []).find(
    (l) =>
      l.sourceType === "user" &&
      l.authorId === u.id &&
      l.status === "pending" &&
      String(l.title || "").trim().toLowerCase() === cleanTitle.toLowerCase() &&
      String(l.videoUrl || "") === finalVideoUrl &&
      l.listingType === safeType
  );
  if (dup) {
    throw new Error("यह लिस्टिंग पहले से Admin Approval (Pending) कतार में जमा है — डुप्लिकेट नहीं बनाई गई।");
  }
  const la = approvedLeaderApp(u);
  const item = {
    id: uid("lst"),
    title: cleanTitle,
    category: safeType === "video" ? "वीडियो लिस्टिंग" : "सदस्य संदेश",
    subcategory: "",
    description: cleanDesc,
    contact: "",
    location: formatLocation(u.location),
    priceOrTag: la ? "पदाधिकारी" : "सदस्य",
    listingType: safeType,
    aspectRatio: "16:9",
    // STRICT Point 11: User listings NEVER carry an image!
    image: "",
    videoUrl: finalVideoUrl,
    videoType: finalVideoType,
    docUrl: "",
    docLabel: "",
    sourceType: "user",
    isDemo: false,
    authorId: u.id,
    authorDisplayName: u.name,
    authorRole: la ? la.designation.split("(")[0].trim() : "सदस्य",
    createdByAdminId: "",
    createdByAdminName: "",
    createdByAdminRole: "",
    // STRICT: User submissions NEVER go public directly — always require Admin Approval!
    status: "pending",
    published: false,
    active: true,
    likes: [],
    comments: [],
    order: 0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  db.listings.unshift(item);
  db.listings.forEach((l, i) => { l.order = i + 1; });
  if (isCloudMode()) runCloud(fbPutDoc("listings", item.id, item));
  addNotification("लिस्टिंग समीक्षाधीन", `आपकी लिस्टिंग "${item.title}" प्राप्त हो गई है। Admin स्वीकृति के बाद Home Page पर प्रकाशित होगी।`, `user:${u.id}`, "info");
  emit();
  return item;
}

export async function submitUserListingAsync(payload) {
  const u = currentUser();
  if (!u) throw new Error("लिस्टिंग जमा करने के लिए पहले लॉगिन करें।");
  if (payload?.listingType === "photo") {
    throw new Error("⛔ सामान्य यूज़र को लिस्टिंग में फ़ोटो अपलोड करने की अनुमति नहीं है। केवल TEXT या VIDEO LINK सबमिट करें।");
  }
  const safeType = payload?.listingType === "video" ? "video" : "text";
  const cleanTitle = String(payload?.title || "").trim();
  const cleanDesc = String(payload?.description || "").trim();
  if (cleanTitle.length < 3) throw new Error("कृपया कम से कम 3 अक्षरों का स्पष्ट शीर्षक (Heading) लिखें।");
  if (/^https?:\/\//i.test(cleanTitle) && cleanTitle.split(/\s+/).length === 1) {
    throw new Error("कृपया शीर्षक में केवल लिंक न डालें — स्पष्ट शीर्षक लिखें।");
  }
  if (!cleanDesc && safeType === "text") throw new Error("कृपया अपना संदेश / टेक्स्ट लिखें।");
  let finalVideoUrl = "";
  let finalVideoType = "";
  if (safeType === "video") {
    const vInfo = inspectVideoUrl(payload?.videoUrl || "");
    if (!vInfo.valid) {
      throw new Error("कृपया वैध YouTube या Facebook वीडियो लिंक दर्ज करें (उदा. https://youtu.be/... या https://www.facebook.com/watch/?v=...)।");
    }
    finalVideoUrl = vInfo.normalizedUrl;
    finalVideoType = vInfo.provider || String(payload?.videoType || "");
  }
  const dup = (db.listings || []).find(
    (l) =>
      l.sourceType === "user" &&
      l.authorId === u.id &&
      l.status === "pending" &&
      String(l.title || "").trim().toLowerCase() === cleanTitle.toLowerCase() &&
      String(l.videoUrl || "") === finalVideoUrl &&
      l.listingType === safeType
  );
  if (dup) {
    throw new Error("यह लिस्टिंग पहले से Admin Approval (Pending) कतार में जमा है — डुप्लिकेट नहीं बनाई गई।");
  }
  const la = approvedLeaderApp(u);
  const now = Date.now();
  const item = {
    id: uid("lst"),
    title: cleanTitle,
    category: safeType === "video" ? "वीडियो लिस्टिंग" : "सदस्य संदेश",
    subcategory: "",
    description: cleanDesc,
    contact: "",
    location: formatLocation(u.location),
    priceOrTag: la ? "पदाधिकारी" : "सदस्य",
    listingType: safeType,
    aspectRatio: "16:9",
    image: "",
    videoUrl: finalVideoUrl,
    videoType: finalVideoType,
    docUrl: "",
    docLabel: "",
    sourceType: "user",
    isDemo: false,
    authorId: u.id,
    authorDisplayName: u.name,
    authorRole: la ? la.designation.split("(")[0].trim() : "सदस्य",
    createdByAdminId: "",
    createdByAdminName: "",
    createdByAdminRole: "",
    status: "pending",
    published: false,
    active: true,
    likes: [],
    comments: [],
    order: 0,
    createdAt: now,
    updatedAt: now,
  };
  if (isCloudMode()) {
    await fbPutDoc("listings", item.id, item);
  }
  db.listings.unshift(item);
  db.listings.forEach((l, i) => { l.order = i + 1; });
  addNotification("लिस्टिंग समीक्षाधीन", `आपकी लिस्टिंग "${item.title}" प्राप्त हो गई है। Admin स्वीकृति के बाद Home Page पर प्रकाशित होगी।`, `user:${u.id}`, "info");
  emit();
  return item;
}

export function updateListing(id, patch) {
  const x = db.listings.find((z) => z.id === id);
  if (!x) return;
  const fullPatch = { ...patch, updatedAt: Date.now() };
  Object.assign(x, fullPatch);
  syncPhotoListingToGallery(x);
  if (isCloudMode()) runCloud(fbPatchDoc("listings", id, fullPatch));
  addAudit("लिस्टिंग अपडेट की", x.title || id);
  emit();
}

export function deleteListing(id) {
  db.listings = db.listings.filter((z) => z.id !== id);
  db.gallery = (db.gallery || []).filter((g) => g.linkedListingId !== id);
  if (isCloudMode()) runCloud(fbDeleteDoc("listings", id));
  addAudit("लिस्टिंग हटाई", id);
  emit();
}

export function toggleListingLike(id) {
  const u = currentUser();
  if (!u) return;
  const x = (db.listings || []).find((z) => z.id === id);
  if (!x) return;
  if (!Array.isArray(x.likes)) x.likes = [];
  const idx = x.likes.indexOf(u.id);
  if (idx >= 0) x.likes.splice(idx, 1);
  else x.likes.push(u.id);
  if (isCloudMode()) runCloud(fbPatchDoc("listings", id, { likes: x.likes }));
  emit();
}

export function addListingComment(id, text, parentId = "") {
  const u = currentUser();
  if (!u) throw new Error("कमेंट करने के लिए पहले लॉगिन करें।");
  const clean = String(text || "").trim();
  if (!clean) throw new Error("कृपया टिप्पणी लिखें।");
  const x = (db.listings || []).find((z) => z.id === id);
  if (!x) throw new Error("लिस्टिंग नहीं मिली।");
  if (!Array.isArray(x.comments)) x.comments = [];
  const c = {
    id: uid("lc"),
    userId: u.id,
    name: u.name,
    text: clean,
    parentId: parentId || "",
    createdAt: Date.now(),
  };
  x.comments.push(c);
  if (isCloudMode()) runCloud(fbAddListingComment(id, c));
  emit();
  return c;
}

// ============================================================================
// v4.1.2 — MAIN OFFICE LISTING
// ============================================================================
export async function saveMainOfficeAsync(patch) {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) throw new Error("केवल Admin मुख्य कार्यालय लिस्टिंग अपडेट कर सकते हैं।");
  const next = {
    ...(db.mainOffice || structuredClone(SEED_MAIN_OFFICE)),
    ...patch,
    id: "main_office",
    updatedAt: Date.now(),
  };
  if (isCloudMode()) {
    await fbPutDoc("settings", "mainOffice", next);
    markSynced();
  }
  db.mainOffice = next;
  addAudit("Main Office Listing अपडेट की", db.mainOffice.title || "Main Office");
  emit();
  return db.mainOffice;
}

export function saveMainOffice(patch) {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) throw new Error("केवल Admin मुख्य कार्यालय लिस्टिंग अपडेट कर सकते हैं।");
  db.mainOffice = {
    ...(db.mainOffice || structuredClone(SEED_MAIN_OFFICE)),
    ...patch,
    id: "main_office",
    updatedAt: Date.now(),
  };
  if (isCloudMode()) runCloud(fbPutDoc("settings", "mainOffice", db.mainOffice));
  addAudit("Main Office Listing अपडेट की", db.mainOffice.title || "Main Office");
  emit();
  return db.mainOffice;
}

export async function toggleMainOfficeAsync(key = "published") {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) throw new Error("केवल Admin मुख्य कार्यालय स्थिति बदल सकते हैं।");
  const cur = db.mainOffice || structuredClone(SEED_MAIN_OFFICE);
  const next = { ...cur, id: "main_office", [key]: !cur[key], updatedAt: Date.now() };
  if (isCloudMode()) {
    await fbPutDoc("settings", "mainOffice", next);
    markSynced();
  }
  db.mainOffice = next;
  addAudit(`Main Office Listing ${key} बदला`, String(db.mainOffice[key]));
  emit();
  return db.mainOffice;
}

export function toggleMainOffice(key = "published") {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) return;
  db.mainOffice = db.mainOffice || structuredClone(SEED_MAIN_OFFICE);
  db.mainOffice[key] = !db.mainOffice[key];
  db.mainOffice.updatedAt = Date.now();
  if (isCloudMode()) runCloud(fbPutDoc("settings", "mainOffice", db.mainOffice));
  addAudit(`Main Office Listing ${key} बदला`, String(db.mainOffice[key]));
  emit();
}

// ============================================================================
// v4.1.2 — ELECTION / POLL MANAGEMENT
// ============================================================================
export function addPoll({ heading, subject, question, durationHours = 24, startAt = 0, customEndAt = 0, showResults = true, options = [] }) {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) throw new Error("केवल Admin चुनाव/पोल बना सकते हैं।");
  if (!String(heading || "").trim()) throw new Error("कृपया चुनाव/पोल की हेडिंग लिखें।");
  const cleanOpts = (options || [])
    .map((o, idx) => ({
      id: o.id || uid("opt"),
      name: String(o.name || "").trim(),
      photo: o.photo || "",
      votes: Number(o.votes || 0),
      order: idx + 1,
    }))
    .filter((o) => o.name);
  if (cleanOpts.length < 2) throw new Error("कृपया कम से कम 2 उम्मीदवार या विकल्प जोड़ें।");

  const hrs = Math.max(1, Number(durationHours || 24));
  const resolvedStart = startAt && Number(startAt) > 0 ? Number(startAt) : Date.now();
  const resolvedEnd = customEndAt && Number(customEndAt) > resolvedStart
    ? Number(customEndAt)
    : resolvedStart + hrs * 3600000;
  const poll = {
    id: uid("pol"),
    heading: String(heading).trim(),
    subject: String(subject || "").trim(),
    question: String(question || "").trim(),
    options: cleanOpts,
    voters: {}, // { userId: optionId }
    status: "active", // active | closed
    published: true,
    showResults: Boolean(showResults),
    durationHours: hrs,
    startAt: resolvedStart,
    endAt: resolvedEnd,
    createdAt: Date.now(),
    createdBy: actor?.name || "Admin",
  };
  if (!Array.isArray(db.polls)) db.polls = [];
  db.polls.unshift(poll);
  if (isCloudMode()) {
    const { voters: _v, ...publicPoll } = poll;
    runCloud(
      fbPutDoc("polls", poll.id, publicPoll).then(() => fbInitPollTallies(poll.id, cleanOpts))
    );
    syncPollSubscriptions(db.polls);
  }
  addAudit(`नया Election/Poll बनाया (${cleanOpts.length} उम्मीदवार)`, poll.heading);
  emit();
  return poll;
}

export function updatePoll(id, patch) {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) return;
  const p = (db.polls || []).find((z) => z.id === id);
  if (!p) return;
  let newOptsAdded = [];
  if (Array.isArray(patch.options)) {
    const prevMap = new Map((p.options || []).map((o) => [o.id, o]));
    const cleanOpts = patch.options
      .map((o, idx) => {
        const prev = o.id ? prevMap.get(o.id) : null;
        const item = {
          id: o.id || uid("opt"),
          name: String(o.name || "").trim(),
          photo: o.photo || prev?.photo || "",
          votes: prev ? Number(prev.votes || 0) : Number(o.votes || 0),
          order: idx + 1,
        };
        if (!prev) newOptsAdded.push(item);
        return item;
      })
      .filter((o) => o.name);
    if (cleanOpts.length < 2) throw new Error("कम से कम 2 उम्मीदवार अनिवार्य हैं।");
    patch = { ...patch, options: cleanOpts };
  }
  Object.assign(p, patch, { updatedAt: Date.now() });
  if (isCloudMode()) {
    runCloud(
      fbPatchDoc("polls", id, { ...patch, updatedAt: p.updatedAt })
        .then(() => (newOptsAdded.length ? fbInitPollTallies(id, newOptsAdded) : undefined))
    );
  }
  addAudit("Election/Poll अपडेट किया", p.heading || id);
  emit();
}

export function deletePoll(id) {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) return;
  db.polls = (db.polls || []).filter((z) => z.id !== id);
  if (isCloudMode()) {
    runCloud(fbDeleteDoc("polls", id));
    syncPollSubscriptions(db.polls);
  }
  addAudit("Election/Poll हटाया", id);
  emit();
}

export function togglePollStatus(id) {
  const p = (db.polls || []).find((z) => z.id === id);
  if (!p) return;
  p.status = p.status === "active" ? "closed" : "active";
  if (p.status === "active" && p.endAt < Date.now()) {
    p.endAt = Date.now() + Math.max(1, Number(p.durationHours || 24)) * 3600000;
  }
  if (isCloudMode()) runCloud(fbPatchDoc("polls", id, { status: p.status, endAt: p.endAt }));
  addAudit(`Poll स्थिति → ${p.status}`, p.heading);
  emit();
}

export function togglePollResults(id) {
  const p = (db.polls || []).find((z) => z.id === id);
  if (!p) return;
  p.showResults = !p.showResults;
  if (isCloudMode()) runCloud(fbPatchDoc("polls", id, { showResults: p.showResults }));
  addAudit(`Poll परिणाम दृश्य → ${p.showResults ? "ON" : "OFF"}`, p.heading);
  emit();
}

export async function castPollVote(pollId, optionId) {
  const u = currentUser();
  if (!u) throw new Error("मतदान करने के लिए पहले लॉगिन करें।");
  const p = (db.polls || []).find((z) => z.id === pollId);
  if (!p) throw new Error("यह पोल उपलब्ध नहीं है।");
  const now = Date.now();
  if (p.startAt && now < p.startAt) {
    throw new Error(`यह मतदान अभी प्रारंभ नहीं हुआ है (प्रारंभ: ${new Date(p.startAt).toLocaleString("en-IN")})।`);
  }
  if (!p.published || p.status !== "active" || (p.endAt && now > p.endAt)) {
    throw new Error("इस पोल का मतदान समय समाप्त हो चुका है या यह बंद है।");
  }
  if (!p.voters) p.voters = {};
  if (p.voters[u.id]) throw new Error("आप इस पोल में पहले ही मतदान कर चुके हैं।");
  const opt = (p.options || []).find((o) => o.id === optionId);
  if (!opt) throw new Error("अमान्य विकल्प।");

  const lockKey = `${pollId}:${u.id}`;
  if (_votingInFlight.has(lockKey)) {
    throw new Error("आपका वोट दर्ज हो रहा है — कृपया थोड़ी प्रतीक्षा करें।");
  }

  if (isCloudMode()) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new Error("इंटरनेट कनेक्शन नहीं है। कृपया नेटवर्क चालू करके दोबारा वोट दें।");
    }
    _votingInFlight.add(lockKey);
    emit(false);
    try {
      await fbCastPollVote(pollId, u.id, optionId);
      // Confirmed saved atomically on Firestore server!
      _myPollVotes[lockKey] = optionId;
      if (_pollTallies[pollId] && typeof _pollTallies[pollId] === "object") {
        _pollTallies[pollId] = {
          ..._pollTallies[pollId],
          [optionId]: Number(_pollTallies[pollId][optionId] || 0) + 1,
        };
      } else {
        opt.votes = Number(opt.votes || 0) + 1;
      }
      p.voters[u.id] = optionId;
      reapplyPollHydration(false);
      markSynced();
      emit(true);
      return db.polls.find((z) => z.id === pollId) || p;
    } catch (err) {
      const code = String(err?.code || "");
      const msg = String(err?.message || "");
      if (code === "permission-denied" || /permission/i.test(msg)) {
        // Re-check server ballot so duplicate votes from another device lock UI cleanly
        try {
          const existing = await fbGetMyPollVote(pollId, u.id);
          if (existing?.optionId) {
            _myPollVotes[lockKey] = existing.optionId;
            reapplyPollHydration(true);
            throw new Error("आप इस पोल में पहले ही मतदान कर चुके हैं (आपका पिछला वोट सुरक्षित है)।");
          }
        } catch (inner) {
          if (/पहले ही मतदान/.test(String(inner?.message || ""))) throw inner;
        }
        throw new Error("वोट स्वीकार नहीं हुआ — संभवतः यह पोल बंद हो चुका है या समय समाप्त हो गया है।");
      }
      reportCloudErr(err);
      throw new Error(`इंटरनेट या सर्वर त्रुटि के कारण वोट सेव नहीं हुआ: ${msg || "कृपया दोबारा प्रयास करें।"}`);
    } finally {
      _votingInFlight.delete(lockKey);
      emit(false);
    }
  }

  // Standalone Local Mode
  opt.votes = Number(opt.votes || 0) + 1;
  p.voters[u.id] = optionId;
  _myPollVotes[lockKey] = optionId;
  emit();
  return p;
}

// ============================================================================
// v4.1.2 — DIRECT MEMBER → OFFICER APPOINTMENT, PHOTO & MOVE UP/DOWN FIX
// ============================================================================
function normalizeOfficerOrders() {
  const approved = (db.leaderApps || [])
    .filter((a) => a.status === "approved")
    .sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));
  approved.forEach((a, i) => { a.order = i + 1; });
}

export function adminAppointOfficer({ userId, designation, level = "District", bio = "", photo = "", area = "" }) {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) throw new Error("केवल Admin पदाधिकारी नियुक्त कर सकते हैं।");
  const u = userById(userId);
  if (!u) throw new Error("सदस्य नहीं मिला।");
  const cleanDesig = String(designation || "").trim();
  if (!cleanDesig) throw new Error("कृपया पदनाम (Designation) चुनें।");

  // Ensure user is also an approved member so their ID Card updates cleanly!
  if (!u.isMember || u.memberStatus !== "approved") {
    u.isMember = true;
    u.memberStatus = "approved";
    if (!u.memberNo) {
      u.memberNo = generateStateMemberNo(u.location);
    }
    u.memberSince = u.memberSince || new Date().toLocaleDateString("en-IN");
  }
  if (u.role !== "admin") u.role = "officer";
  if (photo) u.photo = photo;

  let existing = (db.leaderApps || []).find((a) => a.userId === u.id);
  const officerNo = existing?.officerNo || u.officerNo || generateStateOfficerNo(u.location);
  u.officerNo = officerNo;
  const resolvedArea = String(area || formatLocation(u.location)).trim();

  if (existing) {
    existing.userName = u.name;
    existing.mobile = u.mobile;
    existing.designation = cleanDesig;
    existing.level = level || existing.level || "District";
    existing.location = u.location;
    existing.area = resolvedArea;
    existing.bio = String(bio !== undefined ? bio : (existing.bio || "")).trim();
    existing.photo = photo || existing.photo || u.photo || "";
    existing.status = "approved";
    existing.officerNo = officerNo;
    existing.approvedAt = existing.approvedAt || Date.now();
    if (typeof existing.order !== "number") existing.order = 999;
  } else {
    existing = {
      id: uid("la"),
      userId: u.id,
      userName: u.name,
      mobile: u.mobile,
      designation: cleanDesig,
      level: level || "District",
      location: u.location,
      area: resolvedArea,
      bio: String(bio || "").trim(),
      photo: photo || u.photo || "",
      status: "approved",
      officerNo,
      adminNote: "",
      order: 999,
      createdAt: Date.now(),
      approvedAt: Date.now(),
    };
    db.leaderApps.push(existing);
  }
  normalizeOfficerOrders();
  if (isCloudMode()) {
    runCloud(fbPutDoc("leaderApps", existing.id, existing));
    runCloud(fbPutPublicOfficer(existing));
    runCloud(fbPatchDoc("users", u.id, { role: u.role, officerNo: u.officerNo, isMember: u.isMember, memberStatus: u.memberStatus, memberNo: u.memberNo, memberSince: u.memberSince }));
  }
  addAudit("पदाधिकारी नियुक्त किया गया (ID Card स्वतः अपडेट)", `${u.name} → ${cleanDesig}`);
  addNotification("पदाधिकारी नियुक्ति 🎉", `बधाई ${u.name}! आपको ${cleanDesig} नियुक्त किया गया है। आपका डिजिटल ID कार्ड स्वतः अपडेट हो गया है।`, `user:${u.id}`, "success");
  emit();
  return existing;
}

export function adminUpdateOfficer(appId, patch) {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) throw new Error("केवल Admin पदाधिकारी विवरण बदल सकते हैं।");
  const app = (db.leaderApps || []).find((a) => a.id === appId);
  if (!app) throw new Error("पदाधिकारी रिकॉर्ड नहीं मिला।");
  Object.assign(app, patch);
  const u = userById(app.userId);
  if (u) {
    if (patch.userName) u.name = String(patch.userName).trim();
    if (patch.photo) u.photo = patch.photo;
  }
  if (isCloudMode()) {
    runCloud(fbPutDoc("leaderApps", app.id, app));
    runCloud(fbPutPublicOfficer(app));
  }
  addAudit("पदाधिकारी प्रोफ़ाइल अपडेट की", `${app.userName} (${app.designation})`);
  emit();
}

export function moveOfficerOrder(appId, dir = -1) {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) return;
  normalizeOfficerOrders();
  const approved = (db.leaderApps || [])
    .filter((a) => a.status === "approved")
    .sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));
  const idx = approved.findIndex((a) => a.id === appId);
  const swap = idx + Number(dir);
  if (idx < 0 || swap < 0 || swap >= approved.length) return;
  const temp = approved[idx].order;
  approved[idx].order = approved[swap].order;
  approved[swap].order = temp;
  normalizeOfficerOrders();
  if (isCloudMode()) {
    runCloud(fbPatchDoc("leaderApps", approved[idx].id, { order: approved[idx].order }));
    runCloud(fbPatchDoc("leaderApps", approved[swap].id, { order: approved[swap].order }));
    runCloud(fbPutPublicOfficer(approved[idx]));
    runCloud(fbPutPublicOfficer(approved[swap]));
  }
  addAudit(`पदाधिकारी क्रम बदला (${dir < 0 ? "ऊपर" : "नीचे"})`, approved[swap]?.userName || appId);
  emit();
}

export function removeOfficer(appId) {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) return;
  const app = (db.leaderApps || []).find((a) => a.id === appId);
  if (!app) return;
  app.status = "revoked";
  const u = userById(app.userId);
  if (u && u.role === "officer") u.role = "member";
  normalizeOfficerOrders();
  if (isCloudMode()) {
    runCloud(fbPatchDoc("leaderApps", app.id, { status: "revoked" }));
    runCloud(fbDeletePublicOfficer(app.id));
    if (u) runCloud(fbPatchDoc("users", u.id, { role: u.role }));
  }
  addAudit("पदाधिकारी पद हटाया गया (ID Card पुनः सदस्य)", `${app.userName} (${app.designation})`);
  emit();
}

export function saveContactSettings({ officeAddress, helplinePhone, supportWhatsApp, supportEmail }) {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) throw new Error("केवल Admin संपर्क जानकारी बदल सकते हैं।");
  db.settings.officeAddress = String(officeAddress || "").trim();
  db.settings.helplinePhone = String(helplinePhone || "").trim();
  db.settings.supportWhatsApp = String(supportWhatsApp || "").replace(/\D/g, "");
  db.settings.supportEmail = String(supportEmail || "").trim();
  db.orgProfile = {
    ...(db.orgProfile || {}),
    address: db.settings.officeAddress,
    phone: db.settings.helplinePhone,
    email: db.settings.supportEmail,
  };
  syncPublicSettings();
  if (isCloudMode()) runCloud(fbPutDoc("settings", "orgProfile", db.orgProfile));
  addAudit("Address व Contact Settings अपडेट", db.settings.officeAddress || "Updated");
  emit();
}

export function addCategory(data) {
  const subs = String(data.subcategories || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const c = {
    id: uid("cat"),
    name: String(data.name || "").trim(),
    scope: data.scope || "both",
    subcategories: Array.isArray(data.subcategories) ? data.subcategories : subs,
    active: true,
    order: (db.categories?.length || 0) + 1,
  };
  db.categories.push(c);
  if (isCloudMode()) runCloud(fbPutDoc("categories", c.id, c));
  addAudit("नई श्रेणी जोड़ी", c.name);
  emit();
  return c;
}
export function updateCategory(id, patch) {
  const c = db.categories.find((z) => z.id === id);
  if (!c) return;
  if (typeof patch.subcategories === "string") {
    patch = { ...patch, subcategories: patch.subcategories.split(",").map((s) => s.trim()).filter(Boolean) };
  }
  Object.assign(c, patch);
  if (isCloudMode()) runCloud(fbPatchDoc("categories", id, patch));
  addAudit("श्रेणी अपडेट की", c.name || id);
  emit();
}
export function deleteCategory(id) {
  db.categories = db.categories.filter((z) => z.id !== id);
  if (isCloudMode()) runCloud(fbDeleteDoc("categories", id));
  addAudit("श्रेणी हटाई", id);
  emit();
}

export function addAnnouncement(data) {
  const a = {
    id: uid("an"),
    title: String(data.title || "").trim(),
    body: String(data.body || "").trim(),
    badge: String(data.badge || "सूचना").trim(),
    linkUrl: String(data.linkUrl || "").trim(),
    active: true,
    order: (db.announcements?.length || 0) + 1,
    createdAt: Date.now(),
  };
  db.announcements.unshift(a);
  if (isCloudMode()) runCloud(fbPutDoc("announcements", a.id, a));
  addAudit("नई घोषणा जोड़ी", a.title);
  emit();
  return a;
}
export function updateAnnouncement(id, patch) {
  const a = db.announcements.find((z) => z.id === id);
  if (!a) return;
  Object.assign(a, patch);
  if (isCloudMode()) runCloud(fbPatchDoc("announcements", id, patch));
  addAudit("घोषणा अपडेट की", a.title || id);
  emit();
}
export function deleteAnnouncement(id) {
  db.announcements = db.announcements.filter((z) => z.id !== id);
  if (isCloudMode()) runCloud(fbDeleteDoc("announcements", id));
  addAudit("घोषणा हटाई", id);
  emit();
}

export function addGalleryItem(data) {
  const g = {
    id: uid("gal"),
    title: String(data.title || "").trim(),
    album: String(data.album || "सामान्य").trim(),
    caption: String(data.caption || "").trim(),
    image: data.image || "./assets/banner-hero.jpg",
    active: true,
    order: (db.gallery?.length || 0) + 1,
    createdAt: Date.now(),
  };
  db.gallery.unshift(g);
  if (isCloudMode()) runCloud(fbPutDoc("gallery", g.id, g));
  addAudit("गैलरी फ़ोटो जोड़ा", g.title);
  emit();
  return g;
}
export function updateGalleryItem(id, patch) {
  const g = db.gallery.find((z) => z.id === id);
  if (!g) return;
  Object.assign(g, patch);
  if (isCloudMode()) runCloud(fbPatchDoc("gallery", id, patch));
  addAudit("गैलरी अपडेट की", g.title || id);
  emit();
}
export function deleteGalleryItem(id) {
  db.gallery = db.gallery.filter((z) => z.id !== id);
  if (isCloudMode()) runCloud(fbDeleteDoc("gallery", id));
  addAudit("गैलरी फ़ोटो हटाया", id);
  emit();
}

export function addCommittee(data) {
  const c = {
    id: uid("com"),
    name: String(data.name || "").trim(),
    level: data.level || "National",
    description: String(data.description || "").trim(),
    active: true,
    order: (db.committees?.length || 0) + 1,
    members: [],
  };
  db.committees.push(c);
  if (isCloudMode()) runCloud(fbPutDoc("committees", c.id, c));
  addAudit("नई समिति जोड़ी", c.name);
  emit();
  return c;
}
export function updateCommittee(id, patch) {
  const c = db.committees.find((z) => z.id === id);
  if (!c) return;
  Object.assign(c, patch);
  if (isCloudMode()) runCloud(fbPatchDoc("committees", id, patch));
  addAudit("समिति अपडेट की", c.name || id);
  emit();
}
export function deleteCommittee(id) {
  db.committees = db.committees.filter((z) => z.id !== id);
  if (isCloudMode()) runCloud(fbDeleteDoc("committees", id));
  addAudit("समिति हटाई", id);
  emit();
}

export function updateOrgProfile(patch) {
  db.orgProfile = { ...(db.orgProfile || {}), ...patch };
  if (isCloudMode()) runCloud(fbPutDoc("settings", "orgProfile", db.orgProfile));
  addAudit("संगठन विवरण अपडेट किया", db.orgProfile.name);
  emit();
}

export function updateHomeSection(id, patch) {
  const sec = db.homeSections.find((s) => s.id === id);
  if (!sec) return;
  Object.assign(sec, patch);
  syncPublicSettings();
  addAudit(`होम सेक्शन ${id} अपडेट किया`, sec.title);
  emit();
}

export function updateMenuItem(id, patch) {
  const m = db.menuItems.find((x) => x.id === id);
  if (!m) return;
  Object.assign(m, patch);
  syncPublicSettings();
  addAudit(`मेनू आइटम ${id} अपडेट किया`, m.label);
  emit();
}

export function setCloudSessionUser(profile, view = "user") {
  if (!profile || !profile.id) return;
  const idx = db.users.findIndex((u) => u.id === profile.id);
  if (idx >= 0) db.users[idx] = { ...db.users[idx], ...profile };
  else db.users.push(profile);
  session.userId = profile.id;
  session.view = view === "admin" && canAccessAdmin(profile) ? "admin" : "user";
  emit();
}

// ============================================================================
// v4.1.3 — APPOINTMENT LETTERS FULL CRUD (Create / Edit / Issue / Revoke / Delete)
// ============================================================================
export function getAllAppointmentLetters() {
  if (!Array.isArray(db.appointmentLetters)) db.appointmentLetters = [];
  return [...db.appointmentLetters].sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
}

export function getAppointmentLetterForUser(userId) {
  if (!userId) return null;
  if (!Array.isArray(db.appointmentLetters)) db.appointmentLetters = [];
  const letters = db.appointmentLetters
    .filter((l) => l.userId === userId)
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  const issued = letters.find((l) => l.status === "issued");
  if (issued) return issued;
  const latest = letters[0];
  if (latest && latest.status === "revoked") return latest;
  // Seamless fallback for officers approved via Officers / Leader Apps module
  const la = (db.leaderApps || []).find((a) => a.userId === userId && a.status === "approved");
  if (!la) return null;
  return {
    id: `virtual_${la.id}`,
    isVirtual: true,
    userId: la.userId,
    userName: la.userName,
    letterNo: la.officerNo,
    designation: la.designation,
    level: la.level || "District",
    area: la.area || "",
    orgName: db.orgProfile?.name || db.settings?.appName || "ब्राह्मण एकता",
    issueDate: la.approvedAt ? new Date(la.approvedAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
    authorizedBy: "Brahmin Ekta",
    authorizedTitle: "राष्ट्रीय अध्यक्ष / महामंत्री",
    sealText: "OFFICIAL SEAL",
    note: "",
    status: "issued",
    leaderAppId: la.id,
  };
}

export function adminSaveAppointmentLetter(data = {}) {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) throw new Error("केवल Admin नियुक्ति पत्र बना या संपादित कर सकते हैं।");
  if (!Array.isArray(db.appointmentLetters)) db.appointmentLetters = [];

  const user = userById(data.userId);
  if (!user && !data.id) throw new Error("कृपया पहले किसी पंजीकृत सदस्य का चयन करें।");

  const cleanDesig = String(data.designation || "").trim();
  if (!cleanDesig) throw new Error("कृपया पदनाम (Designation) दर्ज करें।");

  let existing = data.id ? db.appointmentLetters.find((x) => x.id === data.id) : null;
  const targetUser = user || (existing ? userById(existing.userId) : null);
  const issueDate = String(data.issueDate || new Date().toISOString().slice(0, 10)).trim();
  const orgName = String(data.orgName || db.orgProfile?.name || db.settings?.appName || "ब्राह्मण एकता").trim();
  const area = String(data.area || (targetUser ? formatLocation(targetUser.location) : "")).trim();
  const authorizedBy = String(data.authorizedBy || "Brahmin Ekta").trim();
  const authorizedTitle = String(data.authorizedTitle || "राष्ट्रीय अध्यक्ष / महामंत्री").trim();
  const note = String(data.note || "").trim();
  const level = String(data.level || "District").trim();
  const wantStatus = ["draft", "issued", "revoked"].includes(data.status) ? data.status : (existing?.status || "issued");

  if (existing) {
    Object.assign(existing, {
      userName: targetUser?.name || existing.userName,
      mobile: targetUser?.mobile || existing.mobile || "",
      designation: cleanDesig,
      level,
      orgName,
      area,
      issueDate,
      authorizedBy,
      authorizedTitle,
      note,
      status: wantStatus,
      updatedAt: Date.now(),
    });
  } else {
    const letterNo = String(data.letterNo || "").trim().toUpperCase() || targetUser?.officerNo || generateStateOfficerNo(targetUser?.location);
    existing = {
      id: uid("appt"),
      userId: targetUser.id,
      userName: targetUser.name,
      mobile: targetUser.mobile || "",
      memberNo: targetUser.memberNo || "",
      letterNo,
      designation: cleanDesig,
      level,
      orgName,
      area,
      issueDate,
      authorizedBy,
      authorizedTitle,
      sealText: "OFFICIAL SEAL",
      note,
      status: wantStatus,
      revokeReason: "",
      createdBy: actor?.name || "Admin",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      issuedAt: wantStatus === "issued" ? Date.now() : 0,
    };
    db.appointmentLetters.unshift(existing);
  }

  // Sync officer status & leaderApp record when issued so Profile + ID Card + Verify all match!
  if (existing.status === "issued" && targetUser) {
    if (!targetUser.isMember || targetUser.memberStatus !== "approved") {
      targetUser.isMember = true;
      targetUser.memberStatus = "approved";
      targetUser.memberNo = targetUser.memberNo || generateStateMemberNo(targetUser.location);
      targetUser.memberSince = targetUser.memberSince || new Date().toLocaleDateString("en-IN");
    }
    if (targetUser.role !== "admin") targetUser.role = "officer";
    targetUser.officerNo = existing.letterNo;
    existing.memberNo = targetUser.memberNo || "";
    existing.issuedAt = existing.issuedAt || Date.now();
    existing.revokeReason = "";

    let la = (db.leaderApps || []).find((a) => a.userId === targetUser.id);
    if (la) {
      la.status = "approved";
      la.designation = cleanDesig;
      la.level = level;
      la.area = area;
      la.officerNo = existing.letterNo;
      la.userName = targetUser.name;
      la.mobile = targetUser.mobile;
      la.approvedAt = la.approvedAt || Date.now();
    } else {
      db.leaderApps.unshift({
        id: uid("lapp"),
        userId: targetUser.id,
        userName: targetUser.name,
        mobile: targetUser.mobile,
        designation: cleanDesig,
        level,
        location: targetUser.location || {},
        area,
        bio: note || `${orgName} नियुक्त पदाधिकारी`,
        photo: targetUser.photo || "",
        status: "approved",
        officerNo: existing.letterNo,
        order: (db.leaderApps || []).filter((a) => a.status === "approved").length + 1,
        adminNote: "Appointment Letter Module से जारी",
        createdAt: Date.now(),
        approvedAt: Date.now(),
      });
    }
    addNotification("नियुक्ति पत्र जारी 📜", `बधाई ${targetUser.name}! आपको ${cleanDesig} (${existing.letterNo}) का आधिकारिक नियुक्ति पत्र जारी किया गया है। इसे अपने Profile में देखें व PDF डाउनलोड करें।`, `user:${targetUser.id}`, "success");
  }

  if (isCloudMode()) runCloud(fbPutDoc("appointmentLetters", existing.id, existing));
  addAudit(existing.status === "issued" ? "नियुक्ति पत्र जारी किया" : "नियुक्ति पत्र सेव किया", `${existing.userName} (${existing.letterNo})`);
  emit();
  return existing;
}

export function adminIssueAppointmentLetter(id) {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) throw new Error("अनुमति नहीं है।");
  const item = (db.appointmentLetters || []).find((x) => x.id === id);
  if (!item) throw new Error("नियुक्ति पत्र नहीं मिला।");
  return adminSaveAppointmentLetter({ ...item, id: item.id, status: "issued" });
}

export function adminRevokeAppointmentLetter(id, reason = "") {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) throw new Error("अनुमति नहीं है।");
  const item = (db.appointmentLetters || []).find((x) => x.id === id);
  if (!item) throw new Error("नियुक्ति पत्र नहीं मिला।");
  item.status = "revoked";
  item.revokeReason = String(reason || "प्रशासक द्वारा निरस्त").trim();
  item.revokedAt = Date.now();
  item.updatedAt = Date.now();
  const u = userById(item.userId);
  if (u && u.role === "officer") u.role = "member";
  const la = (db.leaderApps || []).find((a) => a.userId === item.userId && a.officerNo === item.letterNo);
  if (la) la.status = "revoked";
  if (u) {
    addNotification("नियुक्ति पत्र निरस्त", `आपका नियुक्ति पत्र (${item.letterNo} · ${item.designation}) निरस्त कर दिया गया है। कारण: ${item.revokeReason}`, `user:${u.id}`, "warning");
  }
  if (isCloudMode()) runCloud(fbPatchDoc("appointmentLetters", id, { status: "revoked", revokeReason: item.revokeReason, revokedAt: item.revokedAt }));
  addAudit("नियुक्ति पत्र निरस्त किया", `${item.userName} (${item.letterNo})`);
  emit();
  return item;
}

export function adminDeleteAppointmentLetter(id) {
  const actor = currentUser();
  if (!canAccessAdmin(actor)) throw new Error("अनुमति नहीं है।");
  db.appointmentLetters = (db.appointmentLetters || []).filter((x) => x.id !== id);
  if (isCloudMode()) runCloud(fbDeleteDoc("appointmentLetters", id));
  addAudit("नियुक्ति पत्र हटाया", id);
  emit();
}

// ============================================================================
// v4.1.3 — SAFE REFRESH / CROSS-TAB SYNC (NEVER DELETES OR OVERWRITES DATA!)
// ============================================================================
export function reloadFromLocalStorage() {
  if (isCloudMode()) return false;
  try {
    const raw = readLocalStorage(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.users)) return false;
    db = parsed;
    if (!db.stateMemberSeq || typeof db.stateMemberSeq !== "object") db.stateMemberSeq = {};
    if (!Array.isArray(db.appointmentLetters)) db.appointmentLetters = [];
    if (!Array.isArray(db.listings)) db.listings = [];
    if (!Array.isArray(db.leaderApps)) db.leaderApps = [];
    emit(false);
    return true;
  } catch (e) {
    console.warn("reloadFromLocalStorage failed:", e);
    return false;
  }
}

export async function refreshDataFromSource() {
  const now = Date.now();
  if (isCloudMode()) {
    try {
      if (!cloudStatus.online) {
        return { ok: false, mode: "cloud", refreshedAt: now, error: "इंटरनेट कनेक्शन बंद है। ऑनलाइन होने पर पुनः Refresh करें।" };
      }
      bindCloudSubscriptions();
      cloudStatus.lastSyncAt = now;
      emit(false);
      return {
        ok: true,
        mode: "cloud",
        refreshedAt: now,
        counts: {
          users: (db.users || []).length,
          listings: (db.listings || []).length,
          pendingListings: (db.listings || []).filter((l) => l.status === "pending").length,
          officers: (db.leaderApps || []).filter((a) => a.status === "approved").length,
          letters: (db.appointmentLetters || []).filter((l) => l.status === "issued").length,
        },
        message: "✅ Firebase सर्वर से नवीनतम डेटा सिंक हो गया!",
      };
    } catch (err) {
      return { ok: false, mode: "cloud", refreshedAt: now, error: err?.message || "Firebase डेटा Fetch करने में त्रुटि आई।" };
    }
  }
  try {
    const reloaded = reloadFromLocalStorage();
    cloudStatus.lastSyncAt = now;
    const counts = {
      users: (db.users || []).length,
      listings: (db.listings || []).length,
      pendingListings: (db.listings || []).filter((l) => l.status === "pending").length,
      officers: (db.leaderApps || []).filter((a) => a.status === "approved").length,
      letters: (db.appointmentLetters || []).filter((l) => l.status === "issued").length,
    };
    return {
      ok: true,
      mode: "local",
      reloaded,
      refreshedAt: now,
      counts,
      message: `✅ डेटा अपडेट हुआ: ${counts.users} सदस्य · ${counts.pendingListings} लंबित लिस्टिंग · ${counts.officers} पदाधिकारी · ${counts.letters} नियुक्ति पत्र (Local Mode — Cross-Device Sync के लिए Firebase कॉन्फ़िग आवश्यक)`,
    };
  } catch (err) {
    return { ok: false, mode: "local", refreshedAt: now, error: err?.message || "डेटा रीफ़्रेश करने में त्रुटि आई।" };
  }
}

// ============================================================================
// v4.1.3 — UNIFIED MEMBERSHIP MANAGEMENT (Profile + Photo + ID + Officer + Letter)
// ============================================================================
export function adminSaveFullMember(userId, patch = {}) {
  const actor = currentUser();
  if (!hasAdminMod(actor, "users") && !hasAdminMod(actor, "membership")) {
    throw new Error("आपको सदस्य विवरण अपडेट करने की अनुमति नहीं है।");
  }
  const target = userById(userId);
  if (!target) throw new Error("सदस्य नहीं मिला।");
  if (target.adminRole === "super" && actor.adminRole !== "super") {
    throw new Error("केवल Super Admin ही Super Admin खाते को संपादित कर सकते हैं।");
  }

  // 1. Core profile fields
  if (patch.name !== undefined && String(patch.name).trim()) target.name = String(patch.name).trim();
  if (patch.mobile !== undefined && String(patch.mobile).trim()) {
    const cm = cleanMobile(patch.mobile);
    if (!isValidMobile(cm)) throw new Error("कृपया वैध 10 अंकों का मोबाइल नंबर दर्ज करें।");
    if (db.users.some((x) => x.id !== target.id && x.mobile === cm)) {
      throw new Error("यह मोबाइल नंबर पहले से किसी अन्य सदस्य के खाते में दर्ज है।");
    }
    target.mobile = cm;
  }
  if (patch.gotra !== undefined) target.gotra = String(patch.gotra).trim();
  if (patch.bloodGroup !== undefined) target.bloodGroup = String(patch.bloodGroup).trim();
  if (patch.bio !== undefined) target.bio = String(patch.bio).trim();
  if (patch.photo !== undefined) target.photo = String(patch.photo || "");
  if (patch.location && typeof patch.location === "object") {
    target.location = { ...(target.location || {}), ...patch.location };
  }

  // 2. Membership status & State-wise Unique ID (NEVER overwrites existing memberNo!)
  if (patch.memberStatus && ["approved", "pending", "rejected", "none"].includes(patch.memberStatus)) {
    target.memberStatus = patch.memberStatus;
    if (patch.memberStatus === "approved") {
      target.isMember = true;
      target.memberNo = target.memberNo || generateStateMemberNo(target.location);
      target.memberSince = target.memberSince || new Date().toLocaleDateString("en-IN");
      if (target.role === "public") target.role = "member";
    } else if (patch.memberStatus === "rejected" || patch.memberStatus === "none") {
      target.isMember = false;
    }
  }

  // 3. Account status & role (protect Super Admin from self-lockout/demotion)
  if (patch.status && ["active", "inactive", "suspended"].includes(patch.status) && (target.adminRole !== "super" || patch.status === "active")) {
    target.status = patch.status;
  }
  if (patch.role && ["public", "member", "officer", "admin"].includes(patch.role) && target.adminRole !== "super") {
    target.role = patch.role;
  }
  if (patch.adminRole !== undefined && target.adminRole !== "super" && actor.adminRole === "super") {
    target.adminRole = String(patch.adminRole || "");
  }

  // 4. Officer Designation + Linked Appointment Letter record
  const desig = String(patch.officerDesignation || "").trim();
  if (patch.officerMode === "remove") {
    if (target.role === "officer") target.role = "member";
    for (const a of db.leaderApps || []) {
      if (a.userId === target.id && a.status === "approved") a.status = "revoked";
    }
    for (const al of db.appointmentLetters || []) {
      if (al.userId === target.id && al.status === "issued") {
        al.status = "revoked";
        al.revokeReason = "Membership Management से पद हटाया गया";
        al.revokedAt = Date.now();
      }
    }
  } else if (desig) {
    // Ensure approved membership before assigning officer designation
    if (!target.isMember || target.memberStatus !== "approved") {
      target.isMember = true;
      target.memberStatus = "approved";
      target.memberNo = target.memberNo || generateStateMemberNo(target.location);
      target.memberSince = target.memberSince || new Date().toLocaleDateString("en-IN");
    }
    if (target.role !== "admin") target.role = "officer";
    const level = String(patch.officerLevel || "District").trim();
    const area = String(patch.officerArea || formatLocation(target.location)).trim();
    let la = (db.leaderApps || []).find((a) => a.userId === target.id);
    const officerNo = la?.officerNo || target.officerNo || generateStateOfficerNo(target.location);
    target.officerNo = officerNo;
    if (la) {
      la.userName = target.name;
      la.mobile = target.mobile;
      la.designation = desig;
      la.level = level;
      la.area = area;
      la.photo = target.photo || la.photo || "";
      la.location = target.location || la.location || {};
      la.status = "approved";
      la.officerNo = officerNo;
      la.approvedAt = la.approvedAt || Date.now();
    } else {
      db.leaderApps.unshift({
        id: uid("lapp"),
        userId: target.id,
        userName: target.name,
        mobile: target.mobile,
        designation: desig,
        level,
        location: target.location || {},
        area,
        bio: target.bio || "",
        photo: target.photo || "",
        status: "approved",
        officerNo,
        order: (db.leaderApps || []).filter((a) => a.status === "approved").length + 1,
        adminNote: "Membership Management से नियुक्त",
        createdAt: Date.now(),
        approvedAt: Date.now(),
      });
    }
    // Sync linked appointment letter if one already exists OR if checkbox requested auto-issue
    if (!Array.isArray(db.appointmentLetters)) db.appointmentLetters = [];
    const linked = db.appointmentLetters.find((x) => x.userId === target.id);
    if (linked) {
      linked.userName = target.name;
      linked.mobile = target.mobile;
      linked.memberNo = target.memberNo || "";
      linked.designation = desig;
      linked.level = level;
      linked.area = area;
      linked.updatedAt = Date.now();
      if (patch.issueLetter && linked.status !== "issued") {
        linked.status = "issued";
        linked.issuedAt = Date.now();
      }
    } else if (patch.issueLetter) {
      db.appointmentLetters.unshift({
        id: uid("appt"),
        userId: target.id,
        userName: target.name,
        mobile: target.mobile || "",
        memberNo: target.memberNo || "",
        letterNo: officerNo,
        designation: desig,
        level,
        orgName: db.orgProfile?.name || db.settings?.appName || "ब्राह्मण एकता",
        area,
        issueDate: new Date().toISOString().slice(0, 10),
        authorizedBy: "Brahmin Ekta",
        authorizedTitle: "राष्ट्रीय अध्यक्ष / महामंत्री",
        sealText: "OFFICIAL SEAL",
        note: "",
        status: "issued",
        revokeReason: "",
        createdBy: actor?.name || "Admin",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        issuedAt: Date.now(),
      });
    }
  }

  // Sync userName/mobile into existing leaderApps & appointmentLetters even when not changing designation
  for (const a of db.leaderApps || []) {
    if (a.userId === target.id) { a.userName = target.name; a.mobile = target.mobile; if (target.photo) a.photo = target.photo; }
  }
  for (const al of db.appointmentLetters || []) {
    if (al.userId === target.id) { al.userName = target.name; al.mobile = target.mobile; al.memberNo = target.memberNo || ""; }
  }

  if (isCloudMode()) {
    runCloud(fbPatchDoc("users", target.id, {
      name: target.name, mobile: target.mobile, gotra: target.gotra, bloodGroup: target.bloodGroup,
      bio: target.bio, photo: target.photo, location: target.location, memberStatus: target.memberStatus,
      isMember: target.isMember, memberNo: target.memberNo, memberSince: target.memberSince,
      status: target.status, role: target.role, officerNo: target.officerNo || "",
    }));
    for (const a of db.leaderApps || []) {
      if (a.userId === target.id) {
        runCloud(fbPutDoc("leaderApps", a.id, a));
        runCloud(fbPutPublicOfficer(a));
      }
    }
    for (const al of db.appointmentLetters || []) {
      if (al.userId === target.id) runCloud(fbPutDoc("appointmentLetters", al.id, al));
    }
  }
  addAudit("सदस्यता विवरण अपडेट (Unified)", `${target.name} (${target.memberNo || target.mobile})`);
  emit();
  return target;
}

