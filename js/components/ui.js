/* ============================================================================
   BRAHMIN EKTA v4.1.0 — Shared UI Components
   Clean User Header (ZERO technical strip, ZERO Admin links for normal users)
   Separate Dark Maroon+Gold Admin Header · Universal Smart Back Bar · Footer
   Dynamic Logo · Clickable Banners · Listing / Gallery / User Admin Modals
   ============================================================================ */

import { esc, safeUrl } from "../utils/crypto.js";
import { icon } from "./icons.js";
import { INDIA_STATES, getDistrictsForState, getBlocksForDistrict, formatLocation } from "../data/india-locations.js";
import { parseYouTubeId, parseFacebookVideoUrl, youtubeEmbedUrl, facebookEmbedUrl } from "../utils/media.js";
import {
  getDb,
  currentUser,
  canCreatePost,
  canAccessAdmin,
  unreadNotifCount,
  getCloudStatus,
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
            <small>A-to-Z प्रशासनिक नियंत्रण केंद्र (/#admin)</small>
          </span>
        </button>
        <div class="be-admin-hdr__actions">
          ${installButtonHtml(isInstalled)}
          ${
            isAdm
              ? `
            <span class="be-admin-hdr__badge">${esc((u.adminRole || "admin").toUpperCase())}</span>
            <button type="button" class="be-admin-hdr__btn" data-act="go-users-site">${icon("home", 15)} <span>User Website</span></button>
            <button type="button" class="be-admin-hdr__btn is-danger" data-act="logout">${icon("logout", 15)} <span>लॉगआउट</span></button>
          `
              : `
            <span class="be-admin-hdr__badge">RESTRICTED</span>
            <button type="button" class="be-admin-hdr__btn" data-act="go-users-site">${icon("back", 15)} <span>Users Website</span></button>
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
    ["gallery", "गैलरी", "sparkles"],
    ["idcard", "ID कार्ड", "id"],
    ...(canCreatePost(u) ? [["create", "पोस्ट", "plus"]] : []),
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
          ${installButtonHtml(isInstalled)}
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
    ["idcard", "ID CARD", "id"],
  ];
  return `
    <nav class="be-bnav" aria-label="मोबाइल नेविगेशन" style="--ntabs:${tabs.length}">
      ${tabs
        .map(
          ([id, lbl, ic]) => `
        <button type="button" data-act="nav" data-screen="${id}" ${screen === id ? 'aria-current="page"' : ""}>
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
            <small>${esc(s.tagline || "संगठन अनेक – मंच एक – संकल्प एक!")}</small>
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

export function postCardHtml(p, detail = false, playingVideoId = "") {
  const u = currentUser();
  const liked = u && (p.likes || []).includes(u.id);
  const ytId = p.videoUrl ? parseYouTubeId(p.videoUrl) : "";
  const fbUrl = p.videoUrl && !ytId ? parseFacebookVideoUrl(p.videoUrl) : "";
  const visibleComments = (p.comments || []).filter((c) => !c.hidden);

  let videoBlock = "";
  if (ytId) {
    if (playingVideoId === p.id) {
      videoBlock = `<div class="be-video-wrap"><iframe src="${youtubeEmbedUrl(ytId)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen title="${esc(p.title)}"></iframe></div>`;
    } else {
      videoBlock = `
        <div class="be-video-wrap">
          <button type="button" class="be-yt-thumb" style="background-image:linear-gradient(rgba(0,0,0,.25),rgba(0,0,0,.35)),url('https://i.ytimg.com/vi/${esc(ytId)}/hqdefault.jpg')" data-act="play-video" data-id="${esc(p.id)}" aria-label="वीडियो चलाएँ">
            <span class="be-yt-play">▶</span>
          </button>
        </div>
        <p class="be-hint">YouTube Embed — <a href="https://www.youtube.com/watch?v=${esc(ytId)}" target="_blank" rel="noopener">YouTube पर खोलें</a></p>`;
    }
  } else if (fbUrl) {
    videoBlock = `
      <div class="be-video-wrap">
        <iframe src="${facebookEmbedUrl(fbUrl)}" allowfullscreen allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" title="${esc(p.title)}"></iframe>
      </div>
      <p class="be-hint">Facebook Embed — <a href="${esc(fbUrl)}" target="_blank" rel="noopener">Facebook पर देखें</a></p>`;
  }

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
        <button type="button" class="${liked ? "is-liked" : ""}" data-act="like-post" data-id="${esc(p.id)}">
          ${icon("heart", 18, liked)} <span>${(p.likes || []).length}</span>
        </button>
        <button type="button" data-act="open-post" data-id="${esc(p.id)}">
          ${icon("chat", 18)} <span>${visibleComments.length} कमेंट</span>
        </button>
        <button type="button" data-act="share-post" data-id="${esc(p.id)}">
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
  const ytId = item.videoUrl ? parseYouTubeId(item.videoUrl) : "";
  const fbUrl = item.videoUrl && !ytId ? parseFacebookVideoUrl(item.videoUrl) : "";
  if (ytId) {
    if (playingVideoId === item.id) {
      return `<div class="be-video-wrap"><iframe src="${youtubeEmbedUrl(ytId)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen title="${esc(item.title)}"></iframe></div>`;
    }
    return `
      <div class="be-video-wrap">
        <button type="button" class="be-yt-thumb" style="background-image:linear-gradient(rgba(0,0,0,.22),rgba(0,0,0,.38)),url('https://i.ytimg.com/vi/${esc(ytId)}/hqdefault.jpg')" data-act="play-video" data-id="${esc(item.id)}" aria-label="वीडियो चलाएँ">
          <span class="be-yt-play">▶</span>
        </button>
      </div>
      <p class="be-hint">वेबसाइट के अंदर YouTube वीडियो प्ले करने के लिए ▶ दबाएँ</p>`;
  }
  if (fbUrl) {
    return `
      <div class="be-video-wrap">
        <iframe src="${facebookEmbedUrl(fbUrl)}" allowfullscreen allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" title="${esc(item.title)}"></iframe>
      </div>
      <p class="be-hint">Facebook Embedded Video</p>`;
  }
  return "";
}

export function listingFeedCardHtml(l, playingVideoId = "", { isMainOffice = false } = {}) {
  const u = currentUser();
  const img = safeUrl(l.image);
  const liked = u && (l.likes || []).includes(u.id);
  const cmtCount = (l.comments || []).length;
  const videoBlock = videoEmbedBlock(l, playingVideoId);
  const arCls = aspectClass(l.aspectRatio);
  const displayName = isMainOffice ? (getDb().settings?.appName || "मुख्य कार्यालय") : (l.authorDisplayName || "ब्राह्मण एकता");

  return `
    <article class="be-post ${isMainOffice ? "be-main-office-card" : ""} ${l.isDemo ? "be-demo-card" : ""}" data-listing-feed="${esc(l.id)}">
      <div class="be-post__head">
        ${avatarHtml({ name: displayName })}
        <div class="be-post__meta">
          <b>${esc(displayName)} ${isMainOffice ? `<span class="be-chip be-chip--gold">★ मुख्य कार्यालय</span>` : sourceBadgeHtml(l)}</b>
          <small>${esc(isMainOffice ? "आधिकारिक मुख्य कार्यालय लिस्टिंग" : (l.authorRole || l.category || "लिस्टिंग"))}${l.location && !isMainOffice ? ` · ${esc(l.location)}` : ""}${l.updatedAt || l.createdAt ? ` · ${new Date(l.updatedAt || l.createdAt).toLocaleDateString("en-IN")}` : ""}</small>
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
  const totalVotes = (p.options || []).reduce((acc, o) => acc + Number(o.votes || 0), 0);
  const showPct = Boolean(p.showResults && (userVoteOptId || expired));
  const msLeft = Math.max(0, (p.endAt || 0) - now);
  const hrsLeft = Math.floor(msLeft / 3600000);
  const minsLeft = Math.floor((msLeft % 3600000) / 60000);
  const statusChip = notStarted
    ? `<span class="be-chip be-chip--sky">⏳ प्रारंभ: ${new Date(p.startAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>`
    : expired
    ? `<span class="be-chip be-chip--red">मतदान समाप्त</span>`
    : `<span class="be-chip be-chip--saffron">🗳️ सक्रिय · ${hrsLeft}घं ${minsLeft}मि शेष</span>`;
  const opts = p.options || [];

  return `
    <article class="be-card be-poll-card" data-poll="${esc(p.id)}">
      <div class="be-row-between" style="gap:6px;margin-bottom:5px">
        ${statusChip}
        <span class="be-hint">${opts.length} उम्मीदवार · ${totalVotes} मत</span>
      </div>
      <h3 style="color:#4A0B13;font-size:14.5px;margin:0 0 2px">${esc(p.heading)}</h3>
      ${p.subject ? `<p class="be-hint" style="margin:0"><b>पद / विषय:</b> ${esc(p.subject)}</p>` : ""}
      ${p.question ? `<p style="font-size:12.5px;margin:5px 0 8px;font-weight:600">${esc(p.question)}</p>` : ""}
      <div class="be-poll-opts ${opts.length > 6 ? "be-poll-opts--scroll" : ""}">
        ${opts
          .map((o) => {
            const pct = totalVotes > 0 ? Math.round(((o.votes || 0) / totalVotes) * 100) : 0;
            const votedThis = userVoteOptId === o.id;
            const canVote = Boolean(u && !userVoteOptId && !expired && !notStarted);
            return `
              <div class="be-poll-opt ${votedThis ? "is-voted" : ""}">
                ${showPct ? `<div class="be-poll-opt__bar" style="width:${pct}%"></div>` : ""}
                <div class="be-poll-opt__inner">
                  <div class="be-row" style="gap:8px;flex:1;min-width:0;flex-wrap:nowrap">
                    ${safeUrl(o.photo) ? `<img class="be-poll-opt__img" src="${esc(safeUrl(o.photo))}" alt="${esc(o.name)}" />` : avatarHtml({ name: o.name })}
                    <div style="min-width:0;flex:1">
                      <b style="font-size:12.5px;overflow-wrap:anywhere">${esc(o.name)} ${votedThis ? "✓" : ""}</b>
                      ${showPct ? `<small class="be-muted" style="display:block;font-size:10.5px">${o.votes || 0} मत (${pct}%)</small>` : ""}
                    </div>
                  </div>
                  ${
                    canVote
                      ? `<button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="vote-poll" data-pid="${esc(p.id)}" data-oid="${esc(o.id)}">वोट दें</button>`
                      : votedThis
                      ? `<span class="be-chip be-chip--green" style="font-size:10px">आपका वोट</span>`
                      : ""
                  }
                </div>
              </div>`;
          })
          .join("")}
      </div>
      ${userVoteOptId && !p.showResults ? `<p class="be-hint" style="margin-top:6px">✅ आपका वोट दर्ज हो गया। परिणाम Admin की अनुमति के बाद दिखेंगे।</p>` : ""}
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
                  ? comments.map((c) => `<div class="be-comment"><div class="be-comment__head"><b>${esc(c.name)}</b><span>${new Date(c.createdAt).toLocaleString("en-IN")}</span></div><p style="font-size:13px">${esc(c.text)}</p></div>`).join("")
                  : `<p class="be-hint">अभी कोई कमेंट नहीं है।</p>`
              }
            </div>
          </div>
        </div>
        <div class="be-modal__foot">
          <button type="button" class="be-btn be-btn--sm" data-act="like-listing" data-id="${esc(l.id)}">${icon("heart", 14)} ${(l.likes || []).length} लाइक</button>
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
  return `
    <div class="be-modal-backdrop" data-act="close-modal">
      <div class="be-modal" role="dialog" aria-modal="true" style="max-width:580px" data-stop-prop>
        <div class="be-modal__head">
          <h3>✏️ उपयोगकर्ता संपादित करें</h3>
          <button type="button" class="be-modal__close" data-act="close-modal">×</button>
        </div>
        <form data-form="adm-save-user">
          <div class="be-modal__body">
            <input type="hidden" name="userId" value="${esc(u.id)}" />
            <div class="be-grid-2">
              <div class="be-field"><label>पूरा नाम *</label><input name="name" value="${esc(u.name || "")}" required /></div>
              <div class="be-field"><label>गोत्र</label><input name="gotra" value="${esc(u.gotra || "")}" /></div>
              <div class="be-field"><label>रक्त समूह</label>
                <select name="bloodGroup">
                  <option value="">— चुनें —</option>
                  ${["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((g) => `<option value="${g}" ${u.bloodGroup === g ? "selected" : ""}>${g}</option>`).join("")}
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
            <div class="be-field"><label>संक्षिप्त परिचय</label><textarea name="bio" style="min-height:68px">${esc(u.bio || "")}</textarea></div>
            <b style="font-size:13px;color:#6B141E">📍 पता (All India)</b>
            ${locationPickerHtml({ prefix: "auloc", value: u.location || {}, required: false })}
          </div>
          <div class="be-modal__foot">
            <button type="button" class="be-btn be-btn--sm" data-act="close-modal">रद्द करें</button>
            <button type="submit" class="be-btn be-btn--green be-btn--sm">सेव करें</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

export function installGuideModalHtml({ canPrompt, isIos, isInstalled }) {
  const logo = brandLogoUrl();
  return `
    <div class="be-modal-backdrop" data-act="close-modal">
      <div class="be-modal" role="dialog" aria-modal="true" aria-label="ब्राह्मण एकता ऐप इंस्टॉल करें" data-stop-prop>
        <div class="be-modal__head">
          <h3>📲 ब्राह्मण एकता ऐप इंस्टॉल करें</h3>
          <button type="button" class="be-modal__close" data-act="close-modal" aria-label="बंद करें">×</button>
        </div>
        <div class="be-modal__body">
          <div class="be-row" style="justify-content:center;text-align:center;flex-direction:column">
            <img src="${esc(logo)}" width="76" height="76" alt="ब्राह्मण एकता" style="border-radius:50%;border:3px solid #D4AF37;object-fit:cover" />
            <b style="color:#4A0B13;font-size:17px">ब्राह्मण एकता — असली वेब ऐप (PWA)</b>
            <p class="be-hint">एक बार इंस्टॉल करने पर यह सीधे आपके मोबाइल की होम स्क्रीन पर ऐप की तरह खुलता है — बिना Play Store के, बिल्कुल निःशुल्क!</p>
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
