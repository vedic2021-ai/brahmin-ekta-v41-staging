/* ============================================================================
   BRAHMIN EKTA — High-DPI Canvas Document Engine & Pure PDF 1.4 Exporter
   Generates: Digital Membership QR ID Card, Office Bearer ID Card,
   Official Appointment Letter (PNG/PDF), and Share Poster (PNG).
   Zero external libraries required (100% offline capable).
   ============================================================================ */

import { drawQrOnCanvas } from "./qr.js";
import { formatLocation } from "../data/india-locations.js";

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const s = String(src).trim();
    if (!s) return resolve(null);
    const img = new Image();
    if (!s.startsWith("data:") && !s.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = s;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 10) {
  const words = String(text || "").split(/\s+/);
  let line = "";
  let lineCount = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      y += lineHeight;
      line = words[i];
      lineCount++;
      if (lineCount >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

function drawAvatarCircle(ctx, img, name, cx, cy, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (img) {
    const scale = Math.max((r * 2) / img.width, (r * 2) / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  } else {
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, "#E86A17");
    g.addColorStop(1, "#6B141E");
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = "#FFF4CC";
    ctx.font = `bold ${Math.round(r * 0.85)}px "Noto Sans Devanagari", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const initials = String(name || "BE")
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0] || "")
      .join("")
      .toUpperCase();
    ctx.fillText(initials, cx, cy + 2);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = "#D4AF37";
  ctx.lineWidth = 4;
  ctx.stroke();
}

export async function renderIdCardCanvas(canvas, user, { isOfficer = false, leaderApp = null, verifyBaseUrl = "" } = {}) {
  const W = 900;
  const H = 560;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const [emblem, photo] = await Promise.all([
    loadImage("./assets/emblem-round.png"),
    loadImage(user?.photo || ""),
  ]);

  // Base cream parchment surface
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#FFFDF9");
  bg.addColorStop(1, "#F7EAD7");
  ctx.fillStyle = bg;
  roundRect(ctx, 0, 0, W, H, 28);
  ctx.fill();

  // Outer gold border
  ctx.strokeStyle = isOfficer ? "#B8860B" : "#D4AF37";
  ctx.lineWidth = 8;
  roundRect(ctx, 8, 8, W - 16, H - 16, 22);
  ctx.stroke();

  // Top Royal Maroon Header Banner
  const hdrGrad = ctx.createLinearGradient(0, 0, W, 136);
  hdrGrad.addColorStop(0, isOfficer ? "#3A060C" : "#4A0B13");
  hdrGrad.addColorStop(0.65, isOfficer ? "#7A1622" : "#6B141E");
  hdrGrad.addColorStop(1, "#E86A17");
  ctx.save();
  roundRect(ctx, 12, 12, W - 24, 132, 18);
  ctx.clip();
  ctx.fillStyle = hdrGrad;
  ctx.fillRect(0, 0, W, 150);
  ctx.restore();

  // Gold accent strip below header
  ctx.fillStyle = "#D4AF37";
  ctx.fillRect(12, 140, W - 24, 6);

  // Emblem
  if (emblem) {
    ctx.drawImage(emblem, 34, 24, 104, 104);
  }

  // Title text
  ctx.fillStyle = "#FFD966";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = 'bold 42px "Noto Sans Devanagari", sans-serif';
  ctx.fillText("ब्राह्मण एकता", 158, 28);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("BRAHMIN EKTA · ALL INDIA ORGANIZATION", 160, 82);
  ctx.fillStyle = "#FFE7A8";
  ctx.font = '600 16px "Noto Sans Devanagari", sans-serif';
  ctx.fillText("संगठन अनेक, लक्ष्य एक! • एकता ही हमारा बल!", 160, 110);

  // Card Type Ribbon
  roundRect(ctx, W - 252, 34, 218, 44, 22);
  ctx.fillStyle = isOfficer ? "#D4AF37" : "#E86A17";
  ctx.fill();
  ctx.fillStyle = isOfficer ? "#3A060C" : "#FFFFFF";
  ctx.font = 'bold 17px "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(isOfficer ? "पदाधिकारी परिचय पत्र" : "सदस्य परिचय पत्र", W - 143, 47);

  // Member Photo
  drawAvatarCircle(ctx, photo, user?.name, 128, 272, 76);

  // Role badge under photo
  roundRect(ctx, 42, 364, 172, 34, 17);
  ctx.fillStyle = isOfficer ? "#6B141E" : "#147A46";
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = 'bold 15px "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(isOfficer ? "पदाधिकारी" : "सदस्य", 128, 374);

  // Info section
  ctx.textAlign = "left";
  const tx = 240;
  ctx.fillStyle = "#4A0B13";
  ctx.font = 'bold 31px "Noto Sans Devanagari", sans-serif';
  ctx.fillText(user?.name || "सदस्य नाम", tx, 186);

  if (isOfficer && leaderApp?.designation) {
    ctx.fillStyle = "#C24E06";
    ctx.font = 'bold 21px "Noto Sans Devanagari", sans-serif';
    ctx.fillText(`पदाधिकारी · ${leaderApp.designation}`, tx, 226);
  } else {
    ctx.fillStyle = "#147A46";
    ctx.font = 'bold 19px "Noto Sans Devanagari", sans-serif';
    ctx.fillText("सदस्य (सामान्य निःशुल्क सदस्यता)", tx, 226);
  }

  const cardId = isOfficer ? (leaderApp?.officerNo || user?.officerNo || `BE-OFF-${user?.id?.slice(-5)?.toUpperCase()}`) : (user?.memberNo || "BE-IND-PENDING");
  const rows = [
    ["पहचान संख्या:", cardId],
    ["मोबाइल नंबर:", user?.mobile ? `+91 ${user.mobile.slice(0, 5)}XXXXX` : "—"],
    ["गोत्र / कुल:", user?.gotra || "उपलब्ध नहीं"],
    ["रक्त समूह:", user?.bloodGroup || "—"],
    ["कार्यक्षेत्र:", formatLocation(user?.location)],
  ];
  let ry = 270;
  ctx.font = '600 18px "Noto Sans Devanagari", sans-serif';
  for (const [label, val] of rows) {
    ctx.fillStyle = "#7D595D";
    ctx.fillText(label, tx, ry);
    ctx.fillStyle = "#221315";
    ctx.font = 'bold 18px "Noto Sans Devanagari", sans-serif';
    wrapText(ctx, val, tx + 132, ry, 285, 24, 2);
    ctx.font = '600 18px "Noto Sans Devanagari", sans-serif';
    ry += val.length > 26 ? 46 : 33;
  }

  // Real scannable QR Code Box
  const qrPayload = `${verifyBaseUrl || "https://brahminekta.in"}/#verify?code=${encodeURIComponent(cardId)}&type=${isOfficer ? "officer" : "member"}`;
  roundRect(ctx, W - 210, 198, 174, 202, 14);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#D4AF37";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  drawQrOnCanvas(ctx, qrPayload, W - 196, 210, 146, "#221315", "#FFFFFF");
  ctx.fillStyle = "#6B141E";
  ctx.font = 'bold 13px "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("स्कैन कर सत्यापन करें", W - 123, 370);

  // Footer strip
  ctx.fillStyle = "#4A0B13";
  ctx.save();
  roundRect(ctx, 12, H - 64, W - 24, 52, 14);
  ctx.clip();
  ctx.fillRect(12, H - 64, W - 24, 52);
  ctx.restore();

  ctx.textAlign = "left";
  ctx.fillStyle = "#FFE7A8";
  ctx.font = '600 15px "Noto Sans Devanagari", sans-serif';
  ctx.fillText(`जारी दिनांक: ${user?.memberSince || new Date().toLocaleDateString("en-IN")}`, 34, H - 46);
  ctx.textAlign = "right";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = 'bold 15px "Noto Sans Devanagari", sans-serif';
  ctx.fillText("राष्ट्रीय कार्यालय · ब्राह्मण एकता भारत", W - 34, H - 46);
}

export async function renderAppointmentLetterCanvas(canvas, user, leaderApp, verifyBaseUrl = "") {
  const W = 900;
  const H = 1240;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const emblem = await loadImage("./assets/emblem-round.png");

  // White/warm letterhead
  ctx.fillStyle = "#FFFDF9";
  ctx.fillRect(0, 0, W, H);

  // Double ornate maroon & gold frame
  ctx.strokeStyle = "#6B141E";
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.strokeStyle = "#D4AF37";
  ctx.lineWidth = 3;
  ctx.strokeRect(34, 34, W - 68, H - 68);

  // Top Header
  const hg = ctx.createLinearGradient(0, 40, W, 220);
  hg.addColorStop(0, "#4A0B13");
  hg.addColorStop(0.65, "#6B141E");
  hg.addColorStop(1, "#E86A17");
  ctx.fillStyle = hg;
  ctx.fillRect(40, 40, W - 80, 185);
  ctx.fillStyle = "#D4AF37";
  ctx.fillRect(40, 225, W - 80, 7);

  if (emblem) ctx.drawImage(emblem, 64, 62, 140, 140);
  ctx.textAlign = "left";
  ctx.fillStyle = "#FFD966";
  ctx.font = 'bold 52px "Noto Sans Devanagari", sans-serif';
  ctx.fillText("ब्राह्मण एकता", 230, 88);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("ALL INDIA BRAHMIN COMMUNITY DIGITAL PLATFORM", 232, 148);
  ctx.fillStyle = "#FFE7A8";
  ctx.font = '600 18px "Noto Sans Devanagari", sans-serif';
  ctx.fillText("संगठन अनेक, लक्ष्य एक! • एकता ही हमारा बल!", 232, 184);

  const apptNo = leaderApp?.letterNo || leaderApp?.officerNo || `BE-APPT-${new Date().getFullYear()}-001`;
  const rawDate = leaderApp?.issueDate || "";
  const apptDate = rawDate
    ? (isNaN(Date.parse(rawDate)) ? rawDate : new Date(rawDate).toLocaleDateString("en-IN"))
    : leaderApp?.approvedAt
    ? new Date(leaderApp.approvedAt).toLocaleDateString("en-IN")
    : new Date().toLocaleDateString("en-IN");
  const orgName = String(leaderApp?.orgName || "ब्राह्मण एकता (BRAHMIN EKTA)").trim();
  const sigName = String(leaderApp?.authorizedBy || "Brahmin Ekta").trim();
  const sigTitle = String(leaderApp?.authorizedTitle || "राष्ट्रीय अध्यक्ष / महामंत्री").trim();
  const extraNote = String(leaderApp?.note || "").trim();

  // Ref & Date row
  ctx.fillStyle = "#4A0B13";
  ctx.font = 'bold 19px "Noto Sans Devanagari", sans-serif';
  ctx.fillText(`पत्रांक: ${apptNo}`, 72, 272);
  ctx.textAlign = "right";
  ctx.fillText(`दिनांक: ${apptDate}`, W - 72, 272);

  // Heading
  ctx.textAlign = "center";
  ctx.fillStyle = "#6B141E";
  ctx.font = 'bold 38px "Noto Sans Devanagari", sans-serif';
  ctx.fillText("आधिकारिक नियुक्ति पत्र", W / 2, 344);
  ctx.fillStyle = "#D4AF37";
  ctx.fillRect(W / 2 - 170, 396, 340, 4);

  // Body text
  ctx.textAlign = "left";
  ctx.fillStyle = "#221315";
  ctx.font = '600 22px "Noto Sans Devanagari", sans-serif';
  let y = 446;
  ctx.fillText(`प्रिय श्री / सुश्री ${user?.name || leaderApp?.userName || "—"},`, 74, y);
  y += 50;

  ctx.font = '500 20px "Noto Sans Devanagari", sans-serif';
  const loc = leaderApp?.area || formatLocation(user?.location);
  const para1 = `अत्यंत हर्ष एवं गौरव के साथ सूचित किया जाता है कि समाज के प्रति आपकी निष्ठा, सेवा भावना एवं संगठनात्मक योग्यता को देखते हुए आपको "${orgName}" के अंतर्गत निम्नलिखित पद पर नियुक्त किया जाता है:`;
  y = wrapText(ctx, para1, 74, y, W - 148, 34, 5);
  y += 24;

  // Appointment Highlight Box
  roundRect(ctx, 74, y, W - 148, 206, 16);
  ctx.fillStyle = "#FFF4E0";
  ctx.fill();
  ctx.strokeStyle = "#D4AF37";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const details = [
    ["संगठन का नाम:", orgName],
    ["मनोनीत पद:", leaderApp?.designation || "पदाधिकारी"],
    ["संगठनात्मक स्तर:", leaderApp?.level || "District"],
    ["आवंटित कार्यक्षेत्र:", loc || "अखिल भारतीय"],
    ["सदस्यता संख्या:", user?.memberNo || leaderApp?.memberNo || "—"],
  ];
  let dy = y + 22;
  for (const [k, v] of details) {
    ctx.fillStyle = "#6B141E";
    ctx.font = 'bold 19px "Noto Sans Devanagari", sans-serif';
    ctx.fillText(k, 100, dy);
    ctx.fillStyle = "#221315";
    ctx.font = 'bold 19px "Noto Sans Devanagari", sans-serif';
    wrapText(ctx, v, 300, dy, 480, 26, 1);
    dy += 35;
  }
  y += 224;

  ctx.font = '500 19px "Noto Sans Devanagari", sans-serif';
  ctx.fillStyle = "#221315";
  const para2 = extraNote || `आपसे अपेक्षा की जाती है कि आप संगठन के संविधान, मर्यादा एवं सामाजिक एकता के आदर्शों का पालन करते हुए अपने कार्यक्षेत्र में ब्राह्मण समाज के शैक्षिक, सांस्कृतिक और कल्याणकारी कार्यों को आगे बढ़ाएँगे।`;
  y = wrapText(ctx, para2, 74, y, W - 148, 30, 3);
  y += 12;
  ctx.font = '500 17.5px "Noto Sans Devanagari", sans-serif';
  ctx.fillStyle = "#4A3235";
  const para3 = `यह नियुक्ति पत्र डिजिटल QR कोड द्वारा सत्यापित है। किसी भी अनुशासनात्मक कारण से केंद्रीय कार्यकारिणी को इसे संशोधित या निरस्त करने का अधिकार सुरक्षित है।`;
  y = wrapText(ctx, para3, 74, y, W - 148, 27, 3);

  // Bottom Seal, Signature & QR (always cleanly below para3!)
  const baseY = Math.max(H - 228, y + 36);
  // QR Box left
  const qrPayload = `${verifyBaseUrl || "https://brahminekta.in"}/#verify?code=${encodeURIComponent(apptNo)}&type=appointment`;
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#D4AF37";
  ctx.lineWidth = 2;
  roundRect(ctx, 74, baseY - 24, 174, 198, 12);
  ctx.fill();
  ctx.stroke();
  drawQrOnCanvas(ctx, qrPayload, 88, baseY - 12, 146, "#221315", "#FFFFFF");
  ctx.textAlign = "center";
  ctx.fillStyle = "#6B141E";
  ctx.font = 'bold 13px "Noto Sans Devanagari", sans-serif';
  ctx.fillText("डिजिटल सत्यापन QR", 161, baseY + 148);

  // Golden Organization Seal center
  ctx.save();
  ctx.beginPath();
  ctx.arc(W / 2, baseY + 72, 68, 0, Math.PI * 2);
  ctx.strokeStyle = "#B8860B";
  ctx.lineWidth = 4;
  ctx.setLineDash([6, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(W / 2, baseY + 72, 58, 0, Math.PI * 2);
  ctx.strokeStyle = "#6B141E";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#6B141E";
  ctx.font = 'bold 16px "Noto Sans Devanagari", sans-serif';
  ctx.fillText("ब्राह्मण एकता", W / 2, baseY + 58);
  ctx.fillStyle = "#B8860B";
  ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(String(leaderApp?.sealText || "OFFICIAL SEAL").slice(0, 14), W / 2, baseY + 82);
  ctx.fillStyle = "#6B141E";
  ctx.font = '600 12px "Noto Sans Devanagari", sans-serif';
  ctx.fillText("अखिल भारतीय", W / 2, baseY + 102);
  ctx.restore();

  // Signature block right
  ctx.textAlign = "center";
  ctx.fillStyle = "#4A0B13";
  ctx.font = 'italic bold 24px Georgia, serif';
  ctx.fillText(sigName.slice(0, 22), W - 190, baseY + 50);
  ctx.strokeStyle = "#4A0B13";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W - 300, baseY + 90);
  ctx.lineTo(W - 80, baseY + 90);
  ctx.stroke();
  ctx.font = 'bold 16px "Noto Sans Devanagari", sans-serif';
  ctx.fillText(sigTitle.slice(0, 28), W - 190, baseY + 104);
  ctx.fillStyle = "#7D595D";
  ctx.font = '600 13px "Noto Sans Devanagari", sans-serif';
  ctx.fillText(orgName.slice(0, 28), W - 190, baseY + 130);

  // Revoked diagonal watermark if revoked
  if (leaderApp?.status === "revoked") {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.45);
    ctx.fillStyle = "rgba(185, 28, 28, 0.22)";
    ctx.font = 'bold 110px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("REVOKED / निरस्त", 0, 0);
    ctx.restore();
  }

  // Bottom bar
  ctx.fillStyle = "#4A0B13";
  ctx.fillRect(40, H - 72, W - 80, 32);
  ctx.fillStyle = "#FFE7A8";
  ctx.textAlign = "center";
  ctx.font = '600 14px "Noto Sans Devanagari", sans-serif';
  ctx.fillText(`सत्यापित डिजिटल दस्तावेज़ · ${orgName.slice(0, 38)}`, W / 2, H - 56);
}

export async function renderSharePosterCanvas(canvas, { title, message, url }) {
  const W = 720;
  const H = 960;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const [banner, emblem] = await Promise.all([
    loadImage("./assets/banner-unity.jpg"),
    loadImage("./assets/emblem-round.png"),
  ]);

  if (banner) {
    const scale = Math.max(W / banner.width, H / banner.height);
    const dw = banner.width * scale;
    const dh = banner.height * scale;
    ctx.drawImage(banner, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }
  const ov = ctx.createLinearGradient(0, 0, 0, H);
  ov.addColorStop(0, "rgba(74, 11, 19, 0.84)");
  ov.addColorStop(0.55, "rgba(107, 20, 30, 0.8)");
  ov.addColorStop(1, "rgba(44, 6, 12, 0.94)");
  ctx.fillStyle = ov;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "#D4AF37";
  ctx.lineWidth = 8;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  if (emblem) ctx.drawImage(emblem, W / 2 - 90, 66, 180, 180);

  ctx.textAlign = "center";
  ctx.fillStyle = "#FFD966";
  ctx.font = 'bold 54px "Noto Sans Devanagari", sans-serif';
  ctx.fillText("ब्राह्मण एकता", W / 2, 290);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("ALL INDIA BRAHMIN COMMUNITY", W / 2, 355);

  ctx.fillStyle = "#E86A17";
  roundRect(ctx, 110, 410, W - 220, 56, 28);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = 'bold 23px "Noto Sans Devanagari", sans-serif';
  ctx.fillText(title || "निःशुल्क सदस्यता से आज ही जुड़ें!", W / 2, 424);

  ctx.fillStyle = "#FFF4E0";
  ctx.font = '600 22px "Noto Sans Devanagari", sans-serif';
  wrapText(ctx, message || "डिजिटल QR ID कार्ड, पदाधिकारी निर्देशिका, शिक्षा सहयोग और समाज की हर सूचना अब एक ऐप में।", W / 2, 515, W - 130, 36, 5);

  roundRect(ctx, W / 2 - 104, 668, 208, 208, 18);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  drawQrOnCanvas(ctx, url || "https://brahminekta.in", W / 2 - 90, 682, 180, "#221315", "#FFFFFF");

  ctx.fillStyle = "#FFD966";
  ctx.font = 'bold 18px "Noto Sans Devanagari", sans-serif';
  ctx.fillText("ऐप खोलने व इंस्टॉल करने के लिए QR स्कैन करें", W / 2, 896);
}

export function downloadCanvasPng(canvas, filename) {
  const dataUrl = canvas.toDataURL("image/png");
  if (window.BEAndroid && typeof window.BEAndroid.saveFile === "function") {
    window.BEAndroid.saveFile(dataUrl.split(",")[1], filename, "image/png");
    return;
  }
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Pure zero-dependency PDF 1.4 builder wrapping a crisp high-DPI JPEG canvas.
 */
export function downloadCanvasPdf(canvas, filename = "document.pdf", landscape = false) {
  const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.92);
  const binStr = atob(jpegDataUrl.split(",")[1]);
  const imgBytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) imgBytes[i] = binStr.charCodeAt(i);

  const pageW = landscape ? 842 : 595; // A4 pt
  const pageH = landscape ? 595 : 842;
  const margin = 24;
  const ratio = Math.min((pageW - margin * 2) / canvas.width, (pageH - margin * 2) / canvas.height);
  const dw = canvas.width * ratio;
  const dh = canvas.height * ratio;
  const dx = (pageW - dw) / 2;
  const dy = (pageH - dh) / 2;

  const enc = new TextEncoder();
  const chunks = [];
  const offsets = [0];
  let len = 0;
  const push = (strOrBytes) => {
    const b = typeof strOrBytes === "string" ? enc.encode(strOrBytes) : strOrBytes;
    chunks.push(b);
    len += b.length;
  };
  const obj = (n, body, bin = null) => {
    offsets[n] = len;
    push(`${n} 0 obj\n${body}`);
    if (bin) {
      push(bin);
      push("\nendstream\nendobj\n");
    } else {
      push("\nendobj\n");
    }
  };

  push("%PDF-1.4\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`
  );
  obj(
    4,
    `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`,
    imgBytes
  );
  const stream = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${dx.toFixed(2)} ${dy.toFixed(2)} cm /Im0 Do Q\n`;
  obj(5, `<< /Length ${stream.length} >>\nstream\n${stream}endstream`);

  const xrefPos = len;
  push("xref\n0 6\n0000000000 65535 f \n");
  for (let i = 1; i <= 5; i++) {
    push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  const blob = new Blob(chunks, { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function printCanvasDoc(canvas, title = "BRAHMIN EKTA Document") {
  if (!canvas) return;
  const dataUrl = canvas.toDataURL("image/png");
  const w = window.open("", "_blank", "width=850,height=1050");
  if (!w) {
    window.print();
    return;
  }
  w.document.write(`<!doctype html><html><head><title>${String(title).replace(/[<>]/g, "")}</title><style>@page{margin:8mm}body{margin:0;display:flex;justify-content:center;align-items:flex-start;background:#fff}img{max-width:100%;height:auto}</style></head><body><img src="${dataUrl}" onload="setTimeout(()=>{window.print();},150)" /></body></html>`);
  w.document.close();
}
