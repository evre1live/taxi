// Ответы пассажиру и постоянные клиенты (этап 11.5).
//
// Ответы. В пути пассажир иногда спрашивает — у водителя 2–3 ответа (клавиши 1–3 или кнопки внизу экрана), на ответ 7 секунд;
// промолчал — это тоже ответ. У пассажира характер: болтун, молчун, весельчак или тихоня, — один и тот же ответ одному
// понравится, другому нет. Настроение поездки (−2…+2) меняет чаевые на 12 % за ступень, а на краях — и оценку на звезду.
//
// Постоянные клиенты. Шестеро горожан со своими лицами, характером и словами. Зовут именно тебя — из своих мест к своим.
// Хорошая поездка (4–5 звёзд, разговор не испорчен) — сердечко, плохая — минус сердечко (до пяти). Сердечко — +10 % к чаевым;
// пять сердечек — подарок и «ты теперь мой личный водитель».
import { S } from './save.js';
import { rides as pois } from './map.js';
import { poiOpen } from './career.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// характер пассажира: что он скажет на понравившийся и непонравившийся ответ
export const PERS = {
  talk: { name: 'болтун', good: ['Вот и я говорю!', 'Приятно поболтать!'], ok: ['Ну, ладно.'], bad: ['Эх, поговорить не с кем…'], silent: ['Что, совсем не разговариваете?'] },
  quiet: { name: 'молчун', good: ['Хм. Хорошо.', 'Вот это по-деловому.'], ok: ['Угу.'], bad: ['Лучше бы молчали.'], silent: ['…'] },
  fun: { name: 'весельчак', good: ['Ха-ха, класс!', 'Вот это я понимаю!'], ok: ['Окей!'], bad: ['Скучно с вами.'], silent: ['Эй, ты там уснул?'] },
  calm: { name: 'тихоня', good: ['Приятно слышать.', 'Спасибо, так спокойнее.'], ok: ['Хорошо.'], bad: ['Не стоило так.'], silent: ['…'] },
};
export const PERS_IDS = Object.keys(PERS);
// характер у особых пассажиров (talk.js): турист болтает, VIP и спешащий молчат, с тортом — тихоня, на праздник — весельчаки
const KIND_PERS = { rush: 'quiet', tourist: 'talk', vip: 'quiet', fragile: 'calm', gig: 'fun', after: 'fun', santa: 'fun', nyto: 'fun', nyfrom: 'fun',
  flight: 'quiet', cargo: 'talk', chase: 'fun', fugitive: 'quiet' };
export const persOf = (o, R) => o.reg && REGS[o.reg] ? REGS[o.reg].pers : KIND_PERS[o.kind] || PERS_IDS[Math.floor(R() * PERS_IDS.length) % PERS_IDS.length];

// ASK — сколько секунд на ответ; P — как часто обычный пассажир о чём-то спрашивает; SILENT — промолчал; K — ступень настроения в чаевых
export const TALK = { t: 7, p: 0.7, K: 0.12 };
const SILENT = { talk: -1, quiet: 1 };
// вопросы: q — текст (или функция от погоды и времени), a — ответы [текст, { характер: на сколько меняет настроение }], when — кому задаётся
export const ASK = [
  { id: 'long', q: 'Давно таксуете?', a: [['Всю жизнь, шеф!', { talk: 1, fun: 1, quiet: -1 }], ['Недавно, но город знаю', { calm: 1 }], ['Угу.', { quiet: 1, talk: -1 }]] },
  { id: 'window', q: 'Можно открыть окно?', a: [['Конечно, дышите морем!', { talk: 1, fun: 1, calm: 1 }], ['Кондиционер же работает', { talk: -1, fun: -1 }]] },
  { id: 'music', q: 'А музыку можно погромче?', a: [['Сделаю! Качаем!', { fun: 2, calm: -1, quiet: -1 }], ['Тишина — тоже музыка', { quiet: 1, calm: 1, fun: -1 }], ['Что-нибудь спокойное', { calm: 1 }]] },
  { id: 'see', q: 'Что посмотреть в городе?', a: [['Маяк на закате', { talk: 1, calm: 1 }], ['Клуб «Неон» ночью!', { fun: 2, calm: -1 }], ['Я за рулём, не до того', { talk: -1, quiet: 1 }]] },
  { id: 'weather', q: (c) => c.rain ? 'Ну и ливень!' : c.night ? 'Не спится городу…' : 'Ох и жара сегодня…', a: [['Зато какое море!', { talk: 1, fun: 1 }], ['Бывает и хуже', { calm: 1, quiet: 1 }], ['Угу.', { quiet: 1, talk: -1 }]] },
  { id: 'fast', q: 'А можно побыстрее?', when: (o) => ['normal', 'rush', 'flight', 'chase', 'fugitive', 'reg'].includes(o.kind), a: [['Держитесь крепче!', { fun: 2, quiet: 1, calm: -1 }], ['Безопасность важнее', { calm: 2, fun: -1 }]] },
  { id: 'fate', q: 'Вы верите в судьбу?', a: [['Конечно — вы же сели ко мне!', { talk: 1, fun: 1 }], ['Я верю в навигатор', { quiet: 1, fun: 1 }], ['Сложный вопрос…', { calm: 1 }]] },
  { id: 'tip', q: 'Сколько обычно оставляют на чай?', a: [['Сколько не жалко!', { talk: 1, fun: 1 }], ['Я не за чаевые работаю', { calm: 1, quiet: 1 }], ['Двадцать процентов', { talk: -1, quiet: -1, fun: -1, calm: -1 }]] },
];

// Постоянные клиенты: pers — характер; lvl — с какого уровня водителя; homes — откуда звонят; dests — куда ездят; look — облик;
// lines — свои слова (meet — при знакомстве, loyal — на пятом сердечке); ask — свой вопрос
export const REGS = {
  rosa: { name: 'Сеньора Роза', short: 'Роза', pers: 'talk', lvl: 1, homes: ['market', 'cafe'], dests: ['park', 'hall', 'laundry', 'villa', 'hotel', 'bazaar'],
    look: { cast: 'lady', legs: 'dress', top: 0xff8fb8, hat: 'straw', glasses: true, hairLong: true, hair: 0xd8d0c8, bag: 'tote', bagCol: 0xff5a7a },
    lines: { meet: ['Я Роза, меня весь рынок знает. Запомни меня, сынок!'], hello: ['Опять ты, сынок! Вот радость.'], mid: ['Мой покойный муж тоже возил людей… на лодке.'], crash: ['Ох, моё сердце!'],
      good: ['Держи, купишь себе что-нибудь вкусное.'], bad: ['Ох, сынок… осторожнее надо.'], loyal: ['Ты теперь мой личный водитель!'] },
    ask: { id: 'rosa', q: 'Сынок, а ты женат?', a: [['Пока нет', { talk: 1 }], ['Женат на работе', { talk: 2 }], ['Это секрет', { talk: -1 }]] } },
  marco: { name: 'Марко-гитарист', short: 'Марко', pers: 'fun', lvl: 1, homes: ['park', 'pier', 'beach'], dests: ['cafe', 'market', 'rio', 'club', 'square', 'mall'],
    look: { cast: 'guy', legs: 'shorts', top: 0x62e0d0, hat: 'cap', hatCol: 0xff5a8a, glasses: true, bag: 'backpack', bagCol: 0x8a5a40 },
    lines: { meet: ['Йо! Я Марко, играю на гитаре у пирса. Будем знакомы!'], hello: ['Йо, шеф! Гони, у меня выступление!'], mid: ['Слышишь ритм? Это мотор подпевает!'], crash: ['Осторожно, гитара!'],
      good: ['Вот это драйв! Приходи меня послушать.'], bad: ['Скукота… даже струна заснула.'], loyal: ['Напишу про тебя песню, шеф!'] },
    ask: { id: 'marco', q: 'Спеть тебе мою новую песню?', a: [['Давай!', { fun: 2 }], ['Только не громко', { fun: -1 }]] } },
  sancho: { name: 'Капитан Санчо', short: 'Санчо', pers: 'fun', lvl: 2, homes: ['pier', 'marina', 'port'], dests: ['market', 'light', 'cafe', 'bazaar', 'hotel'],
    look: { cast: 'guy', legs: 'pants', top: 0x2a4a8a, bottom: 0x2a2a3a, hat: 'cap', hatCol: 0xfff6ea, hair: 0xe8e0d8, glasses: false, bag: null },
    lines: { meet: ['Капитан Санчо, тридцать лет в море! Будем знакомы, юнга.'], hello: ['Свистать всех наверх! Курс — вперёд!'], mid: ['Тридцать лет в море, а качка в такси страшнее шторма!'], crash: ['Тысяча медуз!'],
      good: ['Ты капитан что надо! Держи, юнга.'], bad: ['Тысяча медуз… укачало.'], loyal: ['Ты теперь мой штурман, юнга!'] },
    ask: { id: 'sancho', q: 'Рассказать, как я поймал акулу?', a: [['Конечно, капитан!', { fun: 2 }], ['В другой раз', { fun: -1 }]] } },
  lee: { name: 'Доктор Ли', short: 'Доктор Ли', pers: 'calm', lvl: 3, homes: ['hall', 'hotel', 'park'], dests: ['lake', 'garden', 'square', 'villa', 'college', 'light'],
    look: { cast: 'suit', legs: 'pants', top: 0xfff6ea, bottom: 0x3a4a6a, glasses: true, hat: null, bag: 'tote', bagCol: 0x4f6fa8 },
    lines: { meet: ['Доктор Ли. Буду ездить с вами — если без лихачества.'], hello: ['Добрый день. Без спешки, пожалуйста.'], mid: ['Плавная езда — лучшее лекарство.'], crash: ['Осторожнее, прошу!'],
      good: ['Отлично. Рекомендую вас коллегам.'], bad: ['Мне бы самому к врачу после такого…'], loyal: ['Вы лучший водитель в городе, честно.'] },
    ask: { id: 'lee', q: 'Вы хорошо спите по ночам?', a: [['Как младенец', { calm: 1 }], ['Какой сон — я таксую!', { calm: -1 }]] } },
  ten: { name: 'Мистер Тэн', short: 'Тэн', pers: 'quiet', lvl: 4, homes: ['casino', 'hotel'], dests: ['marina', 'villa', 'club', 'square', 'airport'],
    look: { cast: 'suit', legs: 'pants', top: 0x2a2230, bottom: 0x2a2230, hat: 'fedora', glasses: true, bag: null },
    lines: { meet: ['Тэн. Вы будете меня возить. Без лишних слов.'], hello: ['Вы знаете, что делать.'], mid: ['…'], crash: ['Я запомню это.'],
      good: ['Хорошая работа.'], bad: ['Я запомню это.'], loyal: ['Вы надёжны. Это редкость.'] },
    ask: { id: 'ten', q: 'Вы умеете держать язык за зубами?', a: [['Могила', { quiet: 2 }], ['Смотря что расскажете!', { quiet: -1 }]] } },
  leila: { name: 'Лейла-блогер', short: 'Лейла', pers: 'talk', lvl: 5, homes: ['college', 'gallery', 'cinema'], dests: ['cafe', 'mall', 'beach', 'club', 'square', 'garden'],
    look: { cast: 'girl', legs: 'skirt', top: 0xb88cff, bottom: 0x3a2a4a, hairLong: true, glasses: true, bag: 'tote', bagCol: 0xffd27a },
    lines: { meet: ['Привет! Я Лейла, веду блог про город. Тебя сниму!'], hello: ['Привет! Можно сторис из такси?'], mid: ['Подписчики спрашивают, как тебя зовут!'], crash: ['Ай! Камера!'],
      good: ['Отметила тебя в сторис!'], bad: ['Удалю сторис… позор.'], loyal: ['Ты звезда моего блога!'] },
    ask: { id: 'leila', q: 'Улыбнёшься для сторис?', a: [['Конечно!', { talk: 2 }], ['Я за рулём', { talk: -1 }]] } },
};
export const REG_IDS = Object.keys(REGS);
// chance — как часто звонит знакомый (с сердечками — чаще); near — дом не дальше, м; cd — тот же не звонит чаще, с; gift — подарок на пятом сердечке; tipK — сердечко в чаевых
export const REG = { chance: 0.13, near: 420, cd: 150, gift: 60, tipK: 0.1, max: 5 };

// вопрос для заказа: у постоянного клиента сперва свой, потом общие; один и тот же дважды за поездку не задаётся
export function pickAsk(o, R, ctx) {
  const done = o.askIds || [], own = o.reg && REGS[o.reg] && REGS[o.reg].ask;
  if (own && !done.includes(own.id)) return { id: own.id, text: own.q, a: own.a, own: true };
  const c = ASK.filter(q => !done.includes(q.id) && (!q.when || q.when(o)));
  if (!c.length) return null;
  const q = c[Math.floor(R() * c.length) % c.length];
  const c2 = ctx || {}; // vk — какой из текстов вопроса про погоду прозвучал: по нему находится запись голоса
  return { id: q.id, vk: q.id === 'weather' ? 'weather_' + (c2.rain ? 'rain' : c2.night ? 'night' : 'day') : q.id, text: typeof q.q === 'function' ? q.q(c2) : q.q, a: q.a };
}
// как ответ меняет настроение: i — номер ответа, −1 — промолчал
export const replyFx = (q, i, pers) => ((i >= 0 && q.a[i] ? q.a[i][1] : SILENT)[pers] || 0);
// что пассажир скажет на ответ: понравился, всё равно, не понравился, промолчал
export function reactLine(pers, d, i, R) { const r = reactPick(pers, d, i, R); return r ? r.text : null; }
// то же вместе с ключом записи голоса: good, good2, ok, bad, silent («…» голосом не записано — vk пустой)
export function reactPick(pers, d, i, R) {
  const id = PERS[pers] ? pers : 'talk', P = PERS[id], key = i < 0 && d <= 0 ? 'silent' : d > 0 ? 'good' : d < 0 ? 'bad' : 'ok', L = P[key];
  if (!L) return null;
  const k = Math.floor(R() * L.length) % L.length;
  return { text: L[k], vk: L[k] === '…' ? null : id + '_' + key + (k ? String(k + 1) : '') };
}

export class Regulars {
  constructor() { this.t = 0; this.last = {}; this.off = false; }
  info(id) { return S.regs[id] || null; }
  hearts(id) { const r = S.regs[id]; return r ? r.hearts : 0; }
  // насколько чаще звонят знакомые: каждое сердечко у кого-нибудь — чуть чаще
  chance() { let h = 0; for (const id of REG_IDS) h += this.hearts(id); return Math.min(0.24, REG.chance + h * 0.004); }
  // кто позвонит: уровень открыт, есть открытый дом недалеко и открытое место, куда ехать; давно не звонил. Пять сердечек — вдвое чаще
  pick(R, lvl, car, force) {
    if (this.off && !force) return null;
    const c = [];
    for (const id of force ? [force] : REG_IDS) {
      const G = REGS[id]; if (!G || (!force && (G.lvl > lvl || this.t - (this.last[id] ?? -1e9) < REG.cd))) continue;
      const homes = G.homes.map(h => pois.find(p => p.id === h)).filter(p => p && (force || poiOpen(p.id, lvl)) && (force || Math.hypot(p.stop.x - car.x, p.stop.z - car.z) < REG.near));
      if (!homes.length) continue;
      const from = homes[Math.floor(R() * homes.length) % homes.length];
      const dests = G.dests.map(h => pois.find(p => p.id === h)).filter(p => p && p !== from && (force || poiOpen(p.id, lvl)));
      if (!dests.length) continue;
      c.push({ id, from, to: dests[Math.floor(R() * dests.length) % dests.length], w: this.hearts(id) >= REG.max ? 2 : 1 });
    }
    if (!c.length) return null;
    let t = R() * c.reduce((s, q) => s + q.w, 0); for (const q of c) { t -= q.w; if (t <= 0) return q; }
    return c[c.length - 1];
  }
  // поездка с клиентом окончена: сердечки, подарок на пятом
  after(o, stars) {
    const G = REGS[o.reg]; if (!G) return null;
    const r = S.regs[o.reg] || (S.regs[o.reg] = { trips: 0, hearts: 0, gift: false }), was = r.hearts, mood = o.mood || 0;
    r.trips++;
    const d = stars >= 4 && mood >= 0 ? 1 : stars <= 2 || mood <= -2 ? -1 : 0;
    r.hearts = clamp(r.hearts + d, 0, REG.max);
    let gift = 0; if (r.hearts >= REG.max && !r.gift) { r.gift = true; gift = REG.gift; }
    this.last[o.reg] = this.t;
    return { id: o.reg, name: G.name, short: G.short, hearts: r.hearts, d: r.hearts - was, gift, line: gift ? G.lines.loyal[0] : '' };
  }
  // знакомые для экрана паузы: имя и сердечки
  list() { return REG_IDS.filter(id => S.regs[id]).map(id => ({ id, short: REGS[id].short, hearts: S.regs[id].hearts, trips: S.regs[id].trips })); }
}
export const heartsText = (n) => '♥'.repeat(Math.round(n)) + '♡'.repeat(Math.max(0, REG.max - Math.round(n)));
