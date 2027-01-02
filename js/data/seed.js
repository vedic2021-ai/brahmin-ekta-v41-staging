/* ============================================================================
   BRAHMIN EKTA v4.1.0 — Clean Unified Seed Data (ZERO MJKYPPA Data)
   Shared Single Source of Truth for Separate User Panel & Admin Control Center
   ============================================================================ */

export const DEMO_ACCOUNTS_HINT = [];

export const ADMIN_ROLES = {
  super: {
    label: "Super Admin",
    hi: "मुख्य प्रशासक (सभी अधिकार)",
    mods: null, // All modules
  },
  sub: {
    label: "Sub Admin",
    hi: "उप-प्रशासक (कस्टम अधिकार)",
    mods: ["dashboard", "users", "membership", "directory", "leaders", "listing", "categories", "posts", "content", "comments", "notify", "problems", "help"],
  },
  content: {
    label: "Content Manager",
    hi: "कंटेंट, बैनर एवं लिस्टिंग प्रबंधक",
    mods: ["dashboard", "banners", "listing", "categories", "posts", "content", "gallery", "homesections", "comments", "sposter", "notify", "help"],
  },
  moderation: {
    label: "Moderation Manager",
    hi: "मॉडरेशन एवं शिकायत प्रबंधक",
    mods: ["dashboard", "users", "posts", "listing", "moderation", "comments", "problems", "activity", "help"],
  },
  approval: {
    label: "Approval Manager",
    hi: "सदस्यता, लिस्टिंग एवं पदाधिकारी स्वीकृति",
    mods: ["dashboard", "membership", "leaders", "leaderreq", "officers", "listing", "directory", "idcards", "help"],
  },
};

export const ADMIN_MODULES_META = [
  { id: "dashboard", label: "Dashboard", hi: "डैशबोर्ड", group: "मुख्य" },
  { id: "listing", label: "ADMIN LISTING", hi: "ADMIN LISTING", group: "मुख्य नियंत्रण" },
  { id: "userlistingapproval", label: "USER LISTING APPROVAL", hi: "USER LISTING APPROVAL", group: "मुख्य नियंत्रण" },
  { id: "membershipmgmt", label: "MEMBERSHIP MANAGEMENT", hi: "MEMBERSHIP MANAGEMENT", group: "मुख्य नियंत्रण" },
  { id: "design", label: "Header, Branding & Design", hi: "Header, Branding & Design", group: "अन्य नियंत्रण" },
  { id: "mainoffice", label: "Admin Main Office Listing", hi: "Main Office Listing", group: "अन्य नियंत्रण" },
  { id: "users", label: "Members Management", hi: "Members List (Legacy)", group: "अन्य नियंत्रण" },
  { id: "officers", label: "Officer Management", hi: "पदाधिकारी Management", group: "अन्य नियंत्रण" },
  { id: "appointments", label: "Appointment Letters", hi: "नियुक्ति पत्र (Letters)", group: "अन्य नियंत्रण" },
  { id: "polls", label: "Election / Poll Management", hi: "Election / Poll", group: "अन्य नियंत्रण" },
  { id: "contact", label: "Address & Contact Settings", hi: "Address एवं Contact", group: "अन्य नियंत्रण" },
  { id: "analytics", label: "Reports & Analytics", hi: "रिपोर्ट्स एवं आँकड़े", group: "अधिक सेटिंग्स" },
  { id: "membership", label: "Membership Approval", hi: "सदस्यता स्वीकृति", group: "सदस्यता" },
  { id: "directory", label: "Members Directory", hi: "लोकेशन-वाइज डायरेक्टरी", group: "सदस्यता" },
  { id: "idcards", label: "ID Cards", hi: "डिजिटल ID कार्ड", group: "सदस्यता" },
  { id: "org", label: "Organization & Committees", hi: "संगठन व समितियाँ", group: "संगठन" },
  { id: "leaders", label: "Leader Applications", hi: "पदाधिकारी आवेदन", group: "संगठन" },
  { id: "leaderreq", label: "Leader Requests", hi: "पदाधिकारी अनुरोध", group: "संगठन" },
  { id: "designations", label: "Designations", hi: "पदनाम प्रबंधन", group: "संगठन" },
  { id: "hierarchy", label: "Hierarchy & Locations", hi: "संगठन संरचना व क्षेत्र", group: "संगठन" },
  { id: "banners", label: "Banner Management", hi: "बैनर प्रबंधन", group: "कंटेंट" },
  { id: "posts", label: "Post & Content Management", hi: "पोस्ट व कंटेंट", group: "कंटेंट" },
  { id: "categories", label: "Categories & Subcategories", hi: "श्रेणी (Categories)", group: "कंटेंट" },
  { id: "content", label: "Announcements & Notices", hi: "घोषणाएँ व सूचना पट्टी", group: "कंटेंट" },
  { id: "gallery", label: "Gallery & Media", hi: "गैलरी व मीडिया", group: "कंटेंट" },
  { id: "homesections", label: "Home Sections & Menu", hi: "होम सेक्शन व मेनू", group: "डिज़ाइन व सेटिंग" },
  { id: "branding", label: "Logo, Branding & Contact", hi: "लोगो, ब्रांडिंग व संपर्क", group: "डिज़ाइन व सेटिंग" },
  { id: "sposter", label: "Share Poster", hi: "शेयर पोस्टर", group: "डिज़ाइन व सेटिंग" },
  { id: "moderation", label: "Post Moderation", hi: "पोस्ट समीक्षा", group: "मॉडरेशन" },
  { id: "comments", label: "Comments Management", hi: "कमेंट प्रबंधन", group: "मॉडरेशन" },
  { id: "notify", label: "Notifications & Broadcast", hi: "सूचनाएँ व ब्रॉडकास्ट", group: "कम्युनिकेशन" },
  { id: "problems", label: "Complaints", hi: "शिकायत / रिपोर्ट", group: "कम्युनिकेशन" },
  { id: "activity", label: "Activity Reports", hi: "गतिविधि रिपोर्ट", group: "कम्युनिकेशन" },
  { id: "help", label: "Help & Support", hi: "सहायता व WhatsApp", group: "कम्युनिकेशन" },
  { id: "roles", label: "Admin Roles", hi: "रोल एवं परमिशन मैट्रिक्स", group: "सुरक्षा" },
  { id: "subadmins", label: "Sub-admins", hi: "उप-प्रशासक खाते", group: "सुरक्षा" },
  { id: "security", label: "Login Security & PIN Resets", hi: "लॉगिन सुरक्षा व PIN", group: "सुरक्षा" },
  { id: "settings", label: "App Settings", hi: "ऐप सेटिंग्स (ON/OFF)", group: "सुरक्षा" },
  { id: "audit", label: "Audit Log", hi: "एडमिन ऑडिट लॉग", group: "सुरक्षा" },
  { id: "backup", label: "Backup & Restore", hi: "बैकअप व Restore", group: "सुरक्षा" },
];

export const SEED_ORG_PROFILE = {
  name: "ब्राह्मण एकता मंच (अखिल भारतीय)",
  nameEn: "BRAHMIN EKTA",
  regNo: "IND-BE-2026-0001",
  founded: "2026",
  mission: "शिक्षा, संस्कार, सेवा और परस्पर सहयोग के माध्यम से अखिल भारतीय ब्राह्मण समाज को एक सुरक्षित और सशक्त डिजिटल मंच प्रदान करना।",
  address: "केंद्रीय कार्यालय, नई दिल्ली — भारत",
  phone: "+91 00000 00000",
  email: "support@brahminekta.example",
  website: "https://vedic2021-ai.github.io/brahmin-ekta/",
  facebook: "",
  youtube: "",
  instagram: "",
};

export const SEED_COMMITTEES = [
  {
    id: "com1",
    name: "केंद्रीय कार्यकारिणी समिति",
    level: "National",
    description: "संगठन नीति, सदस्यता मानक एवं अखिल भारतीय समन्वय।",
    active: true,
    order: 1,
    members: [
      { name: "केंद्रीय संयोजक", role: "अध्यक्ष", mobile: "", area: "All India" },
    ],
  },
  {
    id: "com2",
    name: "शिक्षा एवं युवा मार्गदर्शन प्रकोष्ठ",
    level: "National",
    description: "छात्रवृत्ति, प्रतियोगी परीक्षा एवं संस्कृत शिक्षा सहयोग।",
    active: true,
    order: 2,
    members: [],
  },
];

export const SEED_CATEGORIES = [
  { id: "cat1", name: "शिक्षा एवं छात्रवृत्ति", scope: "both", subcategories: ["कोचिंग सहयोग", "पुस्तक बैंक", "मार्गदर्शन"], active: true, order: 1 },
  { id: "cat2", name: "सेवा एवं स्वास्थ्य", scope: "listing", subcategories: ["रक्तदान", "निःशुल्क शिविर", "धर्मशाला"], active: true, order: 2 },
  { id: "cat3", name: "वैदिक एवं सांस्कृतिक कार्य", scope: "both", subcategories: ["यज्ञ / अनुष्ठान", "सत्संग", "संस्कृत पाठशाला"], active: true, order: 3 },
  { id: "cat4", name: "सामाजिक सूचना एवं रोजगार", scope: "listing", subcategories: ["रोजगार सहायता", "व्यापार निर्देशिका"], active: true, order: 4 },
];

export const SEED_LISTINGS = [
  {
    id: "lst1",
    title: "अखिल भारतीय निःशुल्क पुस्तक बैंक एवं मार्गदर्शन केंद्र",
    category: "शिक्षा एवं छात्रवृत्ति",
    subcategory: "पुस्तक बैंक",
    description: "प्रतियोगी परीक्षाओं (UPSC, State PCS, NEET, JEE) की तैयारी कर रहे विद्यार्थियों के लिए निःशुल्क अध्ययन सामग्री व अनुभवी शिक्षकों का मार्गदर्शन।",
    contact: "support@brahminekta.example",
    location: "नई दिल्ली / ऑनलाइन (All India)",
    priceOrTag: "निःशुल्क सेवा",
    image: "./assets/banner-education.jpg",
    docUrl: "",
    docLabel: "",
    status: "approved",
    published: true,
    order: 1,
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: "lst2",
    title: "सामुदायिक रक्तदान एवं स्वास्थ्य सहायता नेटवर्क",
    category: "सेवा एवं स्वास्थ्य",
    subcategory: "रक्तदान",
    description: "आपातकालीन स्थिति में जिलेवार सक्रिय सदस्यों व रक्तदाताओं से त्वरित संपर्क सहायता।",
    contact: "support@brahminekta.example",
    location: "अखिल भारतीय (सभी राज्य)",
    priceOrTag: "जन सेवा",
    image: "./assets/banner-unity.jpg",
    docUrl: "",
    docLabel: "",
    status: "approved",
    published: true,
    order: 2,
    createdAt: Date.now() - 86400000 * 1,
  },
];

export const SEED_ANNOUNCEMENTS = [
  {
    id: "an1",
    title: "निःशुल्क डिजिटल QR सदस्यता अभियान प्रारंभ",
    body: "सभी 28 राज्यों एवं 8 केंद्र शासित प्रदेशों के सदस्य 1 मिनट में पंजीकरण कर QR सत्यापित ID कार्ड प्राप्त कर सकते हैं।",
    badge: "महत्वपूर्ण",
    linkUrl: "",
    active: true,
    order: 1,
    createdAt: Date.now() - 86400000 * 2,
  },
];

export const SEED_GALLERY = [
  {
    id: "gal1",
    title: "अखिल भारतीय एकता मंच",
    album: "संगठन झलक",
    caption: "संस्कृति, शिक्षा और सम्मान का संगम।",
    image: "./assets/banner-hero.jpg",
    active: true,
    order: 1,
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: "gal2",
    title: "शिक्षा एवं संस्कार पहल",
    album: "शिक्षा",
    caption: "युवा मार्गदर्शन व ज्ञान संवर्धन अभियान।",
    image: "./assets/banner-education.jpg",
    active: true,
    order: 2,
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: "gal3",
    title: "सामुदायिक दीप एवं सहयोग",
    album: "सेवा",
    caption: "समाज के हर परिवार तक सहायता का संदेश।",
    image: "./assets/banner-unity.jpg",
    active: true,
    order: 3,
    createdAt: Date.now() - 86400000 * 1,
  },
];

export const SEED_HOME_SECTIONS = [
  { id: "carousel", label: "मुख्य बैनर स्लाइडर", title: "मुख्य बैनर", enabled: true, order: 1 },
  { id: "listCtaStrip", label: "LIST YOUR LISTING स्क्रॉलिंग पट्टी", title: "LIST YOUR LISTING", enabled: true, order: 2 },
  { id: "mainOfficeSection", label: "Admin मुख्य कार्यालय लिस्टिंग (Main Office)", title: "मुख्य कार्यालय सूचना", enabled: true, order: 3 },
  { id: "pollsSection", label: "सक्रिय चुनाव / मतदान (Election / Poll)", title: "सक्रिय मतदान / पोल", enabled: true, order: 4 },
  { id: "feedSection", label: "प्रकाशित लिस्टिंग्स (पदाधिकारी व स्वीकृत User लिस्टिंग)", title: "ताज़ा लिस्टिंग्स", enabled: true, order: 5 },
  { id: "quickGrid", label: "4 मुख्य बॉक्स (ID Card, Listing, Member List, Gallery)", title: "मुख्य सेवाएँ", enabled: false, order: 6 },
  { id: "gallerySection", label: "फ़ोटो गैलरी", title: "गैलरी झलक", enabled: false, order: 7 },
  { id: "notices", label: "आधिकारिक घोषणाएँ / नोटिस", title: "ताज़ा घोषणाएँ", enabled: false, order: 8 },
  { id: "membershipBanner", label: "निःशुल्क सदस्यता CTA बैनर", title: "सदस्यता जुड़ें", enabled: false, order: 9 },
  { id: "listingsSection", label: "अतिरिक्त सेवा निर्देशिका ग्रिड", title: "प्रमुख सेवाएँ एवं लिस्टिंग्स", enabled: false, order: 10 },
  { id: "orgStats", label: "संगठन आँकड़े व लिंक", title: "अखिल भारतीय संगठन झलक", enabled: false, order: 11 },
  { id: "committeesSection", label: "समितियाँ एवं प्रकोष्ठ", title: "प्रमुख समितियाँ व प्रकोष्ठ", enabled: false, order: 12 },
];

export const SEED_MAIN_OFFICE = {
  id: "main_office",
  title: "ब्राह्मण एकता केंद्रीय कार्यालय — आधिकारिक संदेश",
  body: "संगठन अनेक, लक्ष्य एक! एकता ही हमारा बल! सभी सदस्यों एवं पदाधिकारियों का अखिल भारतीय ब्राह्मण एकता डिजिटल प्लेटफॉर्म पर हार्दिक स्वागत है। यहाँ से केवल सत्यापित मुख्य कार्यालय एवं स्वीकृत लिस्टिंग्स ही प्रकाशित होती हैं।",
  image: "./assets/banner-hero.jpg",
  aspectRatio: "16:9",
  videoUrl: "",
  videoType: "",
  published: true,
  active: true,
  updatedAt: Date.now(),
};

export const SEED_POLLS = [];

export const SEED_MENU_ITEMS = [
  { id: "m_id", screen: "idcard", label: "ID Card", sub: "डिजिटल परिचय पत्र", icon: "id", theme: "green", enabled: true, order: 1 },
  { id: "m_lst", screen: "listings", label: "Listing", sub: "सभी प्रकाशित लिस्टिंग", icon: "file", theme: "maroon", enabled: true, order: 2 },
  { id: "m_dir", screen: "members", label: "Member List", sub: "सदस्य सूची देखें", icon: "users", theme: "sky", enabled: true, order: 3 },
  { id: "m_gal", screen: "gallery", label: "Gallery", sub: "फ़ोटो व मीडिया", icon: "sparkles", theme: "gold", enabled: true, order: 4 },
];

export const SEED_DESIGNATIONS = [
  { id: "d1", name: "राष्ट्रीय अध्यक्ष (National President)", level: "National", rank: 1, active: true },
  { id: "d2", name: "राष्ट्रीय महामंत्री (National General Secretary)", level: "National", rank: 2, active: true },
  { id: "d3", name: "प्रदेश अध्यक्ष (State President)", level: "State", rank: 3, active: true },
  { id: "d4", name: "प्रदेश महामंत्री (State General Secretary)", level: "State", rank: 4, active: true },
  { id: "d5", name: "जिला अध्यक्ष (District President)", level: "District", rank: 5, active: true },
  { id: "d6", name: "जिला महामंत्री / सचिव (District Secretary)", level: "District", rank: 6, active: true },
  { id: "d7", name: "प्रखंड / तहसील अध्यक्ष (Block President)", level: "Block", rank: 7, active: true },
  { id: "d8", name: "नगर / पंचायत संयोजक (City / Panchayat Coordinator)", level: "Panchayat", rank: 8, active: true },
  { id: "d9", name: "ग्राम / वार्ड प्रमुख (Village / Ward Lead)", level: "Village", rank: 9, active: true },
];

export const SEED_BANNERS = [
  {
    id: "b1",
    placement: "carousel",
    tag: "अखिल भारतीय अभियान",
    title: "ब्राह्मण एकता — एक मंच, सशक्त समाज",
    sub: "देश के 28 राज्यों व 8 केंद्र शासित प्रदेशों के ब्राह्मण परिवारों को जोड़ने वाला निःशुल्क डिजिटल मंच।",
    detail: "निःशुल्क सदस्यता लें, डिजिटल QR परिचय पत्र डाउनलोड करें और अपने राज्य व जिले की गतिविधियों से सीधे जुड़ें।",
    linkUrl: "",
    image: "./assets/banner-hero.jpg",
    active: true,
    order: 1,
  },
  {
    id: "b2",
    placement: "carousel",
    tag: "शिक्षा एवं संस्कार",
    title: "युवा मार्गदर्शन व छात्रवृत्ति सहयोग",
    sub: "प्रतियोगी परीक्षाओं, संस्कृत संवर्धन एवं उच्च शिक्षा के लिए समाज के विद्वानों से सीधा संपर्क।",
    detail: "अपनी शैक्षिक आवश्यकताएँ या सुझाव सीधे शिकायत/सहायता अनुभाग से भेजें।",
    linkUrl: "",
    image: "./assets/banner-education.jpg",
    active: true,
    order: 2,
  },
  {
    id: "b3",
    placement: "carousel",
    tag: "संगठन विस्तार",
    title: "पदाधिकारी बनकर समाज सेवा का नेतृत्व करें",
    sub: "राष्ट्रीय, राज्य, जिला, तहसील, पंचायत एवं ग्राम स्तर पर नियुक्ति पत्र एवं अधिकारी ID कार्ड पाएँ।",
    detail: "प्रोफ़ाइल → पदाधिकारी आवेदन पर जाकर कुछ ही मिनटों में ऑनलाइन आवेदन करें।",
    linkUrl: "",
    image: "./assets/banner-unity.jpg",
    active: true,
    order: 3,
  },
  {
    id: "bh1",
    placement: "header",
    tag: "ताज़ा सूचना",
    title: "🙏 ब्राह्मण एकता अखिल भारतीय डिजिटल प्लेटफॉर्म में आपका स्वागत है · निःशुल्क सदस्यता जारी है · हेडर में चमकते 'INSTALL NOW' बटन से सीधे अपने फ़ोन में ऐप इंस्टॉल करें।",
    sub: "",
    detail: "सभी राज्यों के सदस्य निःशुल्क जुड़कर डिजिटल QR ID कार्ड प्राप्त कर सकते हैं।",
    linkUrl: "",
    active: true,
    order: 1,
  },
];

export const SEED_POSTS = [
  {
    id: "p1",
    authorId: "system",
    authorName: "ब्राह्मण एकता केंद्रीय कार्यालय",
    authorRole: "केंद्रीय कार्यालय",
    kind: "announcement",
    category: "वैदिक एवं सांस्कृतिक कार्य",
    title: "अखिल भारतीय डिजिटल सदस्यता महा-अभियान प्रारंभ",
    body: "सभी सम्मानीय सदस्यों को सादर प्रणाम।\n\nअब आप अपने राज्य, जिला, तहसील/ब्लॉक और पंचायत/शहर के अनुसार ब्राह्मण एकता में निःशुल्क सदस्यता ले सकते हैं और तुरंत QR सत्यापित डिजिटल परिचय पत्र डाउनलोड कर सकते हैं। कृपया इस मंच को अपने परिवार और समाज के सभी समूहों में साझा करें।",
    image: "./assets/banner-hero.jpg",
    videoUrl: "",
    videoType: "",
    status: "published",
    pinned: true,
    featured: true,
    order: 1,
    likes: [],
    comments: [],
    reports: [],
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: "p2",
    authorId: "system",
    authorName: "आचार्य राघवेंद्र शुक्ल",
    authorRole: "जिला अध्यक्ष · Varanasi",
    kind: "video",
    category: "शिक्षा एवं छात्रवृत्ति",
    title: "भारतीय संस्कृति, शिक्षा एवं सामाजिक एकता संदेश",
    body: "समाज के युवाओं में संस्कार, आधुनिक शिक्षा और परस्पर सहयोग बढ़ाने हेतु हमारा विशेष उद्बोधन देखें। (YouTube Embedding — Zero Hosting Cost!)",
    image: "",
    videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    videoType: "youtube",
    status: "published",
    pinned: false,
    featured: false,
    order: 2,
    likes: [],
    comments: [],
    reports: [],
    createdAt: Date.now() - 86400000 * 1.5,
  },
];

export const SEED_NOTIFICATIONS = [
  {
    id: "n1",
    title: "ब्राह्मण एकता में आपका स्वागत है",
    body: "अपना प्रोफ़ाइल पूरा करें और निःशुल्क डिजिटल QR सदस्यता कार्ड प्राप्त करें।",
    target: "all",
    kind: "info",
    createdAt: Date.now() - 86400000 * 4,
    readBy: [],
  },
  {
    id: "n2",
    title: "जिला व तहसील कार्यकारिणी गठन सूचना",
    body: "इच्छुक सक्रिय सदस्य 'पदाधिकारी आवेदन' से अपने क्षेत्र के लिए आवेदन कर सकते हैं।",
    target: "all",
    kind: "announcement",
    createdAt: Date.now() - 86400000 * 1,
    readBy: [],
  },
];

export const SEED_SETTINGS = {
  appName: "ब्राह्मण एकता",
  appNameEn: "BRAHMIN EKTA",
  tagline: "संगठन अनेक, लक्ष्य एक! • एकता ही हमारा बल!",
  logoUrl: "./assets/emblem-round.png",
  footerNote: "© 2026 ब्राह्मण एकता (BRAHMIN EKTA) — अखिल भारतीय समाज डिजिटल प्लेटफॉर्म",
  membershipEnabled: true,
  membershipAutoApprove: true,
  leaderApplyEnabled: true,
  leaderPostReviewRequired: false,
  globalFeedEnabled: true,
  galleryEnabled: false,
  headerTickerEnabled: false,
  installButtonEnabled: true,
  sharePosterEnabled: true,
  shareMessage: "🚩 ब्राह्मण एकता (BRAHMIN EKTA) अखिल भारतीय डिजिटल प्लेटफॉर्म से निःशुल्क जुड़ें! डिजिटल QR ID कार्ड, पदाधिकारी निर्देशिका और समाज की हर सूचना एक ही ऐप में पाएँ।",
  supportWhatsApp: "910000000000",
  supportEmail: "support@brahminekta.example",
  helplinePhone: "",
  officeAddress: "नई दिल्ली, भारत",
  appDownloadUrl: "",
  otpEnabled: false, // STRICT ZERO-COST: SMS OTP requires Blaze billing; disabled!
  uploadCfg: {
    cloudinaryEnabled: false,
    cloudName: "",
    uploadPreset: "",
    maxDim: 800,
    quality: 0.72,
    maxMonthlyUploadMb: 500, // Conservative guard within 25 free credits
    usedMbThisMonth: 0,
  },
  firebaseEnabled: false, // Strictly local mode until explicitly approved & configured
  welcomeEnabled: true,
  welcomeWhatsAppEnabled: true,
  welcomeSmsEnabled: true,
  welcomeTemplate: "", // Empty uses DEFAULT_WELCOME_TEMPLATE from js/utils/welcome.js
  welcomeUpdatedAt: 0,
};
