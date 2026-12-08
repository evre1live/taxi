// Развитие водителя: опыт и уровни, что они открывают, ежедневные задания.
// Здесь только правила и счёт; деньги и сохранение трогает класс Career, показывает всё ui.js.
import { rng } from './geom.js';

export const LVL_MAX = 20;
export const xpNeed = (lvl) => 60 + 40 * (lvl - 1);                 // опыта от уровня lvl до следующего
export const xpFor = (lvl) => { let s = 0; for (let i = 1; i < lvl; i++) s += xpNeed(i); return s; }; // с какого опыта начинается уровень
export function levelOf(xp) {
  let lvl = 1, left = Math.max(0, Math.floor(xp || 0));
  while (lvl < LVL_MAX && left >= xpNeed(lvl)) { left -= xpNeed(lvl); lvl++; }
  const need = lvl < LVL_MAX ? xpNeed(lvl) : 0;
  return { lvl, cur: need ? left : 0, need, k: need ? left / need : 1 };
}
const TITLES = [[16, 'Легенда Пальма-Бэй'], [12, 'Ас'], [8, 'Мастер'], [5, 'Таксист'], [3, 'Водитель'], [1, 'Новичок']];
export const titleOf = (lvl) => TITLES.find(t => lvl >= t[0])[1];
export const levelPay = (lvl) => 20 + 10 * lvl;                     // премия за новый уровень

// Районы: заказы приходят только из открытых районов и только в открытые. Ездить можно везде.
export const DISTRICTS = [
  { id: 'center', name: 'Центр', lvl: 1, pois: ['hall', 'laundry', 'cafe', 'park', 'market', 'garage', 'dealer'] }, // гараж и автосалон — с первого дня: пусть новичок узнает к ним дорогу
  { id: 'harbor', name: 'Гавань', lvl: 2, pois: ['pier', 'marina', 'hotel', 'villa'] },
  { id: 'east', name: 'Восточный остров', lvl: 3, pois: ['rio', 'casino', 'club', 'beach', 'light'] },
  { id: 'south', name: 'Новый город', lvl: 4, pois: ['square', 'lake', 'bazaar', 'stadium'] },
  { id: 'west', name: 'Западный берег', lvl: 5, pois: ['garden', 'gallery', 'college', 'cinema', 'mall'] },
  { id: 'far', name: 'Порт и аэропорт', lvl: 6, pois: ['port', 'airport'] },
];
const POI_LVL = {}; for (const d of DISTRICTS) for (const p of d.pois) POI_LVL[p] = d.lvl;
export const poiOpen = (id, lvl) => (POI_LVL[id] || 1) <= lvl;
export const districtOf = (id) => DISTRICTS.find(d => d.pois.includes(id)) || null;
// Особые пассажиры: кто с какого уровня
export const KIND_LVL = { fragile: 2, vip: 4, multi: 2, chase: 3, fugitive: 5, flight: 6, cargo: 6 };
export const kindOpen = (kind, lvl) => (KIND_LVL[kind] || 1) <= lvl;
// Постоянные надбавки: бензин и ремонт дешевле, чаевые больше (по 2 % за уровень с седьмого, до +20 %)
export const perks = (lvl) => ({ fuel: lvl >= 5 ? 0.9 : 1, repair: lvl >= 6 ? 0.8 : 1, tip: 1 + 0.02 * Math.max(0, Math.min(10, lvl - 6)) });
// Что открывает уровень — строками для игрока. cars — описания машин (у машины lvl — с какого уровня продаётся)
export function unlocksAt(lvl, cars = []) {
  const out = [];
  for (const d of DISTRICTS) if (d.lvl === lvl && lvl > 1) out.push(`район «${d.name}»`);
  if (lvl === KIND_LVL.fragile) out.push('заказы «Хрупкий груз»');
  if (lvl === KIND_LVL.vip) out.push('VIP-заказы');
  if (lvl === KIND_LVL.multi) out.push('заказы «С заездом»');
  if (lvl === KIND_LVL.chase) out.push('заказы «За той машиной!»');
  if (lvl === KIND_LVL.fugitive) out.push('заказы «Беглец»');
  if (lvl === KIND_LVL.flight) out.push('заказы «На рейс» и «Груз из порта»');
  for (const c of cars) if (c.lvl === lvl) out.push(`${c.name} в автосалоне`);
  if (lvl === 5) out.push('бензин дешевле на 10%');
  if (lvl === 6) out.push('ремонт дешевле на 20%');
  if (lvl >= 7 && lvl <= 16) out.push('чаевые +2%');
  return out;
}

// Опыт за поездку: сама поездка, путь, оценка пассажира; особый пассажир, довезённый хорошо, — сверху
export function tripXp(r) {
  let xp = 10 + Math.round((r.len || 0) * 0.0025 * 8) + (r.stars || 0) * 3;
  if (r.kind && r.kind !== 'normal' && (r.stars || 0) >= 4) xp += 8;
  if (r.story) xp += r.story.xp || 0; // глава сюжета
  return xp;
}

// ---------- задания на день ----------
const T = (id, text, need, pay, o) => ({ id, text, need, pay, xp: pay, ...o });
// группы: из группы в день берётся одно задание; lvl и rating — с какого уровня и рейтинга задание имеет смысл
export const TASK_POOL = [
  [T('trips', 'Выполни 5 заказов', 5, 30), T('trips', 'Выполни 7 заказов', 7, 45)],
  [T('earn', 'Заработай $150', 150, 35, { money: true }), T('earn', 'Заработай $220', 220, 50, { money: true })],
  [T('stars5', 'Получи 3 оценки в пять звёзд', 3, 30), T('stars5', 'Получи 5 оценок в пять звёзд', 5, 45)],
  [T('tourist', 'Прокати 2 туристов', 2, 35)],
  [T('rush', 'Довези вовремя 2 спешащих', 2, 40)],
  [T('fragile', 'Довези целыми 2 торта', 2, 40, { lvl: 2 })],
  [T('vip', 'Отвези 2 VIP-пассажиров', 2, 50, { lvl: 4, rating: 4.4 })],
  [T('clean', '3 поездки подряд без аварий и штрафов', 3, 40)],
  [T('km', 'Проедь с пассажирами 3 км', 3, 30, { unit: 'км' }), T('km', 'Проедь с пассажирами 5 км', 5, 45, { unit: 'км' })],
  [T('night', 'Выполни 3 заказа ночью', 3, 40)],
  [T('tips', 'Собери $20 чаевых', 20, 35, { money: true })],
  // новые заказы (этап 11.4)
  [T('multi', 'Выполни 2 заказа с заездом', 2, 35, { lvl: 2 })],
  [T('reg', 'Подвези 2 постоянных клиентов', 2, 40, { lvl: 2 })], // этап 11.5
  [T('beat', 'Обгони соперников-таксистов 2 раза', 2, 45, { lvl: 2 })], // этап 11.6
  [T('chase', 'Не упусти машину 2 раза', 2, 45, { lvl: 3 })],
  [T('flight', 'Успей с пассажирами на 2 рейса', 2, 50, { lvl: 6 })],
];
export const DAILY_ALL = { pay: 50, xp: 60, perStreak: 10, maxStreak: 5 }; // награда за все три задания; серия дней добавляет к ней
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayNum = (key) => { const [y, m, d] = String(key).split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

// Три задания на день: набор зависит только от даты, уровня и рейтинга — у одного игрока в один день он не меняется.
// Первое задание всегда простое (поездки или заработок), два других — из разных групп.
export function makeDaily(day, lvl, rating, prev) {
  const R = rng(hash(day) | 1), ok = (g) => (g[0].lvl || 1) <= lvl && (g[0].rating || 0) <= rating;
  const easy = TASK_POOL.slice(0, 2), rest = TASK_POOL.slice(2).filter(ok);
  const pick = (g) => ({ ...g[R.int(0, g.length - 1)], have: 0, done: false });
  const tasks = [pick(easy[R.int(0, 1)])];
  const idx = rest.map((_, i) => i);
  while (tasks.length < 3 && idx.length) tasks.push(pick(rest[idx.splice(R.int(0, idx.length - 1), 1)[0]]));
  // серия: вчера были выполнены все три — продолжается; пропущен день или не доделал — с нуля
  const streak = prev && prev.bonus && dayNum(day) - dayNum(prev.day) === 1 ? (prev.streak || 0) : 0;
  return { day, tasks, bonus: false, streak };
}
export const dailyBonus = (D) => DAILY_ALL.pay + DAILY_ALL.perStreak * Math.min(DAILY_ALL.maxStreak, D.streak || 0);

// Событие игры → задания, выполненные только что. ev: { t: 'trip', r: итог поездки } | { t: 'fine' }
export function dailyEvent(D, ev) {
  const out = [];
  for (const t of D.tasks) {
    if (t.done) continue; let add = 0;
    if (ev.t === 'trip') {
      const r = ev.r;
      if (t.id === 'trips') add = 1;
      else if (t.id === 'earn') add = r.total;
      else if (t.id === 'stars5') add = r.stars === 5 ? 1 : 0;
      else if (t.id === 'tourist' || t.id === 'vip') add = r.kind === t.id ? 1 : 0;
      else if (t.id === 'rush') add = r.kind === 'rush' && r.bonus > 0 ? 1 : 0;
      else if (t.id === 'fragile') add = r.kind === 'fragile' && r.cargo >= 5 ? 1 : 0;
      else if (t.id === 'multi') add = r.kind === 'multi' ? 1 : 0;
      else if (t.id === 'reg') add = r.kind === 'reg' ? 1 : 0;
      else if (t.id === 'beat') add = r.beat ? 1 : 0;
      else if (t.id === 'chase') add = r.kind === 'chase' && !r.lost ? 1 : 0;
      else if (t.id === 'flight') add = r.kind === 'flight' && r.bonus > 0 ? 1 : 0;
      else if (t.id === 'km') add = (r.len || 0) * 0.0025;
      else if (t.id === 'night') add = r.night ? 1 : 0;
      else if (t.id === 'tips') add = r.tip;
      else if (t.id === 'clean') { if (r.clean) add = 1; else { t.have = 0; continue; } }
    } else if (ev.t === 'fine') { if (t.id === 'clean') t.have = 0; continue; }
    if (add > 0) { t.have = Math.min(t.need, t.have + add); if (t.have >= t.need - 1e-6) { t.have = t.need; t.done = true; out.push(t); } }
  }
  return out;
}
// «2 из 5», «1,6 из 3 км», «$120 из $150»
export const taskProgress = (t) => {
  const v = t.unit ? (Math.round(t.have * 10) / 10).toString().replace('.', ',') : Math.floor(t.have);
  return t.money ? `$${v} из $${t.need}` : `${v} из ${t.need}${t.unit ? ' ' + t.unit : ''}`;
};

// Состояние развития: опыт и задания лежат в сохранении (S.xp, S.daily); деньги за уровни и задания идут в кошелёк.
export class Career {
  constructor(S, save, cars = []) { this.S = S; this.save = save; this.cars = cars; this.off = false; this.now = () => new Date(); }
  get level() { return levelOf(this.S.xp); }
  get lvl() { return levelOf(this.S.xp).lvl; }
  // задания на сегодня; true — день сменился и набор новый
  ensureDay() {
    const S = this.S, day = dayKey(this.now());
    if (S.daily && S.daily.day === day && Array.isArray(S.daily.tasks) && S.daily.tasks.length) return false;
    S.daily = makeDaily(day, this.lvl, S.stats.rating, S.daily && S.daily.day ? S.daily : null); this.save();
    return true;
  }
  // опыт (и премии за новые уровни): возвращает пройденные уровни [{ lvl, pay, title, unlocks }]
  gain(xp) {
    const S = this.S, was = levelOf(S.xp).lvl; S.xp = Math.max(0, Math.round((S.xp || 0) + xp));
    const now = levelOf(S.xp).lvl, out = [];
    for (let l = was + 1; l <= now; l++) { const pay = levelPay(l); S.money += pay; S.stats.bonus = (S.stats.bonus || 0) + pay; out.push({ lvl: l, pay, title: titleOf(l), unlocks: unlocksAt(l, this.cars) }); }
    return out;
  }
  // поездка оплачена: опыт, задания дня, новые уровни. r — итог поездки (orders.result)
  trip(r) {
    const res = { xp: 0, levels: [], tasks: [], all: null };
    if (this.off) return res;
    const S = this.S; this.ensureDay();
    res.xp = tripXp(r);
    let xp = res.xp;
    for (const t of dailyEvent(S.daily, { t: 'trip', r })) { S.money += t.pay; S.stats.bonus = (S.stats.bonus || 0) + t.pay; xp += t.xp; res.tasks.push(t); }
    if (!S.daily.bonus && S.daily.tasks.every(t => t.done)) { // все три — премия и серия дней
      const pay = dailyBonus(S.daily); S.daily.bonus = true; S.daily.streak = (S.daily.streak || 0) + 1;
      S.money += pay; S.stats.bonus = (S.stats.bonus || 0) + pay; xp += DAILY_ALL.xp; res.all = { pay, xp: DAILY_ALL.xp, streak: S.daily.streak };
    }
    res.levels = this.gain(xp); res.xpAll = xp; this.save();
    return res;
  }
  // штраф: серия аккуратных поездок прервана
  fine() { if (this.off || !this.S.daily) return; dailyEvent(this.S.daily, { t: 'fine' }); this.save(); }
}
