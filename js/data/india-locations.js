/* ============================================================================
   BRAHMIN EKTA — All India Location Architecture (28 States + 8 Union Territories)
   Modular, extensible, ZERO Firestore reads (cached static JS module).
   Structure: All India -> State/UT -> District -> Tehsil/Block -> Panchayat/Municipality/City
   ============================================================================ */

export const INDIA_STATES = [
  {
    code: "UP", name: "Uttar Pradesh", hi: "उत्तर प्रदेश", type: "state",
    districts: ["Agra", "Aligarh", "Ambedkar Nagar", "Amethi", "Amroha", "Auraiya", "Ayodhya", "Azamgarh", "Baghpat", "Bahraich", "Ballia", "Balrampur", "Banda", "Barabanki", "Bareilly", "Basti", "Bhadohi", "Bijnor", "Budaun", "Bulandshahr", "Chandauli", "Chitrakoot", "Deoria", "Etah", "Etawah", "Farrukhabad", "Fatehpur", "Firozabad", "Gautam Buddha Nagar", "Ghaziabad", "Ghazipur", "Gonda", "Gorakhpur", "Hamirpur", "Hapur", "Hardoi", "Hathras", "Jalaun", "Jaunpur", "Jhansi", "Kannauj", "Kanpur Dehat", "Kanpur Nagar", "Kasganj", "Kaushambi", "Kushinagar", "Lakhimpur Kheri", "Lalitpur", "Lucknow", "Maharajganj", "Mahoba", "Mainpuri", "Mathura", "Mau", "Meerut", "Mirzapur", "Moradabad", "Muzaffarnagar", "Pilibhit", "Pratapgarh", "Prayagraj", "Raebareli", "Rampur", "Saharanpur", "Sambhal", "Sant Kabir Nagar", "Shahjahanpur", "Shamli", "Shravasti", "Siddharthnagar", "Sitapur", "Sonbhadra", "Sultanpur", "Unnao", "Varanasi"],
    blocks: {
      Varanasi: ["Arajiline", "Baragaon", "Chiraigaon", "Cholapur", "Harahua", "Kashi Vidyapeeth", "Pindra", "Sevapuri"],
      Lucknow: ["Bakshi Ka Talab", "Chinhat", "Gosainganj", "Kakori", "Mal", "Malihabad", "Mohanlalganj", "Sarojini Nagar"],
      Prayagraj: ["Bahadurpur", "Bahria", "Chaka", "Handia", "Karchhana", "Kaurihar", "Phulpur", "Soraon"],
      Ayodhya: ["Amaniganj", "Bikapur", "Haringtonganj", "Masaudha", "Maya Bazar", "Milkipur", "Pura Bazar", "Sohawal"],
    },
  },
  {
    code: "BR", name: "Bihar", hi: "बिहार", type: "state",
    districts: ["Araria", "Arwal", "Aurangabad", "Banka", "Begusarai", "Bhagalpur", "Bhojpur", "Buxar", "Darbhanga", "East Champaran", "Gaya", "Gopalganj", "Jamui", "Jehanabad", "Kaimur", "Katihar", "Khagaria", "Kishanganj", "Lakhisarai", "Madhepura", "Madhubani", "Munger", "Muzaffarpur", "Nalanda", "Nawada", "Patna", "Purnia", "Rohtas", "Saharsa", "Samastipur", "Saran", "Sheikhpura", "Sheohar", "Sitamarhi", "Siwan", "Supaul", "Vaishali", "West Champaran"],
    blocks: {
      Patna: ["Bihta", "Danapur", "Fatwah", "Maner", "Masaurhi", "Patna Sadar", "Phulwari Sharif", "Sampatchak"],
      Darbhanga: ["Bahadurpur", "Benipur", "Biraul", "Darbhanga Sadar", "Hayaghat", "Jale", "Keoti", "Singhwara"],
      Madhubani: ["Benipatti", "Jhanjharpur", "Madhubani Sadar", "Pandaul", "Phulparas", "Rahika", "Rajnagar"],
    },
  },
  {
    code: "MP", name: "Madhya Pradesh", hi: "मध्य प्रदेश", type: "state",
    districts: ["Agar Malwa", "Alirajpur", "Anuppur", "Ashoknagar", "Balaghat", "Barwani", "Betul", "Bhind", "Bhopal", "Burhanpur", "Chhatarpur", "Chhindwara", "Damoh", "Datia", "Dewas", "Dhar", "Dindori", "Guna", "Gwalior", "Harda", "Indore", "Jabalpur", "Jhabua", "Katni", "Khandwa", "Khargone", "Maihar", "Mandla", "Mandsaur", "Morena", "Narmadapuram", "Narsinghpur", "Neemuch", "Niwari", "Panna", "Raisen", "Rajgarh", "Ratlam", "Rewa", "Sagar", "Satna", "Sehore", "Seoni", "Shahdol", "Shajapur", "Sheopur", "Shivpuri", "Sidhi", "Singrauli", "Tikamgarh", "Ujjain", "Umaria", "Vidisha"],
    blocks: {
      Bhopal: ["Berasia", "Huzur", "Kolar", "Phanda"],
      Indore: ["Depalpur", "Indore", "Mhow", "Sanwer"],
      Ujjain: ["Badnagar", "Ghatiya", "Khachrod", "Mahidpur", "Nagda", "Tarana", "Ujjain"],
      Rewa: ["Gangev", "Hanumana", "Huzur", "Mauganj", "Raipur Karchuliyan", "Sirmaur", "Teonthar"],
    },
  },
  {
    code: "RJ", name: "Rajasthan", hi: "राजस्थान", type: "state",
    districts: ["Ajmer", "Alwar", "Banswara", "Baran", "Barmer", "Bharatpur", "Bhilwara", "Bikaner", "Bundi", "Chittorgarh", "Churu", "Dausa", "Dholpur", "Dungarpur", "Hanumangarh", "Jaipur", "Jaisalmer", "Jalore", "Jhalawar", "Jhunjhunu", "Jodhpur", "Karauli", "Kota", "Nagaur", "Pali", "Pratapgarh", "Rajsamand", "Sawai Madhopur", "Sikar", "Sirohi", "Sri Ganganagar", "Tonk", "Udaipur"],
    blocks: {
      Jaipur: ["Amber", "Bassi", "Chaksu", "Chomu", "Jhotwara", "Sanganer", "Shahpura"],
      Jodhpur: ["Bilara", "Jodhpur", "Luni", "Mandore", "Osian", "Phalodi"],
    },
  },
  {
    code: "MH", name: "Maharashtra", hi: "महाराष्ट्र", type: "state",
    districts: ["Ahilyanagar", "Akola", "Amravati", "Beed", "Bhandara", "Buldhana", "Chandrapur", "Chhatrapati Sambhajinagar", "Dharashiv", "Dhule", "Gadchiroli", "Gondia", "Hingoli", "Jalgaon", "Jalna", "Kolhapur", "Latur", "Mumbai City", "Mumbai Suburban", "Nagpur", "Nanded", "Nandurbar", "Nashik", "Palghar", "Parbhani", "Pune", "Raigad", "Ratnagiri", "Sangli", "Satara", "Sindhudurg", "Solapur", "Thane", "Wardha", "Washim", "Yavatmal"],
    blocks: {
      Pune: ["Baramati", "Daund", "Haveli", "Junnar", "Maval", "Mulshi", "Pune City", "Shirur"],
      Nagpur: ["Hingna", "Kamptee", "Katol", "Nagpur Rural", "Nagpur Urban", "Ramtek", "Savner"],
    },
  },
  {
    code: "JH", name: "Jharkhand", hi: "झारखंड", type: "state",
    districts: ["Bokaro", "Chatra", "Deoghar", "Dhanbad", "Dumka", "East Singhbhum", "Garhwa", "Giridih", "Godda", "Gumla", "Hazaribagh", "Jamtara", "Khunti", "Koderma", "Latehar", "Lohardaga", "Pakur", "Palamu", "Ramgarh", "Ranchi", "Sahibganj", "Seraikela Kharsawan", "Simdega", "West Singhbhum"],
  },
  {
    code: "UK", name: "Uttarakhand", hi: "उत्तराखंड", type: "state",
    districts: ["Almora", "Bageshwar", "Chamoli", "Champawat", "Dehradun", "Haridwar", "Nainital", "Pauri Garhwal", "Pithoragarh", "Rudraprayag", "Tehri Garhwal", "Udham Singh Nagar", "Uttarkashi"],
  },
  {
    code: "HR", name: "Haryana", hi: "हरियाणा", type: "state",
    districts: ["Ambala", "Bhiwani", "Charkhi Dadri", "Faridabad", "Fatehabad", "Gurugram", "Hisar", "Jhajjar", "Jind", "Kaithal", "Karnal", "Kurukshetra", "Mahendragarh", "Nuh", "Palwal", "Panchkula", "Panipat", "Rewari", "Rohtak", "Sirsa", "Sonipat", "Yamunanagar"],
  },
  {
    code: "HP", name: "Himachal Pradesh", hi: "हिमाचल प्रदेश", type: "state",
    districts: ["Bilaspur", "Chamba", "Hamirpur", "Kangra", "Kinnaur", "Kullu", "Lahaul and Spiti", "Mandi", "Shimla", "Sirmaur", "Solan", "Una"],
  },
  {
    code: "CG", name: "Chhattisgarh", hi: "छत्तीसगढ़", type: "state",
    districts: ["Balod", "Baloda Bazar", "Balrampur", "Bastar", "Bemetara", "Bijapur", "Bilaspur", "Dantewada", "Dhamtari", "Durg", "Gariaband", "Gaurela-Pendra-Marwahi", "Janjgir-Champa", "Jashpur", "Kabirdham", "Kanker", "Khairagarh", "Kondagaon", "Korba", "Korea", "Mahasamund", "Mungeli", "Narayanpur", "Raigarh", "Raipur", "Rajnandgaon", "Sukma", "Surajpur", "Surguja"],
  },
  {
    code: "GJ", name: "Gujarat", hi: "गुजरात", type: "state",
    districts: ["Ahmedabad", "Amreli", "Anand", "Aravalli", "Banaskantha", "Bharuch", "Bhavnagar", "Botad", "Chhota Udaipur", "Dahod", "Dang", "Devbhoomi Dwarka", "Gandhinagar", "Gir Somnath", "Jamnagar", "Junagadh", "Kheda", "Kutch", "Mahisagar", "Mehsana", "Morbi", "Narmada", "Navsari", "Panchmahal", "Patan", "Porbandar", "Rajkot", "Sabarkantha", "Surat", "Surendranagar", "Tapi", "Vadodara", "Valsad"],
  },
  {
    code: "WB", name: "West Bengal", hi: "पश्चिम बंगाल", type: "state",
    districts: ["Alipurduar", "Bankura", "Birbhum", "Cooch Behar", "Dakshin Dinajpur", "Darjeeling", "Hooghly", "Howrah", "Jalpaiguri", "Jhargram", "Kalimpong", "Kolkata", "Malda", "Murshidabad", "Nadia", "North 24 Parganas", "Paschim Bardhaman", "Paschim Medinipur", "Purba Bardhaman", "Purba Medinipur", "Purulia", "South 24 Parganas", "Uttar Dinajpur"],
  },
  {
    code: "OD", name: "Odisha", hi: "ओडिशा", type: "state",
    districts: ["Angul", "Balangir", "Balasore", "Bargarh", "Bhadrak", "Boudh", "Cuttack", "Deogarh", "Dhenkanal", "Gajapati", "Ganjam", "Jagatsinghpur", "Jajpur", "Jharsuguda", "Kalahandi", "Kandhamal", "Kendrapara", "Kendujhar", "Khordha", "Koraput", "Malkangiri", "Mayurbhanj", "Nabarangpur", "Nayagarh", "Nuapada", "Puri", "Rayagada", "Sambalpur", "Subarnapur", "Sundargarh"],
  },
  {
    code: "PB", name: "Punjab", hi: "पंजाब", type: "state",
    districts: ["Amritsar", "Barnala", "Bathinda", "Faridkot", "Fatehgarh Sahib", "Fazilka", "Ferozepur", "Gurdaspur", "Hoshiarpur", "Jalandhar", "Kapurthala", "Ludhiana", "Malerkotla", "Mansa", "Moga", "Pathankot", "Patiala", "Rupnagar", "Sangrur", "SAS Nagar", "SBS Nagar", "Sri Muktsar Sahib", "Tarn Taran"],
  },
  {
    code: "KA", name: "Karnataka", hi: "कर्नाटक", type: "state",
    districts: ["Bagalkot", "Ballari", "Belagavi", "Bengaluru Rural", "Bengaluru Urban", "Bidar", "Chamarajanagar", "Chikkaballapur", "Chikkamagaluru", "Chitradurga", "Dakshina Kannada", "Davanagere", "Dharwad", "Gadag", "Hassan", "Haveri", "Kalaburagi", "Kodagu", "Kolar", "Koppal", "Mandya", "Mysuru", "Raichur", "Ramanagara", "Shivamogga", "Tumakuru", "Udupi", "Uttara Kannada", "Vijayanagara", "Vijayapura", "Yadgir"],
  },
  {
    code: "TN", name: "Tamil Nadu", hi: "तमिलनाडु", type: "state",
    districts: ["Ariyalur", "Chengalpattu", "Chennai", "Coimbatore", "Cuddalore", "Dharmapuri", "Dindigul", "Erode", "Kallakurichi", "Kanchipuram", "Kanyakumari", "Karur", "Krishnagiri", "Madurai", "Mayiladuthurai", "Nagapattinam", "Namakkal", "Nilgiris", "Perambalur", "Pudukkottai", "Ramanathapuram", "Ranipet", "Salem", "Sivaganga", "Tenkasi", "Thanjavur", "Theni", "Thoothukudi", "Tiruchirappalli", "Tirunelveli", "Tirupathur", "Tiruppur", "Tiruvallur", "Tiruvannamalai", "Tiruvarur", "Vellore", "Viluppuram", "Virudhunagar"],
  },
  {
    code: "TS", name: "Telangana", hi: "तेलंगाना", type: "state",
    districts: ["Adilabad", "Bhadradri Kothagudem", "Hanumakonda", "Hyderabad", "Jagtial", "Jangaon", "Jayashankar", "Jogulamba", "Kamareddy", "Karimnagar", "Khammam", "Komaram Bheem", "Mahabubabad", "Mahabubnagar", "Mancherial", "Medak", "Medchal-Malkajgiri", "Mulugu", "Nagarkurnool", "Nalgonda", "Narayanpet", "Nirmal", "Nizamabad", "Peddapalli", "Rajanna Sircilla", "Rangareddy", "Sangareddy", "Siddipet", "Suryapet", "Vikarabad", "Wanaparthy", "Warangal", "Yadadri Bhuvanagiri"],
  },
  {
    code: "AP", name: "Andhra Pradesh", hi: "आंध्र प्रदेश", type: "state",
    districts: ["Alluri Sitharama Raju", "Anakapalli", "Ananthapuramu", "Annamayya", "Bapatla", "Chittoor", "East Godavari", "Eluru", "Guntur", "Kakinada", "Konaseema", "Krishna", "Kurnool", "Nandyal", "NTR", "Palnadu", "Parvathipuram Manyam", "Prakasam", "Sri Potti Sriramulu Nellore", "Sri Sathya Sai", "Srikakulam", "Tirupati", "Visakhapatnam", "Vizianagaram", "West Godavari", "YSR Kadapa"],
  },
  {
    code: "KL", name: "Kerala", hi: "केरल", type: "state",
    districts: ["Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam", "Kottayam", "Kozhikode", "Malappuram", "Palakkad", "Pathanamthitta", "Thiruvananthapuram", "Thrissur", "Wayanad"],
  },
  {
    code: "AS", name: "Assam", hi: "असम", type: "state",
    districts: ["Baksa", "Barpeta", "Bongaigaon", "Cachar", "Darrang", "Dhemaji", "Dhubri", "Dibrugarh", "Goalpara", "Golaghat", "Guwahati (Kamrup Metro)", "Hailakandi", "Jorhat", "Kamrup", "Karimganj", "Kokrajhar", "Lakhimpur", "Morigaon", "Nagaon", "Nalbari", "Sivasagar", "Sonitpur", "Tinsukia"],
  },
  {
    code: "GA", name: "Goa", hi: "गोवा", type: "state",
    districts: ["North Goa", "South Goa"],
  },
  {
    code: "AR", name: "Arunachal Pradesh", hi: "अरुणाचल प्रदेश", type: "state",
    districts: ["Anjaw", "Changlang", "East Kameng", "East Siang", "Itanagar Capital Complex", "Lohit", "Lower Subansiri", "Papum Pare", "Tawang", "West Kameng", "West Siang"],
  },
  {
    code: "MN", name: "Manipur", hi: "मणिपुर", type: "state",
    districts: ["Bishnupur", "Chandel", "Churachandpur", "Imphal East", "Imphal West", "Senapati", "Tamenglong", "Thoubal", "Ukhrul"],
  },
  {
    code: "ML", name: "Meghalaya", hi: "मेघालय", type: "state",
    districts: ["East Garo Hills", "East Jaintia Hills", "East Khasi Hills", "Ri Bhoi", "West Garo Hills", "West Khasi Hills"],
  },
  {
    code: "MZ", name: "Mizoram", hi: "मिज़ोरम", type: "state",
    districts: ["Aizawl", "Champhai", "Kolasib", "Lawngtlai", "Lunglei", "Mamit", "Saiha", "Serchhip"],
  },
  {
    code: "NL", name: "Nagaland", hi: "नागालैंड", type: "state",
    districts: ["Dimapur", "Kohima", "Mokokchung", "Mon", "Phek", "Tuensang", "Wokha", "Zunheboto"],
  },
  {
    code: "SK", name: "Sikkim", hi: "सिक्किम", type: "state",
    districts: ["Gangtok", "Gyalshing", "Mangan", "Namchi", "Pakyong", "Soreng"],
  },
  {
    code: "TR", name: "Tripura", hi: "त्रिपुरा", type: "state",
    districts: ["Dhalai", "Gomati", "Khowai", "North Tripura", "Sepahijala", "South Tripura", "Unakoti", "West Tripura"],
  },
  // Union Territories (8)
  {
    code: "DL", name: "Delhi", hi: "दिल्ली", type: "ut",
    districts: ["Central Delhi", "East Delhi", "New Delhi", "North Delhi", "North East Delhi", "North West Delhi", "Shahdara", "South Delhi", "South East Delhi", "South West Delhi", "West Delhi"],
  },
  {
    code: "JK", name: "Jammu and Kashmir", hi: "जम्मू और कश्मीर", type: "ut",
    districts: ["Anantnag", "Bandipora", "Baramulla", "Budgam", "Doda", "Ganderbal", "Jammu", "Kathua", "Kishtwar", "Kulgam", "Kupwara", "Poonch", "Pulwama", "Rajouri", "Ramban", "Reasi", "Samba", "Shopian", "Srinagar", "Udhampur"],
  },
  {
    code: "LA", name: "Ladakh", hi: "लद्दाख", type: "ut",
    districts: ["Kargil", "Leh"],
  },
  {
    code: "CH", name: "Chandigarh", hi: "चंडीगढ़", type: "ut",
    districts: ["Chandigarh"],
  },
  {
    code: "PY", name: "Puducherry", hi: "पुडुचेरी", type: "ut",
    districts: ["Karaikal", "Mahe", "Puducherry", "Yanam"],
  },
  {
    code: "AN", name: "Andaman and Nicobar Islands", hi: "अंडमान और निकोबार", type: "ut",
    districts: ["Nicobar", "North and Middle Andaman", "South Andaman"],
  },
  {
    code: "DN", name: "Dadra and Nagar Haveli and Daman and Diu", hi: "दादरा और नगर हवेली एवं दमन और दीव", type: "ut",
    districts: ["Dadra and Nagar Haveli", "Daman", "Diu"],
  },
  {
    code: "LD", name: "Lakshadweep", hi: "लक्षद्वीप", type: "ut",
    districts: ["Lakshadweep"],
  },
];

export function getStateByCode(code) {
  return INDIA_STATES.find((s) => s.code === code) || null;
}

export function getStateByName(name) {
  const q = String(name || "").trim().toLowerCase();
  return INDIA_STATES.find((s) => s.name.toLowerCase() === q || s.hi === name || s.code.toLowerCase() === q) || null;
}

export function getDistrictsForState(stateNameOrCode, customLocations = []) {
  const st = getStateByCode(stateNameOrCode) || getStateByName(stateNameOrCode);
  const base = st ? [...st.districts] : [];
  const extra = customLocations
    .filter((l) => l.state === (st?.name || stateNameOrCode) && l.district)
    .map((l) => l.district);
  return Array.from(new Set([...base, ...extra])).sort((a, b) => a.localeCompare(b));
}

export function getBlocksForDistrict(stateNameOrCode, district, customLocations = []) {
  const st = getStateByCode(stateNameOrCode) || getStateByName(stateNameOrCode);
  const base = st?.blocks?.[district] ? [...st.blocks[district]] : [];
  const extra = customLocations
    .filter((l) => l.state === (st?.name || stateNameOrCode) && l.district === district && l.block)
    .map((l) => l.block);
  return Array.from(new Set([...base, ...extra])).sort((a, b) => a.localeCompare(b));
}

export function formatLocation(loc) {
  if (!loc) return "भारत";
  const parts = [loc.localArea, loc.block, loc.district, loc.state].filter(Boolean);
  return parts.length ? parts.join(", ") : "All India";
}

export const ORG_LEVELS = [
  { id: "National", hi: "अखिल भारतीय / राष्ट्रीय" },
  { id: "State", hi: "राज्य / प्रदेश" },
  { id: "District", hi: "जिला" },
  { id: "Block", hi: "तहसील / ब्लॉक" },
  { id: "Panchayat", hi: "पंचायत / नगर पालिका / शहर" },
  { id: "Village", hi: "ग्राम / वार्ड" },
];

export const COMPLAINT_CATEGORIES = [
  "संगठन सहायता (Organization Help)",
  "शिक्षा एवं छात्रवृत्ति (Education)",
  "रोजगार एवं मार्गदर्शन (Employment)",
  "स्वास्थ्य एवं चिकित्सा सहयोग (Health)",
  "कानूनी सहायता (Legal Support)",
  "सामाजिक सद्भाव / पारिवारिक सहयोग",
  "तकनीकी समस्या (App / ID Card)",
  "अन्य (Other)",
];

export const LEADER_REQUEST_TYPES = [
  "बैनर एवं प्रचार सामग्री",
  "बैठक / कार्यक्रम अनुमति",
  "संगठन विस्तार सहयोग",
  "पद या कार्यक्षेत्र परिवर्तन",
  "तकनीकी सहायता",
  "अन्य",
];
