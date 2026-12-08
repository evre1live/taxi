// Сохранение: деньги, машины, улучшения, настройки. Хранится в браузере игрока.
import { CAR_ORDER, CARS, PAINTS, RIMS, RETIRED } from './vehicles.js';
import { STORY, STORY2 } from './story.js';

const KEY = 'taksi-save-v1';
export const UPG = {
  tires: { name: 'Шины', levels: ['Заводские шины', 'Дорожные шины', 'Спортивные шины', 'Гоночные шины'], stat: 'Сцепление с дорогой', pct: 15, price: [60, 140, 280] },
  brakes: { name: 'Тормоза', levels: ['Заводские тормоза', 'Усиленные колодки', 'Вентилируемые диски', 'Спортивные тормоза'], stat: 'Тормозная сила', pct: 20, price: [50, 120, 240] },
  engine: { name: 'Двигатель', levels: ['Заводской мотор', 'Чип-тюнинг', 'Турбонаддув', 'Форсированный мотор'], stat: 'Разгон и скорость', pct: 12, price: [90, 210, 420] },
  susp: { name: 'Подвеска', levels: ['Заводская подвеска', 'Мягкие пружины', 'Газовые стойки', 'Пневмоподвеска'], stat: 'Комфорт и чаевые', pct: 5, price: [70, 160, 320] },
};
export const UPG_ORDER = ['tires', 'brakes', 'engine', 'susp'];

function fresh() {
  const up = {}; for (const c of CAR_ORDER) up[c] = { tires: 0, brakes: 0, engine: 0, susp: 0 };
  // топливо и вмятины — у каждой машины свои
  const fuel = {}, dents = {}, bat = {}, paint = {}, rims = {}, dirt = {}; for (const c of CAR_ORDER) { fuel[c] = CARS[c].tank; bat[c] = CARS[c].bat || 0; dents[c] = []; paint[c] = 'stock'; rims[c] = 'stock'; dirt[c] = 0; }
  return { v: 1, money: 84, owned: ['palma'], car: 'palma', up, fuel, bat, paint, rims, dents, dirt, xp: 0, daily: null, story: { done: 0, s2: 0, seen: false }, regs: {}, fleet: [], fleetBank: 0, shiftN: 0, shiftBest: 0, ach: {}, flam: [], ramps: [], rushBest: null, stats: { night: 0, street: 0, washes: 0, photos: 0, raceWins: 0, raceBeat: {}, jumpBest: 0, driftBest: 0, chainBest: 0, trips: 0, earned: 0, tips: 0, km: 0, rating: 4.7, rated: 0, fines: 0, tickets: 0, escapes: 0, bonus: 0 }, set: { zoom: 1, cam: 'iso', arrows: true, mapRot: false, rain: true, quality: 'auto', music: 0.45, sfx: 0.8, touch: 'stick', seenHelp: false } };
}
export const S = fresh();
export const refunds = []; // что вернули при загрузке за снятые с продажи машины: [{ id, name, sum }]
export function load() {
  try {
    const raw = localStorage.getItem(KEY); if (!raw) return false;
    const d = JSON.parse(raw); if (!d || d.v !== 1) return false;
    const f = fresh();
    S.money = Number.isFinite(d.money) ? d.money : f.money;
    S.owned = Array.isArray(d.owned) ? d.owned.filter(c => CAR_ORDER.includes(c)) : f.owned; if (!S.owned.includes('palma')) S.owned.unshift('palma');
    // машины, снятые с продажи: за них и за их улучшения возвращаются деньги; ездил на такой — пересаживается на её кузов, если он куплен
    refunds.length = 0;
    if (Array.isArray(d.owned)) for (const c of new Set(d.owned)) {
      const R = RETIRED[c]; if (!R) continue; let sum = R.price; const u = d.up && d.up[c];
      if (u) for (const k of UPG_ORDER) for (let i = 0; i < Math.max(0, Math.min(3, u[k] | 0)); i++) sum += UPG[k].price[i];
      refunds.push({ id: c, name: R.name, sum }); S.money += sum;
    }
    S.car = S.owned.includes(d.car) ? d.car : RETIRED[d.car] && S.owned.includes(RETIRED[d.car].base) ? RETIRED[d.car].base : 'palma';
    for (const c of CAR_ORDER) for (const k of UPG_ORDER) S.up[c][k] = Math.max(0, Math.min(3, (d.up && d.up[c] && d.up[c][k]) | 0));
    Object.assign(S.stats, d.stats || {}); Object.assign(S.set, d.set || {});
    for (const c of CAR_ORDER) { // в старых сохранениях бака и вмятин нет: бак полный, кузов целый
      const fu = d.fuel && d.fuel[c], dn = d.dents && d.dents[c];
      S.fuel[c] = Number.isFinite(fu) ? Math.max(0, Math.min(CARS[c].tank, fu)) : CARS[c].tank;
      const bt = d.bat && d.bat[c]; S.bat[c] = Number.isFinite(bt) ? Math.max(0, Math.min(CARS[c].bat || 0, bt)) : (CARS[c].bat || 0); // батарея: у новых машин и в старых сохранениях — полная
      S.dirt[c] = d.dirt && Number.isFinite(d.dirt[c]) ? Math.max(0, Math.min(1, d.dirt[c])) : 0; // грязь (этап 11.11): в старых сохранениях машина чистая
      S.paint[c] = d.paint && PAINTS.some(q => q.id === d.paint[c]) ? d.paint[c] : 'stock'; S.rims[c] = d.rims && RIMS.some(q => q.id === d.rims[c]) ? d.rims[c] : 'stock';
      S.dents[c] = Array.isArray(dn) ? dn.filter(q => q && [q.x, q.z, q.nx, q.nz, q.depth].every(Number.isFinite)).slice(0, 4).map(q => ({ x: q.x, z: q.z, nx: q.nx, nz: q.nz, depth: Math.max(0.05, Math.min(0.38, q.depth)) })) : [];
    }
    for (const k of ['fines', 'tickets', 'escapes', 'bonus', 'night', 'street', 'washes', 'photos', 'raceWins', 'jumpBest', 'driftBest', 'chainBest']) if (!Number.isFinite(S.stats[k])) S.stats[k] = 0;
    { const RB = S.stats.raceBeat; S.stats.raceBeat = {}; if (RB && typeof RB === 'object') for (const k in RB) if (/^[a-z]{2,12}$/.test(k) && RB[k]) S.stats.raceBeat[k] = 1; }
    // этап 12.2: достижения (id → время), найденные фламинго и трамплины (номера), рекорд «Безумной смены»
    S.ach = {}; if (d.ach && typeof d.ach === 'object') for (const k in d.ach) if (/^[a-zA-Z0-9]{2,16}$/.test(k) && Number.isFinite(d.ach[k])) S.ach[k] = d.ach[k];
    S.flam = Array.isArray(d.flam) ? [...new Set(d.flam.filter(i => Number.isInteger(i) && i >= 0 && i < 64))] : [];
    S.ramps = Array.isArray(d.ramps) ? [...new Set(d.ramps.filter(i => typeof i === 'string' && /^[a-z0-9]{2,12}$/.test(i)))] : [];
    S.rushBest = d.rushBest && Number.isFinite(d.rushBest.n) && Number.isFinite(d.rushBest.sum) ? { n: Math.max(0, d.rushBest.n | 0), sum: Math.max(0, Math.round(d.rushBest.sum)) } : null;
    // опыт: в сохранениях до уровней его нет — засчитываем уже сделанные поездки (около 26 очков за каждую)
    S.xp = Number.isFinite(d.xp) ? Math.max(0, Math.round(d.xp)) : Math.round((S.stats.trips || 0) * 26);
    // задания дня: принимаем только целый набор, иначе career.js составит новый
    const D = d.daily, okT = (t) => t && typeof t.id === 'string' && typeof t.text === 'string' && [t.need, t.have, t.pay, t.xp].every(Number.isFinite);
    S.daily = D && typeof D.day === 'string' && Array.isArray(D.tasks) && D.tasks.length === 3 && D.tasks.every(okT)
      ? { day: D.day, tasks: D.tasks.map(t => ({ ...t, have: Math.max(0, Math.min(t.need, t.have)), done: !!t.done })), bonus: !!D.bonus, streak: Math.max(0, D.streak | 0), told: !!D.told } : null;
    S.stats.rating = Number.isFinite(S.stats.rating) ? Math.max(1, Math.min(5, S.stats.rating)) : f.stats.rating;
    S.story = { done: d.story && Number.isFinite(d.story.done) ? Math.max(0, Math.min(STORY.length, d.story.done | 0)) : 0, // сюжет: сколько глав пройдено
      s2: d.story && Number.isFinite(d.story.s2) ? Math.max(0, Math.min(STORY2.length, d.story.s2 | 0)) : 0, seen: !!(d.story && d.story.seen) }; // второй сезон: глав пройдено, заставка показана
    // автопарк и смены (этап 11.7): у каких купленных машин нанят водитель, копилка автопарка, сколько смен отработано, лучшая смена
    S.fleet = Array.isArray(d.fleet) ? [...new Set(d.fleet.filter(c => S.owned.includes(c)))] : [];
    S.fleetBank = Number.isFinite(d.fleetBank) ? Math.max(0, d.fleetBank) : 0; S.shiftN = Number.isFinite(d.shiftN) ? Math.max(0, d.shiftN | 0) : 0; S.shiftBest = Number.isFinite(d.shiftBest) ? Math.max(0, d.shiftBest) : 0;
    // таблица дня с соперниками-таксистами (этап 11.6): день и суммы; старый день rivals.js обнулит сам
    S.rivals = null; { const RV = d.rivals; if (RV && typeof RV.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(RV.day)) { S.rivals = { day: RV.day }; for (const k in RV) if (k !== 'day' && /^[a-z]{2,10}$/.test(k) && Number.isFinite(RV[k])) S.rivals[k] = Math.max(0, RV[k]); } }
    // постоянные клиенты (этап 11.5): поездки, сердечки (0–5), подарок уже вручён
    S.regs = {}; if (d.regs && typeof d.regs === 'object') for (const id in d.regs) { const r = d.regs[id]; if (/^[a-z]{2,12}$/.test(id) && r && Number.isFinite(r.trips) && Number.isFinite(r.hearts)) S.regs[id] = { trips: Math.max(0, r.trips | 0), hearts: Math.max(0, Math.min(5, Math.round(r.hearts))), gift: !!r.gift }; }
    return true;
  } catch (e) { return false; }
}
let timer = 0;
// код сохранения вставили (этап 12.1): пишем его, и до перезагрузки страницы ничего его не перезапишет
let held = false;
export function replaceSave(json) { clearTimeout(timer); timer = null; held = true; try { localStorage.setItem(KEY, json); } catch (e) { /* хранилище недоступно */ } }
export function save() {
  if (held) return;
  clearTimeout(timer);
  timer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* хранилище недоступно — играем без сохранения */ } }, 150);
}
export function reset() { Object.assign(S, fresh()); save(); }
