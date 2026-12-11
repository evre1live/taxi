// Пассажиры с характером: виды заказов, реплики, оценка поездки и рейтинг водителя.
// Тексты реплик те же, что записаны голосом (art/audio/voice.json → assets/audio/voice.mp3): номер реплики = «набор_ключ».

import { DMG } from './rules.js';
import { kindOpen } from './career.js';
import { NY, SANTA_LOOK } from './ny.js';
import { REGS, TALK, REG } from './regulars.js';

// w — как часто попадается (из 100); parK — во сколько раз больше обычного времени на дорогу; fareK — надбавка к тарифу;
// cast — кто приходит (вид человека, см. castOf в people.js); n — сколько человек; look — облик первого пассажира.
export const KINDS = {
  normal: { w: 44, name: '' },
  rush: { w: 18, name: 'Спешит', hint: 'Успеть вовремя: +30% к тарифу. Опоздал — без чаевых.', parK: 0.86, bonus: 0.3, n: [1, 1],
    look: { cast: 'suit', legs: 'pants', hat: null, bag: null, hairLong: false } },
  tourist: { w: 14, name: 'Турист', hint: 'Не спешит. За плавную езду — двойные чаевые.', parK: 1.8, tipK: 2, n: [1, 3],
    look: { cast: 'tourist', legs: 'shorts', hat: 'straw', hairLong: false } },
  vip: { w: 11, name: 'VIP', hint: 'Тариф ×1,8. Ни ударов, ни рывков.', fareK: 1.8, minRating: 4.4, n: [1, 2],
    look: { cast: 'lady', legs: 'dress', glasses: true, hat: null, bag: null, hairLong: true } },
  fragile: { w: 13, name: 'Хрупкий груз', hint: 'Торт в багажнике. Каждый удар — вычет.', fareK: 1.35, n: [1, 1], lug: true,
    look: { cast: 'vendor', apron: 1, legs: 'pants', hat: null, bagCol: 0xff9fc0, hairLong: false } },
  // зрители концерта у «Рио» (events.js): сами не выпадают (w: 0) — их подбрасывает концерт
  gig: { w: 0, name: 'На концерт', hint: 'Зрители едут к «Рио». Тариф ×1,3.', fareK: 1.3, n: [1, 3], nolug: true },
  after: { w: 0, name: 'С концерта', hint: 'Публика разъезжается, компании большие. Тариф ×1,6.', fareK: 1.6, n: [2, 4], nolug: true },
  // Новый год (ny.js): Дед Мороз (иногда со Снегурочкой) — только в праздник; к ёлке и с праздника — их подбрасывает новогодняя ночь
  santa: { w: 0, ny: 9, name: 'Дед Мороз', hint: 'Развозит подарки: мешок — в багажник. Тариф ×1,5, за плавную езду — чаевые ×1,6.', fareK: 1.5, tipK: 1.6, n: [1, 2], lug: true, look: SANTA_LOOK },
  nyto: { w: 0, name: 'К ёлке', hint: 'Новогодняя ночь: город едет к ёлке у мэрии. Тариф ×1,3.', fareK: 1.3, n: [1, 3], nolug: true },
  nyfrom: { w: 0, name: 'С праздника', hint: 'Праздник у ёлки кончился, компании большие. Тариф ×1,6.', fareK: 1.6, n: [2, 4], nolug: true },
  // новые заказы (этап 11.4); с какого уровня — KIND_LVL в career.js
  flight: { w: 6, name: 'На рейс', hint: 'В аэропорт к рейсу: успел — +50 %. Опоздал — рейс улетел: полтарифа и без чаевых.', parK: 0.95, bonus: 0.5, n: [1, 2], lug: true, to: 'airport',
    look: { cast: 'suit', legs: 'pants', hat: null, glasses: true, hairLong: false, bagCol: 0x3a4a6a } },
  cargo: { w: 0, port: 50, name: 'Груз из порта', hint: 'Ящик — в багажник, грузчик едет с ним. Тариф ×1,4; авария — ящик бьётся, вычет.', fareK: 1.4, n: [1, 1], lug: true, cargo: true,
    dests: ['market', 'cafe', 'hotel', 'club', 'casino', 'garage', 'laundry', 'mall', 'rio'], // куда везут груз
    look: { cast: 'vendor', apron: 1, legs: 'pants', hat: 'cap', hatCol: 0xffc93a, bagCol: 0xa8743a, hairLong: false } },
  multi: { w: 7, name: 'С заездом', hint: 'По пути — остановка: пассажир выскочит на минутку. Тариф за весь путь ×1,15.', fareK: 1.15, n: [1, 2] },
  chase: { w: 5, name: 'За той машиной!', hint: 'Держись за машиной ближе 60 м, пока она не встанет. Тариф ×2; упустил — заплатят за проеханное.', fareK: 2, n: [1, 1], nolug: true,
    look: { cast: 'suit', legs: 'pants', hat: 'fedora', glasses: true, hairLong: false } },
  // постоянный клиент (regulars.js): сам не выпадает — звонит знакомый; имя и сердечки — на карточке
  reg: { w: 0, name: 'Постоянный клиент', hint: 'Знакомый пассажир: хорошая поездка — сердечко, с сердечками — больше чаевых.', fareK: 1.1, n: [1, 1] },
  fugitive: { w: 0, night: 4, name: 'Беглец', hint: 'Его ищет полиция: не попадайся патрулям на глаза. Довёз — тариф ×2,5; поймали — штраф, а он сбежит.', fareK: 2.5, parK: 1.6, n: [1, 1], nolug: true,
    look: { cast: 'guy', legs: 'pants', hat: 'cap', hatCol: 0x2a2230, glasses: true, top: 0x2a2a3a, bottom: 0x2a2a3a, hairLong: false } },
};
export const KIND_IDS = Object.keys(KINDS);
const VIP_FROM = ['casino', 'club', 'hotel', 'villa', 'marina', 'rio'];
const TOUR_FROM = ['pier', 'hotel', 'beach', 'marina', 'light', 'park'];

// какой пассажир ждёт на этом адресе: VIP — только водителю с хорошим рейтингом и чаще у казино, клуба, отеля;
// туристы — чаще у пирса, пляжа и отеля
export function pickKind(R, rating, from, lvl = 99, night = false) {
  let sum = 0; const w = {};
  for (const k of KIND_IDS) {
    let v = kindOpen(k, lvl) ? (NY.on && KINDS[k].ny ? KINDS[k].ny : KINDS[k].w) : 0; // «хрупкий груз» и VIP появляются с уровнем водителя; Дед Мороз — в праздник
    if (k === 'vip') v = rating < KINDS.vip.minRating ? 0 : VIP_FROM.includes(from.id) ? v * 2.2 : v * 0.5;
    if (k === 'tourist') v = TOUR_FROM.includes(from.id) ? v * 1.9 : v * 0.6;
    if (k === 'cargo') v = kindOpen(k, lvl) && from.id === 'port' ? KINDS.cargo.port : 0; // груз — только из порта, зато там часто
    if (k === 'flight' && from.id === 'airport') v = 0;                                     // из аэропорта на рейс не едут
    if (k === 'fugitive') v = kindOpen(k, lvl) && night ? KINDS.fugitive.night : 0;         // беглец — только ночью
    w[k] = v; sum += v;
  }
  let t = R() * sum;
  for (const k of KIND_IDS) { t -= w[k]; if (t <= 0) return k; }
  return 'normal';
}

// цвета одежды первого пассажира особого заказа
const KIND_COLS = {
  rush: { top: [0x3a4a6a, 0x4a4250, 0x6a7a8a, 0x2f5f8a], bottom: [0x2a2a3a, 0x3a3a4a, 0x2a2230] },
  tourist: { top: [0xff8fa8, 0xffc94a, 0x62f0b4, 0x4fa8b8, 0xfff6ea], bottom: [0xfff6ea, 0xd9a070, 0x6a8fd0] },
  vip: { top: [0x2a2230, 0xb8222c, 0xfff6ea, 0x7a3a8a] },
  fragile: { top: [0xfff6ea, 0xffd27a], bottom: [0x3a4a6a, 0x5a4a3a] },
  flight: { top: [0x3a4a6a, 0x6a7a8a, 0xfff6ea, 0x2f5f8a], bottom: [0x2a2a3a, 0x3a3a4a] },
  cargo: { top: [0xff9a3a, 0x4fa8b8, 0x6a8f4a], bottom: [0x3a4a6a, 0x4a3a2a] },
  chase: { top: [0xc8a070, 0x8a7458, 0x5a4a3a], bottom: [0x3a3a4a, 0x2a2a3a] },
};
export function kindLook(kind, R) {
  const K = KINDS[kind], C = KIND_COLS[kind]; if (!K || !K.look) return {};
  const o = { ...K.look }; if (C) { o.top = R.pick(C.top); o.bottom = C.bottom ? R.pick(C.bottom) : o.top; }
  return o;
}

// реплики: набор (обычный мужской «m» и женский «f», дальше — по видам пассажиров) → случай → тексты
export const LINES = {
  m: { hello: ['Здравствуйте! Поехали.'], mid: ['Хороший у нас город.'], crash: ['Эй, осторожнее!'], good: ['Спасибо, отлично доехали!'], bad: ['Ну и поездка…'] },
  f: { hello: ['Здравствуйте! Поехали.'], mid: ['Люблю этот город.'], crash: ['Эй, осторожнее!'], good: ['Спасибо, отлично доехали!'], bad: ['Ну и поездка…'] },
  rush: { hello: ['Я опаздываю. Жмите!'], slow: ['Быстрее, прошу вас!'], crash: ['Мне ещё на встречу!'], good: ['Успели! Спасибо вам!'], bad: ['Опоздал. Из-за вас.'] },
  tourist: { hello: ['Привет! Я тут впервые.'], mid: ['Вот это пальмы!', 'Какая красота кругом!'], crash: ['Ой… можно потише?'], good: ['Спасибо за прогулку!'], bad: ['Укачало меня…'] },
  vip: { hello: ['Аккуратно. Без рывков.'], mid: ['Надеюсь, это недолго.'], crash: ['Что вы себе позволяете?!'], good: ['Недурно. Сдачи не надо.'], bad: ['Ужасно. Ни цента сверху.'] },
  fragile: { hello: ['Там торт. Везите нежно!'], mid: ['Только без кочек…'], crash: ['Мой торт!'], good: ['Целый! Спасибо вам!'], bad: ['Эх… был торт.'] },
};
// реплики особых заказов и праздников. До этапа 12.4 они шли только облачком (отсюда имя), теперь записаны голосом.
// У наборов из TWO_VOICES пассажир случайный, поэтому записей две: мужским голосом — «набор_ключ», женским — «наборf_ключ».
export const TWO_VOICES = ['multi', 'gig', 'after', 'nyto', 'nyfrom'];
// обычный пассажир (не постоянный клиент, не герой сюжета, не особый с собственным голосом): говорит общим мужским или женским голосом,
// им же озвучены вопросы в пути и ответы на реплику водителя
export const plainPax = (o) => !o.reg && !o.story && (!o.kind || o.kind === 'normal' || TWO_VOICES.includes(o.kind));
export const TEXT_LINES = {
  gig: { hello: ['К «Рио», на концерт!'], mid: ['Говорят, сегодня аншлаг.'], crash: ['Эй, нам ещё танцевать!'], good: ['Успели! Спасибо!'], bad: ['Весь настрой сбили…'] },
  after: { hello: ['Вот это был концерт!'], mid: ['До сих пор в ушах звенит.'], crash: ['Эй, полегче, шеф!'], good: ['Спасибо, шеф! Лучший вечер.'], bad: ['Испортили вечер…'] },
  santa: { hello: ['Хо-хо-хо! С наступающим!'], mid: ['Снега нет — зато какие огни!', 'Под пальмами тоже ждут подарков!'], crash: ['Осторожно, подарки!'], good: ['Держи подарок — с Новым годом!'], bad: ['Эх, помял ты мне подарки…'] },
  nyto: { hello: ['К ёлке у мэрии, пожалуйста!'], mid: ['Успеть бы к курантам!'], crash: ['Эй, нам ещё праздновать!'], good: ['Успели! С наступающим!'], bad: ['Чуть праздник не испортили…'] },
  nyfrom: { hello: ['Какой был салют!'], mid: ['С Новым годом, шеф!'], crash: ['Полегче, праздник же!'], good: ['Спасибо, шеф! С Новым годом!'], bad: ['Испортили праздник…'] },
  flight: { hello: ['В аэропорт! У меня рейс!'], slow: ['Посадку же закроют!'], gone: ['Всё… рейс улетел.'], mid: ['Паспорт… паспорт на месте.'], crash: ['Только не сейчас!'], good: ['Успел! Спасибо!'], bad: ['Рейс улетел без меня…'] },
  cargo: { hello: ['Ящик в багажнике, поехали.'], mid: ['Груз с утра ждут.'], crash: ['Ящик! Осторожнее!'], good: ['Доставили целым — красота.'], bad: ['Ящик побит, хозяин не обрадуется.'] },
  multi: { hello: ['Сначала заедем по пути, ладно?'], back: ['Всё, поехали дальше!'], mid: ['Спасибо, что подождали.'], crash: ['Эй, полегче!'], good: ['Удобно получилось, спасибо!'], bad: ['Ну и поездка…'] },
  chase: { hello: ['За той машиной! Не упусти!'], mid: ['Держись за ней, держись!'], lost: ['Упустили!'], stop: ['Встала! Тормози рядом.'], crash: ['Только не врежься!'], good: ['Как в кино! Держи.'], bad: ['Эх, упустили…'] },
  fugitive: { hello: ['Гони. И подальше от полиции.'], seen: ['Нас заметили! Отрывайся!'], free: ['Оторвались. Дальше — спокойно.'], mid: ['Тише едешь — дальше будешь.'], crash: ['Не шуми!'], good: ['Ты меня не видел. Держи.'], bad: ['Еле ноги унёс…'] },
};
// реплика для заказа: { id — номер записи голоса, text }; i — какой из вариантов (у «в пути» их может быть два)
export function lineFor(o, key, i = 0) {
  if (o.reg && REGS[o.reg] && REGS[o.reg].lines[key]) { const L = REGS[o.reg].lines[key]; return { id: 'reg_' + o.reg + '_' + key, text: L[Math.min(i, L.length - 1)], set: 'reg', key }; } // постоянный клиент говорит своё
  if (o.story && o.story.lines && o.story.lines[key]) { const L = o.story.lines[key], k = Math.min(i, L.length - 1); return { id: (o.story.season === 2 ? 's2st' : 'st') + (o.story.idx + 1) + '_' + key + (k ? String(k + 1) : ''), text: L[k], set: 'story', key }; } // глава сюжета говорит своё
  const set = o.kind && o.kind !== 'normal' ? o.kind : o.female ? 'f' : 'm', T = LINES[set] || TEXT_LINES[set], L = T && T[key];
  if (!L || !L.length) return null;
  const k = Math.min(i, L.length - 1);
  return { id: set + (o.fem && TWO_VOICES.includes(set) ? 'f' : '') + '_' + key + (k ? String(k + 1) : ''), text: L[k], set, key };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// насколько рейтинг водителя меняет чаевые: 4,7 (с него начинают) — как раньше, 5 — на 9 % больше, 3,5 — на треть меньше
export const rateTipK = (rating) => clamp(1 + (rating - 4.7) * 0.3, 0.6, 1.1);

// Итог поездки: звёзды (1–5), чаевые, надбавка за скорость, вычет за груз.
// o — заказ: kind, fare, time, par, crashes, scares, jolts, cargo; susp — уровень подвески; rating — рейтинг до поездки.
export function rateTrip(o, susp, rating) {
  const K = KINDS[o.kind] || KINDS.normal, kind = o.kind || 'normal';
  const late = Math.max(0, o.time - o.par) / o.par, jolts = o.jolts || 0, cargo = o.cargo == null ? 5 : o.cargo;
  let stars = 5;
  const box = kind === 'fragile' || K.cargo, missed = kind === 'flight' && late > 0, lost = kind === 'chase' && o.lost; // груз (торт, ящик); опоздал на рейс; упустил машину
  if (kind === 'rush') { if (late > 0) stars -= late > 0.3 ? 3 : 2; }
  else if (kind === 'flight') { if (missed) stars -= 3; }
  else if (kind === 'chase') { if (lost) stars -= 3; }                   // за той машиной: время не в счёт, в счёт — не упустил ли
  else if (kind !== 'tourist' && late > 0.15) stars -= late > 0.6 ? 2 : 1;
  const mood = Math.max(-2, Math.min(2, o.mood || 0)); stars += mood >= 2 ? 1 : mood <= -2 ? -1 : 0; // разговор (этап 11.5): на краях — звезда
  if (box) stars -= (5 - cargo) + o.scares * 0.5;        // у груза счёт один: сколько осталось целым
  else stars -= o.crashes * (kind === 'vip' ? 2 : 1) + o.scares * 0.5;
  if (kind === 'tourist' || kind === 'vip') stars -= Math.min(2, jolts * 0.5);
  stars = clamp(Math.round(stars), 1, 5);
  const speedK = kind === 'tourist' || kind === 'chase' ? 1 : Math.max(0, 1 - late);
  let comfort = Math.max(0, 1 - 0.25 * o.crashes - 0.1 * o.scares);
  if (kind === 'tourist' || kind === 'vip') comfort = Math.max(0, comfort - 0.12 * jolts);
  if (kind === 'vip' && o.crashes) comfort = 0;
  let tip = o.fare * (0.2 + 0.05 * susp) * (0.3 + 0.7 * speedK) * comfort * (K.tipK || 1) * rateTipK(rating) * (1 - DMG.tips * Math.min(1, o.dmg || 0)) * (o.perkTip || 1) * (1 + TALK.K * mood) * (1 + REG.tipK * (o.hearts || 0)); // perkTip — надбавка уровня водителя; разговор и сердечки постоянного клиента
  if ((kind === 'rush' && late > 0) || missed || lost) tip = 0;
  if (kind === 'fragile') tip = cargo >= 5 ? tip * 1.5 : 0;
  if (K.cargo) tip = cargo >= 5 ? tip : 0;
  const bonus = (kind === 'rush' || kind === 'flight') && late <= 0 ? Math.round(o.fare * K.bonus) : 0;
  const cut = box ? Math.round(o.fare * 0.12 * (5 - cargo)) : missed ? Math.round(o.fare * 0.5) : lost ? Math.round(o.fare * (1 - Math.max(0.2, Math.min(1, o.followK || 0)))) : 0;
  return { stars, tip: Math.round(tip), bonus, cut, late, good: box ? cargo >= 5 : stars >= 4 };
}
// рейтинг после поездки: скользящее среднее, новая оценка весит десятую часть
export const nextRating = (rating, stars) => clamp(Math.round((rating + (stars - rating) * 0.1) * 100) / 100, 1, 5);
export const fmtRating = (r) => (Math.round(r * 10) / 10).toFixed(1).replace('.', ',');
