import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
const isMobile = () => window.innerWidth < 768;
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- círculo de texto (cicleText) ---------- */
const circle = $(".circle");
if (circle) {
  const text = circle.dataset.text;
  const size = +circle.dataset.size;
  circle.style.width = circle.style.height = `${size}px`;
  const step = 360 / text.length;
  const arrow = $(".circle_arrow", circle);
  text.split("").forEach((ch, i) => {
    const s = document.createElement("span");
    s.className = "char";
    s.textContent = ch;
    s.style.transform = `rotate(${i * step}deg) translate(0px, -${size / 2}px)`;
    circle.insertBefore(s, arrow);
  });
  arrow.addEventListener("mouseenter", () => arrow.classList.add("wiggle"));
  arrow.addEventListener("mouseleave", () => arrow.classList.remove("wiggle"));
}

/* ---------- traços "desenhados" (substituem os Lotties) ---------- */
// progress 0..1 → stroke visível; usa o comprimento real do path (dash = comprimento)
$$(".draw").forEach((p) => {
  const len = Math.ceil(p.getTotalLength()) + 2;
  p.removeAttribute("pathLength");
  p.style.strokeDasharray = `${len} ${len}`;
  p.style.strokeDashoffset = reduced ? "0" : `${len}`;
  p._len = len;
});

/* ---------- sequência de entrada do hero ---------- */
// Tempos medidos na referência (25 fps, relógio virtual): ver .reanimate/site/spec.md
if (!reduced) {
  const tl = gsap.timeline();
  // 1. "hello" escrito à mão: 120 ms → 800 ms, ritmo constante
  tl.to(".hello_reveal", { attr: { width: 70 }, duration: 0.7, ease: "none" }, 0.06);
  // 2. rabisco elíptico em volta de "Interaction": começa em 840 ms, ease-out forte (~1.2 s visível)
  tl.to(".sign .draw", { strokeDashoffset: 0, duration: 1.45, ease: "power3.out" }, isMobile() ? 0.3 : 0.84);
  if (!isMobile()) {
    // 3. seta de pincel: 1160 ms → 1640 ms (corpo, depois a ponta)
    tl.to(".brush_arrow .draw:not(.head)", { strokeDashoffset: 0, duration: 0.3, ease: "none" }, 1.16);
    tl.to(".brush_arrow .head", { strokeDashoffset: 0, duration: 0.12, ease: "none" }, 1.44);
  }
  // 4–6. UX/UI, Motion, Web... fade 600 ms (gsap default power1.out) em 1.6 / 1.9 / 2.2 s
  $$(".split_text").forEach((el) => {
    const d = parseFloat(isMobile() ? el.dataset.mdelay : el.dataset.delay);
    gsap.fromTo(el, { opacity: 0 }, { opacity: 1, delay: d, duration: 0.6 });
  });
} else {
  $(".hello_reveal")?.setAttribute("width", 70);
}

/* ---------- cursor customizado ---------- */
const cursor = $("#custom_cursor");
if (cursor && window.matchMedia("(pointer: fine)").matches) {
  const label = $(".cursor_text", cursor);
  const arrow = $(".cursor_arrow_up", cursor);
  gsap.set(cursor, { xPercent: -50, yPercent: -50, x: -100, y: -100 });
  const qx = gsap.quickTo(cursor, "x", { duration: 0.2, ease: "power2.out" });
  const qy = gsap.quickTo(cursor, "y", { duration: 0.2, ease: "power2.out" });
  document.addEventListener("mousemove", (e) => { qx(e.clientX); qy(e.clientY); }, { passive: true });

  const reset = () => {
    gsap.to(cursor, { scale: 1, overwrite: "auto" });
    label.style.display = "none";
    arrow.style.display = "none";
    cursor.classList.remove("cursor-border-only");
    cursor.classList.add("custom_cursor");
  };
  document.addEventListener("mouseover", (e) => {
    const anim = e.target.closest?.(".anim_cursor");
    if (anim) {
      gsap.to(cursor, { scale: 4, overwrite: "auto" });
      label.style.display = anim.classList.contains("view") ? "block" : "none";
      arrow.style.display = anim.classList.contains("go") ? "block" : "none";
      return;
    }
    if (e.target.closest?.("a, button, [data-goto]")) {
      gsap.to(cursor, { scale: 4, overwrite: "auto" });
      cursor.classList.remove("custom_cursor");
      cursor.classList.add("cursor-border-only");
    }
  }, { passive: true });
  document.addEventListener("mouseout", (e) => {
    const sel = ".anim_cursor, a, button, [data-goto]";
    const from = e.target.closest?.(sel);
    if (from && from !== e.relatedTarget?.closest?.(sel)) reset();
  }, { passive: true });
}

/* ---------- navegação suave ---------- */
$$("[data-goto]").forEach((el) =>
  el.addEventListener("click", () => {
    document.getElementById(el.dataset.goto)?.scrollIntoView({ behavior: "smooth" });
    $(".menu_mobile")?.classList.remove("open");
  })
);
$(".burger")?.addEventListener("click", () => $(".menu_mobile").classList.add("open"));
$(".menu_mobile .close")?.addEventListener("click", () => $(".menu_mobile").classList.remove("open"));

/* ---------- idade automática ---------- */
const age = $("[data-age]");
if (age) {
  const [y, m, d] = age.dataset.age.split("-").map(Number);
  const now = new Date();
  let a = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) a--;
  age.textContent = a;
}

/* ---------- memoji: parallax + troca no hover ---------- */
const memoji = $(".memoji");
if (memoji) {
  const wrap = memoji.parentElement;
  let hover = false, x = 0, y = 0;
  const flip = () => window.innerWidth <= 1024;
  const apply = () => (memoji.style.transform = `translate(${x}px, ${y}px) ${flip() ? "scaleX(-1)" : ""}`);
  wrap.addEventListener("mouseenter", () => { hover = true; memoji.src = "/assets/avatar-hover.svg"; });
  wrap.addEventListener("mouseleave", () => { hover = false; memoji.src = "/assets/avatar.svg"; });
  wrap.addEventListener("mousemove", (e) => {
    const r = wrap.getBoundingClientRect();
    x = ((e.clientX - r.left - r.width / 2) / r.width) * 10;
    y = ((e.clientY - r.top - r.height / 2) / r.height) * 10;
    apply();
  });
  wrap.addEventListener("click", () => $("#contacts").scrollIntoView({ behavior: "smooth" }));
  apply();
}

/* ---------- "let's have a chat" rabisco ligado ao scroll ---------- */
const chat = $(".chat_scribble .draw");
if (chat) {
  const frames = 38; // o original avança um Lottie de 38 quadros
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const f = Math.min(frames - 1, Math.floor((scrollY / max) * frames * 4));
    chat.style.strokeDashoffset = String(chat._len * (1 - f / (frames - 1)));
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/* ---------- Selected Works: pin + scroll horizontal ---------- */
gsap.fromTo(
  ".scroll-section-inner",
  { translateX: 0 },
  {
    translateX: isMobile() ? "-282vw" : "-135vw",
    ease: "none",
    duration: 20,
    scrollTrigger: { trigger: ".scroll-pin", start: "top top", end: "1000 top", scrub: 0.6, pin: true },
  }
);

// hover: alterna 3 imagens a cada 800 ms
$$(".selWork").forEach((card) => {
  const img = $("img", card);
  const imgs = card.dataset.images.split(",");
  let timer, i = 0;
  imgs.forEach((src) => (new Image().src = src));
  card.addEventListener("mouseenter", () => {
    i = 0; img.src = imgs[0];
    timer = setInterval(() => { i = (i + 1) % imgs.length; img.src = imgs[i]; }, 800);
  });
  card.addEventListener("mouseleave", () => { clearInterval(timer); img.src = img.dataset.cover; });
});

/* ---------- Archive: preview acompanha a linha em hover ---------- */
const preview = $(".preview");
$$(".work_row").forEach((row) =>
  row.addEventListener("mouseenter", () => {
    $("img", preview).src = row.dataset.img;
    $("h4", preview).textContent = row.dataset.title;
    $("p", preview).textContent = row.dataset.desc;
  })
);

/* ---------- marquee de logos (duas cópias, 25 s linear) ---------- */
const logos = Array.from({ length: 11 }, (_, i) => `/assets/client-${i + 1}.svg`);
$$(".logo_slider").forEach((s) => {
  s.innerHTML = logos.map((src) => `<img src="${src}" alt="client logo">`).join("");
});

addEventListener("load", () => ScrollTrigger.refresh());
