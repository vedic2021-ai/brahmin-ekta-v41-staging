/* ============================================================================
   BRAHMIN EKTA v4.1.0 — Firebase Spark Free Backend Adapter
   STRICT ZERO-COST GUARANTEE:
   - Lazy-loads Firebase v11 Web SDK ONLY when FIREBASE_WEB_CONFIG is filled.
   - Uses ONLY Spark Free services:
       * Firebase Authentication (Real Email/Password + Google Sign-In + Reset + Verify, 50K MAU Free)
       * Cloud Firestore (50K reads / 20K writes / 1 GiB Free, persistentLocalCache)
   - Enforces emailVerified == true for Admin roles (matching firestore.rules).
   - NEVER uses: SMS OTP (Blaze), Cloud Storage (Blaze), Cloud Functions (Blaze),
     App Hosting, Cloud Run, or any MJKYPPA credentials/data.
   ============================================================================ */

import { FIREBASE_WEB_CONFIG } from "../firebase-config.js";
import { hashMobileIndex } from "../utils/crypto.js";

let _ctx = null;
let _unsubs = [];
let _metrics = { reads: 0, writes: 0, date: new Date().toISOString().slice(0, 10) };

function bumpMetric(kind, count = 1) {
  const today = new Date().toISOString().slice(0, 10);
  if (_metrics.date !== today) _metrics = { reads: 0, writes: 0, date: today };
  _metrics[kind] += count;
}

export function getSparkMetrics() {
  const today = new Date().toISOString().slice(0, 10);
  if (_metrics.date !== today) _metrics = { reads: 0, writes: 0, date: today };
  return { ..._metrics };
}

export function isFirebaseConfigured(cfg = FIREBASE_WEB_CONFIG) {
  return Boolean(cfg && cfg.apiKey && cfg.projectId && cfg.authDomain && cfg.appId);
}

/** Test hook (Node unit tests only) to inject a mocked Firebase context without network */
export function __injectMockFirebaseContext(ctx) {
  _ctx = ctx;
}

export function mobileToAuthEmail(mobile) {
  const digits = String(mobile || "").replace(/\D/g, "").slice(-10);
  if (!/^[6-9]\d{9}$/.test(digits)) {
    throw new Error("कृपया 10 अंकों का वैध भारतीय मोबाइल नंबर दर्ज करें।");
  }
  return `m${digits}@auth.brahminekta.local`;
}

export async function deriveFirebaseAuthPassword(pin, mobile) {
  const enc = new TextEncoder();
  const digits = String(mobile || "").replace(/\D/g, "").slice(-10);
  const norm = `BE-AUTH-V4:${digits}`;
  const key = await crypto.subtle.importKey("raw", enc.encode(String(pin)), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(norm), iterations: 100000, hash: "SHA-256" },
    key,
    256
  );
  const hex = Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
  return `Be!${hex.slice(0, 48)}`;
}

function logFsErr(error, operationType, path) {
  const u = _ctx?.auth?.currentUser || null;
  const info = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path: path || null,
    authInfo: {
      userId: u?.uid || null,
      email: u?.email || null,
      emailVerified: u?.emailVerified ?? null,
    },
  };
  console.error("[BRAHMIN EKTA Firestore Error]", JSON.stringify(info));
}

export async function initFirebaseSpark(config = FIREBASE_WEB_CONFIG) {
  if (_ctx) return _ctx;
  if (!isFirebaseConfigured(config)) {
    throw new Error("Firebase Spark कॉन्फ़िग खाली है (js/firebase-config.js)।");
  }
  const [appMod, authMod, fsMod] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js"),
    import("https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js"),
  ]);
  const app = appMod.initializeApp(config);
  const auth = authMod.getAuth(app);
  if (typeof authMod.setPersistence === "function" && authMod.browserLocalPersistence) {
    try {
      await authMod.setPersistence(auth, authMod.browserLocalPersistence);
    } catch (err) {
      console.warn("[BRAHMIN EKTA Auth Persistence]", err?.message || err);
    }
  }
  const databaseId = String(config.firestoreDatabaseId || "").trim() || "(default)";
  let db;
  try {
    db = fsMod.initializeFirestore(
      app,
      {
        localCache: fsMod.persistentLocalCache({
          tabManager: fsMod.persistentMultipleTabManager(),
        }),
      },
      databaseId
    );
  } catch (_) {
    db = fsMod.getFirestore(app, databaseId);
  }
  _ctx = { app, auth, db, authMod, fsMod, databaseId };
  return _ctx;
}

export function clearCloudListeners() {
  for (const fn of _unsubs) {
    try { fn(); } catch (_) {}
  }
  _unsubs = [];
}

// ============================================================================
// AUTH (Firebase Auth Email/Password Synthetic Alias — 50K MAU Spark Free)
// ============================================================================
export function fbOnAuthChanged(cb) {
  if (!_ctx) return () => {};
  return _ctx.authMod.onAuthStateChanged(_ctx.auth, cb);
}

export async function fbGetUserProfile(uid) {
  const { db, fsMod } = await initFirebaseSpark();
  const snap = await fsMod.getDoc(fsMod.doc(db, "users", uid));
  bumpMetric("reads", 1);
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function fbRegisterUser({ mobile, pin, name, gotra, bloodGroup, bio = "", location, wantsJoin = false }) {
  const { auth, db, authMod, fsMod } = await initFirebaseSpark();
  const cleanM = String(mobile).replace(/\D/g, "").slice(-10);
  const email = mobileToAuthEmail(cleanM);
  const secret = await deriveFirebaseAuthPassword(pin, cleanM);
  const cred = await authMod.createUserWithEmailAndPassword(auth, email, secret);
  const uid = cred.user.uid;
  const mobileHash = await hashMobileIndex(cleanM);

  // Strict firestore.rules compliant user create (ZERO self-upgrade possible!)
  const profileDoc = {
    name: String(name || "").trim(),
    mobile: cleanM,
    mobileHash,
    role: "public",
    adminRole: "",
    status: "active",
    isMember: false,
    memberNo: "",
    memberStatus: wantsJoin ? "pending" : "none",
    memberSince: "",
    officerNo: "",
    gotra: String(gotra || "").trim(),
    bloodGroup: String(bloodGroup || "").trim(),
    bio: String(bio || "").trim().slice(0, 600),
    photo: "",
    location: {
      state: location?.state || "",
      district: location?.district || "",
      block: String(location?.block || "").trim(),
      localArea: String(location?.localArea || "").trim(),
    },
    createdAt: Date.now(),
  };

  await fsMod.setDoc(fsMod.doc(db, "users", uid), profileDoc);
  await fsMod.setDoc(fsMod.doc(db, "memberIndex", mobileHash), {
    userId: uid,
    createdAt: Date.now(),
  });
  await fbWriteLoginLog({ userId: uid, mobile: cleanM, ok: true, note: "Firebase Auth registration" });
  bumpMetric("writes", 3);
  return { uid, profile: { id: uid, ...profileDoc } };
}

export async function fbSignInUser(mobile, pin) {
  const { auth, db, authMod, fsMod } = await initFirebaseSpark();
  const cleanM = String(mobile).replace(/\D/g, "").slice(-10);
  const email = mobileToAuthEmail(cleanM);
  const secret = await deriveFirebaseAuthPassword(pin, cleanM);
  const cred = await authMod.signInWithEmailAndPassword(auth, email, secret);
  const uid = cred.user.uid;
  const snap = await fsMod.getDoc(fsMod.doc(db, "users", uid));
  bumpMetric("reads", 1);
  if (!snap.exists()) throw new Error("उपयोगकर्ता प्रोफ़ाइल Firestore में नहीं मिला।");
  const data = snap.data();
  if (data.status === "suspended") {
    await authMod.signOut(auth);
    throw new Error("आपका खाता अस्थायी रूप से निलंबित है।");
  }
  await fbWriteLoginLog({ userId: uid, mobile: cleanM, ok: true, note: "Firebase Auth login" }).catch(() => {});
  return { uid, profile: { id: uid, ...data } };
}

export async function fbChangePassword(mobile, oldPin, newPin) {
  const { auth, authMod } = await initFirebaseSpark();
  const user = auth.currentUser;
  if (!user) throw new Error("कृपया पहले लॉगिन करें।");
  const email = mobileToAuthEmail(mobile);
  const oldSecret = await deriveFirebaseAuthPassword(oldPin, mobile);
  const newSecret = await deriveFirebaseAuthPassword(newPin, mobile);
  const cred = authMod.EmailAuthProvider.credential(email, oldSecret);
  await authMod.reauthenticateWithCredential(user, cred);
  await authMod.updatePassword(user, newSecret);
}

export async function fbSignOut() {
  clearCloudListeners();
  if (!_ctx) return;
  await _ctx.authMod.signOut(_ctx.auth);
}

// ============================================================================
// REAL-TIME FIRESTORE LISTENERS (Spark-Optimized with limits)
// ============================================================================
export function fbSubscribePublic({
  onBanners,
  onDesignations,
  onCustomLocations,
  onSettings,
  onOrgProfile,
  onMainOffice,
  onPosts,
  onListings,
  onAnnouncements,
  onGallery,
  onCategories,
  onCommittees,
  onPolls,
}) {
  if (!_ctx) return;
  const { db, fsMod } = _ctx;

  _unsubs.push(
    fsMod.onSnapshot(fsMod.collection(db, "banners"), (snap) => {
      bumpMetric("reads", snap.size || 1);
      onBanners?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {})
  );
  _unsubs.push(
    fsMod.onSnapshot(fsMod.collection(db, "designations"), (snap) => {
      bumpMetric("reads", snap.size || 1);
      onDesignations?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {})
  );
  _unsubs.push(
    fsMod.onSnapshot(fsMod.collection(db, "customLocations"), (snap) => {
      bumpMetric("reads", snap.size || 1);
      onCustomLocations?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, (err) => logFsErr(err, "list", "customLocations"))
  );
  _unsubs.push(
    fsMod.onSnapshot(fsMod.doc(db, "settings", "public"), (snap) => {
      bumpMetric("reads", 1);
      if (snap.exists()) onSettings?.(snap.data());
    }, (err) => logFsErr(err, "get", "settings/public"))
  );
  _unsubs.push(
    fsMod.onSnapshot(fsMod.doc(db, "settings", "orgProfile"), (snap) => {
      bumpMetric("reads", 1);
      if (snap.exists()) onOrgProfile?.(snap.data());
    }, (err) => logFsErr(err, "get", "settings/orgProfile"))
  );
  _unsubs.push(
    fsMod.onSnapshot(fsMod.doc(db, "settings", "mainOffice"), (snap) => {
      bumpMetric("reads", 1);
      if (snap.exists()) onMainOffice?.(snap.data());
    }, (err) => logFsErr(err, "get", "settings/mainOffice"))
  );
  _unsubs.push(
    fsMod.onSnapshot(
      fsMod.query(
        fsMod.collection(db, "posts"),
        fsMod.where("status", "==", "published"),
        fsMod.orderBy("pinned", "desc"),
        fsMod.orderBy("createdAt", "desc"),
        fsMod.limit(50)
      ),
      (snap) => {
        bumpMetric("reads", snap.size || 1);
        onPosts?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => logFsErr(err, "list", "posts")
    )
  );
  // Global public approved & published listings (Admin + Org + Approved User listings)
  _unsubs.push(
    fsMod.onSnapshot(
      fsMod.query(
        fsMod.collection(db, "listings"),
        fsMod.where("published", "==", true),
        fsMod.where("status", "==", "approved")
      ),
      (snap) => {
        bumpMetric("reads", snap.size || 1);
        onListings?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => logFsErr(err, "list", "listings")
    )
  );
  _unsubs.push(
    fsMod.onSnapshot(
      fsMod.query(fsMod.collection(db, "announcements"), fsMod.where("active", "==", true)),
      (snap) => {
        bumpMetric("reads", snap.size || 1);
        onAnnouncements?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => logFsErr(err, "list", "announcements")
    )
  );
  _unsubs.push(
    fsMod.onSnapshot(
      fsMod.query(fsMod.collection(db, "gallery"), fsMod.where("active", "==", true)),
      (snap) => {
        bumpMetric("reads", snap.size || 1);
        onGallery?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => logFsErr(err, "list", "gallery")
    )
  );
  _unsubs.push(
    fsMod.onSnapshot(fsMod.collection(db, "categories"), (snap) => {
      bumpMetric("reads", snap.size || 1);
      onCategories?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, (err) => logFsErr(err, "list", "categories"))
  );
  _unsubs.push(
    fsMod.onSnapshot(
      fsMod.query(fsMod.collection(db, "committees"), fsMod.where("active", "==", true)),
      (snap) => {
        bumpMetric("reads", snap.size || 1);
        onCommittees?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => logFsErr(err, "list", "committees")
    )
  );
  _unsubs.push(
    fsMod.onSnapshot(
      fsMod.query(fsMod.collection(db, "polls"), fsMod.where("published", "==", true)),
      (snap) => {
        bumpMetric("reads", snap.size || 1);
        onPolls?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => logFsErr(err, "list", "polls")
    )
  );
}

export function fbSubscribeUser(uid, isAdmin, handlers = {}) {
  if (!_ctx || !uid) return;
  const { db, fsMod } = _ctx;

  _unsubs.push(
    fsMod.onSnapshot(fsMod.doc(db, "users", uid), (snap) => {
      bumpMetric("reads", 1);
      if (snap.exists()) handlers.onMe?.({ id: snap.id, ...snap.data() });
    }, () => {})
  );
  const notifQ = isAdmin
    ? fsMod.query(fsMod.collection(db, "notifications"), fsMod.orderBy("createdAt", "desc"), fsMod.limit(40))
    : fsMod.query(fsMod.collection(db, "notifications"), fsMod.where("target", "in", ["all", `user:${uid}`]), fsMod.orderBy("createdAt", "desc"), fsMod.limit(40));
  _unsubs.push(
    fsMod.onSnapshot(
      notifQ,
      (snap) => {
        bumpMetric("reads", snap.size || 1);
        handlers.onNotifications?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => logFsErr(err, "list", "notifications")
    )
  );
  _unsubs.push(
    fsMod.onSnapshot(
      fsMod.query(fsMod.collection(db, "publicOfficers"), fsMod.where("status", "==", "approved")),
      (snap) => {
        bumpMetric("reads", snap.size || 1);
        handlers.onApprovedLeaders?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => logFsErr(err, "list", "publicOfficers")
    )
  );

  // Scoped reads: Admin gets all, normal user gets ONLY own docs (matching firestore.rules!)
  const reportsQ = isAdmin
    ? fsMod.query(fsMod.collection(db, "reports"), fsMod.orderBy("createdAt", "desc"), fsMod.limit(100))
    : fsMod.query(fsMod.collection(db, "reports"), fsMod.where("userId", "==", uid));
  _unsubs.push(
    fsMod.onSnapshot(reportsQ, (snap) => {
      bumpMetric("reads", snap.size || 1);
      handlers.onReports?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {})
  );

  if (isAdmin) {
    _unsubs.push(
      fsMod.onSnapshot(fsMod.collection(db, "users"), (snap) => {
        bumpMetric("reads", snap.size || 1);
        handlers.onAllUsers?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, (err) => logFsErr(err, "list", "users"))
    );
    _unsubs.push(
      fsMod.onSnapshot(fsMod.collection(db, "leaderApps"), (snap) => {
        bumpMetric("reads", snap.size || 1);
        handlers.onAllLeaderApps?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, (err) => logFsErr(err, "list", "leaderApps"))
    );
    _unsubs.push(
      fsMod.onSnapshot(fsMod.collection(db, "leaderRequests"), (snap) => {
        bumpMetric("reads", snap.size || 1);
        handlers.onLeaderRequests?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, (err) => logFsErr(err, "list", "leaderRequests"))
    );
    _unsubs.push(
      fsMod.onSnapshot(fsMod.collection(db, "pinRequests"), (snap) => {
        bumpMetric("reads", snap.size || 1);
        handlers.onPinRequests?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, (err) => logFsErr(err, "list", "pinRequests"))
    );
    _unsubs.push(
      fsMod.onSnapshot(
        fsMod.query(fsMod.collection(db, "auditLogs"), fsMod.orderBy("at", "desc"), fsMod.limit(120)),
        (snap) => {
          bumpMetric("reads", snap.size || 1);
          handlers.onAuditLogs?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        (err) => logFsErr(err, "list", "auditLogs")
      )
    );
    _unsubs.push(
      fsMod.onSnapshot(
        fsMod.query(fsMod.collection(db, "loginLog"), fsMod.orderBy("at", "desc"), fsMod.limit(60)),
        (snap) => {
          bumpMetric("reads", snap.size || 1);
          handlers.onLoginLog?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        (err) => logFsErr(err, "list", "loginLog")
      )
    );
    _unsubs.push(
      fsMod.onSnapshot(fsMod.collection(db, "posts"), (snap) => {
        bumpMetric("reads", snap.size || 1);
        handlers.onAllPosts?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, (err) => logFsErr(err, "list", "posts"))
    );
    // Admin gets ALL listings (including pending & rejected user submissions!)
    _unsubs.push(
      fsMod.onSnapshot(fsMod.collection(db, "listings"), (snap) => {
        bumpMetric("reads", snap.size || 1);
        handlers.onAllListings?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, (err) => logFsErr(err, "list", "listings"))
    );
    _unsubs.push(
      fsMod.onSnapshot(fsMod.collection(db, "appointmentLetters"), (snap) => {
        bumpMetric("reads", snap.size || 1);
        handlers.onAllAppointmentLetters?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, (err) => logFsErr(err, "list", "appointmentLetters"))
    );
    _unsubs.push(
      fsMod.onSnapshot(fsMod.collection(db, "polls"), (snap) => {
        bumpMetric("reads", snap.size || 1);
        handlers.onAllPolls?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, (err) => logFsErr(err, "list", "polls"))
    );
    _unsubs.push(
      fsMod.onSnapshot(fsMod.collection(db, "announcements"), (snap) => {
        bumpMetric("reads", snap.size || 1);
        handlers.onAllAnnouncements?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, (err) => logFsErr(err, "list", "announcements"))
    );
    _unsubs.push(
      fsMod.onSnapshot(fsMod.collection(db, "gallery"), (snap) => {
        bumpMetric("reads", snap.size || 1);
        handlers.onAllGallery?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, (err) => logFsErr(err, "list", "gallery"))
    );
  } else {
    _unsubs.push(
      fsMod.onSnapshot(
        fsMod.query(fsMod.collection(db, "leaderApps"), fsMod.where("userId", "==", uid)),
        (snap) => {
          bumpMetric("reads", snap.size || 1);
          handlers.onMyLeaderApps?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        (err) => logFsErr(err, "list", "leaderApps")
      )
    );
    // Normal users see their OWN pending/rejected listings alongside published public listings
    _unsubs.push(
      fsMod.onSnapshot(
        fsMod.query(fsMod.collection(db, "listings"), fsMod.where("authorId", "==", uid)),
        (snap) => {
          bumpMetric("reads", snap.size || 1);
          handlers.onMyListings?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        (err) => logFsErr(err, "list", "listings")
      )
    );
    // Normal users see their OWN issued/revoked appointment letters
    _unsubs.push(
      fsMod.onSnapshot(
        fsMod.query(fsMod.collection(db, "appointmentLetters"), fsMod.where("userId", "==", uid)),
        (snap) => {
          bumpMetric("reads", snap.size || 1);
          handlers.onMyAppointmentLetters?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        (err) => logFsErr(err, "list", "appointmentLetters")
      )
    );
  }
}

// ============================================================================
// FIRESTORE CRUD HELPERS (Strictly aligned with firebase/firestore.rules)
// ============================================================================
export async function fbPutDoc(coll, id, data) {
  const { db, fsMod } = await initFirebaseSpark();
  await fsMod.setDoc(fsMod.doc(db, coll, id), data, { merge: true });
  bumpMetric("writes", 1);
}

export async function fbPatchDoc(coll, id, patch) {
  const { db, fsMod } = await initFirebaseSpark();
  await fsMod.updateDoc(fsMod.doc(db, coll, id), patch);
  bumpMetric("writes", 1);
}

export async function fbDeleteDoc(coll, id) {
  const { db, fsMod } = await initFirebaseSpark();
  await fsMod.deleteDoc(fsMod.doc(db, coll, id));
  bumpMetric("writes", 1);
}

export async function fbPutPublicVerification(code, payload) {
  const clean = {
    type: String(payload.type || "member").slice(0, 32),
    name: String(payload.name || "").slice(0, 120),
    designation: String(payload.designation || "").slice(0, 120),
    area: String(payload.area || "").slice(0, 200),
    since: String(payload.since || "").slice(0, 40),
    memberNo: String(payload.memberNo || "").slice(0, 40),
    status: String(payload.status || "valid").slice(0, 24),
  };
  await fbPutDoc("publicVerification", String(code).toUpperCase(), clean);
}

export async function fbPutPublicOfficer(app) {
  if (!app || !app.id) return;
  if (app.status !== "approved") {
    await fbDeleteDoc("publicOfficers", app.id);
    return;
  }
  const clean = {
    id: String(app.id).slice(0, 128),
    userId: String(app.userId || "").slice(0, 128),
    userName: String(app.userName || "").slice(0, 120),
    designation: String(app.designation || "").slice(0, 120),
    level: String(app.level || "District").slice(0, 40),
    area: String(app.area || "").slice(0, 200),
    bio: String(app.bio || "").slice(0, 600),
    photo: String(app.photo || "").slice(0, 200000),
    status: "approved",
    officerNo: String(app.officerNo || "").slice(0, 40),
    order: Number(app.order || 999),
    approvedAt: Number(app.approvedAt || Date.now()),
    updatedAt: Date.now(),
  };
  await fbPutDoc("publicOfficers", app.id, clean);
}

export async function fbDeletePublicOfficer(appId) {
  if (!appId) return;
  await fbDeleteDoc("publicOfficers", appId);
}

export async function fbCastPollVote(pollId, uid, optionId) {
  const { db, fsMod } = await initFirebaseSpark();
  const cleanOpt = String(optionId).slice(0, 80);
  const now = Date.now();
  const ballot = {
    userId: String(uid),
    optionId: cleanOpt,
    createdAt: now,
  };
  const voteRef = fsMod.doc(db, "polls", pollId, "votes", String(uid));
  const tallyRef = fsMod.doc(db, "polls", pollId, "tally", cleanOpt);
  if (typeof fsMod.writeBatch === "function" && typeof fsMod.increment === "function") {
    const batch = fsMod.writeBatch(db);
    batch.set(voteRef, ballot);
    batch.set(tallyRef, { optionId: cleanOpt, count: fsMod.increment(1), updatedAt: now }, { merge: true });
    await batch.commit();
    bumpMetric("writes", 2);
  } else {
    // Fallback for lightweight unit mocks without writeBatch
    await fsMod.setDoc(voteRef, ballot);
    bumpMetric("writes", 1);
  }
  return ballot;
}

export async function fbGetMyPollVote(pollId, uid) {
  if (!pollId || !uid) return null;
  const { db, fsMod } = await initFirebaseSpark();
  const snap = await fsMod.getDoc(fsMod.doc(db, "polls", pollId, "votes", String(uid)));
  bumpMetric("reads", 1);
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export function fbSubscribeMyPollVote(pollId, uid, onMyVote) {
  if (!_ctx || !pollId || !uid) return () => {};
  const { db, fsMod } = _ctx;
  const unsub = fsMod.onSnapshot(
    fsMod.doc(db, "polls", pollId, "votes", String(uid)),
    (snap) => {
      bumpMetric("reads", 1);
      onMyVote?.(snap.exists() ? { id: snap.id, ...snap.data() } : null);
    },
    (err) => {
      if (err?.code !== "permission-denied") logFsErr(err, "get", `polls/${pollId}/votes/${uid}`);
    }
  );
  _unsubs.push(unsub);
  return unsub;
}

export function fbSubscribePollTally(pollId, optionIdsOrCb, maybeCb) {
  const optionIds = Array.isArray(optionIdsOrCb) ? optionIdsOrCb : [];
  const onTally = Array.isArray(optionIdsOrCb) ? maybeCb : optionIdsOrCb;
  if (!_ctx || !pollId) return () => {};
  const { db, fsMod } = _ctx;
  if (!optionIds.length) {
    onTally?.({});
    return () => {};
  }
  const counts = {};
  const seen = new Set();
  const innerUnsubs = [];
  let restricted = false;

  for (const rawOid of optionIds) {
    const oid = String(rawOid || "").trim();
    if (!oid) continue;
    const unsub = fsMod.onSnapshot(
      fsMod.doc(db, "polls", pollId, "tally", oid),
      (snap) => {
        bumpMetric("reads", 1);
        restricted = false;
        seen.add(oid);
        counts[oid] = snap.exists() ? Number(snap.data()?.count || 0) : 0;
        onTally?.({ ...counts });
      },
      (err) => {
        // Expected when showResults == false on an active poll for non-admin users
        if (err?.code === "permission-denied") {
          restricted = true;
          onTally?.(null);
        } else {
          logFsErr(err, "get", `polls/${pollId}/tally/${oid}`);
        }
      }
    );
    innerUnsubs.push(unsub);
  }
  const stopAll = () => {
    for (const fn of innerUnsubs) {
      try { fn(); } catch (_) {}
    }
    if (!restricted && seen.size === 0) return;
  };
  _unsubs.push(stopAll);
  return stopAll;
}

export async function fbInitPollTallies(pollId, options = []) {
  if (!pollId || !Array.isArray(options) || !options.length) return;
  const { db, fsMod } = await initFirebaseSpark();
  const now = Date.now();
  const batch = typeof fsMod.writeBatch === "function" ? fsMod.writeBatch(db) : null;
  for (const o of options) {
    if (!o?.id) continue;
    const ref = fsMod.doc(db, "polls", pollId, "tally", String(o.id));
    const docData = { optionId: String(o.id), count: Number(o.votes || 0), updatedAt: now };
    if (batch) batch.set(ref, docData, { merge: true });
    else await fsMod.setDoc(ref, docData, { merge: true });
  }
  if (batch) await batch.commit();
  bumpMetric("writes", options.length);
}

export async function fbListPollVotes(pollId) {
  const { db, fsMod } = await initFirebaseSpark();
  const snap = await fsMod.getDocs(fsMod.collection(db, "polls", pollId, "votes"));
  bumpMetric("reads", snap.size || 1);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function fbAddListingComment(listingId, comment) {
  const { db, fsMod } = await initFirebaseSpark();
  const docData = {
    id: String(comment.id || ""),
    userId: String(comment.userId || ""),
    name: String(comment.name || "").trim().slice(0, 120),
    text: String(comment.text || "").trim().slice(0, 1000),
    parentId: String(comment.parentId || "").slice(0, 128),
    hidden: false,
    removed: false,
    createdAt: Number(comment.createdAt || Date.now()),
  };
  await fsMod.setDoc(fsMod.doc(db, "listings", listingId, "comments", comment.id), docData);
  bumpMetric("writes", 1);
}

export async function fbSubscribeListingComments(listingId, onComments, isAdmin = false) {
  const { db, fsMod } = await initFirebaseSpark();
  const q = isAdmin
    ? fsMod.query(fsMod.collection(db, "listings", listingId, "comments"), fsMod.orderBy("createdAt", "asc"))
    : fsMod.query(fsMod.collection(db, "listings", listingId, "comments"), fsMod.where("hidden", "==", false), fsMod.orderBy("createdAt", "asc"));
  const unsub = fsMod.onSnapshot(q, (snap) => {
    bumpMetric("reads", snap.size || 1);
    onComments?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  }, (err) => logFsErr(err, "list", `listings/${listingId}/comments`));
  _unsubs.push(unsub);
  return unsub;
}

export async function fbDeleteListingComment(listingId, commentId) {
  const { db, fsMod } = await initFirebaseSpark();
  await fsMod.deleteDoc(fsMod.doc(db, "listings", listingId, "comments", commentId));
  bumpMetric("writes", 1);
}

export async function fbVerifyPublicCode(code) {
  const { db, fsMod } = await initFirebaseSpark();
  const clean = String(code || "").trim().toUpperCase();
  if (!clean) return { valid: false, code: "" };
  const snap = await fsMod.getDoc(fsMod.doc(db, "publicVerification", clean));
  bumpMetric("reads", 1);
  if (!snap.exists()) return { valid: false, code: clean };
  return { valid: true, code: clean, ...snap.data() };
}

export async function fbWriteAuditLog({ actorId, actorName, actorRole, action, target = "" }) {
  const { db, fsMod } = await initFirebaseSpark();
  await fsMod.addDoc(fsMod.collection(db, "auditLogs"), {
    actorId: String(actorId || ""),
    actorName: String(actorName || "").slice(0, 120),
    actorRole: String(actorRole || "").slice(0, 40),
    action: String(action || "").slice(0, 400),
    target: String(target || "").slice(0, 200),
    at: Date.now(),
  });
  bumpMetric("writes", 1);
}

export async function fbWriteLoginLog({ userId, mobile, ok, note }) {
  const { db, fsMod } = await initFirebaseSpark();
  await fsMod.addDoc(fsMod.collection(db, "loginLog"), {
    userId: String(userId || ""),
    mobile: String(mobile || "").replace(/\D/g, "").slice(-10),
    ok: Boolean(ok),
    note: String(note || "").slice(0, 200),
    at: Date.now(),
  });
  bumpMetric("writes", 1);
}

export async function fbSubmitPinResetRequest(mobile, reason) {
  const { db, fsMod } = await initFirebaseSpark();
  await fsMod.addDoc(fsMod.collection(db, "pinRequests"), {
    mobile: String(mobile).replace(/\D/g, "").slice(-10),
    reason: String(reason || "PIN भूल गए हैं").trim().slice(0, 500),
    status: "pending",
    createdAt: Date.now(),
  });
  bumpMetric("writes", 1);
}

export async function fbSaveCommentsList(postId, comments) {
  // Legacy alias kept for owner/admin compatibility; prefer subcollection helpers below.
  await fbPatchDoc("posts", postId, { comments });
}

export async function fbSubscribeComments(postId, onComments, isAdmin = false) {
  const { db, fsMod } = await initFirebaseSpark();
  const q = isAdmin
    ? fsMod.query(fsMod.collection(db, "posts", postId, "comments"), fsMod.orderBy("createdAt", "asc"))
    : fsMod.query(fsMod.collection(db, "posts", postId, "comments"), fsMod.where("hidden", "==", false), fsMod.orderBy("createdAt", "asc"));
  const unsub = fsMod.onSnapshot(q, (snap) => {
    bumpMetric("reads", snap.size || 1);
    onComments?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  }, (err) => logFsErr(err, "list", `posts/${postId}/comments`));
  _unsubs.push(unsub);
  return unsub;
}

export async function fbAddComment(postId, comment) {
  const { db, fsMod } = await initFirebaseSpark();
  const docData = {
    id: String(comment.id || ""),
    userId: String(comment.userId || ""),
    name: String(comment.name || "").trim().slice(0, 120),
    text: String(comment.text || "").trim().slice(0, 1000),
    parentId: String(comment.parentId || "").slice(0, 128),
    hidden: false,
    removed: false,
    createdAt: Number(comment.createdAt || Date.now()),
  };
  await fsMod.setDoc(fsMod.doc(db, "posts", postId, "comments", comment.id), docData);
  bumpMetric("writes", 1);
}

export async function fbUpdateComment(postId, commentId, patch) {
  const { db, fsMod } = await initFirebaseSpark();
  await fsMod.updateDoc(fsMod.doc(db, "posts", postId, "comments", commentId), patch);
  bumpMetric("writes", 1);
}

export async function fbDeleteComment(postId, commentId) {
  const { db, fsMod } = await initFirebaseSpark();
  await fsMod.deleteDoc(fsMod.doc(db, "posts", postId, "comments", commentId));
  bumpMetric("writes", 1);
}

export async function fbCheckMobileHashExists(mobileHash) {
  const { db, fsMod } = await initFirebaseSpark();
  const snap = await fsMod.getDoc(fsMod.doc(db, "memberIndex", mobileHash));
  bumpMetric("reads", 1);
  return snap.exists();
}

/**
 * Super Admin One-Click Local -> Cloud Migration (Zero data loss, skips PIN hashes).
 */
export async function fbMigrateLocalToCloud(localDb, actor) {
  let count = 0;
  for (const d of localDb.designations || []) {
    await fbPutDoc("designations", d.id, d); count++;
  }
  for (const b of localDb.banners || []) {
    await fbPutDoc("banners", b.id, b); count++;
  }
  for (const p of localDb.posts || []) {
    const { comments = [], reports: _r, ...postData } = p;
    await fbPutDoc("posts", p.id, postData); count++;
    for (const c of comments) {
      if (c && c.id && c.userId && c.text) {
        await fbAddComment(p.id, c); count++;
      }
    }
  }
  for (const n of localDb.notifications || []) {
    await fbPutDoc("notifications", n.id, n); count++;
  }
  for (const cl of localDb.customLocations || []) {
    const id = `${cl.state}_${cl.district}_${cl.block || "all"}`.replace(/\W+/g, "_").toLowerCase();
    await fbPutDoc("customLocations", id, cl); count++;
  }
  for (const l of localDb.listings || []) {
    const { comments = [], ...listingData } = l;
    await fbPutDoc("listings", l.id, { ...listingData, comments: [] }); count++;
    for (const lc of comments) {
      if (lc && lc.id && lc.userId && lc.text) {
        await fbAddListingComment(l.id, lc); count++;
      }
    }
  }
  for (const c of localDb.categories || []) {
    await fbPutDoc("categories", c.id, c); count++;
  }
  for (const a of localDb.announcements || []) {
    await fbPutDoc("announcements", a.id, a); count++;
  }
  for (const g of localDb.gallery || []) {
    await fbPutDoc("gallery", g.id, g); count++;
  }
  for (const cm of localDb.committees || []) {
    await fbPutDoc("committees", cm.id, cm); count++;
  }
  if (localDb.mainOffice) {
    await fbPutDoc("settings", "mainOffice", localDb.mainOffice); count++;
  }
  for (const pl of localDb.polls || []) {
    const { voters: _v, ...pubPoll } = pl;
    await fbPutDoc("polls", pl.id, pubPoll); count++;
  }
  for (const la of localDb.leaderApps || []) {
    await fbPutDoc("leaderApps", la.id, la); count++;
    if (la.status === "approved") { await fbPutPublicOfficer(la); count++; }
  }
  for (const al of localDb.appointmentLetters || []) {
    await fbPutDoc("appointmentLetters", al.id, al); count++;
  }
  if (localDb.orgProfile) {
    await fbPutDoc("settings", "orgProfile", localDb.orgProfile); count++;
  }
  if (localDb.settings) {
    const { uploadCfg, ...pubSettings } = localDb.settings;
    await fbPutDoc("settings", "public", {
      ...pubSettings,
      homeSections: localDb.homeSections || [],
      menuItems: localDb.menuItems || [],
    });
    count++;
  }
  await fbWriteAuditLog({
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.adminRole || "super",
    action: `Local -> Firestore माइग्रेशन पूर्ण (${count} डॉक्यूमेंट्स)`,
    target: "Migration",
  });
  return count;
}

// ============================================================================
// OPTION A AUTH HELPERS — Real Email/Password, Google Sign-In, Reset & Verify
// (Activates automatically when FIREBASE_WEB_CONFIG is configured on Spark Free)
// ============================================================================
export async function fbRegisterWithEmail({ email, password, name, mobile, gotra, bloodGroup, location, wantsJoin = false }) {
  const { auth, db, authMod, fsMod } = await initFirebaseSpark();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanM = String(mobile || "").replace(/\D/g, "").slice(-10);
  const cred = await authMod.createUserWithEmailAndPassword(auth, cleanEmail, String(password));
  const uid = cred.user.uid;
  const mobileHash = cleanM ? await hashMobileIndex(cleanM) : "";
  const profileDoc = {
    name: String(name || "").trim(),
    email: cleanEmail,
    emailVerified: Boolean(cred.user.emailVerified),
    mobile: cleanM,
    mobileHash,
    role: "public",
    adminRole: "",
    status: "active",
    isMember: false,
    memberNo: "",
    memberStatus: wantsJoin ? "pending" : "none",
    memberSince: "",
    officerNo: "",
    gotra: String(gotra || "").trim(),
    bloodGroup: String(bloodGroup || "").trim(),
    bio: "",
    photo: "",
    location: {
      state: location?.state || "",
      district: location?.district || "",
      block: String(location?.block || "").trim(),
      localArea: String(location?.localArea || "").trim(),
    },
    createdAt: Date.now(),
  };
  await fsMod.setDoc(fsMod.doc(db, "users", uid), profileDoc);
  if (mobileHash) {
    await fsMod.setDoc(fsMod.doc(db, "memberIndex", mobileHash), { userId: uid, createdAt: Date.now() });
  }
  await authMod.sendEmailVerification(cred.user).catch(() => {});
  await fbWriteLoginLog({ userId: uid, mobile: cleanM || cleanEmail, ok: true, note: "Real Email registration" }).catch(() => {});
  bumpMetric("writes", 3);
  return { uid, emailVerified: Boolean(cred.user.emailVerified), profile: { id: uid, ...profileDoc } };
}

export async function fbSignInWithEmail(email, password) {
  const { auth, db, authMod, fsMod } = await initFirebaseSpark();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cred = await authMod.signInWithEmailAndPassword(auth, cleanEmail, String(password));
  const uid = cred.user.uid;
  const snap = await fsMod.getDoc(fsMod.doc(db, "users", uid));
  bumpMetric("reads", 1);
  if (!snap.exists()) throw new Error("उपयोगकर्ता प्रोफ़ाइल Firestore में नहीं मिला।");
  const data = snap.data();
  if (data.status === "suspended") {
    await authMod.signOut(auth);
    throw new Error("आपका खाता अस्थायी रूप से निलंबित है।");
  }
  await fbWriteLoginLog({ userId: uid, mobile: data.mobile || cleanEmail, ok: true, note: "Real Email login" }).catch(() => {});
  return { uid, emailVerified: Boolean(cred.user.emailVerified), profile: { id: uid, ...data, emailVerified: Boolean(cred.user.emailVerified) } };
}

export async function fbSignInWithGoogle() {
  if (typeof window !== "undefined" && window.location.hostname === "127.0.0.1") {
    const u = new URL(window.location.href);
    u.hostname = "localhost";
    window.location.replace(u.toString());
    return null;
  }
  const { auth, db, authMod, fsMod } = await initFirebaseSpark();
  const provider = new authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const cred = await authMod.signInWithPopup(auth, provider);
  const uid = cred.user.uid;
  const email = String(cred.user.email || "").toLowerCase();
  const emailVerified = Boolean(cred.user.emailVerified);
  const ref = fsMod.doc(db, "users", uid);
  const snap = await fsMod.getDoc(ref);
  bumpMetric("reads", 1);
  const isOwnerAdmin = email === "kbect81@gmail.com" && emailVerified;
  if (!snap.exists()) {
    const profileDoc = {
      name: String(cred.user.displayName || (isOwnerAdmin ? "Super Admin" : "सदस्य")).slice(0, 120),
      email,
      emailVerified,
      mobile: "",
      mobileHash: "",
      role: isOwnerAdmin ? "admin" : "public",
      adminRole: isOwnerAdmin ? "super" : "",
      status: "active",
      isMember: isOwnerAdmin,
      memberNo: "",
      memberStatus: isOwnerAdmin ? "approved" : "none",
      memberSince: isOwnerAdmin ? new Date().toLocaleDateString("en-IN") : "",
      officerNo: "",
      gotra: "",
      bloodGroup: "",
      bio: "",
      photo: String(cred.user.photoURL || "").slice(0, 2048),
      location: { state: "", district: "", block: "", localArea: "" },
      createdAt: Date.now(),
    };
    await fsMod.setDoc(ref, profileDoc);
    bumpMetric("writes", 1);
    return { uid, emailVerified, profile: { id: uid, ...profileDoc } };
  }
  const data = snap.data();
  if (data.status === "suspended") {
    await authMod.signOut(auth);
    throw new Error("आपका खाता अस्थायी रूप से निलंबित है।");
  }
  if (isOwnerAdmin && data.adminRole !== "super") {
    await fsMod.updateDoc(ref, { role: "admin", adminRole: "super", isMember: true, memberStatus: "approved" });
    return { uid, emailVerified, profile: { id: uid, ...data, emailVerified, role: "admin", adminRole: "super", isMember: true, memberStatus: "approved" } };
  }
  return { uid, emailVerified, profile: { id: uid, ...data, emailVerified } };
}

export async function fbSendPasswordReset(email) {
  const { auth, authMod } = await initFirebaseSpark();
  await authMod.sendPasswordResetEmail(auth, String(email || "").trim().toLowerCase());
}

export async function fbResendEmailVerification() {
  const { auth, authMod } = await initFirebaseSpark();
  if (!auth.currentUser) throw new Error("कृपया पहले लॉगिन करें।");
  await authMod.sendEmailVerification(auth.currentUser);
}

export async function fbCheckEmailVerified() {
  const { auth } = await initFirebaseSpark();
  if (!auth.currentUser) return false;
  await auth.currentUser.reload();
  return Boolean(auth.currentUser.emailVerified);
}

// ============================================================================
// ADMIN 4-DIGIT PIN SECURITY (Strictly settings/admin — Admin-only Firestore!)
// NEVER stores plain-text PIN anywhere; only PBKDF2-SHA256 hash + random salt.
// ============================================================================
export async function fbGetAdminSecurityDoc() {
  const { db, fsMod } = await initFirebaseSpark();
  const snap = await fsMod.getDoc(fsMod.doc(db, "settings", "admin"));
  bumpMetric("reads", 1);
  return snap.exists() ? snap.data() : null;
}

export async function fbSaveAdminPinHash({ mobile, pinObj }) {
  const { db, fsMod } = await initFirebaseSpark();
  const payload = {
    adminMobile: String(mobile || "").replace(/\D/g, "").slice(-10),
    adminPinObj: {
      algo: String(pinObj.algo || "PBKDF2-SHA256"),
      iterations: Number(pinObj.iterations || 100000),
      salt: String(pinObj.salt || ""),
      hash: String(pinObj.hash || ""),
    },
    pinAttempts: 0,
    lockedUntil: 0,
    pinSetAt: Date.now(),
    updatedAt: Date.now(),
  };
  await fsMod.setDoc(fsMod.doc(db, "settings", "admin"), payload, { merge: true });
  bumpMetric("writes", 1);
  return payload;
}

export async function fbUpdateAdminPinLock({ pinAttempts, lockedUntil }) {
  const { db, fsMod } = await initFirebaseSpark();
  await fsMod.setDoc(
    fsMod.doc(db, "settings", "admin"),
    { pinAttempts: Number(pinAttempts || 0), lockedUntil: Number(lockedUntil || 0), updatedAt: Date.now() },
    { merge: true }
  );
  bumpMetric("writes", 1);
}

export const SPARK_QUOTA_LIMITS = {
  firestoreStorageGib: 1,
  firestoreReadsPerDay: 50000,
  firestoreWritesPerDay: 20000,
  firestoreDeletesPerDay: 20000,
  hostingStorageGb: 10,
  hostingTransferMbPerDay: 360,
  authMauEmailPassword: 50000,
  smsOtpOnSpark: 0,
  firebaseStorageOnSpark: 0,
  cloudFunctionsOnSpark: 0,
};
