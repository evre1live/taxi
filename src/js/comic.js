// Сценки-комиксы (этап 11.8). С этапа 13 кадры — картинки из GPT Image (assets/comics, tools/comics.py); ниже — прежний рисунок кодом,
// он остался запасным. Панель рисуется кодом: фон (улица, море с маяком, ночной город, порт, сцена фестиваля, гараж),
// герои по пояс (облик — как у людей в игре: кожа, волосы, шляпа, одежда, очки), такси сбоку, эффекты (дым, «бум», сердечки, ноты,
// искры салюта), растр точками поверх. Подписи и облачка речи — HTML поверх рисунка, чтобы текст переносился сам.
// Панели одной сценки появляются по очереди; касание — следующая, после последней — закрыть.

const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
const W = 400, H = 300;
const SKIN = [0xf1c7a8, 0xd9a07a, 0xb7795a, 0x8a5a40];

// --- фоны
function sky(top, bot) { return `<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bot}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#sk)"/>`; }
function palm(x, y, s = 1) {
  const f = (a, l) => `<path d="M${x} ${y - 70 * s} q${Math.cos(a) * l * 0.5} ${Math.sin(a) * l * 0.5 - 12 * s} ${Math.cos(a) * l} ${Math.sin(a) * l}" stroke="#2f9a5a" stroke-width="${9 * s}" fill="none" stroke-linecap="round"/>`;
  return `<path d="M${x - 4 * s} ${y} q${8 * s} -35 ${4 * s} -70 l${6 * s} 0 q${4 * s} 35 -${2 * s} 70z" fill="#a8743a"/>` + [-2.6, -2, -1.2, -0.5, 0.2].map((a, i) => f(a, (44 + i * 4) * s)).join('');
}
function houses(base, cols) {
  let s = '', x = -10, i = 0;
  while (x < W + 10) {
    const w = 52 + (i * 37) % 30, h = 70 + (i * 53) % 60, c = cols[i % cols.length];
    s += `<rect x="${x}" y="${base - h}" width="${w}" height="${h}" fill="${c}" stroke="#3a1728" stroke-width="2.5"/>`;
    for (let r = 0; r < Math.floor(h / 26); r++) for (let k = 0; k < Math.floor(w / 18); k++) s += `<rect x="${x + 6 + k * 17}" y="${base - h + 8 + r * 24}" width="9" height="12" fill="#fff6ea" opacity=".85"/>`;
    s += `<rect x="${x}" y="${base - h}" width="${w}" height="6" fill="#3a1728" opacity=".25"/>`;
    x += w + 2; i++;
  }
  return s;
}
const BG = {
  street: (t) => sky(t === 'night' ? '#241a52' : t === 'dusk' ? '#ff9a7a' : '#8fd6f0', t === 'night' ? '#5a3a7a' : t === 'dusk' ? '#ffd08a' : '#e8f7ff')
    + houses(215, t === 'night' ? ['#4a3a6a', '#3a4a6a', '#5a3a5a'] : ['#ffb8c8', '#ffe2a0', '#9fe0d0', '#c8b0ff', '#ffc89a']) + palm(40, 222, 1.1) + palm(350, 222, 0.95)
    + `<rect y="215" width="${W}" height="20" fill="#f3b9a0"/><rect y="235" width="${W}" height="65" fill="#5a3a4a"/><path d="M0 268h${W}" stroke="#ffd24a" stroke-width="4" stroke-dasharray="22 16"/>`,
  sea: (t) => sky(t === 'night' ? '#1a1440' : t === 'storm' ? '#4a5a6a' : '#7fd0f0', t === 'night' ? '#3a2a6a' : t === 'storm' ? '#7a8a96' : '#fff1d0')
    + `<rect y="170" width="${W}" height="130" fill="${t === 'storm' ? '#3a5a6a' : '#2aa8c0'}"/>` + [0, 1, 2, 3].map(i => `<path d="M0 ${190 + i * 26} q25 -10 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0" stroke="#fff" stroke-width="3" fill="none" opacity=".55"/>`).join('')
    + `<path d="M270 175 l60 0 l18 35 l-96 0z" fill="#6a5a5a" stroke="#3a1728" stroke-width="2.5"/><path d="M288 175 l7 -110 h10 l7 110z" fill="#fff6ea" stroke="#3a1728" stroke-width="2.5"/>`
    + `<path d="M291 140 h18 M293 110 h14 M295 85 h10" stroke="#e35d4f" stroke-width="9"/><rect x="290" y="52" width="20" height="14" fill="${t === 'storm' ? '#5a5a5a' : '#ffe27a'}" stroke="#3a1728" stroke-width="2.5"/><path d="M286 52 l14 -12 l14 12z" fill="#e35d4f" stroke="#3a1728" stroke-width="2.5"/>`
    + (t === 'storm' ? '<path d="M60 20 l-20 50 h18 l-14 45 l40 -60 h-20 l16 -35z" fill="#ffe27a"/>' : ''),
  night: () => sky('#14103a', '#4a2a6a') + Array.from({ length: 26 }, (_, i) => `<circle cx="${(i * 97) % W}" cy="${(i * 41) % 120}" r="${1 + (i % 3) * 0.6}" fill="#fff6ea"/>`).join('')
    + houses(225, ['#2a2450', '#3a2a5a', '#2a3a5a']) + `<rect x="40" y="120" width="120" height="30" rx="6" fill="#ff4fc4" opacity=".9"/><text x="100" y="142" font-size="20" font-weight="700" fill="#fff" text-anchor="middle" font-family="sans-serif">NEON</text>`
    + `<rect x="250" y="140" width="110" height="26" rx="6" fill="#62eeae" opacity=".9"/><rect y="225" width="${W}" height="75" fill="#3a2a4a"/><path d="M0 262h${W}" stroke="#ffd24a" stroke-width="4" stroke-dasharray="22 16"/>`,
  port: () => sky('#9fdcf0', '#fff0d8') + `<rect y="190" width="${W}" height="110" fill="#2a90b0"/>`
    + [[30, '#e35d4f'], [70, '#4f8fd0'], [110, '#ffc94a'], [150, '#62b08a'], [60, '#ff9fc0'], [100, '#4f8fd0']].map(([x, c], i) => `<rect x="${x + (i > 3 ? 20 : 0)}" y="${i > 3 ? 132 : 160}" width="40" height="28" fill="${c}" stroke="#3a1728" stroke-width="2.5"/>`).join('')
    + `<path d="M260 190 V40 H360 M260 70 L360 40 M300 40 v60 M260 190 h40" stroke="#e8a23a" stroke-width="8" fill="none"/><rect y="188" width="200" height="12" fill="#8a7a6a"/>`,
  stage: () => sky('#1a1040', '#5a2a6a') + [60, 160, 260, 360].map((x, i) => `<path d="M${x} 0 L${x - 50} 230 L${x + 50} 230z" fill="${['#ff4fc4', '#62eeae', '#ffd24a', '#7ac8ff'][i]}" opacity=".18"/>`).join('')
    + `<rect x="20" y="170" width="360" height="60" fill="#3a1a3a" stroke="#ffd24a" stroke-width="3"/>` + Array.from({ length: 20 }, (_, i) => `<circle cx="${10 + i * 20}" cy="${22 + Math.sin(i) * 8}" r="5" fill="${['#ffd24a', '#ff4fc4', '#62eeae', '#7ac8ff'][i % 4]}"/>`).join('')
    + `<path d="M0 ${22} ${Array.from({ length: 21 }, (_, i) => `L${i * 20} ${22 + Math.sin(i) * 8}`).join(' ')}" stroke="#2a1a2a" stroke-width="2" fill="none"/>`
    + Array.from({ length: 16 }, (_, i) => `<circle cx="${12 + i * 25}" cy="${262 + (i % 2) * 8}" r="16" fill="#2a1430"/>`).join('') + `<rect y="270" width="${W}" height="30" fill="#2a1430"/>`,
  garage: () => sky('#ffcf9a', '#ffe8c8') + `<rect y="0" width="${W}" height="210" fill="#e8a27a"/><rect x="20" y="30" width="150" height="70" fill="#5a3a3a" stroke="#3a1728" stroke-width="3"/>`
    + [0, 1, 2, 3, 4, 5].map(i => `<path d="M${34 + i * 22} 40 v40" stroke="#cfd6da" stroke-width="6" stroke-linecap="round"/>`).join('')
    + `<rect x="230" y="40" width="140" height="40" fill="#fff6ea" stroke="#3a1728" stroke-width="3"/><path d="M240 50h120 M240 60h120 M240 70h120" stroke="#3a1728" stroke-width="2"/><rect y="210" width="${W}" height="90" fill="#8a6a5a"/><path d="M0 210 h${W}" stroke="#3a1728" stroke-width="3"/>`,
};

// --- герой по пояс: look — облик из игры; x, y — середина низа (в рисунке 400×300); s — размер; flip — смотрит влево; mood — smile | shock | sad | grin | calm
function person(o) {
  const L = o.look || {}, s = o.s || 1, x = o.x, y = o.y || 300, fl = o.flip ? -1 : 1;
  const skin = hex(L.skin != null ? L.skin : SKIN[(o.seed || 0) % SKIN.length]), hair = hex(L.hair != null ? L.hair : 0x3a2a24), top = hex(L.top != null ? L.top : 0x4f8fd0);
  const hy = y - 128 * s, r = 34 * s; // голова
  let g = `<g>`;
  // длинные волосы — за головой и плечами: падают по бокам до плеч (шея и плечи рисуются поверх)
  if (L.hairLong) g += `<path d="M${x - r * 1.12} ${hy} q0 -${r * 1.2} ${r * 1.12} -${r * 1.2} q${r * 1.12} 0 ${r * 1.12} ${r * 1.2} v${r * 1.9} q-${r * 1.12} ${r * 0.35} -${r * 2.24} 0z" fill="${hair}" stroke="#3a1728" stroke-width="2.5"/>`;
  g += `<path d="M${x - 62 * s} ${y} q0 -62 ${40 * s} -70 h${44 * s} q${40 * s} 8 ${40 * s} 70z" fill="${top}" stroke="#3a1728" stroke-width="3"/>`; // плечи
  if (L.apron) g += `<path d="M${x - 26 * s} ${y} v-48 h${52 * s} v48z" fill="#fff6ea" stroke="#3a1728" stroke-width="2.5"/>`;
  if (L.cast === 'suit') g += `<path d="M${x - 14 * s} ${y - 70 * s} l${14 * s} ${30 * s} l${14 * s} -${30 * s}" fill="#fff6ea" stroke="#3a1728" stroke-width="2.5"/><path d="M${x} ${y - 52 * s} l-5 9 l5 25 l5 -25z" fill="#e35d4f"/>`;
  g += `<rect x="${x - 11 * s}" y="${hy + r - 6 * s}" width="${22 * s}" height="${26 * s}" fill="${skin}" stroke="#3a1728" stroke-width="2.5"/>`; // шея
  g += `<circle cx="${x}" cy="${hy}" r="${r}" fill="${skin}" stroke="#3a1728" stroke-width="3"/>`;
  // волосы сверху (если нет шляпы, закрывающей голову)
  if (L.hat !== 'fedora' && L.hat !== 'cap' && L.hat !== 'santa') g += `<path d="M${x - r} ${hy - 2} q${r * 0.2} -${r * 1.25} ${r} -${r * 1.05} q${r * 0.85} -${r * 0.15} ${r} ${r * 1.05} q-${r * 0.5} -${r * 0.55} -${r} -${r * 0.45} q-${r * 0.5} 0 -${r} ${r * 0.45}z" fill="${hair}" stroke="#3a1728" stroke-width="2.5"/>`;
  // лицо: глаза, брови, рот
  const ex = 12 * s, ey = hy - 2 * s, br = o.mood === 'shock' ? -9 : o.mood === 'sad' ? -5 : -7;
  g += `<circle cx="${x - ex + fl * 3}" cy="${ey}" r="${3.6 * s}" fill="#2a1428"/><circle cx="${x + ex + fl * 3}" cy="${ey}" r="${3.6 * s}" fill="#2a1428"/>`;
  g += o.mood === 'sad' ? `<path d="M${x - ex - 6 * s} ${ey + br * s} l${12 * s} -${4 * s} M${x + ex + 6 * s} ${ey + br * s} l-${12 * s} -${4 * s}" stroke="#2a1428" stroke-width="2.6"/>`
    : `<path d="M${x - ex - 6 * s} ${ey + br * s} h${12 * s} M${x + ex - 6 * s} ${ey + br * s} h${12 * s}" stroke="#2a1428" stroke-width="2.6"/>`;
  const my = hy + 15 * s;
  g += o.mood === 'shock' ? `<ellipse cx="${x + fl * 3}" cy="${my + 2 * s}" rx="${6 * s}" ry="${8 * s}" fill="#5a1a2a"/>`
    : o.mood === 'sad' ? `<path d="M${x - 9 * s} ${my + 5 * s} q${9 * s} -${9 * s} ${18 * s} 0" stroke="#2a1428" stroke-width="3" fill="none"/>`
    : o.mood === 'grin' ? `<path d="M${x - 13 * s} ${my - 2 * s} q${13 * s} ${16 * s} ${26 * s} 0z" fill="#fff" stroke="#2a1428" stroke-width="2.5"/>`
    : o.mood === 'calm' ? `<path d="M${x - 8 * s} ${my + 1 * s} h${16 * s}" stroke="#2a1428" stroke-width="3"/>`
    : `<path d="M${x - 11 * s} ${my - 1 * s} q${11 * s} ${11 * s} ${22 * s} 0" stroke="#2a1428" stroke-width="3" fill="none"/>`;
  if (L.glasses) g += `<rect x="${x - ex - 9 * s}" y="${ey - 7 * s}" width="${18 * s}" height="${13 * s}" rx="${4 * s}" fill="#2a1428" opacity=".85"/><rect x="${x + ex - 9 * s}" y="${ey - 7 * s}" width="${18 * s}" height="${13 * s}" rx="${4 * s}" fill="#2a1428" opacity=".85"/><path d="M${x - ex + 9 * s} ${ey - 2 * s} h${2 * ex - 18 * s}" stroke="#2a1428" stroke-width="2.5"/>`;
  // шляпы
  if (L.hat === 'fedora') g += `<path d="M${x - r * 1.45} ${hy - r * 0.55} h${r * 2.9}" stroke="#3a1728" stroke-width="${7 * s}" stroke-linecap="round"/><path d="M${x - r * 0.85} ${hy - r * 0.55} q0 -${r * 0.95} ${r * 0.85} -${r * 0.95} q${r * 0.85} 0 ${r * 0.85} ${r * 0.95}z" fill="#5a4a3a" stroke="#3a1728" stroke-width="2.5"/>`;
  else if (L.hat === 'cap') g += `<path d="M${x - r} ${hy - r * 0.35} q0 -${r * 0.95} ${r} -${r * 0.95} q${r} 0 ${r} ${r * 0.95}z" fill="${hex(L.hatCol != null ? L.hatCol : 0xe35d4f)}" stroke="#3a1728" stroke-width="2.5"/><path d="M${x + fl * r * 0.2} ${hy - r * 0.36} h${fl * r * 1.2}" stroke="#3a1728" stroke-width="${6 * s}" stroke-linecap="round"/>`;
  else if (L.hat === 'straw') g += `<ellipse cx="${x}" cy="${hy - r * 0.6}" rx="${r * 1.5}" ry="${r * 0.32}" fill="#f2dca8" stroke="#3a1728" stroke-width="2.5"/><path d="M${x - r * 0.75} ${hy - r * 0.62} q0 -${r * 0.8} ${r * 0.75} -${r * 0.8} q${r * 0.75} 0 ${r * 0.75} ${r * 0.8}z" fill="#f2dca8" stroke="#3a1728" stroke-width="2.5"/><path d="M${x - r * 0.75} ${hy - r * 0.78} h${r * 1.5}" stroke="#e35d4f" stroke-width="${5 * s}"/>`;
  return g + `</g>`;
}
// такси сбоку: x — середина, y — земля, col — цвет кузова, smoke — дым из-под капота
function taxi(o) {
  const x = o.x, y = o.y || 262, s = o.s || 1, c = hex(o.col != null ? o.col : 0xffc94a), fl = o.flip ? -1 : 1;
  let g = `<g transform="translate(${x} ${y}) scale(${fl * s} ${s})">`;
  g += `<path d="M-95 -16 q0 -24 20 -26 l26 -2 l20 -26 h70 l26 26 l30 4 q16 4 16 22 v8 h-208z" fill="${c}" stroke="#3a1728" stroke-width="3"/>`;
  g += `<path d="M-42 -46 l15 -20 h28 v20z M8 -46 v-20 h30 l18 20z" fill="#a8e0f0" stroke="#3a1728" stroke-width="2.5"/>`;
  g += `<rect x="-14" y="-82" width="34" height="13" rx="3" fill="#ffd24a" stroke="#3a1728" stroke-width="2.5"/><text x="3" y="-72" font-size="10" font-weight="800" text-anchor="middle" fill="#3a1728" font-family="sans-serif">TAXI</text>`;
  g += `<path d="M-90 -22 h190" stroke="#3a1728" stroke-width="2" stroke-dasharray="7 7" opacity=".7"/>`;
  for (const wx of [-58, 62]) g += `<circle cx="${wx}" cy="0" r="17" fill="#2a1a24" stroke="#3a1728" stroke-width="3"/><circle cx="${wx}" cy="0" r="7" fill="#cfd6da"/>`;
  g += `<circle cx="107" cy="-24" r="5" fill="#fff6c8"/></g>`;
  if (o.smoke) g += [0, 1, 2].map(i => `<circle cx="${x + fl * (90 + i * 16) * s}" cy="${y - (62 + i * 22) * s}" r="${(16 + i * 7) * s}" fill="#c8c0c8" stroke="#3a1728" stroke-width="2" opacity=".9"/>`).join('');
  return g;
}
// эффекты: boom — звезда со словом, hearts, notes, sparks (салют), drops (дождь)
function fx(e) {
  if (!e) return '';
  if (e.t === 'boom') { const x = e.x, y = e.y, R = e.r || 40; const pts = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2, rr = i % 2 ? R * 0.55 : R; return `${x + Math.cos(a) * rr},${y + Math.sin(a) * rr}`; }).join(' ');
    return `<polygon points="${pts}" fill="#ffd24a" stroke="#3a1728" stroke-width="3"/><text x="${x}" y="${y + 7}" font-size="${Math.min(R * 0.42, R * 1.75 / Math.max(3, (e.text || 'БУМ!').length))}" font-weight="900" fill="#e35d4f" text-anchor="middle" font-family="sans-serif">${e.text || 'БУМ!'}</text>`; }
  if (e.t === 'hearts') return [0, 1, 2].map(i => `<path transform="translate(${e.x + i * 26 - 26} ${e.y - i * 18}) scale(${0.7 + i * 0.15})" d="M0 12 C-18 0 -12 -14 0 -6 C12 -14 18 0 0 12z" fill="#ff5a8a" stroke="#3a1728" stroke-width="2"/>`).join('');
  if (e.t === 'notes') return [0, 1, 2].map(i => `<g transform="translate(${e.x + i * 30} ${e.y - (i % 2) * 22})"><path d="M0 0 v-30 l16 -6 v28" stroke="#3a1728" stroke-width="3" fill="none"/><ellipse cx="-4" cy="2" rx="7" ry="5" fill="#3a1728"/><ellipse cx="12" cy="-6" rx="7" ry="5" fill="#3a1728"/></g>`).join('');
  if (e.t === 'sparks') return [[90, 60, '#ff4fc4'], [200, 40, '#ffd24a'], [320, 70, '#62eeae']].map(([x, y, c]) => Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return `<path d="M${x + Math.cos(a) * 10} ${y + Math.sin(a) * 10} L${x + Math.cos(a) * 34} ${y + Math.sin(a) * 34}" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`; }).join('')).join('');
  if (e.t === 'drops') return Array.from({ length: 40 }, (_, i) => `<path d="M${(i * 53) % W} ${(i * 37) % H} l-6 14" stroke="#cfe8ff" stroke-width="2.5" opacity=".8"/>`).join('');
  return '';
}
const DOTS = `<defs><pattern id="ht" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.25" fill="#3a1728"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#ht)" opacity=".1"/>`;

// одна панель: { img, bg, t (время/погода), cars: [taxi], people: [person], fx: [..], cap: подпись, say: [{ text, x, y, tail: 'l'|'r'|'b' }] } → HTML.
// С этапа 13 кадр — картинка (img): она лежит поверх прежнего рисунка кодом, который остаётся запасным (нет сети — картинка не пришла).
// Поверх картинки — только «бум» со словом (звёздочка-эффект), подпись и облачка речи.
export function panelHTML(p) {
  const old = `<svg class="cm-old" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${(BG[p.bg] || BG.street)(p.t || 'day')}${(p.cars || []).map(taxi).join('')}${(p.people || []).map(person).join('')}${(p.fx || []).map(fx).join('')}${DOTS}</svg>`;
  const boom = (p.fx || []).filter(e => e && e.t === 'boom');
  const img = p.img ? `<img class="cm-img" src="comics/${p.img}.webp" alt="" draggable="false" onerror="this.parentNode.classList.add('noimg');this.remove()">`
    + (boom.length ? `<svg class="cm-fx" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${boom.map(fx).join('')}</svg>` : '') : '';
  const cap = p.cap ? `<div class="cm-cap${p.capB ? ' b' : ''}">${p.cap}</div>` : '';
  const say = (p.say || []).map(b => `<div class="cm-say t-${b.tail || 'b'}" style="left:${b.x}%;top:${b.y}%">${b.text}</div>`).join('');
  return `<div class="cm-p${p.img ? ' pic' : ''}">${old}${img}${cap}${say}</div>`;
}
// картинки сценок заранее: к первому кадру они уже в памяти браузера
export function preloadComic(list) { for (const sc of list) for (const p of (sc && sc.panels) || []) if (p.img) { const i = new Image(); i.decoding = 'async'; i.src = `comics/${p.img}.webp`; } }
// сценка: { title, panels: [...] } → HTML ленты панелей
export function stripHTML(sc) { return `<div class="cm-title">${sc.title || ''}</div><div class="cm-row">${sc.panels.map(panelHTML).join('')}</div><div class="cm-hint">коснитесь — дальше</div>`; }
