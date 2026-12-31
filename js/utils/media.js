/* ============================================================================
   BRAHMIN EKTA — Media, Image Compression, Video Embed & Cloudinary Free Guard
   Zero auto-upgrade, strict credit/size limit guard, no MJKYPPA config reused.
   ============================================================================ */

export function parseYouTubeId(url) {
  const s = String(url || "").trim();
  if (!s) return "";
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?.*?v=|embed\/|shorts\/|live\/))([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : "";
}

export function parseFacebookVideoUrl(url) {
  const s = String(url || "").trim();
  if (!s) return "";
  if (/^https?:\/\/(?:www\.|m\.|web\.)?(?:facebook\.com|fb\.watch)\//i.test(s)) {
    return s;
  }
  return "";
}

export function youtubeEmbedUrl(id) {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0&modestbranding=1&autoplay=1`;
}

export function facebookEmbedUrl(url) {
  return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&width=560`;
}

/**
 * Compresses any selected image file on client side before storing/uploading.
 * Saves Firestore / Cloudinary Free credits drastically (typically 30-110 KB).
 */
export async function compressImageFile(file, { maxDim = 900, quality = 0.72, maxBytes = 12 * 1024 * 1024 } = {}) {
  const allowedMimes = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
  const allowedExts = /\.(jpe?g|png|webp)$/i;
  const mime = String(file?.type || "").toLowerCase();
  const fname = String(file?.name || "");
  if (!file || (!allowedMimes.has(mime) && !allowedExts.test(fname))) {
    throw new Error("कृपया केवल वैध इमेज फ़ाइल (JPG, PNG या WebP) चुनें।");
  }
  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`इमेज फ़ाइल ${mb} MB से छोटी होनी चाहिए।`);
  }
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("इमेज पढ़ने में त्रुटि आई।"));
    reader.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("इमेज लोड नहीं हो सकी।"));
    i.src = dataUrl;
  });

  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  // Prefer WebP when supported, fallback to JPEG
  let out = canvas.toDataURL("image/webp", quality);
  if (!out.startsWith("data:image/webp")) {
    out = canvas.toDataURL("image/jpeg", quality);
  }
  const approxBytes = Math.round((out.length * 3) / 4);
  return {
    dataUrl: out,
    width,
    height,
    originalBytes: file.size,
    compressedBytes: approxBytes,
  };
}

/**
 * Uploads compressed image to user's OWN Cloudinary Free account ONLY when:
 * 1) Admin enabled Cloudinary Free mode AND provided own cloudName + unsigned uploadPreset
 * 2) Monthly credit guard has NOT hit the free cap (no surprise paid billing!)
 * Otherwise stays 100% local compressed data URL.
 */
export async function uploadImageWithGuard(file, uploadCfg, onUsageUpdate) {
  const compressed = await compressImageFile(file, {
    maxDim: uploadCfg?.maxDim || 800,
    quality: uploadCfg?.quality || 0.72,
    ...(uploadCfg?.maxBytes ? { maxBytes: uploadCfg.maxBytes } : {}),
  });

  if (!uploadCfg?.cloudinaryEnabled || !uploadCfg?.cloudName || !uploadCfg?.uploadPreset) {
    return {
      url: compressed.dataUrl,
      provider: "local-compressed",
      compressedBytes: compressed.compressedBytes,
      originalBytes: compressed.originalBytes,
    };
  }

  const maxMonthlyMb = Number(uploadCfg.maxMonthlyUploadMb || 500);
  const usedMb = Number(uploadCfg.usedMbThisMonth || 0);
  const addMb = compressed.compressedBytes / (1024 * 1024);
  if (usedMb + addMb > maxMonthlyMb) {
    throw new Error(
      `सुरक्षा सीमा: इस माह का Free Cloudinary Upload कोटा (${maxMonthlyMb} MB) पूरा हो गया है। Paid अपग्रेड से बचने के लिए अपलोड रोक दिया गया है।`
    );
  }

  const blob = await (await fetch(compressed.dataUrl)).blob();
  const fd = new FormData();
  fd.append("file", blob);
  fd.append("upload_preset", uploadCfg.uploadPreset);
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(uploadCfg.cloudName)}/image/upload`,
    { method: "POST", body: fd }
  );
  if (!res.ok) throw new Error("Cloudinary अपलोड विफल हुआ। अपनी Free Preset सेटिंग्स जाँचें।");
  const json = await res.json();
  if (typeof onUsageUpdate === "function") onUsageUpdate(usedMb + addMb);
  return {
    url: json.secure_url,
    provider: "cloudinary-free",
    compressedBytes: compressed.compressedBytes,
    originalBytes: compressed.originalBytes,
  };
}

export function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
