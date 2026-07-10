// ---------- Theme ----------
(function initTheme() {
  const saved = localStorage.getItem("ad-theme");
  if (saved === "dark") document.documentElement.setAttribute("data-theme", "dark");
})();

function toggleTheme() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  if (isDark) {
    document.documentElement.removeAttribute("data-theme");
    localStorage.setItem("ad-theme", "light");
  } else {
    document.documentElement.setAttribute("data-theme", "dark");
    localStorage.setItem("ad-theme", "dark");
  }
  // Redraw charts after theme change
  redrawAllCharts();
}

// ---------- Sidebar drawer ----------
function toggleSidebar() {
  document.querySelector(".sidebar")?.classList.toggle("open");
  document.querySelector(".backdrop")?.classList.toggle("open");
}
function closeSidebar() {
  document.querySelector(".sidebar")?.classList.remove("open");
  document.querySelector(".backdrop")?.classList.remove("open");
}

// ---------- Active nav ----------
(function highlightNav() {
  const path = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav a").forEach((a) => {
    const href = a.getAttribute("href")?.split("/").pop();
    if (href === path) a.classList.add("active");
  });
})();

// ---------- Table search ----------
function bindTableSearch(inputSelector, tableSelector) {
  const input = document.querySelector(inputSelector);
  const table = document.querySelector(tableSelector);
  if (!input || !table) return;
  input.addEventListener("input", () => {
    const q = input.value.toLowerCase();
    table.querySelectorAll("tbody tr").forEach((tr) => {
      tr.style.display = tr.textContent.toLowerCase().includes(q) ? "" : "none";
    });
  });
}

// ---------- Filter chips ----------
function bindFilters(container, tableSelector, col) {
  const wrap = document.querySelector(container);
  const table = document.querySelector(tableSelector);
  if (!wrap || !table) return;
  wrap.addEventListener("click", (e) => {
    const chip = e.target.closest(".filter-chip");
    if (!chip) return;
    wrap.querySelectorAll(".filter-chip").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    const val = chip.dataset.value;
    table.querySelectorAll("tbody tr").forEach((tr) => {
      const cell = tr.children[col]?.textContent.trim().toLowerCase();
      tr.style.display = val === "all" || cell === val ? "" : "none";
    });
  });
}

// ---------- Toggles ----------
document.addEventListener("click", (e) => {
  const t = e.target.closest(".toggle");
  if (t) t.classList.toggle("on");
});

// ---------- Tabs ----------
function bindTabs(container) {
  const wrap = document.querySelector(container);
  if (!wrap) return;
  wrap.addEventListener("click", (e) => {
    const tab = e.target.closest(".tab");
    if (!tab) return;
    wrap.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    const key = tab.dataset.tab;
    document.querySelectorAll("[data-tab-panel]").forEach((p) => {
      p.style.display = p.dataset.tabPanel === key ? "" : "none";
    });
  });
}

// ==================== CHARTS ====================
const _charts = [];
function registerChart(fn) { _charts.push(fn); fn(); }
function redrawAllCharts() { _charts.forEach((fn) => fn()); }

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#3b82f6";
}
function setupCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  return { ctx, w: rect.width, h: rect.height };
}

function drawLineChart(canvas, data, opts = {}) {
  const { ctx, w, h } = setupCanvas(canvas);
  ctx.clearRect(0, 0, w, h);
  const padL = 40, padR = 12, padT = 16, padB = 28;
  const cw = w - padL - padR, ch = h - padT - padB;
  const color = opts.color || cssVar("--primary");
  const grid = cssVar("--border");
  const muted = cssVar("--muted");

  const max = Math.max(...data.values) * 1.15;
  const min = 0;
  const step = cw / (data.values.length - 1);

  // gridlines
  ctx.strokeStyle = grid; ctx.lineWidth = 1;
  ctx.fillStyle = muted; ctx.font = "11px system-ui";
  for (let i = 0; i <= 4; i++) {
    const y = padT + (ch / 4) * i;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + cw, y); ctx.stroke();
    const val = Math.round(max - ((max - min) / 4) * i);
    ctx.fillText(val.toLocaleString(), 4, y + 3);
  }
  // x labels
  data.labels.forEach((lb, i) => {
    ctx.fillText(lb, padL + step * i - 8, h - 8);
  });

  // area
  const pts = data.values.map((v, i) => ({
    x: padL + step * i,
    y: padT + ch - ((v - min) / (max - min)) * ch,
  }));

  const grad = ctx.createLinearGradient(0, padT, 0, padT + ch);
  grad.addColorStop(0, color + "55");
  grad.addColorStop(1, color + "00");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, padT + ch);
  pts.forEach((p) => ctx.lineTo(p.x, p.y));
  ctx.lineTo(pts[pts.length - 1].x, padT + ch);
  ctx.closePath();
  ctx.fill();

  // line
  ctx.strokeStyle = color; ctx.lineWidth = 2.5;
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();

  // dots
  ctx.fillStyle = cssVar("--surface");
  pts.forEach((p) => {
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
  });
}

function drawBarChart(canvas, data, opts = {}) {
  const { ctx, w, h } = setupCanvas(canvas);
  ctx.clearRect(0, 0, w, h);
  const padL = 36, padR = 12, padT = 16, padB = 28;
  const cw = w - padL - padR, ch = h - padT - padB;
  const color = opts.color || cssVar("--primary");
  const grid = cssVar("--border");
  const muted = cssVar("--muted");
  const max = Math.max(...data.values) * 1.15;
  const bw = cw / data.values.length * 0.6;
  const gap = cw / data.values.length;

  ctx.strokeStyle = grid; ctx.lineWidth = 1;
  ctx.fillStyle = muted; ctx.font = "11px system-ui";
  for (let i = 0; i <= 4; i++) {
    const y = padT + (ch / 4) * i;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + cw, y); ctx.stroke();
    const val = Math.round(max - (max / 4) * i);
    ctx.fillText(val.toLocaleString(), 2, y + 3);
  }

  data.values.forEach((v, i) => {
    const x = padL + gap * i + (gap - bw) / 2;
    const bh = (v / max) * ch;
    const y = padT + ch - bh;
    const grad = ctx.createLinearGradient(0, y, 0, y + bh);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color + "77");
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, bw, bh, 6);
    ctx.fill();
    ctx.fillStyle = muted;
    ctx.fillText(data.labels[i], x + bw / 2 - ctx.measureText(data.labels[i]).width / 2, h - 8);
  });
}

function drawDonutChart(canvas, segments) {
  const { ctx, w, h } = setupCanvas(canvas);
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2;
  const r = Math.min(w, h) / 2 - 12;
  const inner = r * 0.62;
  const total = segments.reduce((s, x) => s + x.value, 0);
  let start = -Math.PI / 2;
  segments.forEach((seg) => {
    const angle = (seg.value / total) * Math.PI * 2;
    ctx.fillStyle = seg.color;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, start + angle);
    ctx.closePath();
    ctx.fill();
    start += angle;
  });
  // inner hole
  ctx.fillStyle = cssVar("--surface");
  ctx.beginPath(); ctx.arc(cx, cy, inner, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = cssVar("--text");
  ctx.font = "600 20px system-ui";
  const label = total.toLocaleString();
  ctx.fillText(label, cx - ctx.measureText(label).width / 2, cy + 2);
  ctx.fillStyle = cssVar("--muted");
  ctx.font = "12px system-ui";
  const sub = "Total";
  ctx.fillText(sub, cx - ctx.measureText(sub).width / 2, cy + 20);
}

function roundRect(ctx, x, y, w, h, r) {
  if (h < 1) return;
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// Debounced resize
let _rt;
window.addEventListener("resize", () => {
  clearTimeout(_rt);
  _rt = setTimeout(redrawAllCharts, 120);
});

// Expose
window.AD = {
  toggleTheme, toggleSidebar, closeSidebar,
  bindTableSearch, bindFilters, bindTabs,
  drawLineChart, drawBarChart, drawDonutChart,
  registerChart,
};
