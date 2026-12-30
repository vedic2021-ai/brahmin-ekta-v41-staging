/* ============================================================================
   BRAHMIN EKTA — Lightweight Responsive SVG Charts (Zero Library Cost)
   ============================================================================ */

import { esc } from "../utils/crypto.js";

export function barChartSvg(items, { title = "", color = "#E86A17" } = {}) {
  if (!items || !items.length) return `<p class="be-hint">पर्याप्त डेटा उपलब्ध नहीं है।</p>`;
  const max = Math.max(1, ...items.map((x) => x.value));
  const rowH = 30;
  const h = items.length * rowH + 12;
  const rows = items
    .map((it, i) => {
      const y = i * rowH + 8;
      const pct = Math.max(2, Math.round((it.value / max) * 100));
      return `
        <div style="display:grid;grid-template-columns:125px 1fr 40px;align-items:center;gap:8px;margin-bottom:8px;font-size:12.5px">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700;color:#4A0B13">${esc(it.label)}</span>
          <div style="height:12px;border-radius:99px;background:#F3EAE0;overflow:hidden">
            <div style="height:100%;width:${pct}%;border-radius:99px;background:linear-gradient(90deg,${it.color || color},#D4AF37)"></div>
          </div>
          <b style="text-align:right;color:#6B141E">${it.value}</b>
        </div>
      `;
    })
    .join("");
  return `<div class="be-chart" aria-label="${esc(title)}" style="min-height:${Math.min(h, 40)}px">${rows}</div>`;
}
