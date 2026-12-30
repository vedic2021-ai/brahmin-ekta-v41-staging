/* ============================================================================
   BRAHMIN EKTA v4.1.0 — Real Firebase Emulator Firestore Rules Test Suite
   Covers:
   - Unauth & Normal User negative reads/writes & User Enumeration blocks
   - Self Role Upgrade & Sub-Admin vs Super-Admin privilege protection
   - Mandatory email_verified == true for Admin & Super Admin access
   - memberIndex privacy hardening (no cross-user mobileHash probing)
   - Plain PIN / PII exposure blocks & publicVerification hygiene
   - Append-only tamper-evident auditLogs (no update/delete/spoof)
   - v4.1.0 collections: listings, categories, announcements, gallery,
     committees, settings/orgProfile (public read rules + Admin-only write)
   - Narrow post likes update & subcollection comments creation

   Run on a machine with Node.js 20+, Java 25+, and firebase-tools installed:
     npm install --no-save @firebase/rules-unit-testing firebase
     firebase emulators:exec --only firestore "node tests/firestore-rules.test.mjs"
   ============================================================================ */

import fs from "node:fs";
import assert from "node:assert/strict";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection } from "firebase/firestore";

const PROJECT_ID = "demo-brahmin-ekta-rules-test";

const testEnv = await initializeTestEnvironment({
  projectId: PROJECT_ID,
  firestore: {
    rules: fs.readFileSync("firebase/firestore.rules", "utf8"),
    host: "127.0.0.1",
    port: 8085,
  },
});

const results = [];
async function runCase(name, fn) {
  try {
    await fn();
    results.push({ name, status: "PASS" });
    console.log("PASS:", name);
  } catch (err) {
    results.push({ name, status: "FAIL", error: err.message });
    console.error("FAIL:", name, err.message);
  }
}

try {
  // Seed baseline docs bypassing rules
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users/u_public"), {
      name: "Normal User", mobile: "9000000001", role: "public", adminRole: "",
      status: "active", isMember: false, memberStatus: "none", memberNo: "", officerNo: "",
    });
    await setDoc(doc(db, "users/u_other"), {
      name: "Other User", mobile: "9000000002", role: "member", adminRole: "",
      status: "active", isMember: true, memberStatus: "approved", memberNo: "BE-IND-0001", officerNo: "",
    });
    await setDoc(doc(db, "users/u_sub"), {
      name: "Sub Admin", mobile: "9000000003", role: "admin", adminRole: "sub",
      status: "active", isMember: true, memberStatus: "approved", memberNo: "BE-IND-0002", officerNo: "",
    });
    await setDoc(doc(db, "users/u_super"), {
      name: "Super Admin", mobile: "9000000004", role: "admin", adminRole: "super",
      status: "active", isMember: true, memberStatus: "approved", memberNo: "BE-IND-0003", officerNo: "",
    });
    await setDoc(doc(db, "memberIndex/hash_public"), { userId: "u_public", createdAt: Date.now() });
    await setDoc(doc(db, "memberIndex/hash_other"), { userId: "u_other", createdAt: Date.now() });
    await setDoc(doc(db, "posts/p1"), {
      authorId: "u_super", title: "Hello", body: "Body", status: "published", pinned: false, likes: [], reports: [],
    });
    await setDoc(doc(db, "auditLogs/a1"), {
      actorId: "u_super", actorName: "Super", actorRole: "super", action: "Init", target: "DB", at: Date.now(),
    });
    await setDoc(doc(db, "publicVerification/BE-IND-0001"), {
      name: "Other User", type: "member", designation: "Member", area: "UP",
    });
    // v4.1.0 seeded collections
    await setDoc(doc(db, "listings/l_pub"), { title: "Public Service", published: true, status: "approved" });
    await setDoc(doc(db, "listings/l_pend"), { title: "Pending Service", published: true, status: "pending" });
    await setDoc(doc(db, "listings/l_unpub"), { title: "Draft Service", published: false, status: "approved" });
    await setDoc(doc(db, "categories/c1"), { name: "Education", scope: "both", active: true });
    await setDoc(doc(db, "announcements/an_on"), { title: "Live Notice", active: true });
    await setDoc(doc(db, "announcements/an_off"), { title: "Hidden Notice", active: false });
    await setDoc(doc(db, "gallery/g_on"), { title: "Live Photo", active: true });
    await setDoc(doc(db, "gallery/g_off"), { title: "Hidden Photo", active: false });
    await setDoc(doc(db, "committees/cm_on"), { name: "Core Committee", active: true });
    await setDoc(doc(db, "committees/cm_off"), { name: "Inactive Committee", active: false });
    await setDoc(doc(db, "settings/orgProfile"), { name: "BRAHMIN EKTA", phone: "+91 00000 00000" });
  });

  const unauth = testEnv.unauthenticatedContext().firestore();
  const pubUser = testEnv.authenticatedContext("u_public", { email_verified: true }).firestore();
  const unverifiedSub = testEnv.authenticatedContext("u_sub", { email_verified: false }).firestore();
  const unverifiedSuper = testEnv.authenticatedContext("u_super", { email_verified: false }).firestore();
  const subAdmin = testEnv.authenticatedContext("u_sub", { email_verified: true }).firestore();
  const superAdmin = testEnv.authenticatedContext("u_super", { email_verified: true }).firestore();

  // 1. Unauthorized Reads
  await runCase("DENY unauth read users/u_public", () => assertFails(getDoc(doc(unauth, "users/u_public"))));
  await runCase("DENY normal user read another user users/u_other", () => assertFails(getDoc(doc(pubUser, "users/u_other"))));
  await runCase("DENY unauth read auditLogs", () => assertFails(getDoc(doc(unauth, "auditLogs/a1"))));
  await runCase("DENY normal user read auditLogs", () => assertFails(getDoc(doc(pubUser, "auditLogs/a1"))));
  await runCase("ALLOW public get publicVerification/BE-IND-0001", () => assertSucceeds(getDoc(doc(unauth, "publicVerification/BE-IND-0001"))));

  // 2. Mandatory emailVerified == true for Admin & Super Admin
  await runCase("DENY unverified super admin listing /users", () => assertFails(getDocs(collection(unverifiedSuper, "users"))));
  await runCase("DENY unverified sub admin reading auditLogs", () => assertFails(getDoc(doc(unverifiedSub, "auditLogs/a1"))));
  await runCase("DENY unverified super admin writing settings/orgProfile", () =>
    assertFails(setDoc(doc(unverifiedSuper, "settings/orgProfile"), { name: "Hacked" }))
  );

  // 3. User Enumeration & memberIndex Privacy Hardening
  await runCase("DENY normal user list /users", () => assertFails(getDocs(collection(pubUser, "users"))));
  await runCase("DENY normal user list /memberIndex", () => assertFails(getDocs(collection(pubUser, "memberIndex"))));
  await runCase("DENY normal user probe another user's memberIndex hash", () => assertFails(getDoc(doc(pubUser, "memberIndex/hash_other"))));
  await runCase("ALLOW owner read own memberIndex hash", () => assertSucceeds(getDoc(doc(pubUser, "memberIndex/hash_public"))));
  await runCase("DENY unauth list /publicVerification", () => assertFails(getDocs(collection(unauth, "publicVerification"))));
  await runCase("ALLOW verified super admin list /users", () => assertSucceeds(getDocs(collection(superAdmin, "users"))));

  // 4. Self Role Upgrade & Privilege Escalation
  await runCase("DENY create user with adminRole=super", () =>
    assertFails(setDoc(doc(testEnv.authenticatedContext("u_new", { email_verified: true }).firestore(), "users/u_new"), {
      name: "Attacker", mobile: "9000000099", role: "public", adminRole: "super",
      status: "active", isMember: false, memberStatus: "none",
    }))
  );
  await runCase("DENY owner self-upgrade role to admin", () =>
    assertFails(updateDoc(doc(pubUser, "users/u_public"), { role: "admin", adminRole: "super" }))
  );
  await runCase("DENY owner self-approve membership", () =>
    assertFails(updateDoc(doc(pubUser, "users/u_public"), { isMember: true, memberStatus: "approved", memberNo: "BE-FAKE" }))
  );
  await runCase("DENY verified sub admin modifying super admin account", () =>
    assertFails(updateDoc(doc(subAdmin, "users/u_super"), { status: "suspended" }))
  );

  // 5. PIN / Sensitive Field Exposure
  await runCase("DENY storing plain 'pin' field in users", () =>
    assertFails(updateDoc(doc(pubUser, "users/u_public"), { pin: "1234" }))
  );
  await runCase("DENY storing 'mobile' in publicVerification", () =>
    assertFails(setDoc(doc(superAdmin, "publicVerification/BE-BAD"), { name: "X", mobile: "9000000001" }))
  );

  // 6. Audit Log Tampering (Append-Only)
  await runCase("DENY normal user creating auditLogs", () =>
    assertFails(setDoc(doc(pubUser, "auditLogs/a_fake"), { actorId: "u_public", action: "x", at: Date.now() }))
  );
  await runCase("DENY super admin updating auditLogs (append-only)", () =>
    assertFails(updateDoc(doc(superAdmin, "auditLogs/a1"), { action: "TAMPERED" }))
  );
  await runCase("DENY super admin deleting auditLogs (append-only)", () =>
    assertFails(deleteDoc(doc(superAdmin, "auditLogs/a1")))
  );
  await runCase("DENY sub admin spoofing actorId in auditLogs", () =>
    assertFails(setDoc(doc(subAdmin, "auditLogs/a_spoof"), { actorId: "u_super", action: "spoof", at: Date.now() }))
  );

  // 7. Posts & Comments
  await runCase("ALLOW signed-in user updating likes list on published post", () =>
    assertSucceeds(updateDoc(doc(pubUser, "posts/p1"), { likes: ["u_public"] }))
  );
  await runCase("DENY signed-in user editing post title", () =>
    assertFails(updateDoc(doc(pubUser, "posts/p1"), { title: "Hacked" }))
  );
  await runCase("ALLOW owner requesting membership status none -> pending", () =>
    assertSucceeds(updateDoc(doc(pubUser, "users/u_public"), { memberStatus: "pending" }))
  );
  await runCase("ALLOW signed-in user creating valid comment in subcollection", () =>
    assertSucceeds(setDoc(doc(pubUser, "posts/p1/comments/c1"), {
      userId: "u_public", name: "Normal User", text: "Jay Parashuram", parentId: "", hidden: false, removed: false, createdAt: Date.now(),
    }))
  );

  // 8. v4.1.0 New Collections (Public Read Controls + Admin-Only Writes)
  await runCase("ALLOW public read published & approved listing", () => assertSucceeds(getDoc(doc(unauth, "listings/l_pub"))));
  await runCase("DENY public read pending listing", () => assertFails(getDoc(doc(unauth, "listings/l_pend"))));
  await runCase("DENY public read unpublished listing", () => assertFails(getDoc(doc(unauth, "listings/l_unpub"))));
  await runCase("DENY normal user writing listings", () =>
    assertFails(setDoc(doc(pubUser, "listings/l_hack"), { title: "Fake", published: true, status: "approved" }))
  );
  await runCase("ALLOW verified admin writing listings", () =>
    assertSucceeds(setDoc(doc(subAdmin, "listings/l_ok"), { title: "Valid", published: true, status: "approved" }))
  );
  await runCase("ALLOW public read active announcement & DENY inactive", async () => {
    await assertSucceeds(getDoc(doc(unauth, "announcements/an_on")));
    await assertFails(getDoc(doc(unauth, "announcements/an_off")));
  });
  await runCase("ALLOW public read active gallery & DENY inactive", async () => {
    await assertSucceeds(getDoc(doc(unauth, "gallery/g_on")));
    await assertFails(getDoc(doc(unauth, "gallery/g_off")));
  });
  await runCase("ALLOW public read active committee & DENY inactive", async () => {
    await assertSucceeds(getDoc(doc(unauth, "committees/cm_on")));
    await assertFails(getDoc(doc(unauth, "committees/cm_off")));
  });
  await runCase("ALLOW public read categories & DENY normal user write", async () => {
    await assertSucceeds(getDoc(doc(unauth, "categories/c1")));
    await assertFails(setDoc(doc(pubUser, "categories/c_hack"), { name: "Bad" }));
  });
  await runCase("ALLOW public read orgProfile & DENY normal user write & ALLOW verified admin write", async () => {
    await assertSucceeds(getDoc(doc(unauth, "settings/orgProfile")));
    await assertFails(setDoc(doc(pubUser, "settings/orgProfile"), { name: "Hacked" }));
    await assertSucceeds(setDoc(doc(subAdmin, "settings/orgProfile"), { name: "Updated Org" }));
  });

  const failed = results.filter((r) => r.status === "FAIL").length;
  console.log(`\nTOTAL: ${results.length} | PASS: ${results.length - failed} | FAIL: ${failed}`);
  if (failed > 0) process.exitCode = 1;
} finally {
  await testEnv.cleanup();
}
