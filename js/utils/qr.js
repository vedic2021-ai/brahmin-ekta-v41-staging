/* ============================================================================
   BRAHMIN EKTA — Pure JS ISO/IEC 18004 QR Code Generator (Zero Dependencies)
   Byte mode · Error Correction Level M · Versions 1 to 6 (up to 106 UTF-8 bytes)
   Produces crisp, real scannable QR matrices for SVG & Canvas ID Cards.
   ============================================================================ */

// GF(256) with primitive polynomial 0x11D
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
}

function rsGeneratorPoly(deg) {
  let poly = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data, eccLen) {
  const gen = rsGeneratorPoly(eccLen);
  const res = new Uint8Array(eccLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[eccLen - 1] = 0;
    for (let j = 0; j < eccLen; j++) {
      res[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return res;
}

// Level M capacities (total data codewords, ecc per block, num blocks, alignment positions)
const VER_INFO = [
  null,
  { size: 21, dataCw: 16, eccCw: 10, blocks: 1, align: [] },
  { size: 25, dataCw: 28, eccCw: 16, blocks: 1, align: [6, 18] },
  { size: 29, dataCw: 44, eccCw: 26, blocks: 1, align: [6, 22] },
  { size: 33, dataCw: 64, eccCw: 18, blocks: 2, align: [6, 26] },
  { size: 37, dataCw: 86, eccCw: 24, blocks: 2, align: [6, 30] },
  { size: 41, dataCw: 108, eccCw: 16, blocks: 4, align: [6, 34] },
];

// BCH(15,5) format bits for ECC Level M (00) + mask 0..7, XOR 0x5412
const FORMAT_M = [
  0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0,
];

function encodeBytesToCodewords(bytes, info) {
  const bits = [];
  const push = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  push(0b0100, 4); // Byte mode
  push(bytes.length, 8); // Versions 1..9 use 8-bit length
  for (const b of bytes) push(b, 8);
  const maxBits = info.dataCw * 8;
  const term = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < term; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const cw = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    cw.push(byte);
  }
  const pad = [0xec, 0x11];
  let pi = 0;
  while (cw.length < info.dataCw) {
    cw.push(pad[pi % 2]);
    pi++;
  }
  // Split into equal blocks (all V1..V6 Level M have equal blocks!)
  const bSize = info.dataCw / info.blocks;
  const dBlocks = [];
  const eBlocks = [];
  for (let b = 0; b < info.blocks; b++) {
    const slice = cw.slice(b * bSize, (b + 1) * bSize);
    dBlocks.push(slice);
    eBlocks.push(Array.from(rsComputeEcc(slice, info.eccCw)));
  }
  const out = [];
  for (let i = 0; i < bSize; i++) for (let b = 0; b < info.blocks; b++) out.push(dBlocks[b][i]);
  for (let i = 0; i < info.eccCw; i++) for (let b = 0; b < info.blocks; b++) out.push(eBlocks[b][i]);
  return out;
}

export function generateQrMatrix(text) {
  const utf8 = new TextEncoder().encode(String(text || "BRAHMIN-EKTA"));
  let ver = 1;
  while (ver <= 6 && utf8.length + 2 > VER_INFO[ver].dataCw) ver++;
  if (ver > 6) {
    const trimmed = utf8.slice(0, 104);
    return generateQrMatrix(new TextDecoder().decode(trimmed));
  }
  const info = VER_INFO[ver];
  const n = info.size;
  const codewords = encodeBytesToCodewords(utf8, info);

  // Initialize module grid (-1 = unset) & fixed mask
  const base = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
  const set = (r, c, v) => {
    if (r >= 0 && c >= 0 && r < n && c < n) base[r][c] = v ? 1 : 0;
  };

  // Finder patterns + separators
  const finder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || c < 0 || r >= n || c >= n) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        set(r, c, inOuter && (onBorder || inCore));
      }
    }
  };
  finder(0, 0);
  finder(0, n - 7);
  finder(n - 7, 0);

  // Alignment patterns
  const pos = info.align;
  for (const ar of pos) {
    for (const ac of pos) {
      if (base[ar][ac] !== -1) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          set(ar + dr, ac + dc, dark);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  // Dark module
  set(n - 8, 8, 1);

  // Reserve format info areas
  for (let i = 0; i <= 8; i++) {
    if (base[8][i] === -1) base[8][i] = 0;
    if (base[i][8] === -1) base[i][8] = 0;
  }
  for (let i = 0; i < 8; i++) {
    if (base[8][n - 1 - i] === -1) base[8][n - 1 - i] = 0;
  }
  for (let i = 0; i < 7; i++) {
    if (base[n - 1 - i][8] === -1) base[n - 1 - i][8] = 0;
  }

  // Build list of data module coordinates (zig-zag upward/downward)
  const coords = [];
  let up = true;
  for (let col = n - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let i = 0; i < n; i++) {
      const r = up ? n - 1 - i : i;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (base[r][c] === -1) coords.push([r, c]);
      }
    }
    up = !up;
  }

  // Total bits
  const dataBits = [];
  for (const byte of codewords) {
    for (let b = 7; b >= 0; b--) dataBits.push((byte >>> b) & 1);
  }

  const maskFn = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  // Try mask 0..3 and pick lowest penalty score (fast + high readability)
  let best = null;
  let bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    const g = base.map((row) => new Int8Array(row));
    for (let i = 0; i < coords.length; i++) {
      const [r, c] = coords[i];
      const bit = i < dataBits.length ? dataBits[i] : 0;
      g[r][c] = bit ^ (maskFn[m](r, c) ? 1 : 0);
    }
    // Write format info
    const fmt = FORMAT_M[m];
    const fbit = (i) => (fmt >>> i) & 1;
    // top-left horizontal & vertical
    for (let i = 0; i <= 5; i++) g[8][i] = fbit(14 - i);
    g[8][7] = fbit(8);
    g[8][8] = fbit(7);
    g[7][8] = fbit(6);
    for (let i = 0; i <= 5; i++) g[5 - i][8] = fbit(5 - i);
    // bottom-left vertical & top-right horizontal
    for (let i = 0; i < 7; i++) g[n - 1 - i][8] = fbit(14 - i);
    for (let i = 0; i < 8; i++) g[8][n - 8 + i] = fbit(7 - i);

    // Simple penalty: runs of >=5 + 2x2 blocks
    let score = 0;
    for (let r = 0; r < n; r++) {
      let run = 1;
      for (let c = 1; c < n; c++) {
        if (g[r][c] === g[r][c - 1]) {
          run++;
          if (run === 5) score += 3;
          else if (run > 5) score++;
        } else run = 1;
      }
    }
    for (let c = 0; c < n; c++) {
      let run = 1;
      for (let r = 1; r < n; r++) {
        if (g[r][c] === g[r - 1][c]) {
          run++;
          if (run === 5) score += 3;
          else if (run > 5) score++;
        } else run = 1;
      }
    }
    if (score < bestScore) {
      bestScore = score;
      best = g;
    }
  }
  return best;
}

export function qrSvg(text, size = 140, fg = "#221315", bg = "#FFFFFF") {
  const mat = generateQrMatrix(text);
  const n = mat.length;
  const q = 4; // Quiet zone (ISO required)
  const total = n + q * 2;
  let paths = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (mat[r][c] === 1) {
        paths += `M${c + q},${r + q}h1v1h-1z`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect width="${total}" height="${total}" fill="${bg}"/><path d="${paths}" fill="${fg}"/></svg>`;
}

export function drawQrOnCanvas(ctx, text, x, y, size, fg = "#221315", bg = "#FFFFFF") {
  const mat = generateQrMatrix(text);
  const n = mat.length;
  const q = 4;
  const total = n + q * 2;
  const cell = size / total;
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = fg;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (mat[r][c] === 1) {
        ctx.fillRect(
          Math.floor(x + (c + q) * cell),
          Math.floor(y + (r + q) * cell),
          Math.ceil(cell),
          Math.ceil(cell)
        );
      }
    }
  }
}
