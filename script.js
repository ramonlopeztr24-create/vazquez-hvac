/* ============================================================
   VAZQUEZ HEATING & AIR — script.js
   "The Comfort Tour" engine:
   · wheel / arrows / map → travel house to house (horizontal)
   · animated wind canvas (tint + gust per house)
   · temperature gauge eases between houses
   Mobile falls back to a clean vertical stack (still animated).
   ============================================================ */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isDesktop = () => window.matchMedia("(min-width: 901px)").matches;

const journey = document.getElementById("journey");
const stops = Array.from(document.querySelectorAll(".stop"));
const dots = Array.from(document.querySelectorAll(".map__dot"));
const gauge = document.getElementById("gauge");
const gaugeNum = document.getElementById("gaugeNum");
const prevBtn = document.getElementById("prev");
const nextBtn = document.getElementById("next");
const tourHint = document.getElementById("tourHint");

let active = -1;
let gaugeShown = 72, gaugeTarget = 72;

/* ------------------------------------------------------------
   NAVIGATION
------------------------------------------------------------ */
function go(i) {
  i = clamp(i, 0, stops.length - 1);
  if (isDesktop()) {
    journey.scrollTo({ left: i * journey.clientWidth, behavior: reduceMotion ? "auto" : "smooth" });
  } else {
    // mobile: stable native vertical scroll, section by section
    stops[i].scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }
}

function currentIndex() {
  if (isDesktop()) return clamp(Math.round(journey.scrollLeft / journey.clientWidth), 0, stops.length - 1);
  const mid = window.innerHeight / 2;
  let best = 0, bestD = Infinity;
  stops.forEach((s, i) => {
    const r = s.getBoundingClientRect();
    const d = Math.abs(r.top + r.height / 2 - mid);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

function setActive(i) {
  if (i === active) return;
  active = i;
  dots.forEach((d, k) => d.classList.toggle("active", k === i));
  prevBtn.toggleAttribute("disabled", i === 0);
  nextBtn.toggleAttribute("disabled", i === stops.length - 1);

  const stop = stops[i];
  gaugeTarget = parseFloat(stop.dataset.temp) || 72;
  const tint = stop.dataset.tint || "neutral";
  gauge.classList.toggle("warm", tint === "warm");
  gauge.classList.toggle("cool", tint === "cool");
  WIND.setTint(tint);
  WIND.gust();
  if (i !== 0) tourHint?.classList.add("hide");
}

// throttle scroll → active
let raf = null;
const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { setActive(currentIndex()); raf = null; }); };
journey.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", () => setActive(currentIndex()));

// wheel → one house per gesture (desktop only)
let wheelLock = false;
journey.addEventListener("wheel", (e) => {
  if (!isDesktop()) return;
  e.preventDefault();
  if (wheelLock) return;
  const dir = (e.deltaY || e.deltaX) > 0 ? 1 : -1;
  go(currentIndex() + dir);
  wheelLock = true;
  setTimeout(() => { wheelLock = false; }, 650);
}, { passive: false });

// map dots, logo, arrows, keyboard
dots.forEach((d) => d.addEventListener("click", () => go(+d.dataset.go)));
document.querySelector(".hud__logo")?.addEventListener("click", (e) => { e.preventDefault(); go(0); });
prevBtn.addEventListener("click", () => go(currentIndex() - 1));
nextBtn.addEventListener("click", () => go(currentIndex() + 1));
window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") go(currentIndex() + 1);
  if (e.key === "ArrowLeft") go(currentIndex() - 1);
});


/* ------------------------------------------------------------
   GAUGE — ease the temperature number toward the active house
------------------------------------------------------------ */
function tickGauge() {
  gaugeShown += (gaugeTarget - gaugeShown) * 0.08;
  if (gaugeNum) gaugeNum.textContent = Math.round(gaugeShown);
  requestAnimationFrame(tickGauge);
}
tickGauge();


/* ------------------------------------------------------------
   WIND — animated air streaks blowing across the screen
------------------------------------------------------------ */
const WIND = (() => {
  const canvas = document.getElementById("wind");
  if (!canvas || reduceMotion) return { setTint() {}, gust() {} };
  const ctx = canvas.getContext("2d");
  let w, h, dpr;
  const TINTS = {
    neutral: [200, 215, 235],
    cool: [130, 175, 255],
    warm: [255, 155, 95],
  };
  let cur = TINTS.neutral.slice();
  let tgt = TINTS.neutral.slice();
  let gustV = 0;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize, { passive: true });

  const N = Math.min(90, Math.floor(w / 16));
  const P = Array.from({ length: N }, () => ({
    x: Math.random() * w, y: Math.random() * h,
    len: 30 + Math.random() * 90, sp: 1 + Math.random() * 2.5, a: 0.05 + Math.random() * 0.22,
  }));

  const frame = () => {
    ctx.clearRect(0, 0, w, h);
    // ease tint
    for (let c = 0; c < 3; c++) cur[c] += (tgt[c] - cur[c]) * 0.05;
    gustV *= 0.94;
    const speedMul = 1 + gustV * 4;

    for (const p of P) {
      p.x -= p.sp * speedMul;
      if (p.x + p.len < 0) { p.x = w + Math.random() * 60; p.y = Math.random() * h; }
      const grad = ctx.createLinearGradient(p.x, p.y, p.x + p.len, p.y);
      const col = `${cur[0] | 0},${cur[1] | 0},${cur[2] | 0}`;
      grad.addColorStop(0, `rgba(${col},0)`);
      grad.addColorStop(0.5, `rgba(${col},${p.a * (1 + gustV)})`);
      grad.addColorStop(1, `rgba(${col},0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.len, p.y);
      ctx.stroke();
    }
    requestAnimationFrame(frame);
  };
  frame();

  return {
    setTint(name) { tgt = (TINTS[name] || TINTS.neutral).slice(); },
    gust() { gustV = 1; },
  };
})();


/* ------------------------------------------------------------
   INIT
------------------------------------------------------------ */
setActive(0);
