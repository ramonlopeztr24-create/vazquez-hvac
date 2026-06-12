/* ============================================================
   VAZQUEZ HEATING & AIR — script.js
   The hero thermostat: drag the dial to HEAT or COOL the home.
   · rotary drag → temperature (60–90°F) → --t (0 cold .. 1 hot)
   · the scene (sky, windows, particles) reacts to --t
   · auto-demo on load so visitors see it freeze then heat
   ============================================================ */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const root = document.documentElement;

/* ---------- nav scroll state ---------- */
const nav = document.getElementById("nav");
const onNav = () => nav.classList.toggle("scrolled", window.scrollY > 30);
window.addEventListener("scroll", onNav, { passive: true });
onNav();

/* ---------- scroll reveal ---------- */
const io = new IntersectionObserver((es) => {
  es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
}, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));


/* ============================================================
   THERMOSTAT
   ============================================================ */
const thermo = document.getElementById("thermo");
const knob = document.getElementById("knob");
const tempEl = document.getElementById("temp");
const modeEl = document.getElementById("mode");
const TMIN = 60, TMAX = 90;
let t = 0.5;
let userActed = false;

const cwFromTop = (px, py, cx, cy) => {
  let d = Math.atan2(px - cx, -(py - cy)) * 180 / Math.PI;
  return d < 0 ? d + 360 : d;               // 0=top, clockwise
};

// pointer position → t, using a 270° arc with the gap at the bottom (135°–225°)
function posToT(px, py) {
  const r = thermo.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const deg = cwFromTop(px, py, cx, cy);
  let a;
  if (deg >= 225) a = deg - 225;
  else if (deg <= 135) a = deg + 135;
  else a = deg < 180 ? 270 : 0;             // bottom gap → snap to nearest end
  return clamp(a / 270, 0, 1);
}

function render() {
  root.style.setProperty("--t", t.toFixed(3));
  const temp = Math.round(TMIN + t * (TMAX - TMIN));
  if (tempEl) tempEl.textContent = temp;
  if (modeEl) modeEl.textContent = t < 0.4 ? "COOLING" : t > 0.6 ? "HEATING" : "COMFORT";
  thermo?.setAttribute("aria-valuenow", temp);
  // knob position on the ring
  if (knob && thermo) {
    const rad = thermo.clientWidth / 2;
    const R = (rad - 14) * 0.8;
    const ang = (225 + t * 270) * Math.PI / 180;
    knob.style.left = (rad + R * Math.sin(ang)) + "px";
    knob.style.top = (rad - R * Math.cos(ang)) + "px";
  }
}

if (thermo) {
  let dragging = false;
  const start = (e) => { dragging = true; userActed = true; thermo.setPointerCapture?.(e.pointerId); t = posToT(e.clientX, e.clientY); render(); };
  const move = (e) => { if (dragging) { t = posToT(e.clientX, e.clientY); render(); } };
  const end = () => { dragging = false; };
  thermo.addEventListener("pointerdown", start);
  thermo.addEventListener("pointermove", move);
  thermo.addEventListener("pointerup", end);
  thermo.addEventListener("pointercancel", end);
  thermo.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") { t = clamp(t + 0.05, 0, 1); userActed = true; render(); }
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") { t = clamp(t - 0.05, 0, 1); userActed = true; render(); }
  });
  window.addEventListener("resize", render);
  render();

  /* auto-demo: cool down → heat up → settle, so the house visibly reacts */
  if (!reduceMotion) {
    const seq = [[0.12, 1300], [0.9, 1700], [0.5, 1200]];
    let si = 0, from = t, startT = null, dur = 600;
    const step = (now) => {
      if (userActed) return;
      if (startT === null) { startT = now; from = t; }
      const [to, d] = seq[si];
      const p = Math.min((now - startT) / d, 1);
      const eased = p < 0.5 ? 2*p*p : 1 - Math.pow(-2*p+2, 2)/2;
      t = from + (to - from) * eased;
      render();
      if (p >= 1) { si++; startT = null; if (si >= seq.length) return; }
      requestAnimationFrame(step);
    };
    setTimeout(() => requestAnimationFrame(step), 600);
  }
}


/* ============================================================
   SCENE PARTICLES — snow when cold, rising heat when hot
   ============================================================ */
const canvas = document.getElementById("sceneFx");
if (canvas && !reduceMotion) {
  const ctx = canvas.getContext("2d");
  let w, h, dpr;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const hero = canvas.closest(".scene");
    w = hero.clientWidth; h = hero.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  new ResizeObserver(resize).observe(canvas.closest(".scene"));

  const flakes = [], embers = [];
  const spawnFlake = () => flakes.push({ x: Math.random() * w, y: -10, r: 1 + Math.random() * 2.5, vy: 0.5 + Math.random() * 1.2, vx: (Math.random() - 0.5) * 0.6, sway: Math.random() * 6.28, life: 1 });
  const spawnEmber = () => embers.push({ x: Math.random() * w, y: h + 10, r: 1 + Math.random() * 2, vy: -(0.6 + Math.random() * 1.4), vx: (Math.random() - 0.5) * 0.5, sway: Math.random() * 6.28, life: 1 });

  let acc = 0;
  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    const T = parseFloat(getComputedStyle(root).getPropertyValue("--t")) || 0.5;
    const cold = clamp((0.45 - T) / 0.45, 0, 1);
    const hot = clamp((T - 0.55) / 0.45, 0, 1);
    acc++;

    if (cold > 0 && acc % Math.max(1, Math.round(3 / cold)) === 0) spawnFlake();
    if (hot > 0 && acc % Math.max(1, Math.round(3 / hot)) === 0) spawnEmber();

    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      f.sway += 0.03; f.x += f.vx + Math.sin(f.sway) * 0.4; f.y += f.vy;
      if (f.y > h + 10) { flakes.splice(i, 1); continue; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7);
      ctx.fillStyle = `rgba(210,235,255,${0.7 * cold})`; ctx.fill();
    }
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i];
      e.sway += 0.04; e.x += e.vx + Math.sin(e.sway) * 0.5; e.y += e.vy; e.life -= 0.006;
      if (e.y < -10 || e.life <= 0) { embers.splice(i, 1); continue; }
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 7);
      ctx.fillStyle = `rgba(255,${150 + Math.random() * 40 | 0},80,${0.6 * hot * e.life})`; ctx.fill();
    }
    requestAnimationFrame(draw);
  };
  draw();
}
