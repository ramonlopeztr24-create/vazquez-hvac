/* ============================================================
   VAZQUEZ HEATING & AIR — script.js
   · ambient air streaks flowing across the page (canvas)
   · nav scroll state · scroll reveal
   ============================================================ */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
   AMBIENT AIR — soft streaks drifting across the whole site
   ============================================================ */
const canvas = document.getElementById("air");
if (canvas && !reduceMotion) {
  const ctx = canvas.getContext("2d");
  let w, h, dpr;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize, { passive: true });

  const N = Math.min(70, Math.floor(w / 22));
  const P = Array.from({ length: N }, () => ({
    x: Math.random() * w, y: Math.random() * h,
    len: 40 + Math.random() * 110, sp: 0.6 + Math.random() * 1.8,
    a: 0.04 + Math.random() * 0.14, cool: Math.random() > 0.45,
  }));

  const frame = () => {
    ctx.clearRect(0, 0, w, h);
    for (const p of P) {
      p.x -= p.sp;
      if (p.x + p.len < 0) { p.x = w + Math.random() * 80; p.y = Math.random() * h; }
      const c = p.cool ? "130,180,255" : "200,212,230";
      const g = ctx.createLinearGradient(p.x, p.y, p.x + p.len, p.y);
      g.addColorStop(0, `rgba(${c},0)`);
      g.addColorStop(0.5, `rgba(${c},${p.a})`);
      g.addColorStop(1, `rgba(${c},0)`);
      ctx.strokeStyle = g; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.len, p.y); ctx.stroke();
    }
    requestAnimationFrame(frame);
  };
  frame();
}
