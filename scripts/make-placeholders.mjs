// Gera os placeholders SVG originais usados no clone (substitua pelos seus arquivos).
import { writeFileSync, mkdirSync } from "node:fs";
const out = "public/assets"; mkdirSync(out, { recursive: true });
const w = (f, s) => writeFileSync(`${out}/${f}`, s.trim() + "\n");

w("logo.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 72"><g fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"><path d="M8 64 L30 10 L52 64"/><path d="M60 64 V12 L96 64 V10"/></g></svg>`);

const covers = [
  ["work-1", "#0b0b0b", "#3b3b3b", "Recap 24"],
  ["work-2", "#2f5fbf", "#6e9be8", "Hydro"],
  ["work-3", "#141c2c", "#2c3b5c", "Award App"],
  ["work-4", "#f2a3a0", "#e0b23a", "3D Features"],
  ["arch-1", "#050505", "#1b1b1b", "Agency"],
  ["arch-2", "#10141c", "#283246", "Voice App"],
  ["arch-3", "#1d0f2a", "#4a2b6b", "Analytics"],
  ["arch-4", "#2a0f1a", "#7a2c4c", "Road"],
  ["arch-5", "#0f2a22", "#2c6b58", "Tickets"],
  ["arch-6", "#2a210f", "#6b562c", "Pandas"],
];
for (const [name, a, b, label] of covers) {
  for (const [suf, rot] of [["", 0], ["-b", 40], ["-c", 80], ["-d", 120]]) {
    w(`${name}${suf}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 600"><defs><linearGradient id="g" gradientTransform="rotate(${30 + rot} .5 .5)"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="1000" height="600" fill="url(#g)"/><circle cx="${760 - rot * 2}" cy="${300 + rot}" r="${180 + rot / 2}" fill="#fff" opacity=".08"/><text x="50" y="${suf ? 520 : 330}" font-family="Arial, sans-serif" font-size="${suf ? 64 : 150}" font-weight="700" fill="#fff" opacity=".78">${label}${suf ? " — " + suf.slice(1).toUpperCase() : ""}</text></svg>`);
  }
}

const logos = ["NORTHWIND", "acme.", "Oyster&Co", "GUESTLY", "people", "JUNGLA", "Bellwether", "waterline", "ZERO/ZERO", "minnow", "EQUILIBRIA"];
logos.forEach((t, i) => {
  const font = i % 3 === 0 ? "Arial Black, Arial, sans-serif" : i % 3 === 1 ? "Georgia, serif" : "Trebuchet MS, Arial, sans-serif";
  w(`client-${i + 1}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 80"><text x="160" y="52" text-anchor="middle" font-family="${font}" font-size="${t.length > 8 ? 34 : 44}" font-weight="700" fill="#fff">${t}</text></svg>`);
});

const face = (mouth, brows) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130"><circle cx="60" cy="68" r="44" fill="#f2c9a0"/><path d="M18 60 Q20 14 62 16 Q104 16 104 58 Q96 34 60 34 Q30 36 18 60Z" fill="#6b4226"/><ellipse cx="44" cy="68" rx="7" ry="8" fill="#fff"/><ellipse cx="76" cy="68" rx="7" ry="8" fill="#fff"/><circle cx="45" cy="69" r="4" fill="#3c6b3c"/><circle cx="77" cy="69" r="4" fill="#3c6b3c"/>${brows}<path d="M24 82 Q30 116 60 116 Q90 116 96 82 Q86 104 60 104 Q34 104 24 82Z" fill="#6b4226"/>${mouth}</svg>`;
w("avatar.svg", face(`<path d="M48 92 Q60 100 72 92" stroke="#7a3b2b" stroke-width="4" fill="none" stroke-linecap="round"/>`, `<path d="M36 56 h16 M68 56 h16" stroke="#5a3520" stroke-width="4" stroke-linecap="round"/>`));
w("avatar-hover.svg", face(`<ellipse cx="60" cy="94" rx="9" ry="7" fill="#7a3b2b"/>`, `<path d="M36 52 l16 4 M84 52 l-16 4" stroke="#5a3520" stroke-width="4" stroke-linecap="round"/>`));

w("video-call.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 530"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a18"/><stop offset="1" stop-color="#8a1c00"/></linearGradient></defs><rect width="800" height="530" fill="#1e2024"/><rect x="0" y="0" width="800" height="30" fill="#2a2d33"/><circle cx="16" cy="15" r="5" fill="#ff5f57"/><circle cx="32" cy="15" r="5" fill="#febc2e"/><circle cx="48" cy="15" r="5" fill="#28c840"/><rect x="240" y="8" width="320" height="14" rx="7" fill="#3a3d44"/><rect x="6" y="36" width="788" height="440" rx="6" fill="url(#bg)"/><circle cx="400" cy="220" r="70" fill="#2b1a12" opacity=".85"/><path d="M250 476 Q260 330 400 320 Q540 330 550 476Z" fill="#2b1a12" opacity=".85"/><g fill="#3a3d44"><circle cx="300" cy="503" r="11"/><circle cx="330" cy="503" r="11"/><circle cx="360" cy="503" r="11"/><circle cx="390" cy="503" r="11"/><circle cx="420" cy="503" r="11"/><circle cx="450" cy="503" r="11"/></g><rect x="472" y="492" width="36" height="22" rx="11" fill="#e5483b"/></svg>`);
console.log("placeholders ok");
