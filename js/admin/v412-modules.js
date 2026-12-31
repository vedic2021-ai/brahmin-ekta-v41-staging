/* ============================================================================
   BRAHMIN EKTA v4.1.2 — Unified Clean Admin Control Modules
   - HEADER, BRANDING & DESIGN (all Logo/Banner/Side/Ticker/Footer/Sections in 1!)
   - ADMIN MAIN OFFICE LISTING (pinned at top of Home Page)
   - ADMIN LISTING MANAGEMENT (Text / Video / Photo 1:1|16:9|9:16 + Behalf-of-User + DEMO/SAMPLE + User Approval Queue)
   - पदाधिकारी MANAGEMENT (Member Search + Photo Upload + Appoint + Edit + Move ▲/▼ Fix)
   - ELECTION / POLL MANAGEMENT (Candidates + Photos + Duration + Results Control)
   - ADDRESS एवं CONTACT SETTINGS (Profile Page ONLY!)
   - MORE SETTINGS (clean access to every remaining module — zero lost functions!)
   ============================================================================ */

import { esc, safeUrl } from "../utils/crypto.js";
import { icon } from "../components/icons.js";
import { avatarHtml, sourceBadgeHtml, videoPreviewMarkup } from "../components/ui.js";
import { ORG_LEVELS, formatLocation } from "../data/india-locations.js";
import { ADMIN_MODULES_META } from "../data/seed.js";
import { getDb, hasAdminMod, currentUser } from "../services/store.js";

function modHead(title, previewScreen = "", previewLabel = "User Panel में देखें ↗") {
  return `
    <div class="be-adm-modhead">
      <div class="be-adm-modhead__top">
        <button type="button" class="be-backbtn be-adm-backbtn" data-act="adm-back">
          ${icon("back", 16)} <span>डैशबोर्ड पर वापस</span>
        </button>
        ${
          previewScreen
            ? `<button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="adm-preview-user" data-screen="${esc(previewScreen)}">${esc(previewLabel)}</button>`
            : ""
        }
      </div>
      <h2>${esc(title)}</h2>
    </div>
  `;
}

function orderBtns(coll, id) {
  return `
    <button type="button" class="be-ord-btn" data-act="adm-move" data-coll="${esc(coll)}" data-id="${esc(id)}" data-dir="-1" title="ऊपर ले जाएँ">▲</button>
    <button type="button" class="be-ord-btn" data-act="adm-move" data-coll="${esc(coll)}" data-id="${esc(id)}" data-dir="1" title="नीचे ले जाएँ">▼</button>
  `;
}

// ============================================================================
// 1. HEADER, BRANDING & DESIGN — ALL IN ONE UNIFIED BUTTON!
// ============================================================================
export function modDesign(db, params = {}) {
  const s = db.settings || {};
  const tab = params.tab || "branding"; // branding | banners | side | ticker | sections | footer
  const editBannerId = params.editBannerId || "";
  const tabs = [
    ["branding", "🎨 लोगो व हेडर"],
    ["banners", "🖼️ Home Banners"],
    ["side", "📌 Side Banners"],
    ["ticker", "📢 Scrolling सूचना"],
    ["sections", "🧩 Home सेक्शन ON/OFF"],
    ["footer", "📄 Footer व बटन"],
  ];

  const homeBanners = (db.banners || []).filter((b) => b.placement === "carousel").sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const sideBanners = (db.banners || []).filter((b) => b.placement === "side").sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const tickerBanners = (db.banners || []).filter((b) => b.placement === "header").sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const secs = [...(db.homeSections || [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  const renderBannerList = (list, defaultPlacement) => `
    <form class="be-card be-stack-sm" data-form="adm-add-banner">
      <input type="hidden" name="placement" value="${esc(defaultPlacement)}" />
      <h3 class="be-card__title">+ नया ${defaultPlacement === "side" ? "Side Banner" : defaultPlacement === "header" ? "Scrolling Announcement" : "Home Banner"} जोड़ें</h3>
      <div class="be-grid-2">
        <div class="be-field"><label>शीर्षक / सूचना टेक्स्ट *</label><input name="title" required placeholder="${defaultPlacement === "header" ? "स्क्रॉलिंग सूचना लिखें..." : "बैनर शीर्षक लिखें..."}" /></div>
        <div class="be-field"><label>टैग / बैज</label><input name="tag" placeholder="उदा. विशेष सूचना" /></div>
      </div>
      ${
        defaultPlacement !== "header"
          ? `<div class="be-field"><label>विवरण / उप-शीर्षक</label><input name="sub" placeholder="संक्षिप्त विवरण" /></div>
             <div class="be-grid-2">
               <div class="be-field"><label>प्रीसेट इमेज</label><select name="image"><option value="./assets/banner-hero.jpg">भगवा-मैरून कमल बैनर</option><option value="./assets/banner-education.jpg">शिक्षा व पुस्तक बैनर</option><option value="./assets/banner-unity.jpg">दीपक व एकता बैनर</option></select></div>
               <div class="be-field"><label>या नई इमेज अपलोड करें</label><input name="imageFile" type="file" accept="image/*" /></div>
             </div>
             <div class="be-field"><label>क्लिक लिंक URL (वैकल्पिक)</label><input name="linkUrl" type="url" placeholder="https://..." /></div>`
          : `<input type="hidden" name="image" value="" /><input type="hidden" name="sub" value="" />`
      }
      <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">+ जोड़ें व प्रकाशित करें</button>
    </form>
    ${list
      .map((b) =>
        editBannerId === b.id
          ? `<form class="be-card be-stack-sm" data-form="adm-save-banner" style="border:2px solid var(--be-gold)">
              <input type="hidden" name="id" value="${esc(b.id)}" />
              <input type="hidden" name="placement" value="${esc(b.placement)}" />
              <div class="be-grid-2">
                <div class="be-field"><label>शीर्षक / टेक्स्ट *</label><input name="title" value="${esc(b.title)}" required /></div>
                <div class="be-field"><label>टैग</label><input name="tag" value="${esc(b.tag || "")}" /></div>
              </div>
              ${
                defaultPlacement !== "header"
                  ? `<div class="be-field"><label>विवरण</label><input name="sub" value="${esc(b.sub || "")}" /></div>
                     <div class="be-grid-2">
                       <div class="be-field"><label>प्रीसेट इमेज</label><select name="image"><option value="${esc(b.image)}" selected>वर्तमान रखें</option><option value="./assets/banner-hero.jpg">कमल बैनर</option><option value="./assets/banner-education.jpg">शिक्षा बैनर</option><option value="./assets/banner-unity.jpg">एकता बैनर</option></select></div>
                       <div class="be-field"><label>नई इमेज अपलोड</label><input name="imageFile" type="file" accept="image/*" /></div>
                     </div>
                     <div class="be-field"><label>लिंक URL</label><input name="linkUrl" value="${esc(b.linkUrl || "")}" /></div>`
                  : `<input type="hidden" name="image" value="" /><input type="hidden" name="sub" value="" />`
              }
              <div class="be-row"><button type="submit" class="be-btn be-btn--green be-btn--sm">सेव करें</button><button type="button" class="be-btn be-btn--sm" data-act="adm-design-tab" data-tab="${esc(tab)}">रद्द</button></div>
            </form>`
          : `<div class="be-card be-row-between">
              <div class="be-row" style="flex:1;min-width:190px">
                ${defaultPlacement !== "header" && safeUrl(b.image) ? `<img src="${esc(safeUrl(b.image))}" alt="" style="width:72px;height:44px;object-fit:cover;border-radius:8px;flex-shrink:0" />` : ""}
                <div><span class="be-chip ${b.active ? "be-chip--green" : "be-chip--red"}">${b.active ? "ON" : "OFF"}</span> <b>${esc(b.title)}</b>${b.sub ? `<br/><small class="be-hint">${esc(b.sub)}</small>` : ""}</div>
              </div>
              <div class="be-row">
                ${orderBtns("banners", b.id)}
                <button type="button" class="be-btn be-btn--sm" data-act="adm-design-edit-banner" data-id="${b.id}" data-tab="${esc(tab)}">Edit</button>
                <button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-banner" data-id="${b.id}">${b.active ? "OFF" : "ON"}</button>
                <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-del-banner" data-id="${b.id}">हटाएँ</button>
              </div>
            </div>`
      )
      .join("") || `<p class="be-hint">अभी कोई आइटम नहीं जुड़ा है।</p>`}
  `;

  return `
    <div class="be-stack">
      ${modHead("HEADER, BRANDING & DESIGN", "home", "User होम देखें ↗")}
      <div class="be-tabs">
        ${tabs.map(([k, l]) => `<button type="button" class="be-tab ${k === tab ? "is-active" : ""}" data-act="adm-design-tab" data-tab="${k}">${l}</button>`).join("")}
      </div>

      ${
        tab === "branding"
          ? `<form class="be-card be-stack-sm" data-form="adm-save-branding">
              <div class="be-row" style="gap:14px">
                <img src="${esc(safeUrl(s.logoUrl) || "./assets/emblem-round.png")}" alt="Logo" style="width:72px;height:72px;border-radius:50%;border:2px solid #D4AF37;object-fit:cover" />
                <div class="be-field" style="flex:1">
                  <label>वेबसाइट लोगो बदलें / Upload करें</label>
                  <input name="logoFile" type="file" accept="image/*" />
                </div>
              </div>
              <div class="be-grid-2">
                <div class="be-field"><label>Header नाम (हिंदी) *</label><input name="appName" value="${esc(s.appName || "")}" required /></div>
                <div class="be-field"><label>English Name</label><input name="appNameEn" value="${esc(s.appNameEn || "")}" /></div>
              </div>
              <div class="be-field"><label>टैगलाइन (Tagline)</label><input name="tagline" value="${esc(s.tagline || "")}" /></div>
              <input type="hidden" name="helplinePhone" value="${esc(s.helplinePhone || "")}" />
              <input type="hidden" name="officeAddress" value="${esc(s.officeAddress || "")}" />
              <input type="hidden" name="supportEmail" value="${esc(s.supportEmail || "")}" />
              <input type="hidden" name="supportWhatsApp" value="${esc(s.supportWhatsApp || "")}" />
              <input type="hidden" name="appDownloadUrl" value="${esc(s.appDownloadUrl || "")}" />
              <input type="hidden" name="footerNote" value="${esc(s.footerNote || "")}" />
              <input type="hidden" name="shareMessage" value="${esc(s.shareMessage || "")}" />
              <div class="be-row">
                <button type="submit" class="be-btn be-btn--primary be-btn--sm">सेव करें</button>
                <span class="be-hint">Address व Phone बदलने के लिए अलग <b>Address एवं Contact</b> बटन इस्तेमाल करें।</span>
              </div>
            </form>
            <div class="be-card">
              <h3 class="be-card__title">Header त्वरित ON/OFF</h3>
              <div class="be-switch-row"><div><b>Scrolling Announcement पट्टी (Ticker)</b></div><button type="button" class="be-toggle" role="switch" aria-checked="${s.headerTickerEnabled ? "true" : "false"}" data-act="adm-toggle-setting" data-key="headerTickerEnabled"></button></div>
              <div class="be-switch-row"><div><b>Header INSTALL NOW बटन</b></div><button type="button" class="be-toggle" role="switch" aria-checked="${s.installButtonEnabled ? "true" : "false"}" data-act="adm-toggle-setting" data-key="installButtonEnabled"></button></div>
            </div>`
          : ""
      }

      ${tab === "banners" ? renderBannerList(homeBanners, "carousel") : ""}
      ${tab === "side" ? renderBannerList(sideBanners, "side") : ""}
      ${
        tab === "ticker"
          ? `<div class="be-card be-row-between">
               <div><b>Scrolling Announcement (Header Ticker)</b><br/><small class="be-hint">चालू करने पर ऊपर Header में स्क्रॉलिंग सूचना दिखेगी।</small></div>
               <button type="button" class="be-toggle" role="switch" aria-checked="${s.headerTickerEnabled ? "true" : "false"}" data-act="adm-toggle-setting" data-key="headerTickerEnabled"></button>
             </div>
             ${renderBannerList(tickerBanners, "header")}`
          : ""
      }

      ${
        tab === "sections"
          ? `<div class="be-card be-stack-sm">
              <h3 class="be-card__title">Home Page सेक्शन ON/OFF व क्रम (▲ / ▼)</h3>
              ${secs
                .map(
                  (sec) => `<form class="be-row-between" data-form="adm-save-hsec" style="padding:10px 0;border-bottom:1px solid var(--be-border);flex-wrap:wrap">
                    <input type="hidden" name="id" value="${esc(sec.id)}" />
                    <div style="flex:1;min-width:200px">
                      <b>${esc(sec.label)}</b> <span class="be-chip ${sec.enabled ? "be-chip--green" : "be-chip--red"}">${sec.enabled ? "ON" : "OFF"}</span>
                      <input name="title" value="${esc(sec.title || "")}" style="display:block;width:100%;max-width:300px;min-height:34px;margin-top:4px;padding:0 10px;border:1px solid var(--be-border-strong);border-radius:8px" />
                    </div>
                    <div class="be-row">
                      ${orderBtns("homeSections", sec.id)}
                      <button type="submit" class="be-btn be-btn--green be-btn--sm">Save</button>
                      <button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-hsec" data-id="${sec.id}">${sec.enabled ? "ON → OFF" : "OFF → ON"}</button>
                    </div>
                  </form>`
                )
                .join("")}
            </div>`
          : ""
      }

      ${
        tab === "footer"
          ? `<form class="be-card be-stack-sm" data-form="adm-save-branding">
              <h3 class="be-card__title">Footer एवं Share Settings</h3>
              <p class="be-hint">गोपनीयता व साफ़ Home Design के लिए Footer पर Address/Phone नहीं दिखता।</p>
              <input type="hidden" name="appName" value="${esc(s.appName || "")}" />
              <input type="hidden" name="appNameEn" value="${esc(s.appNameEn || "")}" />
              <input type="hidden" name="tagline" value="${esc(s.tagline || "")}" />
              <input type="hidden" name="helplinePhone" value="${esc(s.helplinePhone || "")}" />
              <input type="hidden" name="officeAddress" value="${esc(s.officeAddress || "")}" />
              <input type="hidden" name="supportEmail" value="${esc(s.supportEmail || "")}" />
              <input type="hidden" name="supportWhatsApp" value="${esc(s.supportWhatsApp || "")}" />
              <div class="be-field"><label>Footer कॉपीराइट लाइन</label><input name="footerNote" value="${esc(s.footerNote || "")}" /></div>
              <div class="be-field"><label>Share लिंक URL</label><input name="appDownloadUrl" value="${esc(s.appDownloadUrl || "")}" /></div>
              <div class="be-field"><label>Share संदेश</label><textarea name="shareMessage">${esc(s.shareMessage || "")}</textarea></div>
              <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">सेव करें</button>
            </form>
            <div class="be-card">
              <h3 class="be-card__title">मुख्य Feature Buttons ON/OFF</h3>
              <div class="be-switch-row"><div><b>Home Feed दिखाएँ</b></div><button type="button" class="be-toggle" role="switch" aria-checked="${s.globalFeedEnabled ? "true" : "false"}" data-act="adm-toggle-setting" data-key="globalFeedEnabled"></button></div>
              <div class="be-switch-row"><div><b>निःशुल्क सदस्यता चालू</b></div><button type="button" class="be-toggle" role="switch" aria-checked="${s.membershipEnabled ? "true" : "false"}" data-act="adm-toggle-setting" data-key="membershipEnabled"></button></div>
              <div class="be-switch-row"><div><b>पदाधिकारी आवेदन चालू</b></div><button type="button" class="be-toggle" role="switch" aria-checked="${s.leaderApplyEnabled ? "true" : "false"}" data-act="adm-toggle-setting" data-key="leaderApplyEnabled"></button></div>
              <div class="be-switch-row"><div><b>Share Poster सुविधा</b></div><button type="button" class="be-toggle" role="switch" aria-checked="${s.sharePosterEnabled ? "true" : "false"}" data-act="adm-toggle-setting" data-key="sharePosterEnabled"></button></div>
            </div>`
          : ""
      }
    </div>
  `;
}

// ============================================================================
// 2. ADMIN MAIN OFFICE LISTING (Always Pinned on TOP of Home Page!)
// ============================================================================
export function modMainOffice(db) {
  const mo = db.mainOffice || {};
  return `
    <div class="be-stack">
      ${modHead("ADMIN MAIN OFFICE LISTING", "home", "Home पर सबसे ऊपर देखें ↗")}
      <div class="be-card be-row-between">
        <div>
          <b>प्रकाशन स्थिति:</b>
          <span class="be-chip ${mo.published ? "be-chip--green" : "be-chip--red"}">${mo.published ? "Published (Home पर सबसे ऊपर)" : "Unpublished"}</span>
          <span class="be-chip ${mo.active !== false ? "be-chip--green" : "be-chip--red"}">${mo.active !== false ? "ON" : "OFF"}</span>
        </div>
        <div class="be-row">
          <button type="button" class="be-btn be-btn--sm" data-act="adm-mo-toggle" data-key="published">${mo.published ? "Unpublish" : "Publish"}</button>
          <button type="button" class="be-btn be-btn--sm" data-act="adm-mo-toggle" data-key="active">${mo.active !== false ? "OFF" : "ON"}</button>
        </div>
      </div>

      <form class="be-card be-stack-sm" data-form="adm-save-mainoffice">
        <div class="be-field"><label>मुख्य शीर्षक (Heading) *</label><input name="title" value="${esc(mo.title || "")}" required /></div>
        <div class="be-field"><label>संदेश / विवरण (Text) *</label><textarea name="body" required style="min-height:95px">${esc(mo.body || "")}</textarea></div>
        <div class="be-grid-2">
          <div class="be-field"><label>Photo Upload / Change (वैकल्पिक)</label><input name="imageFile" type="file" accept="image/*" /></div>
          <div class="be-field"><label>Photo Ratio</label>
            <select name="aspectRatio">
              <option value="16:9" ${mo.aspectRatio === "16:9" ? "selected" : ""}>16:9 (Landscape)</option>
              <option value="1:1" ${mo.aspectRatio === "1:1" ? "selected" : ""}>1:1 (Square)</option>
              <option value="9:16" ${mo.aspectRatio === "9:16" ? "selected" : ""}>9:16 (Vertical)</option>
            </select>
          </div>
        </div>
        ${safeUrl(mo.image) ? `<div><img src="${esc(safeUrl(mo.image))}" alt="Main Office" style="max-width:260px;border-radius:12px;border:1px solid var(--be-border)" /><label class="be-row" style="font-size:12.5px;margin-top:6px"><input type="checkbox" name="removeImage" style="width:16px;height:16px" /> वर्तमान फ़ोटो हटाएँ</label></div>` : ""}
        <div class="be-field"><label>YouTube / Facebook Video Link (वैकल्पिक)</label><input name="videoUrl" type="url" value="${esc(mo.videoUrl || "")}" placeholder="https://youtu.be/... या https://www.facebook.com/..." /></div>
        <button type="submit" class="be-btn be-btn--primary" style="justify-self:start">${icon("check", 16)} Save व Home पर अपडेट करें</button>
      </form>
    </div>
  `;
}

// ============================================================================
// 3. ADMIN LISTING MANAGEMENT (Text / Video / Photo 1:1|16:9|9:16 + Create Listing on Behalf of Organization + Behalf-of-User + Approval Queue!)
// ============================================================================
export function modListingV2(db, params = {}) {
  const mode = params.mode || "text"; // text | video | live | photo | org | pending | all
  const sourceType = ["org", "admin", "behalf"].includes(params.sourceType) ? params.sourceType : "org";
  const editId = params.editListingId || "";
  const memberQuery = String(params.mq || "").trim().toLowerCase();
  const pendingList = (db.listings || []).filter((l) => l.status === "pending");
  const allItems = [...(db.listings || [])].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const liveItems = allItems.filter((l) => l.listingType === "live");
  const adminCreatedList = allItems.filter((l) => l.sourceType !== "user");
  const displayedList =
    mode === "pending"
      ? []
      : mode === "live"
      ? liveItems
      : mode === "org"
      ? adminCreatedList
      : allItems;

  const memberMatches = db.users
    .filter((u) => !memberQuery || `${u.name} ${u.mobile} ${u.memberNo || ""}`.toLowerCase().includes(memberQuery))
    .slice(0, 20);

  return `
    <div class="be-stack">
      ${modHead(`ADMIN LISTING MANAGEMENT (${allItems.length})`, "home", "Home पर देखें ↗")}

      <div class="be-row" style="gap:8px;flex-wrap:wrap">
        <button type="button" class="be-btn be-btn--primary be-btn--sm" data-act="adm-lst-mode" data-mode="text">➕ ADD NEW LISTING</button>
        <button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="adm-lst-mode" data-mode="pending">⏳ PENDING USER LISTINGS (${pendingList.length})</button>
      </div>

      <div class="be-tabs">
        <button type="button" class="be-tab ${mode === "text" ? "is-active" : ""}" data-act="adm-lst-mode" data-mode="text">📝 Text Listing</button>
        <button type="button" class="be-tab ${mode === "video" ? "is-active" : ""}" data-act="adm-lst-mode" data-mode="video">▶️ Video Link</button>
        <button type="button" class="be-tab ${mode === "live" ? "is-active" : ""}" data-act="adm-lst-mode" data-mode="live">🔴 LIVE LISTING (${liveItems.length})</button>
        <button type="button" class="be-tab ${mode === "org" ? "is-active" : ""}" data-act="adm-lst-mode" data-mode="org">🏢 Admin / संगठन (${adminCreatedList.length})</button>
        <button type="button" class="be-tab ${mode === "pending" ? "is-active" : ""}" data-act="adm-lst-mode" data-mode="pending">⏳ PENDING USER LISTINGS (${pendingList.length})</button>
        <button type="button" class="be-tab ${mode === "all" ? "is-active" : ""}" data-act="adm-lst-mode" data-mode="all">📋 सभी (${allItems.length})</button>
      </div>

      ${
        mode === "live"
          ? `<form class="be-card be-stack-sm" data-form="adm-add-listing-v2" style="border-left:4px solid #DC2626;background:linear-gradient(180deg,#FFFBFB,#FFFFFF)">
              <input type="hidden" name="listingType" value="live" />
              <input type="hidden" name="sourceType" value="org" />
              <h3 class="be-card__title">🔴 नई LIVE / RECORDED VIDEO LISTING जोड़ें</h3>
              <p class="be-hint" style="margin:0">YouTube Live या Recorded Video लिंक डालें। लाइव समाप्त होने के बाद आप एक क्लिक में <b>LIVE → RECORDED</b> बदलकर रिकॉर्डिंग इसी वेबसाइट पर सुरक्षित रख सकते हैं।</p>
              <div class="be-grid-2">
                <div class="be-field">
                  <label>वीडियो मोड (Mode) *</label>
                  <select name="videoMode">
                    <option value="live">🔴 LIVE (अभी लाइव चल रहा है)</option>
                    <option value="recorded">🎬 RECORDED VIDEO (रिकॉर्डेड वीडियो)</option>
                  </select>
                </div>
                <div class="be-field">
                  <label>वीडियो फ़ॉर्मेट (Aspect Ratio) *</label>
                  <select name="aspectRatio">
                    <option value="16:9">16:9 (Landscape / चौड़ा वीडियो)</option>
                    <option value="9:16">9:16 (Vertical / लंबा Reels/Shorts)</option>
                  </select>
                </div>
              </div>
              <div class="be-grid-2">
                <div class="be-field">
                  <label>शीर्षक (Title) *</label>
                  <input name="title" required minlength="3" placeholder="उदा. श्रीमद्भागवत महासत्संग — सीधा प्रसारण" />
                </div>
                <div class="be-field">
                  <label>प्रस्तुतकर्ता / Display Name *</label>
                  <input name="authorDisplayName" required value="ब्राह्मण एकता लाइव" placeholder="उदा. ब्राह्मण एकता लाइव" />
                </div>
              </div>
              <div class="be-field">
                <label>YouTube Live / Recorded या Facebook Video Link *</label>
                <input id="adm-live-url" name="videoUrl" type="text" inputmode="url" autocomplete="off" required placeholder="https://www.youtube.com/live/... या https://youtu.be/..." />
              </div>
              <div id="adm-live-preview"></div>
              <div class="be-grid-2">
                <div class="be-field">
                  <label>Thumbnail फ़ोटो अपलोड (वैकल्पिक, JPG/PNG/WebP)</label>
                  <input name="imageFile" type="file" accept="image/jpeg,image/png,image/webp" />
                  <small class="be-hint">खाली रखने पर YouTube का ऑटो थंबनेल उपयोग होगा।</small>
                </div>
                <div class="be-field">
                  <label>स्थिति (ON / OFF)</label>
                  <select name="published">
                    <option value="true">ON — तुरंत User Panel में दिखाएँ</option>
                    <option value="false">OFF — अभी छिपाएँ (Draft)</option>
                  </select>
                </div>
              </div>
              <div class="be-field">
                <label>विवरण (Description — वैकल्पिक)</label>
                <textarea name="description" style="min-height:68px" placeholder="कार्यक्रम का समय, स्थान या संक्षिप्त जानकारी..."></textarea>
              </div>
              <button type="submit" class="be-btn be-btn--primary" style="justify-self:start">🔴 LIVE / RECORDED लिस्टिंग प्रकाशित करें</button>
            </form>`
          : ""
      }

      ${
        ["text", "video", "photo"].includes(mode)
          ? `<form class="be-card be-stack-sm" data-form="adm-add-listing-v2">
              <input type="hidden" name="listingType" value="${esc(mode)}" />
              <h3 class="be-card__title">+ नई ${mode === "text" ? "TEXT" : mode === "video" ? "VIDEO LINK (YouTube/FB)" : "PHOTO"} LISTING बनाएँ</h3>

              <div class="be-card" style="background:#FFF8EB;border-color:rgba(212,175,55,.65);padding:12px">
                <b style="display:block;font-size:13px;color:#4A0B13;margin-bottom:8px">प्रकाशन स्रोत चुनें (Create Listing Mode)</b>
                <div class="be-row" style="gap:8px;margin-bottom:10px;flex-wrap:wrap">
                  <label class="be-chip be-chip--gold" style="cursor:pointer"><input type="radio" name="sourceType" value="org" ${sourceType === "org" ? "checked" : ""} data-act="adm-lst-src" data-src="org" data-mode="${mode}" /> 🏢 Create Listing on Behalf of Organization</label>
                  <label class="be-chip" style="cursor:pointer"><input type="radio" name="sourceType" value="admin" ${sourceType === "admin" ? "checked" : ""} data-act="adm-lst-src" data-src="admin" data-mode="${mode}" /> 🛡️ मुख्य Admin</label>
                  <label class="be-chip be-chip--sky" style="cursor:pointer"><input type="radio" name="sourceType" value="behalf" ${sourceType === "behalf" ? "checked" : ""} data-act="adm-lst-src" data-src="behalf" data-mode="${mode}" /> 👤 सदस्य की ओर से</label>
                </div>

                ${
                  sourceType === "org"
                    ? `<div class="be-stack-sm">
                         <div class="be-field">
                           <label>Display Name / प्रस्तुतकर्ता नाम *</label>
                           <input name="authorDisplayName" required placeholder="उदा. ब्राह्मण एकता राष्ट्रीय कार्यालय या संपादकीय मंडल" value="${esc(params.displayName || "")}" />
                         </div>
                         <small class="be-hint">ℹ️ User Panel पर यही Display Name दिखेगा। Public Panel पर कोई <b>DEMO</b> या <b>SAMPLE</b> लेबल नहीं दिखेगा, बल्कि स्पष्ट <b>"संगठन की ओर से"</b> बैज दिखेगा ताकि यह वास्तविक सदस्य की स्वयं की पोस्ट न मानी जाए।</small>
                       </div>`
                    : ""
                }

                ${
                  sourceType === "admin"
                    ? `<div class="be-stack-sm">
                         <div class="be-field">
                           <label>Display Name / प्रस्तुतकर्ता नाम (वैकल्पिक)</label>
                           <input name="authorDisplayName" placeholder="खाली रखने पर संगठन नाम दिखेगा" />
                         </div>
                         <small class="be-hint">ℹ️ Public Panel पर <b>"आधिकारिक प्रकाशन"</b> बैज दिखेगा और Admin रिकॉर्ड सुरक्षित रहेगा।</small>
                       </div>`
                    : ""
                }

                ${
                  sourceType === "behalf"
                    ? `<div class="be-stack-sm">
                         <div class="be-row" style="gap:6px">
                           <input id="lst-member-search" placeholder="नाम या मोबाइल नंबर से सदस्य खोजें..." value="${esc(params.mq || "")}" style="flex:1;min-height:36px;padding:0 10px;border:1px solid var(--be-border-strong);border-radius:8px" />
                           <button type="button" class="be-btn be-btn--sm" data-act="adm-lst-search-member" data-mode="${mode}">खोजें</button>
                         </div>
                         <div class="be-grid-2">
                           <div class="be-field"><label>मौजूदा सदस्य चुनें (वैकल्पिक)</label>
                             <select name="targetUserId">
                               <option value="">— कोई सदस्य चुनें —</option>
                               ${memberMatches.map((m) => `<option value="${esc(m.id)}">${esc(m.name)} (+91 ${esc(m.mobile)})</option>`).join("")}
                             </select>
                           </div>
                           <div class="be-field"><label>या Display Name लिखें</label><input name="authorDisplayName" placeholder="उदा. पं. दिनेश तिवारी" /></div>
                         </div>
                         <small class="be-hint">ℹ️ इस पर <b>"Admin द्वारा प्रस्तुत"</b> बैज व बनाने वाले Admin का Audit रिकॉर्ड सुरक्षित रहेगा।</small>
                       </div>`
                    : ""
                }
              </div>

              <div class="be-field"><label>शीर्षक (Heading) *</label><input name="title" required placeholder="लिस्टिंग शीर्षक..." /></div>
              ${
                mode === "video"
                  ? `<div class="be-field"><label>YouTube / Facebook Video Link *</label><input id="adm-video-url" name="videoUrl" type="text" inputmode="url" autocomplete="off" required placeholder="https://youtu.be/... या https://www.facebook.com/watch/?v=..." /><small class="be-hint">जहाँ समर्थित हो, वीडियो वेबसाइट के अंदर ही Embed होकर Play होगा; साथ ही Open विकल्प हमेशा दिखेगा।</small></div>
                     <div id="adm-video-preview"></div>`
                  : ""
              }
              ${
                mode === "photo"
                  ? `<div class="be-grid-2">
                       <div class="be-field"><label>Photo Upload करें *</label><input name="imageFile" type="file" accept="image/*" /></div>
                       <div class="be-field"><label>Image Ratio चुनें</label>
                         <select name="aspectRatio">
                           <option value="16:9">16:9 (Landscape)</option>
                           <option value="1:1">1:1 (Square)</option>
                           <option value="9:16">9:16 (Vertical / Story)</option>
                         </select>
                       </div>
                     </div>`
                  : ""
              }
              <div class="be-field"><label>विवरण (Description) ${mode === "text" ? "*" : ""}</label><textarea name="description" ${mode === "text" ? "required" : ""} style="min-height:80px"></textarea></div>
              <div class="be-grid-2">
                <div class="be-field"><label>स्थान (वैकल्पिक)</label><input name="location" placeholder="शहर / राज्य" /></div>
                <div class="be-field"><label>प्रकाशन स्थिति</label><select name="published"><option value="true">तुरंत Publish करें</option><option value="false">Draft रखें (Unpublished)</option></select></div>
              </div>
              <button type="submit" class="be-btn be-btn--primary" style="justify-self:start">+ लिस्टिंग सेव करें</button>
            </form>`
          : ""
      }

      ${
        mode === "org"
          ? `<div class="be-alert be-alert--info">
               <span>🏢 यहाँ केवल <b>Admin / संगठन की ओर से बनाई गई सभी Listings</b> का सुरक्षित रिकॉर्ड है। भविष्य में वास्तविक Users की Listings आने पर आप किसी भी पुरानी Listing को आसानी से <b>Edit, Unpublish या Delete</b> कर सकते हैं।</span>
             </div>`
          : ""
      }

      ${
        mode === "pending"
          ? pendingList.length
            ? pendingList
                .map((l) =>
                  editId === l.id
                    ? `<form class="be-card be-stack-sm" data-form="adm-save-listing" style="border:2px solid var(--be-gold)">
                        <input type="hidden" name="id" value="${esc(l.id)}" />
                        <input type="hidden" name="existingListingType" value="${esc(l.listingType || "")}" />
                        <input type="hidden" name="returnMode" value="pending" />
                        <h3 class="be-card__title">✏️ लंबित User लिस्टिंग संपादित करें</h3>
                        <div class="be-grid-2">
                          <div class="be-field"><label>शीर्षक *</label><input name="title" value="${esc(l.title)}" required /></div>
                          <div class="be-field"><label>Display Name</label><input name="authorDisplayName" value="${esc(l.authorDisplayName || "")}" /></div>
                          <div class="be-field"><label>YouTube / Facebook Video Link</label><input name="videoUrl" type="text" inputmode="url" value="${esc(l.videoUrl || "")}" /></div>
                          <div class="be-field"><label>स्थान</label><input name="location" value="${esc(l.location || "")}" /></div>
                        </div>
                        <div class="be-field"><label>विवरण</label><textarea name="description">${esc(l.description || "")}</textarea></div>
                        <div class="be-row"><button type="submit" class="be-btn be-btn--green be-btn--sm">Save करें</button><button type="button" class="be-btn be-btn--sm" data-act="adm-lst-mode" data-mode="pending">रद्द</button></div>
                      </form>`
                    : `<div class="be-card be-stack-sm" style="border-left:4px solid var(--be-saffron)">
                        <div class="be-row-between" style="gap:8px;flex-wrap:wrap">
                          <div>${sourceBadgeHtml(l, { forAdmin: true })} <span class="be-chip">${esc(l.listingType === "video" ? "Video" : "Text")}</span> <b>${esc(l.title)}</b><br/><small class="be-hint">${esc(l.authorDisplayName || "")} · ${esc(l.location || "")}</small></div>
                          <div class="be-row" style="gap:5px">
                            <button type="button" class="be-btn be-btn--sm" data-act="open-listing" data-id="${l.id}">👁️ View</button>
                            <button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="adm-edit-listing" data-id="${l.id}" data-mode="pending">Edit</button>
                            <button type="button" class="be-btn be-btn--green be-btn--sm" data-act="adm-approve-listing" data-id="${l.id}">✓ Approve & Publish</button>
                            <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-status-listing" data-id="${l.id}" data-status="rejected">Reject</button>
                            <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-del-listing" data-id="${l.id}">Delete</button>
                          </div>
                        </div>
                        ${l.description ? `<p class="be-hint">${esc(l.description)}</p>` : ""}
                        ${l.videoUrl ? videoPreviewMarkup(l.videoUrl) : ""}
                      </div>`
                )
                .join("")
            : `<div class="be-card"><p class="be-hint">✅ अभी कोई लंबित User Listing नहीं है।</p></div>`
          : ""
      }

      ${
        mode === "live" && liveItems.length === 0
          ? `<div class="be-card"><p class="be-hint">अभी कोई LIVE या RECORDED वीडियो लिस्टिंग नहीं जोड़ी गई है। ऊपर फ़ॉर्म से जोड़ें।</p></div>`
          : ""
      }

      ${displayedList
        .map((l) =>
          editId === l.id
            ? `<form class="be-card be-stack-sm" data-form="adm-save-listing" style="border:2px solid var(--be-gold)">
                <input type="hidden" name="id" value="${esc(l.id)}" />
                <input type="hidden" name="existingListingType" value="${esc(l.listingType || "")}" />
                <h3 class="be-card__title">✏️ ${l.listingType === "live" ? "LIVE / RECORDED लिस्टिंग संपादित करें" : "लिस्टिंग संपादित करें"} ${sourceBadgeHtml(l, { forAdmin: true })}</h3>
                <div class="be-grid-2">
                  <div class="be-field"><label>शीर्षक *</label><input name="title" value="${esc(l.title)}" required /></div>
                  <div class="be-field"><label>Display Name / प्रस्तुतकर्ता नाम</label><input name="authorDisplayName" value="${esc(l.authorDisplayName || "")}" /></div>
                  ${
                    l.listingType === "live"
                      ? `<div class="be-field"><label>वीडियो मोड (LIVE ↔ RECORDED)</label>
                           <select name="videoMode">
                             <option value="live" ${l.videoMode !== "recorded" ? "selected" : ""}>🔴 LIVE</option>
                             <option value="recorded" ${l.videoMode === "recorded" ? "selected" : ""}>🎬 RECORDED VIDEO</option>
                           </select>
                         </div>`
                      : ""
                  }
                  <div class="be-field"><label>YouTube / Facebook Video Link</label><input name="videoUrl" type="text" inputmode="url" value="${esc(l.videoUrl || "")}" /></div>
                  <div class="be-field"><label>Video / Image Ratio</label>
                    <select name="aspectRatio">
                      <option value="16:9" ${l.aspectRatio === "16:9" ? "selected" : ""}>16:9 (Landscape)</option>
                      <option value="9:16" ${l.aspectRatio === "9:16" ? "selected" : ""}>9:16 (Vertical)</option>
                      ${l.listingType !== "live" ? `<option value="1:1" ${l.aspectRatio === "1:1" ? "selected" : ""}>1:1</option>` : ""}
                    </select>
                  </div>
                  <div class="be-field"><label>${l.listingType === "live" ? "नया Thumbnail Upload (वैकल्पिक)" : "नई Photo Upload (वैकल्पिक)"}</label><input name="imageFile" type="file" accept="image/jpeg,image/png,image/webp" /></div>
                  <div class="be-field"><label>स्थान</label><input name="location" value="${esc(l.location || "")}" /></div>
                </div>
                ${l.image ? `<label style="display:flex;align-items:center;gap:6px;font-size:12px"><input type="checkbox" name="removeImage" value="1" /> वर्तमान Thumbnail / फ़ोटो हटाएँ</label>` : ""}
                <div class="be-field"><label>विवरण</label><textarea name="description">${esc(l.description || "")}</textarea></div>
                <div class="be-row"><button type="submit" class="be-btn be-btn--green be-btn--sm">Save करें</button><button type="button" class="be-btn be-btn--sm" data-act="adm-lst-mode" data-mode="${esc(mode)}">रद्द</button></div>
              </form>`
            : `<div class="be-card be-stack-sm" ${l.listingType === "live" && l.videoMode !== "recorded" ? 'style="border-left:4px solid #DC2626"' : ""}>
                <div class="be-row-between" style="gap:8px;flex-wrap:wrap">
                  <div class="be-row" style="flex:1;min-width:200px">
                    ${safeUrl(l.image) ? `<img src="${esc(safeUrl(l.image))}" alt="" style="width:68px;height:46px;object-fit:cover;border-radius:8px;flex-shrink:0" />` : ""}
                    <div>
                      <b>${esc(l.title)}</b>
                      <div class="be-row" style="gap:4px;margin:4px 0">
                        ${
                          l.listingType === "live"
                            ? l.videoMode === "recorded"
                              ? `<span class="be-chip be-chip--sky">🎬 RECORDED · ${esc(l.aspectRatio || "16:9")}</span>`
                              : `<span class="be-live-inline-chip"><i class="be-live-dot"></i>LIVE · ${esc(l.aspectRatio || "16:9")}</span>`
                            : ""
                        }
                        ${sourceBadgeHtml(l, { forAdmin: true })}
                        <span class="be-chip">${esc(l.listingType || "text")}${l.listingType === "photo" ? ` · ${esc(l.aspectRatio || "16:9")}` : ""}</span>
                        <span class="be-chip ${l.status === "approved" ? "be-chip--green" : l.status === "rejected" ? "be-chip--red" : "be-chip--saffron"}">${esc(l.status)}</span>
                        <span class="be-chip ${l.published ? "be-chip--green" : "be-chip--red"}">${l.published ? "ON (Live)" : "OFF"}</span>
                      </div>
                      <small class="be-muted">Display Name: <b>${esc(l.authorDisplayName || "—")}</b>${l.createdByAdminName && l.sourceType !== "user" ? ` · Admin रिकॉर्ड: ${esc(l.createdByAdminName)} (${esc(l.createdByAdminRole)})` : ""}${l.createdAt ? ` · ${new Date(l.createdAt).toLocaleDateString("en-IN")}` : ""}</small>
                    </div>
                  </div>
                  <div class="be-row">
                    ${
                      l.listingType === "live"
                        ? `<button type="button" class="be-btn ${l.videoMode === "recorded" ? "be-btn--primary" : "be-btn--gold"} be-btn--sm" data-act="adm-toggle-live-mode" data-id="${l.id}">${l.videoMode === "recorded" ? "🔴 LIVE करें" : "🎬 RECORDED करें"}</button>`
                        : ""
                    }
                    <button type="button" class="be-btn be-btn--sm" data-act="adm-edit-listing" data-id="${l.id}">Edit</button>
                    ${l.status !== "approved" ? `<button type="button" class="be-btn be-btn--green be-btn--sm" data-act="adm-approve-listing" data-id="${l.id}">Approve</button>` : ""}
                    <button type="button" class="be-btn be-btn--sm" data-act="adm-toggle-listing" data-id="${l.id}">${l.published ? "OFF करें" : "ON करें"}</button>
                    <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-del-listing" data-id="${l.id}">Delete</button>
                  </div>
                </div>
              </div>`
        )
        .join("")}
    </div>
  `;
}

// ============================================================================
// 4. पदाधिकारी MANAGEMENT (Priority Fix: Search Member + Photo + Move Up/Down!)
// ============================================================================
export function modOfficersV2(db, params = {}) {
  const q = String(params.q || "").toLowerCase();
  const editId = params.editOfficerId || "";
  const activeDesigs = (db.designations || []).filter((d) => d.active);
  const matchingUsers = db.users.filter((u) => !q || `${u.name} ${u.mobile} ${u.memberNo || ""}`.toLowerCase().includes(q));
  const officers = (db.leaderApps || [])
    .filter((a) => a.status === "approved")
    .sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));

  return `
    <div class="be-stack">
      ${modHead(`पदाधिकारी MANAGEMENT (${officers.length})`, "leaders", "User पदाधिकारी सूची देखें ↗")}

      <form class="be-card be-stack-sm" data-form="adm-appoint-officer">
        <h3 class="be-card__title">➕ सदस्य को पदाधिकारी नियुक्त करें (ID Card स्वतः अपडेट होगा)</h3>
        <div class="be-row" style="gap:8px">
          <input id="off-member-q" value="${esc(params.q || "")}" placeholder="नाम या मोबाइल नंबर से सदस्य खोजें..." style="flex:1;min-height:38px;padding:0 12px;border:1px solid var(--be-border-strong);border-radius:10px" />
          <button type="button" class="be-btn be-btn--sm" data-act="adm-off-search">खोजें</button>
        </div>
        <div class="be-grid-2">
          <div class="be-field"><label>सदस्य चुनें *</label>
            <select name="userId" required>
              <option value="">— सदस्य चुनें —</option>
              ${matchingUsers.map((u) => `<option value="${esc(u.id)}" ${params.preselectUserId === u.id ? "selected" : ""}>${esc(u.name)} (+91 ${esc(u.mobile)})${u.memberNo ? ` · ${u.memberNo}` : ""}</option>`).join("")}
            </select>
          </div>
          <div class="be-field"><label>पदनाम (Designation) *</label>
            <select name="designation" required>
              ${activeDesigs.map((d) => `<option value="${esc(d.name)}">${esc(d.name)}</option>`).join("")}
            </select>
          </div>
          <div class="be-field"><label>स्तर (Level)</label>
            <select name="level">${ORG_LEVELS.map((l) => `<option value="${l.id}">${esc(l.hi)}</option>`).join("")}</select>
          </div>
          <div class="be-field"><label>पदाधिकारी Photo Upload (वैकल्पिक)</label><input name="photoFile" type="file" accept="image/*" /></div>
        </div>
        <div class="be-field"><label>परिचय / क्षेत्र टिप्पणी</label><input name="bio" placeholder="संक्षिप्त कार्य विवरण" /></div>
        <button type="submit" class="be-btn be-btn--primary be-btn--sm" style="justify-self:start">${icon("award", 16)} पदाधिकारी नियुक्त करें व Save करें</button>
      </form>

      <div class="be-stack-sm">
        <h3 style="color:#4A0B13">नियुक्त पदाधिकारी सूची (▲ / ▼ से क्रम बदलें — User Panel पर यही क्रम दिखेगा)</h3>
        ${
          officers.length
            ? officers
                .map((a, idx) => {
                  const u = db.users.find((x) => x.id === a.userId);
                  const photo = a.photo || u?.photo || "";
                  return editId === a.id
                    ? `<form class="be-card be-stack-sm" data-form="adm-save-officer" style="border:2px solid var(--be-gold)">
                        <input type="hidden" name="appId" value="${esc(a.id)}" />
                        <div class="be-grid-2">
                          <div class="be-field"><label>नाम *</label><input name="userName" value="${esc(a.userName)}" required /></div>
                          <div class="be-field"><label>पदनाम *</label><select name="designation">${activeDesigs.map((d) => `<option value="${esc(d.name)}" ${a.designation === d.name ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select></div>
                          <div class="be-field"><label>स्तर</label><select name="level">${ORG_LEVELS.map((l) => `<option value="${l.id}" ${a.level === l.id ? "selected" : ""}>${esc(l.hi)}</option>`).join("")}</select></div>
                          <div class="be-field"><label>नई Photo Upload</label><input name="photoFile" type="file" accept="image/*" /></div>
                        </div>
                        <div class="be-field"><label>परिचय</label><input name="bio" value="${esc(a.bio || "")}" /></div>
                        <div class="be-row"><button type="submit" class="be-btn be-btn--green be-btn--sm">Save करें</button><button type="button" class="be-btn be-btn--sm" data-act="admin-mod" data-mod="officers">रद्द</button></div>
                      </form>`
                    : `<div class="be-card be-row-between" data-officer-row="${esc(a.id)}">
                        <div class="be-row" style="flex:1;min-width:200px">
                          <span class="be-chip be-chip--gold" style="font-weight:800">#${idx + 1}</span>
                          ${avatarHtml({ name: a.userName, photo })}
                          <div>
                            <b>${esc(a.userName)}</b>
                            <br/><span class="be-chip be-chip--gold" style="font-size:10.5px">${esc(a.designation)}</span>
                            <br/><small class="be-muted">${esc(a.area)} · ${esc(a.officerNo)}</small>
                          </div>
                        </div>
                        <div class="be-row">
                          <button type="button" class="be-ord-btn" data-act="adm-officer-move" data-id="${esc(a.id)}" data-dir="-1" title="ऊपर ले जाएँ" ${idx === 0 ? "disabled" : ""}>▲</button>
                          <button type="button" class="be-ord-btn" data-act="adm-officer-move" data-id="${esc(a.id)}" data-dir="1" title="नीचे ले जाएँ" ${idx === officers.length - 1 ? "disabled" : ""}>▼</button>
                          <button type="button" class="be-btn be-btn--sm" data-act="adm-edit-officer" data-id="${esc(a.id)}">Edit</button>
                          <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-remove-officer" data-id="${esc(a.id)}">पद हटाएँ</button>
                        </div>
                      </div>`;
                })
                .join("")
            : `<div class="be-card"><p class="be-hint">अभी कोई नियुक्त पदाधिकारी नहीं है। ऊपर से किसी सदस्य को नियुक्त करें।</p></div>`
        }
      </div>
    </div>
  `;
}

// ============================================================================
// 5. ELECTION / POLL MANAGEMENT — DYNAMIC UNLIMITED CANDIDATES + START/END TIME
// ============================================================================
function toLocalDateTimeInput(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function pollOptRowHtml(idx, opt = {}) {
  const thumb = safeUrl(opt.photo || "");
  return `
    <div class="be-poll-opt-row" data-opt-row>
      <input type="hidden" name="optId[]" value="${esc(opt.id || "")}" />
      <input type="hidden" name="optExistingPhoto[]" value="${esc(opt.photo || "")}" />
      <span class="be-poll-opt-num">#${idx + 1}</span>
      <div class="be-poll-opt-thumb">
        ${thumb ? `<img src="${esc(thumb)}" alt="" />` : `<span>📷</span>`}
      </div>
      <div class="be-poll-opt-fields">
        <input name="optName[]" value="${esc(opt.name || "")}" placeholder="उम्मीदवार / विकल्प का नाम *" required />
        <input class="be-poll-opt-file" name="optPhoto_${idx}" data-opt-file type="file" accept="image/jpeg,image/png,image/webp" title="उम्मीदवार फ़ोटो (JPG/PNG/WebP)" />
      </div>
      <button type="button" class="be-btn be-btn--danger be-btn--sm be-poll-rm-btn" data-act="adm-poll-rm-opt" title="उम्मीदवार हटाएँ">✕</button>
    </div>
  `;
}

export function modPolls(db, params = {}) {
  const polls = db.polls || [];
  const editPollId = params.editPollId || "";
  const editing = editPollId ? polls.find((p) => p.id === editPollId) : null;
  const formOpts = editing && (editing.options || []).length
    ? editing.options
    : [{ name: "" }, { name: "" }, { name: "" }, { name: "" }];
  const formName = editing ? "adm-save-poll" : "adm-add-poll";

  return `
    <div class="be-stack">
      ${modHead(`ELECTION / POLL MANAGEMENT (${polls.length})`, "home", "User Poll देखें ↗")}
      <form class="be-card be-stack-sm" data-form="${formName}" id="poll-create-form">
        ${editing ? `<input type="hidden" name="pollId" value="${esc(editing.id)}" />` : ""}
        <div class="be-row-between">
          <h3 class="be-card__title" style="margin:0">${editing ? `✏️ Poll संपादित करें: ${esc(editing.heading)}` : "🗳️ नया Election / Poll बनाएँ (असीमित उम्मीदवार)"}</h3>
          ${editing ? `<button type="button" class="be-btn be-btn--sm" data-act="admin-mod" data-mod="polls">नया बनाएँ</button>` : ""}
        </div>
        <div class="be-grid-2">
          <div class="be-field"><label>चुनाव / पोल Heading *</label><input name="heading" value="${esc(editing?.heading || "")}" required placeholder="उदा. जिला युवा अध्यक्ष चुनाव 2026" /></div>
          <div class="be-field"><label>पद / विषय (Post / Subject)</label><input name="subject" value="${esc(editing?.subject || "")}" placeholder="उदा. जिला युवा अध्यक्ष" /></div>
        </div>
        <div class="be-field"><label>मतदान का सवाल (Question)</label><input name="question" value="${esc(editing?.question || "")}" placeholder="उदा. अपना पसंदीदा उम्मीदवार चुनें" /></div>

        <div class="be-grid-3">
          <div class="be-field"><label>प्रारंभ समय (Start Time — वैकल्पिक)</label><input name="startAtInput" type="datetime-local" value="${esc(editing?.startAt ? toLocalDateTimeInput(editing.startAt) : "")}" /></div>
          <div class="be-field"><label>समाप्ति समय (End Time — वैकल्पिक)</label><input name="endAtInput" type="datetime-local" value="${esc(editing?.endAt ? toLocalDateTimeInput(editing.endAt) : "")}" /></div>
          <div class="be-field"><label>या त्वरित अवधि (घंटे)</label>
            <select name="durationHours">
              <option value="24" ${(editing?.durationHours || 24) == 24 ? "selected" : ""}>24 घंटे</option>
              <option value="48" ${editing?.durationHours == 48 ? "selected" : ""}>48 घंटे</option>
              <option value="72" ${editing?.durationHours == 72 ? "selected" : ""}>72 घंटे (3 दिन)</option>
              <option value="168" ${editing?.durationHours == 168 ? "selected" : ""}>7 दिन</option>
            </select>
          </div>
        </div>

        <div class="be-stack-sm">
          <div class="be-row-between">
            <b style="font-size:13px;color:#4A0B13">उम्मीदवार / विकल्प (<span id="poll-opt-count">${formOpts.length}</span> · कोई सीमा नहीं — 4, 6, 10, 12+ जोड़ें)</b>
            <button type="button" class="be-btn be-btn--gold be-btn--sm" data-act="adm-poll-add-opt">+ उम्मीदवार जोड़ें</button>
          </div>
          <div id="poll-options-list" class="be-stack-sm">
            ${formOpts.map((opt, idx) => pollOptRowHtml(idx, opt)).join("")}
          </div>
          <small class="be-hint">💡 प्रत्येक उम्मीदवार की फ़ोटो वैकल्पिक है (JPG/PNG/WebP · अधिकतम 5 MB)।</small>
        </div>

        <label class="be-row" style="font-size:12.5px"><input type="checkbox" name="showResults" ${editing ? (editing.showResults ? "checked" : "") : "checked"} style="width:16px;height:16px" /> मतदान के बाद सदस्यों को प्रतिशत / परिणाम दिखाएँ</label>
        <div class="be-row">
          <button type="submit" class="be-btn be-btn--primary">${editing ? "💾 बदलाव Save करें" : "🗳️ Election / Poll प्रकाशित करें"}</button>
          ${editing ? `<button type="button" class="be-btn be-btn--sm" data-act="admin-mod" data-mod="polls">रद्द करें</button>` : ""}
        </div>
      </form>

      ${
        polls.length
          ? polls
              .map((p) => {
                const total = (p.options || []).reduce((acc, o) => acc + Number(o.votes || 0), 0);
                const now = Date.now();
                const statusText = p.status !== "active" ? "Closed" : p.startAt && now < p.startAt ? "Scheduled" : p.endAt && now > p.endAt ? "Ended" : "Active";
                return `<div class="be-card be-stack-sm">
                  <div class="be-row-between">
                    <div>
                      <b>${esc(p.heading)}</b>
                      <div class="be-row" style="gap:5px;margin-top:4px">
                        <span class="be-chip ${statusText === "Active" ? "be-chip--green" : statusText === "Scheduled" ? "be-chip--sky" : "be-chip--red"}">${statusText}</span>
                        <span class="be-chip be-chip--gold">${(p.options || []).length} उम्मीदवार · ${total} मत</span>
                        <span class="be-chip">${p.showResults ? "Results ON" : "Results OFF"}</span>
                      </div>
                      <small class="be-muted">प्रारंभ: ${new Date(p.startAt || p.createdAt).toLocaleString("en-IN")} · समाप्ति: ${new Date(p.endAt).toLocaleString("en-IN")}</small>
                    </div>
                    <div class="be-row">
                      <button type="button" class="be-btn be-btn--sm be-btn--gold" data-act="adm-edit-poll" data-id="${p.id}">Edit</button>
                      <button type="button" class="be-btn be-btn--sm" data-act="adm-poll-toggle" data-id="${p.id}">${p.status === "active" ? "Close" : "Reopen"}</button>
                      <button type="button" class="be-btn be-btn--sm" data-act="adm-poll-results" data-id="${p.id}">${p.showResults ? "Hide Results" : "Show Results"}</button>
                      <button type="button" class="be-btn be-btn--danger be-btn--sm" data-act="adm-poll-del" data-id="${p.id}">Delete</button>
                    </div>
                  </div>
                  <div class="be-stack-sm ${(p.options || []).length > 6 ? "be-poll-opts--scroll" : ""}">
                    ${(p.options || []).map((o, i) => `<div class="be-row-between" style="font-size:12.5px;gap:8px"><div class="be-row" style="gap:6px">${safeUrl(o.photo) ? `<img src="${esc(safeUrl(o.photo))}" alt="" style="width:24px;height:24px;border-radius:50%;object-fit:cover" />` : ""}<span><b>#${i + 1}</b> ${esc(o.name)}</span></div><b>${o.votes || 0} मत (${total ? Math.round(((o.votes || 0) / total) * 100) : 0}%)</b></div>`).join("")}
                  </div>
                </div>`;
              })
              .join("")
          : `<div class="be-card"><p class="be-hint">अभी कोई Election / Poll नहीं बनाया गया है।</p></div>`
      }
    </div>
  `;
}

// ============================================================================
// 6. ADDRESS एवं CONTACT SETTINGS (Displayed ONLY on User Profile Page!)
// ============================================================================
export function modContact(db) {
  const s = db.settings || {};
  return `
    <div class="be-stack">
      ${modHead("ADDRESS एवं CONTACT SETTINGS", "profile", "User Profile पर देखें ↗")}
      <div class="be-alert be-alert--info">
        <span>ℹ️ यह Address, Phone और Contact जानकारी <b>केवल User Profile Page</b> पर दिखाई देगी — <b>Home Page या Home Footer</b> पर बिल्कुल नहीं।</span>
      </div>
      <form class="be-card be-stack-sm" data-form="adm-save-contact">
        <div class="be-field"><label>Office Address (कार्यालय पता)</label><textarea name="officeAddress" placeholder="पूरा कार्यालय पता लिखें...">${esc(s.officeAddress || "")}</textarea></div>
        <div class="be-grid-2">
          <div class="be-field"><label>Office Phone Number</label><input name="helplinePhone" value="${esc(s.helplinePhone || "")}" placeholder="+91 9XXXXXXXXX" /></div>
          <div class="be-field"><label>WhatsApp Support Number (Country Code सहित)</label><input name="supportWhatsApp" value="${esc(s.supportWhatsApp || "")}" placeholder="919XXXXXXXXX" /></div>
        </div>
        <div class="be-field"><label>Contact Email / अतिरिक्त संपर्क जानकारी</label><input name="supportEmail" value="${esc(s.supportEmail || "")}" placeholder="support@brahminekta.in" /></div>
        <button type="submit" class="be-btn be-btn--primary" style="justify-self:start">${icon("check", 16)} Save करें</button>
      </form>
    </div>
  `;
}

// ============================================================================
// 7. MORE SETTINGS — Clean Hub for All Remaining Legacy Modules (Zero Lost Functions!)
// ============================================================================
export function modMoreModules() {
  const u = currentUser();
  const primary = new Set(["dashboard", "design", "mainoffice", "listing", "users", "officers", "polls", "gallery", "contact"]);
  const others = ADMIN_MODULES_META.filter((m) => !primary.has(m.id) && hasAdminMod(u, m.id));
  return `
    <div class="be-stack">
      ${modHead(`अधिक नियंत्रण व सेटिंग्स (${others.length})`)}
      <p class="be-hint">सभी अतिरिक्त Admin टूल्स (Categories, Gallery, Notifications, Security, Roles, Audit Log, Backup आदि) यहाँ सुरक्षित रूप से उपलब्ध हैं।</p>
      <div class="be-adm-qhub">
        ${others
          .map(
            (m) => `<button type="button" class="be-adm-qtile" data-act="admin-mod" data-mod="${m.id}">
              <span class="be-adm-qtile__ic" style="background:linear-gradient(135deg,#4A0B13,#6B141E)">⚙️</span>
              <span class="be-adm-qtile__txt"><b>${esc(m.hi)}</b><small>${esc(m.group)}</small></span>
              <span class="be-adm-qtile__arr">›</span>
            </button>`
          )
          .join("")}
      </div>
    </div>
  `;
}
