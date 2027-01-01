/* ============================================================================
   BRAHMIN EKTA v4.1.0 — Dynamic User Home, Listings, Gallery, Member Directory,
   Notifications, Post Detail, Create Post & My Posts
   Every section on Home is driven directly by Admin Panel (ON/OFF + Order)!
   Every inner page has a uniform Back Button; Home has NO Back Button.
   ============================================================================ */

import { esc, safeUrl } from "../utils/crypto.js";
import { icon } from "../components/icons.js";
import {
  carouselHtml,
  postCardHtml,
  listingCardHtml,
  listingFeedCardHtml,
  pollCardHtml,
  backBar,
  avatarHtml,
  videoPreviewMarkup,
} from "../components/ui.js";
import { inspectVideoUrl } from "../utils/media.js";
import { INDIA_STATES, formatLocation } from "../data/india-locations.js";
import {
  getDb,
  currentUser,
  isMember,
  canCreatePost,
  isNotifForUser,
  approvedLeaderApp,
} from "../services/store.js";

function isOfficialOrOfficerListing(l, db) {
  if (!l) return false;
  if (l.sourceType !== "user") return true;
  return Boolean(l.authorId && (db.leaderApps || []).some((a) => a.status === "approved" && a.userId === l.authorId));
}

function sortTieredListings(list, db) {
  return [...list].sort((a, b) => {
    const la = a.listingType === "live" && a.videoMode === "live" ? 0 : 1;
    const lb = b.listingType === "live" && b.videoMode === "live" ? 0 : 1;
    if (la !== lb) return la - lb;
    const ta = isOfficialOrOfficerListing(a, db) ? 0 : 1;
    const tb = isOfficialOrOfficerListing(b, db) ? 0 : 1;
    if (ta !== tb) return ta - tb;
    const oa = typeof a.order === "number" ? a.order : 9999;
    const ob = typeof b.order === "number" ? b.order : 9999;
    if (oa !== ob) return oa - ob;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

export function renderHome({ slideIdx = 0, playingVideoId = "" } = {}) {
  const db = getDb();
  const u = currentUser();
  const mem = isMember(u);
  const la = approvedLeaderApp(u);

  const memberCount = db.users.filter((x) => x.isMember && x.memberStatus === "approved").length;
  const officerCount = db.leaderApps.filter((a) => a.status === "approved").length;
  const publishedListings = sortTieredListings(
    (db.listings || []).filter((l) => l.published && l.status === "approved" && l.active !== false),
    db
  );
  const stateCount = new Set(db.users.map((x) => x.location?.state).filter(Boolean)).size;

  const sideBanners = (db.banners || [])
    .filter((b) => b.placement === "side" && b.active)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  const publishedPosts = db.posts
    .filter((p) => p.status === "published")
    .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (a.order ?? 999) - (b.order ?? 999) || b.createdAt - a.createdAt);

  const activeAnnouncements = (db.announcements || [])
    .filter((a) => a.active)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  const activePolls = (db.polls || []).filter((p) => p.published);

  const activeCommittees = (db.committees || [])
    .filter((c) => c.active)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  const activeGallery = (db.gallery || [])
    .filter((g) => g.active)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .slice(0, 6);

  const menuTiles = (db.menuItems || [])
    .filter((m) => m.enabled)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  const mo = db.mainOffice;

  const sectionRenderers = {
    carousel: () => `
      <div class="${sideBanners.length ? "be-hero-with-side" : ""}" data-home-sec="carousel">
        <div>${carouselHtml(db.banners, slideIdx)}</div>
        ${
          sideBanners.length
            ? `<div class="be-side-banners">
                ${sideBanners
                  .slice(0, 2)
                  .map(
                    (sb) => `<button type="button" class="be-side-banner" data-act="open-banner" data-id="${esc(sb.id)}" style="background-image:linear-gradient(180deg,rgba(45,8,12,.15),rgba(45,8,12,.78)),url('${esc(safeUrl(sb.image) || "./assets/banner-unity.jpg")}')">
                      ${sb.tag ? `<span class="be-chip be-chip--gold" style="font-size:10px">${esc(sb.tag)}</span>` : ""}
                      <b>${esc(sb.title)}</b>
                    </button>`
                  )
                  .join("")}
              </div>`
            : ""
        }
      </div>`,

    listCtaStrip: () => `
      <section class="be-post-cta-box" data-home-sec="listCtaStrip">
        <button type="button" class="be-post-cta-btn" data-act="nav" data-screen="create" aria-label="POST YOUR LISTING">
          <span class="be-post-cta-btn__ic">＋</span>
          <span class="be-post-cta-btn__txt">
            <b>POST YOUR LISTING</b>
            <small>अपना संदेश या YouTube / Facebook वीडियो जोड़ें</small>
          </span>
          <span class="be-post-cta-btn__go">›</span>
        </button>
        <button type="button" class="be-post-marquee" data-act="nav" data-screen="create" aria-label="LISTING • LIST • POST — नई लिस्टिंग बनाएँ">
          <span class="be-post-marquee__track">
            <span>LISTING • LIST • POST • LISTING • LIST • POST</span>
            <span>LISTING • LIST • POST • LISTING • LIST • POST</span>
            <span>LISTING • LIST • POST • LISTING • LIST • POST</span>
            <span>LISTING • LIST • POST • LISTING • LIST • POST</span>
          </span>
        </button>
      </section>`,

    quickGrid: () =>
      menuTiles.length
        ? `<div class="be-qa-grid" data-home-sec="quickGrid">
            ${menuTiles
              .map(
                (m) => `
              <button type="button" class="be-qa-tile be-qa-tile--${esc(m.theme || "saffron")}" data-act="nav" data-screen="${esc(m.screen === "idcard" && !mem ? "membership" : m.screen)}">
                <span class="be-qa-tile__go">›</span>
                <span class="be-qa-tile__ic">${icon(m.icon || "star", 22)}</span>
                <span>
                  <span class="be-qa-tile__lbl">${esc(m.label)}</span>
                  <span class="be-qa-tile__sub">${esc(m.sub || "")}</span>
                </span>
              </button>`
              )
              .join("")}
          </div>`
        : "",

    mainOfficeSection: () =>
      mo && mo.active !== false && mo.published !== false && (mo.title || mo.body)
        ? `<section class="be-stack-sm" data-home-sec="mainOfficeSection">
            ${listingFeedCardHtml(mo, playingVideoId, { isMainOffice: true })}
          </section>`
        : "",

    pollsSection: (sec) =>
      activePolls.length
        ? `<section class="be-stack-sm" data-home-sec="pollsSection">
            <div class="be-section-head">
              <h2>🗳️ ${esc(sec.title || "सक्रिय मतदान / चुनाव (Poll)")}</h2>
            </div>
            ${activePolls.map((p) => pollCardHtml(p)).join("")}
          </section>`
        : "",

    feedSection: (sec) => {
      const adminListings = publishedListings.filter((l) => l.sourceType !== "user");
      const userListings = publishedListings.filter((l) => l.sourceType === "user");
      return `
      <section class="be-stack-sm" data-home-sec="feedSection">
        ${
          db.settings.globalFeedEnabled
            ? `
              ${
                adminListings.length
                  ? `<div class="be-stack-sm" data-home-admin-listings="true">
                       <div class="be-section-head">
                         <h2>🛡️ ${esc(sec.title || "आधिकारिक प्रकाशन (Admin Listings)")}</h2>
                       </div>
                       ${adminListings.map((l) => listingFeedCardHtml(l, playingVideoId)).join("")}
                     </div>`
                  : ""
              }
              <div class="be-stack-sm" data-home-user-listings="true" style="margin-top:4px">
                <div class="be-section-head">
                  <h2>${icon("sparkles", 18)} सदस्यों की स्वीकृत लिस्टिंग्स (${userListings.length})</h2>
                  <div class="be-row" style="gap:6px">
                    <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="listings">सभी User Listings ›</button>
                    <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="nav" data-screen="create">${icon("plus", 13)} नई लिस्टिंग</button>
                  </div>
                </div>
                ${
                  userListings.length || publishedPosts.length
                    ? `${userListings.map((l) => listingFeedCardHtml(l, playingVideoId)).join("")}${publishedPosts.map((p) => postCardHtml(p, false, playingVideoId)).join("")}
                       <button type="button" class="be-btn be-btn--full" style="background:#FFF8EB;border:1px solid rgba(212,175,55,.6);color:#4A0B13" data-act="nav" data-screen="listings">📋 सभी यूज़र लिस्टिंग्स देखें ›</button>`
                    : `<div class="be-card"><p class="be-hint">अभी कोई स्वीकृत यूज़र लिस्टिंग नहीं है। आप 'नई लिस्टिंग' से Text, Video या Photo सबमिट कर सकते हैं।</p></div>`
                }
              </div>
            `
            : `<div class="be-card"><p class="be-hint">प्रशासक द्वारा फ़ीड अस्थायी रूप से बंद है।</p></div>`
        }
      </section>
    `;
    },

    gallerySection: (sec) =>
      db.settings?.galleryEnabled && activeGallery.length
        ? `<section class="be-stack-sm" data-home-sec="gallerySection">
            <div class="be-section-head">
              <h2>${icon("sparkles", 20)} ${esc(sec.title || "गैलरी झलक")}</h2>
              <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="gallery">पूरी गैलरी ›</button>
            </div>
            <div class="be-gal-grid">
              ${activeGallery
                .map(
                  (g) => `<button type="button" class="be-gal-tile" data-act="open-gallery-img" data-id="${esc(g.id)}">
                    <img src="${esc(safeUrl(g.image) || "./assets/banner-hero.jpg")}" alt="${esc(g.title)}" loading="lazy" />
                    <span>${esc(g.title)}</span>
                  </button>`
                )
                .join("")}
            </div>
          </section>`
        : "",

    // Legacy sections — OFF by default for clean Home, toggleable anytime in Admin → Design
    notices: (sec) =>
      activeAnnouncements.length
        ? `<section class="be-card be-notice-board" data-home-sec="notices">
            <div class="be-row-between" style="margin-bottom:8px">
              <h3 class="be-card__title" style="margin:0">${icon("bell", 18)} ${esc(sec.title || "ताज़ा घोषणाएँ")}</h3>
            </div>
            <div class="be-stack-sm">
              ${activeAnnouncements.slice(0, 3).map((a) => `<div class="be-notice-item"><div><span class="be-chip be-chip--gold" style="font-size:10px">${esc(a.badge || "सूचना")}</span> <b>${esc(a.title)}</b><p class="be-hint">${esc(a.body)}</p></div></div>`).join("")}
            </div>
          </section>`
        : "",

    membershipBanner: () =>
      !mem && u?.memberStatus !== "pending" && db.settings.membershipEnabled
        ? `<button type="button" class="be-join-cta" data-home-sec="membershipBanner" data-act="join-membership">
            <span class="be-join-cta__ic">★</span>
            <span><b>JOIN FREE MEMBERSHIP</b><span>निःशुल्क सदस्यता लेकर तुरंत डिजिटल ID कार्ड प्राप्त करें!</span></span>
          </button>`
        : "",

    listingsSection: (sec) =>
      publishedListings.length
        ? `<section class="be-stack-sm" data-home-sec="listingsSection">
            <div class="be-section-head">
              <h2>${icon("file", 20)} ${esc(sec.title || "प्रमुख सेवाएँ एवं लिस्टिंग्स")}</h2>
              <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="listings">सभी देखें ›</button>
            </div>
            <div class="be-lst-grid">${publishedListings.slice(0, 4).map((l) => listingCardHtml(l)).join("")}</div>
          </section>`
        : "",

    orgStats: (sec) => `
      <section class="be-card be-card--warm" data-home-sec="orgStats">
        <h3 class="be-card__title">${icon("globe", 18)} ${esc(sec.title || "अखिल भारतीय संगठन झलक")}</h3>
        <div class="be-stats-grid">
          <div class="be-stat"><b>${db.users.length}</b><span>कुल पंजीकृत</span></div>
          <div class="be-stat"><b>${memberCount}</b><span>सक्रिय सदस्य</span></div>
          <div class="be-stat"><b>${officerCount}</b><span>पदाधिकारी</span></div>
          <div class="be-stat"><b>${publishedListings.length}</b><span>लाइव लिस्टिंग्स</span></div>
          <div class="be-stat"><b>${stateCount}</b><span>जुड़े राज्य</span></div>
        </div>
      </section>
    `,

    committeesSection: (sec) =>
      activeCommittees.length
        ? `<section class="be-stack-sm" data-home-sec="committeesSection">
            <div class="be-section-head"><h2>${icon("users", 20)} ${esc(sec.title || "प्रमुख समितियाँ")}</h2></div>
            <div class="be-grid-2">${activeCommittees.map((c) => `<div class="be-card"><b>${esc(c.name)}</b><p class="be-hint">${esc(c.description || "")}</p></div>`).join("")}</div>
          </section>`
        : "",
  };

  const orderedSections = (db.homeSections || [])
    .filter((s) => s.enabled)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  return `
    <div class="be-stack" data-screen="home">
      ${orderedSections.map((sec) => (sectionRenderers[sec.id] ? sectionRenderers[sec.id](sec) : "")).join("")}
    </div>
  `;
}

export function renderListings(params = {}, playingVideoId = "") {
  const db = getDb();
  const q = String(params.q || "").toLowerCase();
  const cat = String(params.category || "");
  const typeFilter = String(params.kind || "all"); // all | text | video
  const cats = (db.categories || []).filter((c) => c.active && (c.scope === "listing" || c.scope === "both"));

  // STRICT RULE: Bottom LISTING page shows ONLY Approved & Published USER Listings (NO Main Office / Admin / Org listings!).
  const items = (db.listings || [])
    .filter((l) => l.sourceType === "user" && l.published && l.status === "approved" && l.active !== false)
    .filter((l) => {
      if (typeFilter === "video") return Boolean(l.videoUrl || l.listingType === "video");
      if (typeFilter === "text") return !(l.videoUrl || l.listingType === "video");
      return true;
    })
    .filter((l) => (!cat || l.category === cat) && (!q || `${l.title} ${l.description} ${l.category} ${l.authorDisplayName || ""}`.toLowerCase().includes(q)))
    .sort((a, b) => {
      const oa = typeof a.order === "number" ? a.order : 9999;
      const ob = typeof b.order === "number" ? b.order : 9999;
      if (oa !== ob) return oa - ob;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

  return `
    <div class="be-stack" data-screen="listings">
      ${backBar("home", "होम पर वापस")}
      <div class="be-row-between" style="gap:8px;flex-wrap:wrap">
        <div>
          <h2 style="margin:0">${icon("file", 19)} यूज़र लिस्टिंग्स (${items.length})</h2>
          <small class="be-muted">यहाँ केवल सदस्यों की स्वीकृत (Approved) लिस्टिंग्स दिखाई जाती हैं।</small>
        </div>
        <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="nav" data-screen="create">${icon("plus", 14)} POST YOUR LISTING</button>
      </div>
      <div class="be-tabs" role="tablist" aria-label="यूज़र लिस्टिंग फ़िल्टर">
        <button type="button" class="be-tab ${typeFilter === "all" ? "is-active" : ""}" data-act="nav" data-screen="listings" data-kind="all">सभी (${items.length})</button>
        <button type="button" class="be-tab ${typeFilter === "text" ? "is-active" : ""}" data-act="nav" data-screen="listings" data-kind="text">📝 Text</button>
        <button type="button" class="be-tab ${typeFilter === "video" ? "is-active" : ""}" data-act="nav" data-screen="listings" data-kind="video">▶️ Video</button>
      </div>
      <form class="be-card be-lst-search" data-form="filter-listings">
        <input name="q" value="${esc(params.q || "")}" placeholder="शीर्षक, नाम या विवरण खोजें..." />
        ${cats.length ? `<select name="category"><option value="">सभी श्रेणी</option>${cats.map((c) => `<option value="${esc(c.name)}" ${cat === c.name ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>` : ""}
        <button type="submit" class="be-btn be-btn--primary be-btn--sm">${icon("search", 14)} खोजें</button>
      </form>
      <div class="be-stack-sm">
        ${
          items.length
            ? items.map((l) => listingFeedCardHtml(l, playingVideoId)).join("")
            : `<div class="be-card be-stack-sm" style="text-align:center;padding:22px 16px">
                 <b style="color:#4A0B13">अभी कोई स्वीकृत User लिस्टिंग उपलब्ध नहीं है।</b>
                 <p class="be-hint" style="margin:0">आप अपनी Text या YouTube/Facebook Video लिस्टिंग सबमिट कर सकते हैं — Admin Approval के बाद यह यहाँ और Home Page दोनों पर दिखेगी।</p>
                 <div><button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="nav" data-screen="create">➕ POST YOUR LISTING</button></div>
               </div>`
        }
      </div>
    </div>
  `;
}

export function renderGallery(params = {}) {
  const db = getDb();
  if (!db.settings?.galleryEnabled) {
    return `
      <div class="be-stack" data-screen="gallery">
        ${backBar("home", "होम पर वापस")}
        <div class="be-card be-stack-sm">
          <h2 class="be-card__title">${icon("sparkles", 20)} गैलरी फ़िलहाल बंद है</h2>
          <p class="be-hint">प्रशासक द्वारा गैलरी मॉड्यूल अभी अस्थायी रूप से OFF रखा गया है। सभी मौजूदा फ़ोटो व डेटा सुरक्षित हैं।</p>
          <button type="button" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start" data-act="nav" data-screen="home">होम पेज पर वापस जाएँ</button>
        </div>
      </div>
    `;
  }
  const album = String(params.album || "");
  const all = (db.gallery || []).filter((g) => g.active).sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const albums = [...new Set(all.map((g) => g.album).filter(Boolean))];
  const items = album ? all.filter((g) => g.album === album) : all;

  return `
    <div class="be-stack" data-screen="gallery">
      ${backBar("home", "होम पर वापस")}
      <h2>${icon("sparkles", 22)} सामुदायिक फ़ोटो गैलरी (${items.length})</h2>
      <div class="be-tabs">
        <button type="button" class="be-tab ${!album ? "is-active" : ""}" data-act="filter-gallery" data-album="">सभी (${all.length})</button>
        ${albums.map((a) => `<button type="button" class="be-tab ${album === a ? "is-active" : ""}" data-act="filter-gallery" data-album="${esc(a)}">${esc(a)}</button>`).join("")}
      </div>
      <div class="be-gal-grid">
        ${
          items.length
            ? items
                .map(
                  (g) => `<button type="button" class="be-gal-tile" data-act="open-gallery-img" data-id="${esc(g.id)}">
                    <img src="${esc(safeUrl(g.image) || "./assets/banner-hero.jpg")}" alt="${esc(g.title)}" loading="lazy" />
                    <span>${esc(g.title)}</span>
                  </button>`
                )
                .join("")
            : `<div class="be-card"><p class="be-hint">अभी गैलरी में कोई फ़ोटो उपलब्ध नहीं है।</p></div>`
        }
      </div>
    </div>
  `;
}

export function renderMembersDirectory(params = {}) {
  const db = getDb();
  const q = String(params.q || "").toLowerCase();
  const fState = String(params.state || "");
  // Privacy-safe public directory: NO PINs, NO hashes, NO private mobile numbers!
  const list = db.users.filter((x) =>
    x.status === "active" &&
    (!fState || x.location?.state === fState) &&
    (!q || `${x.name} ${x.gotra || ""} ${x.memberNo || ""} ${x.location?.district || ""} ${x.location?.state || ""}`.toLowerCase().includes(q))
  );

  return `
    <div class="be-stack" data-screen="members">
      ${backBar("home", "होम पर वापस")}
      <h2>${icon("users", 22)} सदस्य निर्देशिका (${list.length})</h2>
      <p class="be-hint">गोपनीयता सुरक्षा: यहाँ सदस्यों के निजी मोबाइल नंबर या पासवर्ड प्रदर्शित नहीं होते।</p>
      <form class="be-card be-grid-3" data-form="filter-members">
        <div class="be-field"><label>नाम / गोत्र / जिला</label><input name="q" value="${esc(params.q || "")}" placeholder="खोजें..." /></div>
        <div class="be-field"><label>राज्य / UT</label>
          <select name="state">
            <option value="">सभी राज्य (All India)</option>
            ${INDIA_STATES.map((s) => `<option value="${esc(s.name)}" ${fState === s.name ? "selected" : ""}>${esc(s.hi)}</option>`).join("")}
          </select>
        </div>
        <div class="be-row" style="align-self:end">
          <button type="submit" class="be-btn be-btn--primary be-btn--sm">${icon("search", 14)} खोजें</button>
          <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="members">रीसेट</button>
        </div>
      </form>
      <div class="be-grid-2">
        ${
          list.length
            ? list
                .map(
                  (m) => `<article class="be-card">
                    <div class="be-row" style="align-items:flex-start">
                      ${avatarHtml(m)}
                      <div style="flex:1;min-width:0">
                        <b style="color:#4A0B13">${esc(m.name)}</b>
                        <div class="be-row" style="margin:4px 0;gap:5px">
                          ${m.isMember && m.memberNo ? `<span class="be-chip be-chip--green" style="font-size:10.5px">${esc(m.memberNo)}</span>` : `<span class="be-chip" style="font-size:10.5px">सदस्य</span>`}
                          ${m.gotra ? `<span class="be-chip be-chip--gold" style="font-size:10.5px">${esc(m.gotra)}</span>` : ""}
                        </div>
                        <small class="be-muted">📍 ${esc(formatLocation(m.location))}</small>
                      </div>
                    </div>
                  </article>`
                )
                .join("")
            : `<div class="be-card"><p class="be-hint">इस खोज के अनुसार कोई सक्रिय सदस्य नहीं मिला।</p></div>`
        }
      </div>
    </div>
  `;
}

export function renderNotifications() {
  const u = currentUser();
  const list = getDb().notifications.filter((n) => isNotifForUser(n, u));
  return `
    <div class="be-stack" data-screen="notifications">
      ${backBar("home", "होम पर वापस")}
      <div class="be-row-between">
        <h2>${icon("bell", 22)} सूचनाएँ एवं घोषणाएँ</h2>
        ${list.length ? `<button type="button" class="be-btn be-btn--sm" data-act="mark-all-read">${icon("check", 14)} सभी पढ़ा हुआ चिह्नित करें</button>` : ""}
      </div>
      ${
        list.length
          ? list
              .map((n) => {
                const unread = !(n.readBy || []).includes(u?.id);
                return `
                  <article class="be-card ${unread ? "be-card--warm" : ""}">
                    <div class="be-row-between">
                      <b style="color:#4A0B13">${esc(n.title)}</b>
                      <span class="be-chip ${unread ? "be-chip--saffron" : ""}">${unread ? "नई" : "पढ़ी हुई"}</span>
                    </div>
                    <p style="font-size:13.5px;margin-top:6px">${esc(n.body)}</p>
                    <small class="be-muted" style="display:block;margin-top:8px">
                      लक्ष्य: ${esc(n.target === "all" ? "अखिल भारतीय" : n.target)} · ${new Date(n.createdAt).toLocaleString("en-IN")}
                    </small>
                  </article>`;
              })
              .join("")
          : `<div class="be-card"><p class="be-hint">अभी कोई सूचना उपलब्ध नहीं है।</p></div>`
      }
    </div>
  `;
}

export function renderPostDetail(params = {}, playingVideoId = "") {
  const p = getDb().posts.find((x) => x.id === params.postId);
  if (!p) {
    return `${backBar("home", "होम पर वापस")}<div class="be-card"><p>यह पोस्ट उपलब्ध नहीं है या हटाई जा चुकी है।</p></div>`;
  }
  const visible = (p.comments || []).filter((c) => !c.hidden);
  const roots = visible.filter((c) => !c.parentId);
  const repliesOf = (id) => visible.filter((c) => c.parentId === id);

  return `
    <div class="be-stack" data-screen="post">
      ${backBar("home", "फ़ीड पर वापस")}
      ${postCardHtml(p, true, playingVideoId)}

      <div class="be-card">
        <h3 class="be-card__title">${icon("chat", 18)} कमेंट्स एवं उत्तर (${visible.length})</h3>
        <form class="be-stack-sm" data-form="add-comment" style="margin-bottom:14px">
          <input type="hidden" name="postId" value="${esc(p.id)}" />
          <input type="hidden" name="parentId" value="${esc(params.replyTo || "")}" />
          ${params.replyTo ? `<div class="be-row-between be-chip be-chip--gold"><span>उत्तर लिख रहे हैं...</span><button type="button" data-act="cancel-reply" style="border:0;background:none;font-weight:800">×</button></div>` : ""}
          <div class="be-field">
            <textarea name="text" placeholder="अपना विचार या सम्मानजनक टिप्पणी लिखें..." required style="min-height:66px"></textarea>
          </div>
          <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">कमेंट भेजें</button>
        </form>

        <div class="be-comments">
          ${
            roots.length
              ? roots
                  .map(
                    (c) => `
                  <div class="be-comment">
                    <div class="be-comment__head"><b>${esc(c.name)}</b><span>${new Date(c.createdAt).toLocaleString("en-IN")}</span></div>
                    <p style="font-size:13.5px">${c.removed ? "<i>(प्रशासक द्वारा हटाया गया)</i>" : esc(c.text)}</p>
                    ${!c.removed ? `<button type="button" class="be-btn be-btn--sm" style="margin-top:6px;min-height:28px;font-size:11.5px" data-act="reply-comment" data-post="${esc(p.id)}" data-cid="${esc(c.id)}">उत्तर दें (Reply)</button>` : ""}
                  </div>
                  ${repliesOf(c.id)
                    .map(
                      (r) => `
                    <div class="be-comment is-reply">
                      <div class="be-comment__head"><b>↳ ${esc(r.name)}</b><span>${new Date(r.createdAt).toLocaleString("en-IN")}</span></div>
                      <p style="font-size:13px">${r.removed ? "<i>(हटाया गया)</i>" : esc(r.text)}</p>
                    </div>`
                    )
                    .join("")}
                `
                  )
                  .join("")
              : `<p class="be-hint">अभी कोई कमेंट नहीं है — पहले टिप्पणी करें!</p>`
          }
        </div>
      </div>
    </div>
  `;
}

export function renderCreatePost(params = {}, draft = {}) {
  const u = currentUser();
  const db = getDb();
  const activeTab = params.type === "video" ? "video" : params.type === "photo" ? "photo" : "text";
  const draftTitle = String(draft?.title ?? "");
  const draftDesc = String(draft?.description ?? "");
  const draftVideoUrl = String(draft?.videoUrl ?? "");
  const myListings = (db.listings || []).filter((l) => l.authorId === u?.id && l.sourceType === "user");
  return `
    <div class="be-stack" data-screen="create">
      ${backBar("home", "होम पर वापस")}
      <div class="be-card be-card--warm">
        <h2 class="be-card__title">${icon("plus", 20)} LIST YOUR LISTING — नई लिस्टिंग सबमिट करें</h2>
        <div class="be-alert be-alert--info" style="margin-bottom:12px">
          <span>ℹ️ आप <b>TEXT</b>, <b>VIDEO LINK (YouTube / Facebook)</b> या <b>PHOTO LISTING</b> भेज सकते हैं। आपकी लिस्टिंग पहले <b>Admin Approval (Pending)</b> में जाएगी और स्वीकृति के बाद ही सार्वजनिक रूप से दिखाई देगी।</span>
        </div>

        <div class="be-tabs" style="margin-bottom:14px" role="tablist" aria-label="लिस्टिंग प्रकार">
          <button type="button" class="be-tab ${activeTab === "text" ? "is-active" : ""}" data-act="nav" data-screen="create" data-listing-type="text" role="tab" aria-selected="${activeTab === "text"}">📝 TEXT</button>
          <button type="button" class="be-tab ${activeTab === "video" ? "is-active" : ""}" data-act="nav" data-screen="create" data-listing-type="video" role="tab" aria-selected="${activeTab === "video"}">▶️ VIDEO LINK</button>
          <button type="button" class="be-tab ${activeTab === "photo" ? "is-active" : ""}" data-act="nav" data-screen="create" data-listing-type="photo" role="tab" aria-selected="${activeTab === "photo"}">📸 PHOTO</button>
        </div>

        <form class="be-stack-sm" data-form="user-submit-listing">
          <input type="hidden" name="listingType" value="${activeTab}" />
          <div class="be-field">
            <label for="ul-title">शीर्षक (Heading) *</label>
            <input id="ul-title" name="title" value="${esc(draftTitle)}" placeholder="${activeTab === "video" ? "वीडियो का स्पष्ट शीर्षक लिखें..." : activeTab === "photo" ? "फ़ोटो का स्पष्ट शीर्षक लिखें..." : "अपनी लिस्टिंग का शीर्षक लिखें..."}" required minlength="3" maxlength="140" />
          </div>
          ${
            activeTab === "video"
              ? `<div class="be-field">
                  <label for="ul-video">YouTube या Facebook Video Link *</label>
                  <input id="ul-video" name="videoUrl" type="text" inputmode="url" autocomplete="off" value="${esc(draftVideoUrl)}" placeholder="https://youtu.be/... या https://www.facebook.com/watch/?v=..." required />
                  <small class="be-hint">समर्थित: YouTube (watch, youtu.be, shorts, live) एवं Facebook (watch, videos, reel, fb.watch)।</small>
                </div>
                <div id="ul-video-preview">${videoPreviewMarkup(draftVideoUrl)}</div>`
              : ""
          }
          <div class="be-field">
            <label for="ul-image">${activeTab === "photo" ? "फ़ोटो चुनें / Upload करें *" : "फ़ोटो जोड़ें (वैकल्पिक — JPG/PNG/WebP)"}</label>
            <input id="ul-image" name="imageFile" type="file" accept="image/jpeg,image/png,image/webp" data-preview-target="ul-image-preview" ${activeTab === "photo" ? "required" : ""} />
            <div id="ul-image-preview" class="be-img-prev-slot"></div>
          </div>
          <div class="be-field">
            <label for="ul-desc">${activeTab === "video" || activeTab === "photo" ? "संक्षिप्त विवरण (Optional)" : "अपना संदेश / Text *"}</label>
            <textarea id="ul-desc" name="description" placeholder="${activeTab === "video" ? "वीडियो के बारे में कुछ लिखें..." : activeTab === "photo" ? "फ़ोटो के बारे में कुछ लिखें..." : "पूरा टेक्स्ट लिखें..."}" ${activeTab === "text" ? "required" : ""}>${esc(draftDesc)}</textarea>
          </div>
          <div class="be-row">
            <button type="submit" class="be-btn be-btn--primary">${icon("check", 18)} Admin Approval के लिए सबमिट करें</button>
          </div>
        </form>
      </div>

      <div class="be-card">
        <h3 class="be-card__title">${icon("file", 18)} मेरी सबमिट की गई लिस्टिंग्स (${myListings.length})</h3>
        ${
          myListings.length
            ? myListings
                .map((l) => {
                  const vInfo = l.videoUrl ? inspectVideoUrl(l.videoUrl) : null;
                  const thumb = safeUrl(l.image) || (vInfo?.provider === "youtube" ? vInfo.thumbUrl : "");
                  return `<div class="be-row-between" style="padding:10px 0;border-bottom:1px solid var(--be-border);gap:10px;align-items:flex-start">
                    <div class="be-row" style="gap:10px;flex:1;min-width:0;align-items:flex-start">
                      ${thumb ? `<img src="${esc(thumb)}" alt="" style="width:68px;height:46px;object-fit:cover;border-radius:8px;flex-shrink:0;border:1px solid var(--be-border)" />` : ""}
                      <div style="min-width:0;flex:1">
                        <b style="overflow-wrap:anywhere">${esc(l.title)}</b>
                        <div class="be-row" style="gap:5px;margin-top:4px;flex-wrap:wrap">
                          <span class="be-chip">${esc(l.listingType === "video" ? (vInfo?.provider === "facebook" ? "Facebook Video" : "YouTube Video") : l.listingType === "photo" ? "Photo" : "Text")}</span>
                          <span class="be-chip ${l.status === "approved" && l.published ? "be-chip--green" : l.status === "rejected" ? "be-chip--red" : "be-chip--saffron"}">
                            ${l.status === "approved" && l.published ? "✓ Approved (Live)" : l.status === "rejected" ? "✕ Rejected (अस्वीकृत)" : "⏳ Pending (लंबित)"}
                          </span>
                        </div>
                        ${vInfo?.valid ? `<a class="be-btn be-btn--sm" style="margin-top:6px" href="${esc(vInfo.watchUrl)}" target="_blank" rel="noopener noreferrer">↗ वीडियो लिंक खोलें</a>` : ""}
                      </div>
                    </div>
                  </div>`;
                })
                .join("")
            : `<p class="be-hint">आपने अभी तक कोई लिस्टिंग सबमिट नहीं की है।</p>`
        }
      </div>
    </div>
  `;
}

export function renderMyList() {
  return renderCreatePost({});
}
