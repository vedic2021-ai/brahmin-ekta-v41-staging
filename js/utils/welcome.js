/* ============================================================================
   BRAHMIN EKTA v4.3.0 — Zero-Cost User Registration Welcome Message System
   STRICT SECURITY & ZERO-COST GUARANTEES:
   - NEVER includes user PIN, password, or OTP in WhatsApp/SMS messages.
   - Requires explicit User Consent before opening WhatsApp (wa.me) or SMS (sms:).
   - Zero paid APIs: uses official free WhatsApp wa.me deep-link & device sms:
     fallback. Automated WhatsApp Cloud API / SMS Gateway remain OFF until
     explicit written approval.
   - Honest delivery status tracking (never fakes server "delivered" status).
   ============================================================================ */

export const DEFAULT_WELCOME_TEMPLATE = `नमस्कार! 🙏

BRAHMIN EKTA परिवार में आपका हार्दिक स्वागत है।

संगठन अनेक, लक्ष्य एक!
एकता ही हमारा बल!

आपका Registration सफलतापूर्वक पूरा हो गया है।

अब आप BRAHMIN EKTA के User Panel में Login करके संगठन की सुविधाओं का लाभ उठा सकते हैं।

धन्यवाद!
टीम BRAHMIN EKTA`;

export const WELCOME_LOG_KEY = "be_welcome_logs_v1";
export const WELCOME_CONSENT_KEY = "be_welcome_consent_v1";
export const WELCOME_DEDUPE_KEY = "be_welcome_dedupe_v1";

export const WELCOME_STATUS_META = {
  in_app_shown: { label: "In-App भेजा गया ✅", cls: "be-chip--green" },
  pending_consent: { label: "Manual सहमति प्रतीक्षित ⏳", cls: "be-chip--gold" },
  pending_auto_api: { label: "Auto Delivery Pending (API बंद) ⏳", cls: "be-chip--gold" },
  whatsapp_opened: { label: "WhatsApp खोला (Manual Send बाकी) 📲", cls: "be-chip--green" },
  sms_opened: { label: "SMS ऐप खोला (Manual Send बाकी) 💬", cls: "be-chip--blue" },
  copied: { label: "संदेश कॉपी हुआ 📋", cls: "be-chip--green" },
  duplicate_blocked: { label: "Duplicate रोका गया 🛡️", cls: "" },
  skipped: { label: "छोड़ दिया गया ⏭️", cls: "" },
  failed: { label: "असफल — Retry करें ⚠️", cls: "be-chip--red" },
  disabled: { label: "Admin द्वारा बंद (OFF) ⏸️", cls: "" },
};

const SENSITIVE_PATTERNS = [
  /\{\s*(pin|password|pass|otp|secret|mpin)\s*\}/i,
  /\b(pin|password|mpin|otp)\s*[:=\-]\s*[0-9a-zA-Z*•]{3,}/i,
  /(पिन|पासवर्ड)\s*[:=\-]\s*[0-9०-९*•]{3,}/,
];

export function containsSensitivePlaceholder(text) {
  const s = String(text || "");
  return SENSITIVE_PATTERNS.some((re) => re.test(s));
}

export function cleanIndianMobile(mobile) {
  const digits = String(mobile || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  return digits.slice(-10);
}

export function isValidWhatsAppMobile(mobile) {
  return /^[6-9]\d{9}$/.test(cleanIndianMobile(mobile));
}

export function buildWelcomeMessage(template, { name = "", appUrl = "" } = {}) {
  const raw = String(template || "").trim() || DEFAULT_WELCOME_TEMPLATE;
  const cleanName = String(name || "").trim().replace(/\s+/g, " ").slice(0, 60);
  const safeAppUrl = String(appUrl || "").trim();

  // Hard security guard: never leak placeholders like {pin}/{password}
  let msg = raw
    .replace(/\{\s*(pin|password|pass|otp|secret|mpin)\s*\}/gi, "")
    .replace(/\{name\}/gi, cleanName ? `${cleanName} जी` : "")
    .replace(/\{appUrl\}/gi, safeAppUrl);

  // If Admin template did not include {name}, still personalize greeting gently when name exists
  if (!/\{name\}/i.test(raw) && cleanName) {
    if (/^नमस्कार!\s*🙏/m.test(msg)) {
      msg = msg.replace(/^नमस्कार!\s*🙏/m, `नमस्कार ${cleanName} जी! 🙏`);
    }
  }

  // Clean up accidental double spaces before punctuation or blank gaps
  return msg
    .replace(/नमस्कार\s+!\s*/g, "नमस्कार! ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function buildWhatsAppWelcomeUrl(mobile, message) {
  const clean = cleanIndianMobile(mobile);
  if (!/^[6-9]\d{9}$/.test(clean)) return "";
  return `https://wa.me/91${clean}?text=${encodeURIComponent(String(message || ""))}`;
}

export function buildSmsWelcomeUrl(mobile, message) {
  const clean = cleanIndianMobile(mobile);
  if (!/^[6-9]\d{9}$/.test(clean)) return "";
  return `sms:+91${clean}?body=${encodeURIComponent(String(message || ""))}`;
}

function safeReadJson(key, fallback) {
  try {
    if (typeof localStorage === "undefined") return fallback;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch (_) {}
}

export function getWelcomeLogs() {
  const arr = safeReadJson(WELCOME_LOG_KEY, []);
  return Array.isArray(arr) ? arr : [];
}

export function getLatestWelcomeForUser(userId, mobile = "") {
  const cleanM = cleanIndianMobile(mobile);
  const logs = getWelcomeLogs();
  return (
    logs.find((x) => (userId && x.userId === userId) || (cleanM && cleanIndianMobile(x.mobile) === cleanM)) ||
    null
  );
}

export function recordWelcomeEvent({
  userId = "",
  name = "",
  mobile = "",
  channel = "in_app",
  status = "in_app_shown",
  consent = false,
  note = "",
}) {
  const logs = getWelcomeLogs();
  const cleanM = cleanIndianMobile(mobile);
  const entry = {
    id: `wl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    userId: String(userId || "").slice(0, 128),
    name: String(name || "").trim().slice(0, 80),
    mobile: cleanM,
    channel: String(channel || "in_app").slice(0, 24),
    status: WELCOME_STATUS_META[status] ? status : "in_app_shown",
    consent: Boolean(consent),
    note: String(note || "").trim().slice(0, 200),
    at: Date.now(),
  };
  const next = [entry, ...logs].slice(0, 120);
  safeWriteJson(WELCOME_LOG_KEY, next);
  return entry;
}

export function getWelcomeStats() {
  const logs = getWelcomeLogs();
  const stats = {
    total: logs.length,
    in_app_shown: 0,
    pending_auto_api: 0,
    whatsapp_opened: 0,
    sms_opened: 0,
    copied: 0,
    skipped: 0,
    duplicate_blocked: 0,
    failed: 0,
    pending_consent: 0,
  };
  for (const item of logs) {
    if (typeof stats[item.status] === "number") stats[item.status] += 1;
  }
  return stats;
}

export function hasWelcomeBeenTriggered(userId = "", mobile = "") {
  const map = safeReadJson(WELCOME_DEDUPE_KEY, {});
  const cleanM = cleanIndianMobile(mobile);
  if (userId && map[`u:${userId}`]) return true;
  if (cleanM && map[`m:${cleanM}`]) return true;
  return false;
}

export function markWelcomeTriggered(userId = "", mobile = "") {
  const map = safeReadJson(WELCOME_DEDUPE_KEY, {});
  const next = map && typeof map === "object" ? { ...map } : {};
  const ts = Date.now();
  const cleanM = cleanIndianMobile(mobile);
  if (userId) next[`u:${userId}`] = ts;
  if (cleanM) next[`m:${cleanM}`] = ts;
  safeWriteJson(WELCOME_DEDUPE_KEY, next);
}

export function getUserWelcomeConsent(key) {
  if (!key) return false;
  const map = safeReadJson(WELCOME_CONSENT_KEY, {});
  return Boolean(map && map[key]);
}

export function setUserWelcomeConsent(key, value) {
  if (!key) return;
  const map = safeReadJson(WELCOME_CONSENT_KEY, {});
  const next = map && typeof map === "object" ? { ...map } : {};
  next[key] = Boolean(value);
  safeWriteJson(WELCOME_CONSENT_KEY, next);
}

export function getWelcomeSettings(settings = {}) {
  return {
    welcomeEnabled: settings.welcomeEnabled !== false,
    welcomeWhatsAppEnabled: settings.welcomeWhatsAppEnabled !== false,
    welcomeSmsEnabled: settings.welcomeSmsEnabled !== false,
    welcomeTemplate: String(settings.welcomeTemplate || "").trim() || DEFAULT_WELCOME_TEMPLATE,
    isCustomTemplate: Boolean(String(settings.welcomeTemplate || "").trim()),
    welcomeUpdatedAt: Number(settings.welcomeUpdatedAt || 0),
  };
}
