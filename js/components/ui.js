/* ============================================================================
   BRAHMIN EKTA v4.1.0 — Shared UI Components
   Clean User Header (ZERO technical strip, ZERO Admin links for normal users)
   Separate Dark Maroon+Gold Admin Header · Universal Smart Back Bar · Footer
   Dynamic Logo · Clickable Banners · Listing / Gallery / User Admin Modals
   ============================================================================ */

import { esc, safeUrl } from "../utils/crypto.js";
import { icon } from "./icons.js";
import { INDIA_STATES, getDistrictsForState, getBlocksForDistrict, formatLocation } from "../data/india-locations.js";
import { parseYouTubeId, parseFacebookVideoUrl, youtubeEmbedUrl, facebookEmbedUrl, inspectVideoUrl } from "../utils/media.js";
import {
  getDb,
  currentUser,
  canCreatePost,
  canAccessAdmin,
  unreadNotifCount,
  getCloudStatus,
  isPollVoteInFlight,
} from "../services/store.js";
import { APP_CONFIG } from "../config.js";

export function brandLogoUrl() {
  const s = getDb().settings || {};
  return safeUrl(s.logoUrl) || "./assets/emblem-round.png";
}

export function avatarHtml(user, lg = false) {
  const cls = lg ? "be-avatar be-avatar--lg" : "be-avatar";
  const p = safeUrl(user?.photo);
  if (p) return `<div class="${cls}"><img src="${esc(p)}" alt="${esc(user?.name || "")}" /></div>`;
  const ini = String(user?.name || "BE")
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0] || "")
    .join("")
    .toUpperCase();
  return `<div class="${cls}">${esc(ini || "BE")}</div>`;
}

/** Uniform Back Button on every User Inner Page (falls back safely to Home/target) */
export function backBar(fallbackScreen = "home", label = "वापस जाएँ") {
  return `
    <div class="be-backbar">
      <button type="button" class="be-backbtn" data-act="smart-back" data-fallback="${esc(fallbackScreen)}">
        ${icon("back", 16)} <span>${esc(label)}</span>
      </button>
    </div>
  `;
}

export function installButtonHtml(isInstalled) {
  const s = getDb().settings;
  if (!s.installButtonEnabled) return "";
  if (isInstalled) {
    return `
      <button type="button" class="be-install-btn is-installed" data-act="pwa-install" id="header-install-btn" aria-label="App Installed — OPEN APP">
        ${icon("check", 15)} <span>OPEN APP</span>
      </button>
    `;
  }
  return `
    <button type="button" class="be-install-btn" data-act="pwa-install" id="header-install-btn" aria-label="ब्राह्मण एकता ऐप इंस्टॉल करें (INSTALL NOW)">
      ${icon("download", 17)}
      <span class="be-install-txt-long">INSTALL NOW</span>
      <span class="be-install-txt-short">INSTALL</span>
    </button>
  `;
}

/**
 * Prominent full-width pulsing INSTALL banner below Header & Logo.
 * Automatically HIDES when the app is already installed on this device!
 */
export function installBannerHtml(isInstalled) {
  const s = getDb().settings || {};
  if (isInstalled || !s.installButtonEnabled) return "";
  return `
    <div class="be-install-banner" id="be-install-banner" role="region" aria-label="ब्राह्मण एकता ऐप इंस्टॉल करें">
      <div class="be-install-banner__inner">
        <div class="be-install-banner__info">
          <span class="be-install-banner__badge">📲 FREE APP</span>
          <div class="be-install-banner__txt">
            <strong>INSTALL BRAHMIN EKTA APP</strong>
            <small>तेज़, सुरक्षित मोबाइल ऐप अनुभव — होम स्क्रीन पर जोड़ें</small>
          </div>
        </div>
        <button type="button" class="be-install-banner__cta" data-act="pwa-install" id="banner-install-btn">
          ${icon("download", 17)} <span>INSTALL NOW</span>
        </button>
      </div>
    </div>
  `;
}

/**
 * Clean User Panel Status Strip:
 * Technical Firebase / Local mode text is STRICTLY REMOVED from User Panel!
 * Only displays an offline notice when the device actually loses internet.
 */
export function modeStripHtml() {
  const cs = getCloudStatus();
  if (!cs.online) {
    return `<div class="be-offline-banner" role="status">📴 आप अभी ऑफ़लाइन हैं — कैश्ड स्क्रीन उपलब्ध हैं। नया डेटा ऑनलाइन होने पर सेव/सिंक करें।</div>`;
  }
  return "";
}

export function adminStripHtml(view) {
  const cs = getCloudStatus();
  const modeLbl = !cs.online
    ? "OFFLINE"
    : cs.mode === "cloud"
    ? "FIREBASE SPARK CONNECTED"
    : "LOCAL STANDALONE MODE (Firebase Config Pending)";
  return `
    <div class="be-admin-portal-strip" data-admin-portal="true" data-cloud-mode="${cs.mode}" data-online="${cs.online}">
      <span>🛡️ ADMIN CONTROL CENTER · v${APP_CONFIG.VERSION} · ${esc(modeLbl)}</span>
      <span class="be-admin-portal-strip__pill">${view === "admin" ? "AUTHENTICATED" : "LOGIN REQUIRED"}</span>
    </div>
    ${
      !cs.online
        ? `<div class="be-offline-banner" role="status">📴 आप अभी ऑफ़लाइन हैं — कैश्ड Admin स्क्रीन उपलब्ध है।</div>`
        : ""
    }
  `;
}

export function adminHeaderHtml({ view, isInstalled = false }) {
  const u = currentUser();
  const isAdm = view === "admin" && canAccessAdmin(u);
  const logo = brandLogoUrl();
  return `
    <header class="be-admin-hdr" data-header="admin">
      <div class="be-admin-hdr__inner">
        <button type="button" class="be-admin-hdr__brand" data-act="go-admin-home">
          <img class="be-admin-hdr__logo" src="${esc(logo)}" alt="BRAHMIN EKTA Admin" />
          <span class="be-admin-hdr__txt">
            <strong>BRAHMIN EKTA Admin</strong>
            <small>नियंत्रण केंद्र (/#admin)</small>
          </span>
        </button>
        <div class="be-admin-hdr__actions">
          <button type="button" class="be-admin-hdr__btn ${isInstalled ? "is-installed" : "is-install"}" id="adm-install-btn" data-act="admin-pwa-install" aria-label="${isInstalled ? "Admin App पहले से Install है" : "Admin App Install करें"}" title="${isInstalled ? "App पहले से Installed है — विवरण देखें" : "Admin App को Mobile/Desktop पर Install करें"}">${icon(isInstalled ? "check" : "download", 14)} <span>${isInstalled ? "INSTALLED" : "INSTALL"}</span></button>
          <button type="button" class="be-admin-hdr__btn is-link" id="adm-access-link-btn" data-act="open-admin-access-link" title="सुरक्षित Admin Access Link Copy/Share करें">🔗 <span>Admin Link</span></button>
          ${
            isAdm
              ? `
            <span class="be-admin-hdr__badge">${esc((u.adminRole || "admin").toUpperCase())}</span>
            <button type="button" class="be-admin-hdr__btn" data-act="go-users-site">${icon("home", 14)} <span>User</span></button>
            <button type="button" class="be-admin-hdr__btn is-danger" data-act="logout">${icon("logout", 14)} <span>लॉगआउट</span></button>
          `
              : `
            <button type="button" class="be-admin-hdr__btn" data-act="go-users-site">${icon("back", 14)} <span>Users</span></button>
          `
          }
        </div>
      </div>
    </header>
  `;
}

export function headerHtml({ screen, view, isInstalled }) {
  const u = currentUser();
  const db = getDb();
  const unread = unreadNotifCount(u);
  const ticker = db.banners.find((b) => b.placement === "header" && b.active);
  const logo = brandLogoUrl();

  const navItems = [
    ["home", "Home", "home"],
    ["listings", "लिस्टिंग्स", "file"],
    ["leaders", "पदाधिकारी", "award"],
    ["members", "सदस्य", "users"],
    ...(db.settings?.galleryEnabled ? [["gallery", "गैलरी", "sparkles"]] : []),
    ["idcard", "ID कार्ड", "id"],
    ...(canCreatePost(u) ? [["create", "नई लिस्टिंग", "plus"]] : []),
    ["profile", "प्रोफ़ाइल", "user"],
  ];

  return `
    <header class="be-header" data-header="user">
      <div class="be-header__inner">
        <button type="button" class="be-brand" data-act="nav" data-screen="${u ? "home" : "splash"}">
          <img class="be-brand__logo" src="${esc(logo)}" alt="${esc(db.settings.appName)} लोगो" />
          <span class="be-brand__txt">
            <span class="be-brand__title">${esc(db.settings.appName)}</span>
            <span class="be-brand__sub">${esc(db.settings.tagline)}</span>
          </span>
        </button>

        ${
          u && view === "user"
            ? `<nav class="be-desktop-nav" aria-label="मुख्य नेविगेशन">
                ${navItems
                  .map(
                    ([id, lbl, ic]) => `
                  <button type="button" data-act="nav" data-screen="${id}" ${screen === id ? 'aria-current="page"' : ""}>
                    ${icon(ic, 15)} <span>${lbl}</span>
                  </button>`
                  )
                  .join("")}
              </nav>`
            : ""
        }

        <div class="be-header__right">
          <button type="button" class="be-hdr-icon-btn" data-act="share-app" aria-label="वेबसाइट शेयर करें" title="शेयर करें">
            ${icon("share", 17)}
          </button>
          ${
            u
              ? `
            <button type="button" class="be-hdr-icon-btn" data-act="nav" data-screen="notifications" aria-label="सूचनाएँ">
              ${icon("bell", 18)}
              ${unread ? `<span class="be-badge-dot">${unread}</span>` : ""}
            </button>
            <button type="button" class="be-hdr-avatar" data-act="nav" data-screen="profile" aria-label="मेरा प्रोफ़ाइल">
              ${safeUrl(u.photo) ? `<img src="${esc(safeUrl(u.photo))}" alt="${esc(u.name)}" />` : esc((u.name || "B").slice(0, 1))}
            </button>
          `
              : ""
          }
        </div>
      </div>
      ${
        db.settings.headerTickerEnabled && ticker && view === "user"
          ? `<div class="be-ticker" role="marquee" aria-label="घोषणा"><div class="be-ticker__track">${esc(ticker.title)}</div></div>`
          : ""
      }
    </header>
  `;
}

export function bottomNavHtml(screen) {
  const u = currentUser();
  if (!u) return "";
  const tabs = [
    ["home", "HOME", "home"],
    ["leaders", "पदाधिकारी", "award"],
    ["listings", "LISTING", "file"],
    ["idcard", "MY ID CARD", "id"],
  ];
  return `
    <nav class="be-bnav" aria-label="मोबाइल नेविगेशन" style="--ntabs:${tabs.length}">
      ${tabs
        .map(
          ([id, lbl, ic]) => `
        <button type="button" data-act="nav" data-screen="${id}" data-tab="${id}" ${screen === id ? 'aria-current="page"' : ""}>
          ${icon(ic, 21)}
          <span>${lbl}</span>
        </button>`
        )
        .join("")}
    </nav>
  `;
}

export function footerHtml() {
  const db = getDb();
  const s = db.settings || {};
  const logo = brandLogoUrl();
  // STRICT per v4.1.2: NO office address, NO phone number, NO office details, NO long sections on Home/Footer!
  return `
    <footer class="be-footer be-footer--clean" aria-label="साइट फ़ुटर">
      <div class="be-footer__inner be-footer__inner--clean">
        <div class="be-footer__brand">
          <img src="${esc(logo)}" alt="${esc(s.appName)}" width="36" height="36" />
          <div>
            <b>${esc(s.appName || "ब्राह्मण एकता")}</b>
            <small>${esc(s.tagline || "संगठन अनेक, लक्ष्य एक! • एकता ही हमारा बल!")}</small>
          </div>
        </div>
        <p class="be-footer__copy">${esc(s.footerNote || `© ${new Date().getFullYear()} ${s.appName || "ब्राह्मण एकता"}`)}</p>
      </div>
    </footer>
  `;
}

/**
 * Reusable All India Cascading Location Picker
 * State/UT (28 + 8) -> District -> Tehsil/Block -> Panchayat/Municipality/City
 */
export function locationPickerHtml({ prefix = "loc", value = {}, required = true } = {}) {
  const db = getDb();
  const selState = value.state || "";
  const selDistrict = value.district || "";
  const selBlock = value.block || "";
  const localArea = value.localArea || "";

  const districts = selState ? getDistrictsForState(selState, db.customLocations || []) : [];
  const blocks = selState && selDistrict ? getBlocksForDistrict(selState, selDistrict, db.customLocations || []) : [];

  return `
    <div class="be-grid-2" data-loc-group="${prefix}">
      <div class="be-field">
        <label for="${prefix}-state">राज्य / केंद्र शासित प्रदेश ${required ? "*" : ""}</label>
        <select id="${prefix}-state" name="${prefix}_state" data-loc-change="state" data-prefix="${prefix}" ${required ? "required" : ""}>
          <option value="">— राज्य चुनें (28 राज्य / 8 UT) —</option>
          ${INDIA_STATES.map(
            (s) =>
              `<option value="${esc(s.name)}" ${selState === s.name ? "selected" : ""}>${esc(s.hi)} (${esc(s.name)})</option>`
          ).join("")}
        </select>
      </div>
      <div class="be-field">
        <label for="${prefix}-district">जिला (District) ${required ? "*" : ""}</label>
        <select id="${prefix}-district" name="${prefix}_district" data-loc-change="district" data-prefix="${prefix}" ${required ? "required" : ""} ${!selState ? "disabled" : ""}>
          <option value="">${selState ? "— जिला चुनें —" : "पहले राज्य चुनें"}</option>
          ${districts.map((d) => `<option value="${esc(d)}" ${selDistrict === d ? "selected" : ""}>${esc(d)}</option>`).join("")}
        </select>
      </div>
      <div class="be-field">
        <label for="${prefix}-block">तहसील / ब्लॉक (Tehsil / Block)</label>
        <input id="${prefix}-block" name="${prefix}_block" list="${prefix}-blocks-list" value="${esc(selBlock)}" placeholder="तहसील या ब्लॉक लिखें / चुनें" />
        <datalist id="${prefix}-blocks-list">
          ${blocks.map((b) => `<option value="${esc(b)}"></option>`).join("")}
        </datalist>
      </div>
      <div class="be-field">
        <label for="${prefix}-area">पंचायत / नगर पालिका / शहर / वार्ड</label>
        <input id="${prefix}-area" name="${prefix}_localArea" value="${esc(localArea)}" placeholder="उदा. सिविल लाइन्स / ग्राम का नाम" />
      </div>
    </div>
  `;
}

export function carouselHtml(banners, activeIdx = 0) {
  const list = banners.filter((b) => b.placement === "carousel" && b.active).sort((a, b) => (a.order || 0) - (b.order || 0));
  if (!list.length) return "";
  const idx = activeIdx % list.length;
  return `
    <section class="be-carousel" aria-label="मुख्य बैनर स्लाइडर">
      <div class="be-carousel__track" style="transform:translateX(-${idx * 100}%)">
        ${list
          .map(
            (b) => `
          <div class="be-slide" style="background-image:url('${esc(safeUrl(b.image) || "./assets/banner-hero.jpg")}')" data-act="open-banner" data-id="${esc(b.id)}">
            ${b.tag ? `<span class="be-slide__tag">${esc(b.tag)}</span>` : ""}
            <h3>${esc(b.title)}</h3>
            ${b.sub ? `<p>${esc(b.sub)}</p>` : ""}
          </div>`
          )
          .join("")}
      </div>
      ${
        list.length > 1
          ? `
        <button type="button" class="be-carousel__arrow be-carousel__arrow--prev" data-act="slide-prev" aria-label="पिछला बैनर">‹</button>
        <button type="button" class="be-carousel__arrow be-carousel__arrow--next" data-act="slide-next" aria-label="अगला बैनर">›</button>
        <div class="be-carousel__dots">
          ${list.map((_, i) => `<button type="button" class="${i === idx ? "is-active" : ""}" data-act="slide-go" data-idx="${i}" aria-label="बैनर ${i + 1}"></button>`).join("")}
        </div>`
          : ""
      }
    </section>
  `;
}

export function videoPreviewMarkup(rawUrl) {
  const info = inspectVideoUrl(rawUrl);
  if (info.empty) return "";
  if (!info.valid) {
    return `<div class="be-video-preview is-invalid">
      <b>⚠️ अमान्य वीडियो लिंक</b>
      <small>कृपया केवल वैध YouTube या Facebook वीडियो लिंक डालें (उदा. https://youtu.be/... या https://www.facebook.com/watch/?v=...)।</small>
    </div>`;
  }
  if (info.provider === "youtube") {
    return `<div class="be-video-preview is-ok">
      <div class="be-video-preview__row">
        <div class="be-video-preview__yt-box">
          <img src="${esc(info.thumbUrl)}" alt="YouTube" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'" />
          <div class="be-video-preview__yt-fallback" style="display:none">▶</div>
        </div>
        <div style="min-width:0;flex:1">
          <span class="be-chip be-chip--green" style="font-size:10px">✅ ${esc(info.label)} पहचाना गया</span>
          <small style="display:block;margin-top:4px;overflow-wrap:anywhere">ID: <b>${esc(info.id)}</b></small>
          <a class="be-btn be-btn--sm" style="margin-top:6px" href="${esc(info.watchUrl)}" target="_blank" rel="noopener noreferrer">↗ YouTube पर जाँचें</a>
        </div>
      </div>
    </div>`;
  }
  return `<div class="be-video-preview is-fb">
    <div class="be-video-preview__row">
      <div class="be-video-preview__fb-ic">▶</div>
      <div style="min-width:0;flex:1">
        <div class="be-row" style="gap:5px;flex-wrap:wrap;align-items:center">
          <span class="be-chip be-chip--sky" style="font-size:10px">✅ ${esc(info.label)} पहचाना गया</span>
          ${info.isReel ? `<span class="be-chip be-chip--gold" style="font-size:10px">9:16 Reel</span>` : ""}
        </div>
        <small style="display:block;margin-top:4px;overflow-wrap:anywhere">${info.embedLikely ? "समर्थित Public वीडियो/Reel वेबसाइट के अंदर प्ले होगा। यदि वीडियो Private, Deleted या Embedding Restricted हो तो ‘Facebook पर खोलें’ से खुलेगा।" : "यह Short/Share लिंक है — जहाँ Embed संभव न हो, कृपया पूरा facebook.com/watch/?v=... या /reel/... लिंक डालें या ‘Facebook पर खोलें’ उपयोग करें।"}</small>
        <div class="be-row" style="gap:6px;flex-wrap:wrap;margin-top:6px">
          <a class="be-btn be-btn--sm" href="${esc(info.watchUrl)}" target="_blank" rel="noopener noreferrer">↗ Facebook पर जाँचें</a>
        </div>
      </div>
    </div>
    ${
      info.embedLikely
        ? `<details class="be-fb-preview-details">
            <summary>▶ लाइव Embed प्रीव्यू देखें</summary>
            <div class="be-video-wrap${info.isReel ? " is-v-9x16" : ""}" style="margin-top:8px" data-video-provider="facebook-preview" data-video-format="${info.isReel ? "9:16" : "16:9"}">
              <iframe src="${esc(info.embedUrl)}" scrolling="no" frameborder="0" allowfullscreen="true" referrerpolicy="no-referrer-when-downgrade" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" loading="lazy" title="${esc(info.label)} Preview"></iframe>
            </div>
            <div class="be-video-fallback-note">यदि प्रीव्यू खाली या “Unavailable” दिखे, तो वीडियो Private / Deleted / Embedding Restricted हो सकता है — ऊपर ‘Facebook पर जाँचें’ बटन दबाएँ।</div>
          </details>`
        : ""
    }
  </div>`;
}

export function postCardHtml(p, detail = false, playingVideoId = "") {
  const u = currentUser();
  const liked = u && (p.likes || []).includes(u.id);
  const visibleComments = (p.comments || []).filter((c) => !c.hidden);
  const videoBlock = videoEmbedBlock(p, playingVideoId);

  return `
    <article class="be-post" data-post="${esc(p.id)}">
      <div class="be-post__head">
        ${avatarHtml({ name: p.authorName })}
        <div class="be-post__meta">
          <b>${esc(p.authorName)} ${p.featured ? `<span class="be-chip be-chip--saffron">★ प्रमुख</span>` : ""} ${p.pinned ? `<span class="be-chip be-chip--gold">पिन किया गया</span>` : ""}</b>
          <small>${esc(p.authorRole || "ब्राह्मण एकता")}${p.category ? ` · ${esc(p.category)}` : ""} · ${new Date(p.createdAt).toLocaleDateString("en-IN")}</small>
        </div>
        ${p.status === "pending" ? `<span class="be-chip be-chip--saffron">समीक्षाधीन</span>` : ""}
      </div>
      <div class="be-post__body">
        ${p.title ? `<h3>${esc(p.title)}</h3>` : ""}
        <p>${esc(p.body)}</p>
        ${safeUrl(p.image) ? `<img class="be-post__img" src="${esc(safeUrl(p.image))}" alt="${esc(p.title || "पोस्ट इमेज")}" loading="lazy" />` : ""}
        ${videoBlock}
      </div>
      <div class="be-post__actions">
        <button type="button" class="${liked ? "is-liked" : ""}" data-act="like-post" data-id="${esc(p.id)}" aria-label="लाइक">
          ${icon("heart", 18, liked)} <span>${(p.likes || []).length} लाइक</span>
        </button>
        <button type="button" data-act="open-post" data-id="${esc(p.id)}" aria-label="कमेंट">
          ${icon("chat", 18)} <span>${visibleComments.length} कमेंट</span>
        </button>
        <button type="button" data-act="share-post" data-id="${esc(p.id)}" aria-label="शेयर">
          ${icon("share", 18)} <span>शेयर</span>
        </button>
        ${
          !detail
            ? `<button type="button" data-act="report-post" data-id="${esc(p.id)}" title="रिपोर्ट करें">${icon("flag", 16)}</button>`
            : ""
        }
      </div>
    </article>
  `;
}

export function sourceBadgeHtml(l, { forAdmin = false } = {}) {
  if (!l) return "";
  if (l.sourceType === "org" || l.isDemo || l.sourceType === "demo") {
    return `<span class="be-chip be-chip--gold">${forAdmin ? "संगठन की ओर से (Admin)" : "संगठन की ओर से"}</span>`;
  }
  if (l.sourceType === "behalf") {
    return `<span class="be-chip be-chip--sky">${forAdmin ? "सदस्य की ओर से (Admin)" : "Admin द्वारा प्रस्तुत"}</span>`;
  }
  if (l.sourceType === "admin") {
    return `<span class="be-chip be-chip--gold">${forAdmin ? "मुख्य Admin" : "आधिकारिक प्रकाशन"}</span>`;
  }
  if (l.sourceType === "user") {
    return `<span class="be-chip be-chip--green">${forAdmin ? "सदस्य द्वारा (Self)" : "सदस्य द्वारा"}</span>`;
  }
  return "";
}

function aspectClass(ratio) {
  if (ratio === "1:1") return "is-ar-1x1";
  if (ratio === "9:16") return "is-ar-9x16";
  return "is-ar-16x9";
}

function videoEmbedBlock(item, playingVideoId) {
  if (!item?.videoUrl) return "";
  const info = inspectVideoUrl(item.videoUrl);
  const isPlaying = playingVideoId === item.id;
  const isLiveType = item.listingType === "live";
  const isLiveNow = isLiveType && item.videoMode !== "recorded";
  const isVertical = item.aspectRatio === "9:16" || Boolean(info.isReel);
  const wrapCls = `be-video-wrap${isVertical ? " is-v-9x16" : ""}${isLiveNow ? " is-live-now" : ""}`;
  const customThumb = isLiveType ? safeUrl(item.image) : "";
  const liveBadge = isLiveType
    ? isLiveNow
      ? `<span class="be-live-pill"><i class="be-live-dot"></i>LIVE</span>`
      : `<span class="be-rec-pill">🎬 RECORDED</span>`
    : "";

  if (!info.valid) {
    const ext = safeUrl(item.videoUrl);
    return ext
      ? `<div class="be-video-bar">
          <span class="be-hint" style="margin:0">${liveBadge} 🔗 बाहरी वीडियो लिंक (Embed उपलब्ध नहीं)</span>
          <a class="be-btn be-btn--primary be-btn--sm" href="${esc(ext)}" target="_blank" rel="noopener noreferrer">↗ लिंक खोलें</a>
        </div>`
      : "";
  }
  if (info.provider === "youtube") {
    const bgStyle = customThumb
      ? `background-image:linear-gradient(rgba(0,0,0,.18),rgba(0,0,0,.42)),url('${esc(customThumb)}')`
      : `background-image:linear-gradient(rgba(0,0,0,.22),rgba(0,0,0,.48)),url('${esc(info.thumbUrl)}'),radial-gradient(circle at 50% 45%,#7F1D1D,#2A080C 70%)`;
    return `
      <div class="${wrapCls}" data-video-provider="youtube" data-video-format="${isVertical ? "9:16" : "16:9"}">
        ${
          isPlaying
            ? `<iframe src="${esc(info.embedUrl)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" title="${esc(item.title || "YouTube Video")}"></iframe>${liveBadge}`
            : `<button type="button" class="be-yt-thumb" style="${bgStyle}" data-act="play-video" data-id="${esc(item.id)}" aria-label="${isLiveNow ? "लाइव वीडियो देखें" : "YouTube वीडियो चलाएँ"}">
                 <span class="be-yt-play">▶</span>
                 ${liveBadge || `<span class="be-video-pill">YouTube</span>`}
                 ${isVertical ? `<span class="be-fmt-pill">9:16</span>` : ""}
               </button>`
        }
      </div>
      <div class="be-video-bar">
        ${
          isPlaying
            ? `<button type="button" class="be-btn be-btn--sm" data-act="stop-video">⏹ प्लेयर बंद करें</button>`
            : `<button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="play-video" data-id="${esc(item.id)}">${isLiveNow ? "🔴 LIVE देखें" : "▶ साइट में चलाएँ"}</button>`
        }
        <a class="be-btn be-btn--sm" href="${esc(info.watchUrl)}" target="_blank" rel="noopener noreferrer">↗ YouTube पर खोलें</a>
      </div>`;
  }
  // Facebook Video & Reel (lazy click-to-play card + responsive plugin iframe + honest fallback notice)
  return `
    <div class="${wrapCls}" data-video-provider="facebook" data-video-format="${isVertical ? "9:16" : "16:9"}" data-video-reel="${info.isReel ? "1" : "0"}">
      ${
        isPlaying
          ? `<iframe src="${esc(info.embedUrl)}" scrolling="no" frameborder="0" allowfullscreen="true" referrerpolicy="no-referrer-when-downgrade" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" title="${esc(item.title || info.label || "Facebook Video")}"></iframe>${liveBadge}`
          : `<button type="button" class="be-fb-thumb" ${customThumb ? `style="background-image:linear-gradient(rgba(15,23,42,.38),rgba(15,23,42,.68)),url('${esc(customThumb)}');background-size:cover;background-position:center"` : ""} data-act="play-video" data-id="${esc(item.id)}" aria-label="${isLiveNow ? "Facebook लाइव देखें" : info.isReel ? "Facebook Reel चलाएँ" : "Facebook वीडियो चलाएँ"}">
               <span class="be-fb-play">▶</span>
               ${liveBadge || `<span class="be-video-pill">${info.isReel ? "FB Reel" : "Facebook"}</span>`}
               ${isVertical ? `<span class="be-fmt-pill">9:16</span>` : ""}
               <b>${esc(isLiveNow ? "Facebook Live" : info.label)}</b>
               <small>${info.embedLikely ? "साइट में चलाने के लिए टच करें" : "Short/Share लिंक — Embed सीमित हो सकता है"}</small>
             </button>`
      }
    </div>
    <div class="be-video-bar">
      ${
        isPlaying
          ? `<button type="button" class="be-btn be-btn--sm" data-act="stop-video">⏹ प्लेयर बंद करें</button>`
          : `<button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="play-video" data-id="${esc(item.id)}">${isLiveNow ? "🔴 LIVE देखें" : "▶ साइट में चलाएँ"}</button>`
      }
      <a class="be-btn be-btn--sm" href="${esc(info.watchUrl)}" target="_blank" rel="noopener noreferrer">↗ Facebook पर खोलें</a>
    </div>
    ${
      isPlaying
        ? `<div class="be-video-fallback-note${info.isShortShare ? " is-warn" : ""}">ℹ️ यदि यह Facebook ${info.isReel ? "Reel" : "वीडियो"} Private, Deleted या Embedding Restricted है, तो प्लेयर खाली या “Unavailable” दिख सकता है — सीधे देखने के लिए ऊपर <b>“↗ Facebook पर खोलें”</b> दबाएँ।</div>`
        : info.isShortShare
          ? `<div class="be-video-fallback-note is-warn">⚠️ यह Short/Share लिंक है (fb.watch / share)। यदि साइट में प्ले न हो तो <b>“↗ Facebook पर खोलें”</b> बटन दबाएँ।</div>`
          : ""
    }`;
}

export function listingFeedCardHtml(l, playingVideoId = "", { isMainOffice = false } = {}) {
  const u = currentUser();
  const isLiveType = l.listingType === "live";
  const isLiveNow = isLiveType && l.videoMode !== "recorded";
  const img = isLiveType ? "" : safeUrl(l.image);
  const liked = u && (l.likes || []).includes(u.id);
  const cmtCount = (l.comments || []).length;
  const videoBlock = videoEmbedBlock(l, playingVideoId);
  const arCls = aspectClass(l.aspectRatio);
  const displayName = isMainOffice ? (getDb().settings?.appName || "मुख्य कार्यालय") : (l.authorDisplayName || "ब्राह्मण एकता");

  return `
    <article class="be-post ${isMainOffice ? "be-main-office-card" : ""} ${isLiveNow ? "be-live-card" : ""} ${l.isDemo ? "be-demo-card" : ""}" data-listing-feed="${esc(l.id)}">
      <div class="be-post__head">
        ${isMainOffice ? avatarHtml({ name: displayName, photo: brandLogoUrl() }) : avatarHtml({ name: displayName })}
        <div class="be-post__meta">
          <b>${esc(displayName)} ${isMainOffice ? `<span class="be-chip be-chip--gold">★ मुख्य कार्यालय</span>` : sourceBadgeHtml(l)} ${isLiveType ? (isLiveNow ? `<span class="be-live-inline-chip"><i class="be-live-dot"></i>LIVE</span>` : `<span class="be-chip be-chip--sky">🎬 रिकॉर्डिंग</span>`) : ""}</b>
          <small>${esc(isMainOffice ? "आधिकारिक मुख्य कार्यालय लिस्टिंग" : (l.authorRole || l.category || "लिस्टिंग"))}${isLiveType ? ` · ${esc(l.aspectRatio || "16:9")}` : ""}${l.location && !isMainOffice ? ` · ${esc(l.location)}` : ""}${l.updatedAt || l.createdAt ? ` · ${new Date(l.updatedAt || l.createdAt).toLocaleDateString("en-IN")}` : ""}</small>
        </div>
      </div>
      <div class="be-post__body">
        ${l.title ? `<h3>${esc(l.title)}</h3>` : ""}
        ${l.description || l.body ? `<p>${esc(l.description || l.body)}</p>` : ""}
        ${img ? `<div class="be-media-ar ${arCls}"><img src="${esc(img)}" alt="${esc(l.title || "फ़ोटो")}" loading="lazy" /></div>` : ""}
        ${videoBlock}
      </div>
      ${
        !isMainOffice
          ? `<div class="be-post__actions">
              <button type="button" class="${liked ? "is-liked" : ""}" data-act="like-listing" data-id="${esc(l.id)}">
                ${icon("heart", 16)} <span>${(l.likes || []).length} लाइक</span>
              </button>
              <button type="button" data-act="open-listing" data-id="${esc(l.id)}">
                ${icon("chat", 16)} <span>${cmtCount} कमेंट</span>
              </button>
              <button type="button" data-act="share-listing" data-id="${esc(l.id)}">
                ${icon("share", 16)} <span>शेयर</span>
              </button>
            </div>`
          : `<div class="be-post__actions">
              <button type="button" data-act="share-app">
                ${icon("share", 16)} <span>वेबसाइट शेयर करें</span>
              </button>
            </div>`
      }
    </article>
  `;
}

export function pollCardHtml(p) {
  const u = currentUser();
  const now = Date.now();
  const notStarted = Boolean(p.startAt && now < p.startAt);
  const expired = p.status !== "active" || (p.endAt && now > p.endAt);
  const userVoteOptId = u && p.voters ? p.voters[u.id] : "";
  const inFlight = isPollVoteInFlight(p.id);
  const opts = p.options || [];
  const chosenOpt = userVoteOptId ? opts.find((o) => o.id === userVoteOptId) : null;
  const totalVotes = opts.reduce((acc, o) => acc + Number(o.votes || 0), 0);
  const showResultsNow = Boolean((p.showResults || expired) && !p.tallyRestricted);
  const showPct = Boolean(showResultsNow && (userVoteOptId || expired || p.showResults));
  const msLeft = Math.max(0, (p.endAt || 0) - now);
  const hrsLeft = Math.floor(msLeft / 3600000);
  const minsLeft = Math.floor((msLeft % 3600000) / 60000);
  const statusChip = notStarted
    ? `<span class="be-chip be-chip--sky">⏳ प्रारंभ: ${new Date(p.startAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>`
    : expired
    ? `<span class="be-chip be-chip--red">मतदान समाप्त</span>`
    : `<span class="be-chip be-chip--saffron">🗳️ सक्रिय · ${hrsLeft}घं ${minsLeft}मि शेष</span>`;

  return `
    <article class="be-card be-poll-card" data-poll="${esc(p.id)}">
      <div class="be-row-between" style="gap:6px;margin-bottom:6px;flex-wrap:wrap">
        ${statusChip}
        <span class="be-hint">${opts.length} विकल्प${showResultsNow ? ` · <b>${totalVotes} कुल मत</b>` : " · परिणाम गोपनीय"}</span>
      </div>
      <h3 class="be-poll-card__title">${esc(p.heading)}</h3>
      ${p.subject ? `<p class="be-hint" style="margin:2px 0 0"><b>पद / विषय:</b> ${esc(p.subject)}</p>` : ""}
      ${p.question ? `<p class="be-poll-card__q">${esc(p.question)}</p>` : ""}
      <div class="be-poll-opts ${opts.length > 6 ? "be-poll-opts--scroll" : ""}">
        ${opts
          .map((o, idx) => {
            const votesNum = Number(o.votes || 0);
            const pct = totalVotes > 0 ? Math.round((votesNum / totalVotes) * 100) : 0;
            const votedThis = userVoteOptId === o.id;
            const canVote = Boolean(u && !userVoteOptId && !expired && !notStarted);
            const initLetter = String(o.name || "उ").replace(/^(पं\.|डॉ\.|श्री|श्रीमती)\s*/i, "").trim().charAt(0) || "उ";
            return `
              <div class="be-poll-opt ${votedThis ? "is-voted" : ""}" data-cand-idx="${idx + 1}" data-opt-id="${esc(o.id)}">
                ${showPct ? `<div class="be-poll-opt__bar" style="width:${pct}%"></div>` : ""}
                <div class="be-poll-opt__inner">
                  <div class="be-poll-opt__photo-wrap">
                    ${
                      safeUrl(o.photo)
                        ? `<img class="be-poll-opt__img" src="${esc(safeUrl(o.photo))}" alt="${esc(o.name)}" loading="lazy" />`
                        : `<div class="be-poll-opt__avatar" aria-hidden="true">${esc(initLetter)}</div>`
                    }
                  </div>
                  <div class="be-poll-opt__info">
                    <div class="be-poll-opt__name">${esc(o.name)} ${votedThis ? `<span class="be-poll-check">✓</span>` : ""}</div>
                    ${showPct ? `<div class="be-poll-opt__meta">${votesNum} मत · <b>${pct}%</b></div>` : ""}
                    <div class="be-poll-opt__actions">
                      ${
                        canVote
                          ? `<button type="button" class="be-btn be-btn--primary be-poll-opt__vote" data-act="vote-poll" data-pid="${esc(p.id)}" data-oid="${esc(o.id)}" ${inFlight ? "disabled" : ""}>${inFlight ? "⏳ सेव हो रहा..." : "🗳️ वोट दें (VOTE)"}</button>`
                          : votedThis
                          ? `<span class="be-chip be-chip--green" style="font-size:11px">✅ आपका वोट दर्ज</span>`
                          : userVoteOptId
                          ? `<span class="be-hint" style="font-size:11px">मतदान पूर्ण</span>`
                          : !u && !expired && !notStarted
                          ? `<span class="be-hint" style="font-size:11px">वोट देने हेतु लॉगिन करें</span>`
                          : ""
                      }
                    </div>
                  </div>
                </div>
              </div>`;
          })
          .join("")}
      </div>
      ${
        userVoteOptId
          ? `<p class="be-poll-done-note">✅ आपका मत सुरक्षित रूप से दर्ज है${chosenOpt ? `: <b>${esc(chosenOpt.name)}</b>` : ""} (One User, One Vote)।${!showResultsNow ? " परिणाम मतदान समाप्त होने या Admin की अनुमति के बाद दिखेंगे।" : ""}</p>`
          : !showResultsNow && !expired
          ? `<p class="be-hint" style="margin:8px 0 0;font-size:11.5px">ℹ️ इस पोल के परिणाम मतदान समाप्त होने या Admin द्वारा चालू करने के बाद दिखेंगे।</p>`
          : ""
      }
    </article>
  `;
}

export function listingCardHtml(l) {
  const img = safeUrl(l.image);
  const ytId = l.videoUrl ? parseYouTubeId(l.videoUrl) : "";
  const arCls = aspectClass(l.aspectRatio);
  return `
    <article class="be-lst-card" data-listing="${esc(l.id)}" data-act="open-listing" data-id="${esc(l.id)}">
      ${
        img
          ? `<div class="be-media-ar ${arCls}" style="border-radius:0"><img class="be-lst-card__img" src="${esc(img)}" alt="${esc(l.title)}" loading="lazy" /></div>`
          : ytId
          ? `<div class="be-lst-card__ph" style="background-image:linear-gradient(rgba(0,0,0,.35),rgba(0,0,0,.45)),url('https://i.ytimg.com/vi/${esc(ytId)}/hqdefault.jpg');background-size:cover;background-position:center;color:#fff"><span class="be-yt-play" style="width:44px;height:44px;font-size:18px">▶</span></div>`
          : `<div class="be-lst-card__ph">${icon("file", 28)}</div>`
      }
      <div class="be-lst-card__body">
        <div class="be-row" style="gap:5px">
          ${sourceBadgeHtml(l)}
          ${l.category && !/DEMO|SAMPLE/i.test(l.category) ? `<span class="be-chip be-chip--gold" style="font-size:10px">${esc(l.category)}</span>` : ""}
        </div>
        <h3>${esc(l.title)}</h3>
        <p class="be-hint">${esc(String(l.description || "").slice(0, 96))}${String(l.description || "").length > 96 ? "..." : ""}</p>
        <small class="be-muted">${esc(l.authorDisplayName || "")}${l.location ? ` · 📍 ${esc(l.location)}` : ""}</small>
      </div>
    </article>
  `;
}

export function listingDetailModalHtml(l) {
  const img = safeUrl(l.image);
  const docUrl = safeUrl(l.docUrl);
  const videoBlock = videoEmbedBlock(l, l.id);
  const arCls = aspectClass(l.aspectRatio);
  const comments = l.comments || [];
  const safeCat = l.category && !/DEMO|SAMPLE/i.test(l.category) ? l.category : "लिस्टिंग विवरण";
  return `
    <div class="be-modal-backdrop" data-act="close-modal">
      <div class="be-modal" role="dialog" aria-modal="true" style="max-width:580px" data-stop-prop>
        <div class="be-modal__head">
          <h3>${esc(safeCat)}</h3>
          <button type="button" class="be-modal__close" data-act="close-modal">×</button>
        </div>
        <div class="be-modal__body">
          <div class="be-row" style="gap:6px">
            ${sourceBadgeHtml(l)}
            ${l.authorDisplayName ? `<span class="be-chip">${esc(l.authorDisplayName)}</span>` : ""}
            ${l.priceOrTag && !/DEMO|SAMPLE/i.test(l.priceOrTag) ? `<span class="be-chip be-chip--green">${esc(l.priceOrTag)}</span>` : ""}
          </div>
          <h3 style="color:#4A0B13">${esc(l.title)}</h3>
          ${img ? `<div class="be-media-ar ${arCls}"><img src="${esc(img)}" alt="${esc(l.title)}" /></div>` : ""}
          ${videoBlock}
          <p style="font-size:14px;white-space:pre-wrap">${esc(l.description || "")}</p>
          ${l.location ? `<p class="be-hint">📍 क्षेत्र: <b>${esc(l.location)}</b></p>` : ""}
          ${docUrl ? `<a class="be-btn be-btn--gold be-btn--sm" href="${esc(docUrl)}" target="_blank" rel="noopener">${icon("file", 16)} ${esc(l.docLabel || "दस्तावेज़ देखें")}</a>` : ""}

          <div style="border-top:1px solid var(--be-border);padding-top:12px;margin-top:6px">
            <h4 style="color:#4A0B13;margin-bottom:8px">${icon("chat", 16)} कमेंट्स (${comments.length})</h4>
            <form class="be-stack-sm" data-form="add-listing-comment" style="margin-bottom:10px">
              <input type="hidden" name="listingId" value="${esc(l.id)}" />
              <textarea name="text" placeholder="अपनी टिप्पणी लिखें..." required style="min-height:58px;border:1px solid var(--be-border-strong);border-radius:10px;padding:8px 10px"></textarea>
              <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">कमेंट भेजें</button>
            </form>
            <div class="be-stack-sm">
              ${
                comments.length
                  ? comments.map((c) => {
                      const canDel = Boolean(currentUser() && (canAccessAdmin(currentUser()) || c.userId === currentUser().id));
                      return `<div class="be-comment"><div class="be-comment__head"><b>${esc(c.name)}</b><span>${new Date(c.createdAt).toLocaleString("en-IN")}${canDel ? ` · <button type="button" data-act="del-listing-cmt" data-lid="${esc(l.id)}" data-cid="${esc(c.id)}" style="border:0;background:none;color:#C82333;font-weight:700;cursor:pointer;padding:0 2px" title="कमेंट हटाएँ">🗑</button>` : ""}</span></div><p style="font-size:13px">${esc(c.text)}</p></div>`;
                    }).join("")
                  : `<p class="be-hint">अभी कोई कमेंट नहीं है।</p>`
              }
            </div>
          </div>
        </div>
        <div class="be-modal__foot">
          <button type="button" class="be-btn be-btn--sm ${currentUser() && (l.likes || []).includes(currentUser().id) ? "be-btn--primary" : ""}" data-act="like-listing" data-id="${esc(l.id)}">${icon("heart", 14)} ${(l.likes || []).length} लाइक</button>
          <button type="button" class="be-btn be-btn--sm" data-act="share-listing" data-id="${esc(l.id)}">${icon("share", 14)} शेयर</button>
          <button type="button" class="be-btn be-btn--maroon be-btn--sm" data-act="close-modal">बंद करें</button>
        </div>
      </div>
    </div>
  `;
}

export function galleryModalHtml(g) {
  return `
    <div class="be-modal-backdrop" data-act="close-modal">
      <div class="be-modal" role="dialog" aria-modal="true" data-stop-prop>
        <div class="be-modal__head">
          <h3>${esc(g.album || "गैलरी")}</h3>
          <button type="button" class="be-modal__close" data-act="close-modal">×</button>
        </div>
        <div class="be-modal__body">
          ${safeUrl(g.image) ? `<img src="${esc(safeUrl(g.image))}" alt="${esc(g.title)}" style="border-radius:12px;width:100%" />` : ""}
          <h3 style="color:#4A0B13">${esc(g.title)}</h3>
          ${g.caption ? `<p class="be-hint">${esc(g.caption)}</p>` : ""}
        </div>
        <div class="be-modal__foot">
          <button type="button" class="be-btn be-btn--maroon" data-act="close-modal">बंद करें</button>
        </div>
      </div>
    </div>
  `;
}

export function adminUserViewModalHtml(u) {
  return `
    <div class="be-modal-backdrop" data-act="close-modal">
      <div class="be-modal" role="dialog" aria-modal="true" data-stop-prop>
        <div class="be-modal__head">
          <h3>👤 सदस्य विवरण</h3>
          <button type="button" class="be-modal__close" data-act="close-modal">×</button>
        </div>
        <div class="be-modal__body">
          <div class="be-row" style="gap:12px">
            ${avatarHtml(u, true)}
            <div>
              <h3 style="color:#4A0B13">${esc(u.name)}</h3>
              <p class="be-hint">+91 ${esc(u.mobile)}${u.email ? ` · ${esc(u.email)}` : ""}</p>
            </div>
          </div>
          <div class="be-table-wrap">
            <table class="be-table">
              <tr><th>सदस्यता संख्या</th><td>${esc(u.memberNo || "—")} (${esc(u.memberStatus)})</td></tr>
              <tr><th>रोल / Admin</th><td>${esc(u.role)} ${u.adminRole ? `· <b>${esc(u.adminRole)}</b>` : ""}</td></tr>
              <tr><th>खाता स्थिति</th><td>${esc(u.status)}</td></tr>
              <tr><th>गोत्र / रक्त समूह</th><td>${esc(u.gotra || "—")} / ${esc(u.bloodGroup || "—")}</td></tr>
              <tr><th>पता</th><td>${esc(formatLocation(u.location))}</td></tr>
              <tr><th>परिचय</th><td>${esc(u.bio || "—")}</td></tr>
              <tr><th>पंजीकरण तिथि</th><td>${u.createdAt ? new Date(u.createdAt).toLocaleString("en-IN") : "—"}</td></tr>
            </table>
          </div>
        </div>
        <div class="be-modal__foot">
          <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="adm-edit-user" data-id="${esc(u.id)}">✏️ संपादित करें</button>
          <button type="button" class="be-btn be-btn--maroon be-btn--sm" data-act="close-modal">बंद करें</button>
        </div>
      </div>
    </div>
  `;
}

export function adminUserEditModalHtml(u, actor) {
  const isSuper = actor?.adminRole === "super";
  const targetIsSuper = u.adminRole === "super";
  const db = getDb();
  const desigs = (db.designations || []).filter((d) => d.active !== false);
  const off = (db.leaderApps || []).find((a) => a.userId === u.id && a.status === "approved");
  const letter = (db.appointmentLetters || []).find((l) => l.userId === u.id);
  const curPhoto = safeUrl(u.photo || "");

  return `
    <div class="be-modal-backdrop" data-act="close-modal">
      <div class="be-modal" role="dialog" aria-modal="true" style="max-width:620px" data-stop-prop>
        <div class="be-modal__head">
          <h3>🪪 सदस्य प्रबंधन — ${esc(u.name || "Member")}</h3>
          <button type="button" class="be-modal__close" data-act="close-modal">×</button>
        </div>
        <form class="be-modal__form" data-form="adm-save-full-member">
          <div class="be-modal__body be-stack-sm">
            <input type="hidden" name="userId" value="${esc(u.id)}" />

            <div class="be-card" style="background:#FFF8EB;border-color:rgba(212,175,55,.65);padding:10px 12px">
              <div class="be-row-between" style="gap:10px;flex-wrap:wrap">
                <div class="be-row" style="gap:10px">
                  ${curPhoto ? `<img src="${esc(curPhoto)}" alt="" style="width:52px;height:52px;border-radius:50%;object-fit:cover;border:2px solid #D4AF37" />` : avatarHtml(u)}
                  <div>
                    <b style="font-size:13px;color:#4A0B13">ID Card: ${esc(u.memberNo || "अभी जारी नहीं")}</b><br/>
                    <small class="be-hint">${u.memberNo ? "राज्य बदलने पर भी पुराना ID सुरक्षित रहता है।" : "Membership Approved करने पर राज्य-कोड ID स्वतः बनेगा।"}</small>
                  </div>
                </div>
                ${u.memberNo ? `<button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="nav" data-screen="verify" data-code="${esc(u.memberNo)}">QR सत्यापन</button>` : ""}
              </div>
              <div class="be-field" style="margin-top:8px">
                <label>Profile Photo Upload / Change</label>
                <input name="photoFile" type="file" accept="image/jpeg,image/png,image/webp" data-preview-target="adm-mem-photo-prev" />
                <div id="adm-mem-photo-prev" class="be-img-prev-slot"></div>
                ${curPhoto ? `<label style="display:flex;align-items:center;gap:6px;font-size:12px;margin-top:4px"><input type="checkbox" name="removePhoto" value="1" /> वर्तमान फ़ोटो हटाएँ</label>` : ""}
              </div>
            </div>

            <div class="be-grid-2">
              <div class="be-field"><label>पूरा नाम *</label><input name="name" value="${esc(u.name || "")}" required /></div>
              <div class="be-field"><label>मोबाइल नंबर (10 अंक) *</label><input name="mobile" type="tel" inputmode="numeric" maxlength="10" value="${esc(u.mobile || "")}" required /></div>
              <div class="be-field"><label>गोत्र</label><input name="gotra" value="${esc(u.gotra || "")}" /></div>
              <div class="be-field"><label>रक्त समूह</label>
                <select name="bloodGroup">
                  <option value="">— चुनें —</option>
                  ${["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((g) => `<option value="${g}" ${u.bloodGroup === g ? "selected" : ""}>${g}</option>`).join("")}
                </select>
              </div>
              <div class="be-field"><label>Membership Status</label>
                <select name="memberStatus">
                  <option value="approved" ${u.memberStatus === "approved" ? "selected" : ""}>✅ Approved (Active ID Card)</option>
                  <option value="pending" ${u.memberStatus === "pending" ? "selected" : ""}>⏳ Pending</option>
                  <option value="rejected" ${u.memberStatus === "rejected" ? "selected" : ""}>⛔ Rejected</option>
                  <option value="none" ${!u.memberStatus || u.memberStatus === "none" ? "selected" : ""}>None</option>
                </select>
              </div>
              <div class="be-field"><label>खाता स्थिति</label>
                <select name="status" ${targetIsSuper ? "disabled" : ""}>
                  <option value="active" ${u.status === "active" ? "selected" : ""}>Active (सक्रिय)</option>
                  <option value="inactive" ${u.status === "inactive" ? "selected" : ""}>Inactive (निष्क्रिय)</option>
                  <option value="suspended" ${u.status === "suspended" ? "selected" : ""}>Blocked / Suspended</option>
                </select>
              </div>
              <div class="be-field"><label>रोल</label>
                <select name="role" ${targetIsSuper ? "disabled" : ""}>
                  <option value="public" ${u.role === "public" ? "selected" : ""}>public</option>
                  <option value="member" ${u.role === "member" ? "selected" : ""}>member</option>
                  <option value="officer" ${u.role === "officer" ? "selected" : ""}>officer</option>
                  <option value="admin" ${u.role === "admin" ? "selected" : ""}>admin</option>
                </select>
              </div>
              ${
                isSuper && !targetIsSuper
                  ? `<div class="be-field"><label>Admin Role</label>
                      <select name="adminRole">
                        <option value="" ${!u.adminRole ? "selected" : ""}>No Admin Access</option>
                        <option value="sub" ${u.adminRole === "sub" ? "selected" : ""}>Sub Admin</option>
                        <option value="content" ${u.adminRole === "content" ? "selected" : ""}>Content Manager</option>
                        <option value="moderation" ${u.adminRole === "moderation" ? "selected" : ""}>Moderation Manager</option>
                        <option value="approval" ${u.adminRole === "approval" ? "selected" : ""}>Approval Manager</option>
                      </select>
                    </div>`
                  : ""
              }
            </div>

            <div class="be-card" style="background:#F8FAFC;border-color:rgba(15,118,110,.3);padding:10px 12px">
              <div class="be-row-between" style="margin-bottom:6px;flex-wrap:wrap;gap:6px">
                <b style="font-size:13px;color:#0F766E">🏅 पदाधिकारी पद व नियुक्ति पत्र</b>
                <button type="button" class="be-btn be-btn--sm be-btn--gold" data-act="adm-mm-letter" data-id="${esc(u.id)}">📜 ${letter ? "Letter Edit / PDF" : "Letter जारी करें"}</button>
              </div>
              <div class="be-grid-2">
                <div class="be-field">
                  <label>पदाधिकारी पद (Designation)</label>
                  <input name="officerDesignation" list="be-mm-desigs" value="${esc(off?.designation || "")}" placeholder="खाली = पद नहीं / या नया पद लिखें" />
                  <datalist id="be-mm-desigs">
                    ${desigs.map((d) => `<option value="${esc(d.name || d.title || d)}"></option>`).join("")}
                  </datalist>
                </div>
                <div class="be-field">
                  <label>संगठनात्मक स्तर (Level)</label>
                  <select name="officerLevel">
                    ${["National", "State", "Division", "District", "Tehsil/Block", "City/Local"].map((lv) => `<option value="${lv}" ${(off?.level || "District") === lv ? "selected" : ""}>${lv}</option>`).join("")}
                  </select>
                </div>
              </div>
              <div class="be-field" style="margin-top:6px">
                <label>आवंटित कार्यक्षेत्र</label>
                <input name="officerArea" value="${esc(off?.area || "")}" placeholder="खाली रखने पर सदस्य का पता उपयोग होगा" />
              </div>
              <div class="be-row" style="margin-top:8px;gap:12px;flex-wrap:wrap">
                <label style="display:flex;align-items:center;gap:6px;font-size:12px"><input type="checkbox" name="issueLetter" value="1" /> नियुक्ति पत्र स्वतः जारी / अपडेट करें</label>
                ${off ? `<label style="display:flex;align-items:center;gap:6px;font-size:12px;color:#991B1B"><input type="checkbox" name="removeOfficer" value="1" /> पदाधिकारी पद हटाएँ</label>` : ""}
              </div>
            </div>

            <div class="be-field"><label>संक्षिप्त परिचय</label><textarea name="bio" style="min-height:60px">${esc(u.bio || "")}</textarea></div>
            <b style="font-size:13px;color:#6B141E">📍 पता (All India)</b>
            ${locationPickerHtml({ prefix: "auloc", value: u.location || {}, required: false })}
          </div>
          <div class="be-modal__foot">
            <button type="button" class="be-btn be-btn--sm" data-act="close-modal">रद्द करें</button>
            <button type="submit" class="be-btn be-btn--green be-btn--sm">💾 UPDATE / SAVE</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

export function installGuideModalHtml({ canPrompt, isIos, isInstalled, isAdmin = false }) {
  const logo = brandLogoUrl();
  const titleTxt = isAdmin ? "📲 ब्राह्मण एकता Admin App इंस्टॉल करें" : "📲 ब्राह्मण एकता ऐप इंस्टॉल करें";
  const subTxt = isAdmin
    ? "ब्राह्मण एकता Admin नियंत्रण केंद्र (/#admin)"
    : "ब्राह्मण एकता — असली वेब ऐप (PWA)";
  return `
    <div class="be-modal-backdrop" data-act="close-modal">
      <div class="be-modal" role="dialog" aria-modal="true" aria-label="${esc(titleTxt)}" data-stop-prop>
        <div class="be-modal__head">
          <h3>${titleTxt}</h3>
          <button type="button" class="be-modal__close" data-act="close-modal" aria-label="बंद करें">×</button>
        </div>
        <div class="be-modal__body">
          <div class="be-row" style="justify-content:center;text-align:center;flex-direction:column">
            <img src="${esc(logo)}" width="76" height="76" alt="ब्राह्मण एकता" style="border-radius:50%;border:3px solid #D4AF37;object-fit:cover" />
            <b style="color:#4A0B13;font-size:17px">${esc(subTxt)}</b>
            <p class="be-hint">${isAdmin ? "एक बार इंस्टॉल करने पर Admin Panel सीधे आपके मोबाइल/कंप्यूटर की होम स्क्रीन से ऐप की तरह खुलेगा।" : "एक बार इंस्टॉल करने पर यह सीधे आपके मोबाइल की होम स्क्रीन पर ऐप की तरह खुलता है — बिना Play Store के, बिल्कुल निःशुल्क!"}</p>
          </div>

          ${
            isInstalled
              ? `<div class="be-alert be-alert--green"><b>✅ यह ऐप पहले से इंस्टॉल है!</b><span>आप इसे अपनी होम स्क्रीन से स्टैंडअलोन ऐप की तरह इस्तेमाल कर सकते हैं।</span></div>`
              : canPrompt
              ? `<button type="button" class="be-btn be-btn--primary be-btn--full" data-act="pwa-prompt-now">${icon("download", 18)} अभी 1-क्लिक में इंस्टॉल करें</button>`
              : isIos
              ? `<div class="be-alert be-alert--info">
                  <b>iPhone / iPad (Safari) में इंस्टॉल करने के 3 आसान चरण:</b>
                  <ol style="margin-top:6px;display:grid;gap:4px">
                    <li>नीचे Safari टूलबार में <b>Share (↑)</b> बटन दबाएँ।</li>
                    <li>थोड़ा नीचे स्क्रॉल कर <b>“Add to Home Screen”</b> चुनें।</li>
                    <li>ऊपर दाएँ <b>“Add”</b> दबाएँ — ऐप तैयार!</li>
                  </ol>
                </div>`
              : `<div class="be-alert be-alert--info">
                  <b>Android Chrome / Desktop Browser में इंस्टॉल करने के तरीके:</b>
                  <ol style="margin-top:6px;display:grid;gap:4px">
                    <li><b>Android Chrome:</b> ऊपर दाएँ <b>⋮ (मेनू)</b> दबाएँ → <b>“Add to Home screen” / “Install app”</b> चुनें।</li>
                    <li><b>Desktop Chrome / Edge:</b> Address bar के दाएँ कोने में <b>Install (⊕)</b> आइकन दबाएँ।</li>
                  </ol>
                </div>`
          }
        </div>
        <div class="be-modal__foot">
          <button type="button" class="be-btn" data-act="close-modal">बंद करें</button>
        </div>
      </div>
    </div>
  `;
}

export function bannerModalHtml(b) {
  const link = safeUrl(b.linkUrl);
  return `
    <div class="be-modal-backdrop" data-act="close-modal">
      <div class="be-modal" role="dialog" aria-modal="true" data-stop-prop>
        <div class="be-modal__head">
          <h3>${esc(b.tag || "ब्राह्मण एकता")}</h3>
          <button type="button" class="be-modal__close" data-act="close-modal">×</button>
        </div>
        <div class="be-modal__body">
          ${safeUrl(b.image) ? `<img src="${esc(safeUrl(b.image))}" alt="${esc(b.title)}" style="border-radius:12px;width:100%" />` : ""}
          <h3 style="color:#4A0B13">${esc(b.title)}</h3>
          ${b.sub ? `<p class="be-hint">${esc(b.sub)}</p>` : ""}
          ${b.detail && b.detail !== b.sub ? `<p style="font-size:14px">${esc(b.detail)}</p>` : ""}
          ${link ? `<a class="be-btn be-btn--primary be-btn--sm" href="${esc(link)}" target="_blank" rel="noopener">🔗 संबंधित लिंक खोलें</a>` : ""}
        </div>
        <div class="be-modal__foot">
          <button type="button" class="be-btn be-btn--green" data-act="share-app">${icon("share", 16)} शेयर करें</button>
          <button type="button" class="be-btn be-btn--maroon" data-act="close-modal">बंद करें</button>
        </div>
      </div>
    </div>
  `;
}
