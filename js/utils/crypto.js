/* ============================================================================
   BRAHMIN EKTA — Security & Crypto Utilities
   Real Web Crypto PBKDF2-SHA256 (100,000 iterations, random 16-byte salt)
   NEVER stores plain-text PINs or passwords.
   ============================================================================ */

export const PIN_ITERATIONS = 100000;
export const MAX_PIN_ATTEMPTS = 5;
export const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

const WEAK_PINS = new Set([
  "0000", "1111", "2222", "3333", "4444", "5555", "6666", "7777", "8888", "9999",
  "1234", "4321", "0123", "1212", "2580", "1122", "2024", "2025", "2026",
  "123456", "654321", "000000", "111111", "112233", "123123", "999999",
]);

export function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeUrl(url) {
  const s = String(url || "").trim();
  if (!s) return "";
  if (s.startsWith("./") || s.startsWith("/") || s.startsWith("data:image/")) return s;
  try {
    const u = new URL(s);
    if (u.protocol === "https:" || u.protocol === "http:") return u.href;
  } catch (_) {}
  return "";
}

export function cleanMobile(m) {
  const d = String(m || "").replace(/\D/g, "");
  return d.length === 12 && d.startsWith("91") ? d.slice(2) : d;
}

export function isValidMobile(m) {
  return /^[6-9]\d{9}$/.test(cleanMobile(m));
}

export function validatePin(pin, confirmPin = null, mobile = "") {
  const p = String(pin || "").trim();
  if (!/^\d{4,6}$/.test(p)) return "PIN 4 से 6 अंकों का होना चाहिए (केवल संख्या)।";
  if (WEAK_PINS.has(p)) return "यह PIN बहुत आसान है। कृपया कोई मजबूत PIN चुनें।";
  if (/^(\d)\1+$/.test(p)) return "सभी समान अंकों वाला PIN सुरक्षित नहीं है।";
  const m = cleanMobile(mobile);
  if (m && (m.includes(p) || p.length >= 4 && m.slice(-4) === p)) {
    return "सुरक्षा के लिए मोबाइल नंबर से जुड़ा PIN उपयोग न करें।";
  }
  if (confirmPin !== null && p !== String(confirmPin).trim()) {
    return "दोनों PIN आपस में मेल नहीं खाते।";
  }
  return "";
}

/**
 * Simple 4-digit numeric PIN validator for general User Registration / PIN Recovery.
 * Accepts ANY 4 digits (e.g. 2580, 4729, 1357) with no letters/special symbols.
 * Strictly Admin PIN setup continues using validatePin() above.
 */
export function validateUserSimplePin(pin, confirmPin = null) {
  const p = String(pin || "").trim();
  if (!/^\d{4}$/.test(p)) return "PIN ठीक 4 अंकों का होना चाहिए (केवल संख्या 0–9, अक्षर या चिन्ह नहीं)।";
  if (confirmPin !== null && p !== String(confirmPin).trim()) {
    return "दोनों PIN आपस में मेल नहीं खाते। कृपया एक जैसा 4 अंकों का PIN दर्ज करें।";
  }
  return "";
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex) {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function randomSaltHex(len = 16) {
  const buf = new Uint8Array(len);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

export function uid(prefix = "id") {
  const rand = randomSaltHex(6);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

/**
 * Hashes a user PIN using Web Crypto PBKDF2-SHA256 with random salt.
 * Returns { algo, iterations, salt, hash } — NO plain text stored anywhere.
 */
export async function hashPin(pin, saltHex = randomSaltHex(16), iterations = PIN_ITERATIONS) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(String(pin)),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: hexToBytes(saltHex),
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );
  return {
    algo: "PBKDF2-SHA256",
    iterations,
    salt: saltHex,
    hash: bytesToHex(new Uint8Array(bits)),
  };
}

export async function verifyPinHash(pin, pinObj) {
  if (!pinObj || !pinObj.salt || !pinObj.hash) return false;
  const derived = await hashPin(pin, pinObj.salt, pinObj.iterations || PIN_ITERATIONS);
  return constantTimeEqual(derived.hash, pinObj.hash);
}

export async function hashMobileIndex(mobile) {
  const enc = new TextEncoder();
  const normalized = `BE-MOB-V1:${cleanMobile(mobile)}`;
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(normalized));
  return bytesToHex(new Uint8Array(buf));
}

export async function hashTextSha256(text) {
  const enc = new TextEncoder();
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(String(text || "")));
  return bytesToHex(new Uint8Array(buf));
}

export function formatLockRemaining(lockedUntil) {
  const ms = Math.max(0, (lockedUntil || 0) - Date.now());
  const mins = Math.ceil(ms / 60000);
  const secs = Math.ceil(ms / 1000);
  return ms >= 60000 ? `${mins} मिनट` : `${secs} सेकंड`;
}
