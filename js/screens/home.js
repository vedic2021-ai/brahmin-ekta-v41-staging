/* ============================================================================
   BRAHMIN EKTA v4.1.0 — Dynamic User Home, Listings, Gallery, Member Directory,
   Notifications, Post Detail, Create Post & My Posts
   Every section on Home is driven directly by Admin Panel (ON/OFF + Order)!
   Every inner page has a uniform Back Button; Home has NO Back Button.
   ============================================================================ */

import { esc, safeUrl } from "../utils/crypto.js";
import { icon } from "../components/icons.js";
import { carouselHtml, postCardHtml, listingCardHtml, backBar, avatarHtml } from "../components/ui.js";
import { INDIA_STATES, formatLocation } from "../data/india-locations.js";
import {
  getDb,
  currentUser,
  isMember,
  canCreatePost,
  isNotifForUser,
  approvedLeaderApp,
} from "../services/store.js";

export function renderHome({ slideIdx = 0, playingVideoId = "" } = {}) {
  const db = getDb();
  const u = currentUser();
  const mem = isMember(u);
  const la = approvedLeaderApp(u);

  const memberCount = db.users.filter((x) => x.isMember && x.memberStatus === "approved").length;
  const officerCount = db.leaderApps.filter((a) => a.status === "approved").length;
  const listingCount = (db.listings || []).filter((l) => l.published && l.status === "approved").length;
  const stateCount = new Set(db.users.map((x) => x.location?.state).filter(Boolean)).size;

  const publishedPosts = db.posts
    .filter((p) => p.status === "published")
    .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (a.order ?? 999) - (b.order ?? 999) || b.createdAt - a.createdAt);

  const activeAnnouncements = (db.announcements || [])
    .filter((a) => a.active)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  const visibleListings = (db.listings || [])
    .filter((l) => l.published && l.status === "approved")
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .slice(0, 4);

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

  const sectionRenderers = {
    carousel: () => carouselHtml(db.banners, slideIdx),

    notices: (sec) =>
      activeAnnouncements.length
        ? `<section class="be-card be-notice-board" data-home-sec="notices">
            <div class="be-row-between" style="margin-bottom:8px">
              <h3 class="be-card__title" style="margin:0">${icon("bell", 18)} ${esc(sec.title || "ताज़ा घोषणाएँ")}</h3>
              <span class="be-chip be-chip--saffron">${activeAnnouncements.length} सूचना</span>
            </div>
            <div class="be-stack-sm">
              ${activeAnnouncements
                .slice(0, 3)
                .map(
                  (a) => `<div class="be-notice-item">
                    <div>
                      <span class="be-chip be-chip--gold" style="font-size:10px;padding:2px 7px">${esc(a.badge || "सूचना")}</span>
                      <b>${esc(a.title)}</b>
                      <p class="be-hint">${esc(a.body)}</p>
                    </div>
                    ${safeUrl(a.linkUrl) ? `<a class="be-btn be-btn--sm" href="${esc(safeUrl(a.linkUrl))}" target="_blank" rel="noopener">देखें ›</a>` : ""}
                  </div>`
                )
                .join("")}
            </div>
          </section>`
        : "",

    membershipBanner: () =>
      !mem && u?.memberStatus !== "pending" && db.settings.membershipEnabled
        ? `<button type="button" class="be-join-cta" data-home-sec="membershipBanner" data-act="join-membership">
            <span class="be-join-cta__ic">★</span>
            <span>
              <b>JOIN FREE MEMBERSHIP · निःशुल्क सदस्यता लें</b>
              <span>एक टैप में जुड़ें और तुरंत QR सत्यापित डिजिटल ID कार्ड प्राप्त करें!</span>
            </span>
          </button>`
        : "",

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

    listingsSection: (sec) =>
      visibleListings.length
        ? `<section class="be-stack-sm" data-home-sec="listingsSection">
            <div class="be-section-head">
              <h2>${icon("file", 20)} ${esc(sec.title || "प्रमुख सेवाएँ एवं लिस्टिंग्स")}</h2>
              <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="listings">सभी देखें (${listingCount}) ›</button>
            </div>
            <div class="be-lst-grid">
              ${visibleListings.map((l) => listingCardHtml(l)).join("")}
            </div>
          </section>`
        : "",

    feedSection: (sec) => `
      <section class="be-stack-sm" data-home-sec="feedSection">
        <div class="be-section-head">
          <h2>${icon("sparkles", 20)} ${esc(sec.title || "सामुदायिक संदेश एवं वीडियो फ़ीड")}</h2>
          <div class="be-row">
            ${canCreatePost(u) ? `<button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="nav" data-screen="create">${icon("plus", 14)} नई पोस्ट</button>` : ""}
            <span class="be-chip be-chip--saffron">${publishedPosts.length} पोस्ट</span>
          </div>
        </div>
        ${
          db.settings.globalFeedEnabled
            ? publishedPosts.length
              ? publishedPosts.map((p) => postCardHtml(p, false, playingVideoId)).join("")
              : `<div class="be-card"><p class="be-hint">अभी कोई प्रकाशित पोस्ट नहीं है।</p></div>`
            : `<div class="be-card"><p class="be-hint">प्रशासक द्वारा सामुदायिक फ़ीड अस्थायी रूप से बंद है।</p></div>`
        }
      </section>
    `,

    orgStats: (sec) => `
      <section class="be-card be-card--warm" data-home-sec="orgStats">
        <h3 class="be-card__title">${icon("globe", 18)} ${esc(sec.title || "अखिल भारतीय संगठन झलक")}</h3>
        <div class="be-stats-grid">
          <div class="be-stat"><b>${db.users.length}</b><span>कुल पंजीकृत</span></div>
          <div class="be-stat"><b>${memberCount}</b><span>सक्रिय सदस्य</span></div>
          <div class="be-stat"><b>${officerCount}</b><span>पदाधिकारी</span></div>
          <div class="be-stat"><b>${listingCount}</b><span>सक्रिय सेवाएँ</span></div>
          <div class="be-stat"><b>${stateCount}</b><span>जुड़े राज्य</span></div>
        </div>
      </section>
    `,

    committeesSection: (sec) =>
      activeCommittees.length
        ? `<section class="be-stack-sm" data-home-sec="committeesSection">
            <div class="be-section-head">
              <h2>${icon("users", 20)} ${esc(sec.title || "प्रमुख समितियाँ व प्रकोष्ठ")}</h2>
              <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="leaders">पदाधिकारी सूची ›</button>
            </div>
            <div class="be-grid-2">
              ${activeCommittees
                .map(
                  (c) => `<div class="be-card">
                    <div class="be-row-between"><b style="color:#4A0B13">${esc(c.name)}</b><span class="be-chip be-chip--gold">${esc(c.level)}</span></div>
                    <p class="be-hint" style="margin-top:6px">${esc(c.description || "")}</p>
                    <small class="be-muted" style="display:block;margin-top:6px">सदस्य: ${(c.members || []).length}</small>
                  </div>`
                )
                .join("")}
            </div>
          </section>`
        : "",

    gallerySection: (sec) =>
      activeGallery.length
        ? `<section class="be-stack-sm" data-home-sec="gallerySection">
            <div class="be-section-head">
              <h2>${icon("sparkles", 20)} ${esc(sec.title || "सामुदायिक गैलरी")}</h2>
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
  };

  const orderedSections = (db.homeSections || [])
    .filter((s) => s.enabled)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  return `
    <div class="be-stack" data-screen="home">
      <div class="be-greet">
        <div>
          <div class="be-greet__hi">नमस्ते, ${esc((u?.name || "मित्र").split(" ")[0])} 🙏</div>
          <div class="be-greet__loc">📍 ${esc(formatLocation(u?.location))}</div>
        </div>
        <div class="be-row">
          ${
            la
              ? `<span class="be-chip be-chip--gold">★ ${esc(la.designation.split("(")[0].trim())}</span>`
              : mem
              ? `<span class="be-chip be-chip--green">✓ सदस्य · ${esc(u.memberNo)}</span>`
              : u?.memberStatus === "pending"
              ? `<span class="be-chip be-chip--saffron">सदस्यता लंबित</span>`
              : `<span class="be-chip">सार्वजनिक सदस्य</span>`
          }
        </div>
      </div>

      ${orderedSections.map((sec) => (sectionRenderers[sec.id] ? sectionRenderers[sec.id](sec) : "")).join("")}
    </div>
  `;
}

export function renderListings(params = {}) {
  const db = getDb();
  const q = String(params.q || "").toLowerCase();
  const cat = String(params.category || "");
  const cats = (db.categories || []).filter((c) => c.active && (c.scope === "listing" || c.scope === "both"));
  const items = (db.listings || [])
    .filter((l) => l.published && l.status === "approved")
    .filter((l) => (!cat || l.category === cat) && (!q || `${l.title} ${l.description} ${l.category} ${l.location}`.toLowerCase().includes(q)))
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  return `
    <div class="be-stack" data-screen="listings">
      ${backBar("home", "होम पर वापस")}
      <div class="be-row-between">
        <h2>${icon("file", 22)} सेवाएँ एवं लिस्टिंग्स (${items.length})</h2>
      </div>
      <form class="be-card be-grid-3" data-form="filter-listings">
        <div class="be-field"><label>खोजें</label><input name="q" value="${esc(params.q || "")}" placeholder="शीर्षक, स्थान या विवरण..." /></div>
        <div class="be-field"><label>श्रेणी (Category)</label>
          <select name="category">
            <option value="">सभी श्रेणियाँ</option>
            ${cats.map((c) => `<option value="${esc(c.name)}" ${cat === c.name ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
          </select>
        </div>
        <div class="be-row" style="align-self:end">
          <button type="submit" class="be-btn be-btn--primary be-btn--sm">${icon("search", 14)} खोजें</button>
          <button type="button" class="be-btn be-btn--sm" data-act="nav" data-screen="listings">रीसेट</button>
        </div>
      </form>
      <div class="be-lst-grid">
        ${items.length ? items.map((l) => listingCardHtml(l)).join("") : `<div class="be-card"><p class="be-hint">इस खोज के लिए कोई सक्रिय लिस्टिंग उपलब्ध नहीं है।</p></div>`}
      </div>
    </div>
  `;
}

export function renderGallery(params = {}) {
  const db = getDb();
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

export function renderCreatePost() {
  const u = currentUser();
  const db = getDb();
  const cats = (db.categories || []).filter((c) => c.active && (c.scope === "post" || c.scope === "both"));
  if (!canCreatePost(u)) {
    return `
      ${backBar("home", "होम पर वापस")}
      <div class="be-card">
        <div class="be-alert"><b>पदाधिकारी अधिकार आवश्यक</b><span>केवल स्वीकृत पदाधिकारी एवं प्रशासक ही नई पोस्ट या वीडियो प्रकाशित कर सकते हैं।</span></div>
        <button type="button" class="be-btn be-btn--primary" style="margin-top:12px" data-act="nav" data-screen="lapply">पदाधिकारी आवेदन करें</button>
      </div>`;
  }
  return `
    <div class="be-stack" data-screen="create">
      ${backBar("home", "होम पर वापस")}
      <div class="be-card">
        <h2 class="be-card__title">${icon("plus", 20)} नई पोस्ट / वीडियो प्रकाशित करें</h2>
        <form class="be-stack-sm" data-form="create-post">
          <div class="be-grid-2">
            <div class="be-field">
              <label for="cp-kind">पोस्ट प्रकार</label>
              <select id="cp-kind" name="kind">
                <option value="post">सामान्य संदेश / गतिविधि</option>
                <option value="announcement">आधिकारिक घोषणा</option>
                <option value="video">YouTube / Facebook वीडियो</option>
              </select>
            </div>
            <div class="be-field">
              <label for="cp-cat">श्रेणी</label>
              <select id="cp-cat" name="category">
                <option value="">— सामान्य —</option>
                ${cats.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="be-field">
            <label for="cp-title">शीर्षक (Title) *</label>
            <input id="cp-title" name="title" placeholder="उदा. जिला कार्यकारिणी बैठक सम्पन्न" required maxlength="120" />
          </div>
          <div class="be-field">
            <label for="cp-body">विवरण / संदेश *</label>
            <textarea id="cp-body" name="body" placeholder="पूरा विवरण लिखें..." required></textarea>
          </div>
          <div class="be-field">
            <label for="cp-video">YouTube या Facebook वीडियो लिंक (वैकल्पिक)</label>
            <input id="cp-video" name="videoUrl" type="url" placeholder="https://youtu.be/... या https://www.facebook.com/..." />
          </div>
          <div class="be-field">
            <label for="cp-img">फ़ोटो अपलोड करें</label>
            <input id="cp-img" name="imageFile" type="file" accept="image/*" />
          </div>
          <div class="be-row">
            <button type="submit" class="be-btn be-btn--primary">${icon("check", 18)} प्रकाशित करें</button>
            <button type="button" class="be-btn" data-act="nav" data-screen="mylist">मेरी पोस्ट्स देखें</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

export function renderMyList() {
  const u = currentUser();
  const mine = getDb().posts.filter((p) => p.authorId === u?.id);
  return `
    <div class="be-stack" data-screen="mylist">
      ${backBar("home", "होम पर वापस")}
      <div class="be-row-between">
        <h2>${icon("file", 22)} मेरी पोस्ट्स (${mine.length})</h2>
        <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="nav" data-screen="create">${icon("plus", 14)} नई पोस्ट</button>
      </div>
      ${
        mine.length
          ? mine
              .map(
                (p) => `
              <div class="be-card">
                <div class="be-row-between">
                  <b>${esc(p.title)}</b>
                  <span class="be-chip ${p.status === "published" ? "be-chip--green" : "be-chip--saffron"}">${esc(p.status)}</span>
                </div>
                <p class="be-hint" style="margin:6px 0">${esc(p.body.slice(0, 140))}${p.body.length > 140 ? "..." : ""}</p>
                <div class="be-row">
                  <button type="button" class="be-btn be-btn--sm" data-act="open-post" data-id="${esc(p.id)}">देखें</button>
                  <button type="button" class="be-btn be-btn--sm be-btn--danger" data-act="delete-post" data-id="${esc(p.id)}">${icon("trash", 14)} हटाएँ</button>
                </div>
              </div>`
              )
              .join("")
          : `<div class="be-card"><p class="be-hint">आपने अभी तक कोई पोस्ट नहीं बनाई है।</p></div>`
      }
    </div>
  `;
}
