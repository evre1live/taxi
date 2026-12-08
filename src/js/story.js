// Сюжет: шесть глав — поездки с людьми города. Глава приходит обычной карточкой заказа с пометкой «Сюжет», когда водитель
// свободен, дорос до её уровня и после прошлой главы сделал пару обычных поездок. Отказался или сорвал — придёт снова.
// kind — по каким правилам идёт поездка (talk.js: tourist — плавно, rush — вовремя, fragile — груз, vip — ни ударов, ни рывков);
// tag — как это правило названо на карточке; pay и xp — премия за главу сверх тарифа (pay — если поездка оценена не ниже трёх звёзд);
// look — облик пассажира (people.js), female — чьим голосом он заговорит, когда реплики запишут: пока они идут только облачком.
export const STORY = [
  { id: 'miguel', title: 'Старый таксист', who: 'Дон Мигель', lvl: 1, from: 'laundry', to: 'garage', kind: 'tourist', tag: 'не спешит', n: 1, pay: 20, xp: 30,
    look: { cast: 'guy', legs: 'pants', hat: 'fedora', hair: 0xd9d4cc, hairLong: false, top: 0xf4e9d2, bottom: 0x5a4a3a, glasses: false, bag: null },
    lines: { hello: ['Тридцать лет я крутил тут баранку. Теперь твоя очередь.'], mid: ['Пассажир помнит не скорость, а как его довезли.', 'Эта Palma возила ещё моего отца. Береги её.'],
      crash: ['Полегче! Машина не казённая.'], good: ['Из тебя выйдет толк. Город в хороших руках.'], bad: ['Мда… Учиться тебе ещё и учиться.'] } },
  { id: 'bride', title: 'Невеста опаздывает', who: 'Лусия', lvl: 2, from: 'hotel', to: 'hall', kind: 'rush', tag: 'спешит', n: 1, pay: 30, xp: 40, female: true,
    look: { cast: 'lady', legs: 'dress', top: 0xfffaf2, bottom: 0xfffaf2, hat: null, glasses: false, hairLong: true, bag: null },
    lines: { hello: ['В мэрию, скорее! У меня свадьба через пять минут!'], slow: ['Он же решит, что я передумала!'], crash: ['Только не платье!'], good: ['Успели! Считайте, вы приглашены на банкет.'], bad: ['Опоздать на собственную свадьбу…'] } },
  { id: 'cake', title: 'Свадебный торт', who: 'Кондитер Бруно', lvl: 3, from: 'cafe', to: 'villa', kind: 'fragile', tag: 'хрупкий груз', n: 1, lug: true, pay: 40, xp: 50,
    look: { cast: 'vendor', apron: 1, legs: 'pants', hat: null, hairLong: false, top: 0xfff6ea, bottom: 0x3a4a6a, bagCol: 0xff9fc0 },
    lines: { hello: ['Три яруса, сто гостей. Не дрова везём!'], mid: ['Лусия с женихом уже ждут на вилле…'], crash: ['Мой торт! Мои розочки!'], good: ['Ни одной розочки не помяли. Браво!'], bad: ['Это был торт. Теперь это салат.'] } },
  { id: 'singer', title: 'Певица инкогнито', who: 'Рита Соль', lvl: 4, from: 'casino', to: 'rio', kind: 'vip', tag: 'VIP', n: 1, pay: 60, xp: 60, female: true, then: 'concert',
    look: { cast: 'lady', legs: 'dress', top: 0x7a3a8a, bottom: 0x7a3a8a, hat: null, glasses: true, hairLong: true, bag: null },
    lines: { hello: ['В «Рио». И без фотографов, прошу.'], mid: ['Сегодня мой первый концерт в этом городе.'], crash: ['Мне ещё петь сегодня!'], good: ['Вы — мой водитель на весь сезон. Приходите на концерт.'], bad: ['Петь после такой дороги? Ну спасибо.'] } },
  { id: 'light', title: 'Маяк погас', who: 'Смотритель Нельсон', lvl: 6, from: 'pier', to: 'light', kind: 'rush', tag: 'шторм · спешит', n: 1, pay: 80, xp: 70, storm: true,
    look: { cast: 'guy', legs: 'pants', hat: 'cap', hatCol: 0x3a2a36, hair: 0xd9d4cc, hairLong: false, top: 0xffc94a, bottom: 0x2a2a3a, glasses: false, bag: null },
    lines: { hello: ['На маяк! Лампа погасла, а в море паром!'], slow: ['Быстрее, сынок! Там люди в тумане!'], crash: ['Потише! Дорога-то мокрая…'], good: ['Успели. Сейчас зажгу — и паром дойдёт.'], bad: ['Поздно… Придётся им бросать якорь.'] } },
  { id: 'farewell', title: 'Последний рейс', who: 'Дон Мигель', lvl: 8, from: 'garage', to: 'pier', kind: 'tourist', tag: 'не спешит', n: 1, lug: true, pay: 150, xp: 100,
    look: { cast: 'guy', legs: 'pants', hat: 'fedora', hair: 0xd9d4cc, hairLong: false, top: 0xf4e9d2, bottom: 0x5a4a3a, glasses: false },
    lines: { hello: ['На пирс, к парому. Напоследок прокачусь по городу.'], mid: ['Тут я подвозил мэра, когда он ещё в школу бегал.', 'Город теперь твой. Не подведи его.'],
      crash: ['Эх, растрясёшь старика напоследок.'], good: ['Спасибо, сынок. Счётчик не выключай — он теперь твой.'], bad: ['На прощание могли бы и помягче…'] } },
];

// Второй сезон (этап 11.8) — season2.js: после первого, со своего уровня; S.story.s2 — сколько его глав пройдено
import { STORY2 } from './season2.js';
export { STORY2 };
// Ход сюжета: S.story.done — сколько глав пройдено. wait — сколько обычных поездок осталось до следующего предложения главы
export class Story {
  constructor(S, save) { this.S = S; this.save = save; this.off = false; this.wait = 0; this.events = []; }
  get done() { return this.S.story.done; }
  get total() { return STORY.length; }
  // глава, которую пора предложить водителю уровня lvl (первая — не раньше, чем после первой обычной поездки)
  next(lvl) {
    if (this.off || this.wait > 0) return null;
    const i = this.S.story.done, ch = STORY[i];
    if (!ch) { const j = this.S.story.s2 || 0, c2 = STORY2[j]; return c2 && lvl >= c2.lvl ? { ...c2, idx: j, total: STORY2.length, season: 2 } : null; } // первый сезон пройден — второй
    if (lvl < ch.lvl || (this.S.stats.trips || 0) < 1) return null;
    return { ...ch, idx: i, total: STORY.length };
  }
  // главу предложили: если от неё откажутся или сорвут её, она вернётся после одной обычной поездки
  offered() { this.wait = Math.max(this.wait, 1); }
  // обычная поездка закончена
  trip() { if (this.wait > 0) this.wait--; }
  // глава довезена: stars — оценка пассажира. Возвращает, что показать на карточке итога
  complete(idx, stars = 5, season = 1) {
    if (season === 2) { // второй сезон
      const c2 = STORY2[idx]; if (!c2 || idx !== (this.S.story.s2 || 0)) return null;
      this.S.story.s2 = idx + 1; this.wait = 2;
      const s2 = { idx, n: idx + 1, total: STORY2.length, title: c2.title, who: c2.who, pay: stars >= 3 ? c2.pay : 0, xp: c2.xp, then: null, end: idx + 1 >= STORY2.length, season: 2, id: c2.id };
      this.events.push(s2); this.save();
      return s2;
    }
    const ch = STORY[idx]; if (!ch || idx !== this.S.story.done) return null;
    this.S.story.done = idx + 1; this.wait = 2;
    const st = { idx, n: idx + 1, total: STORY.length, title: ch.title, who: ch.who, pay: stars >= 3 ? ch.pay : 0, xp: ch.xp, then: ch.then || null, end: idx + 1 >= STORY.length, season: 1, id: ch.id };
    this.events.push(st); this.save();
    return st;
  }
  // что показать в меню: сколько глав пройдено и с какого уровня следующая
  info(lvl) {
    const ch = STORY[this.S.story.done];
    if (!ch) { const j = this.S.story.s2 || 0, c2 = STORY2[j]; if (j > 0 || (c2 && lvl >= c2.lvl)) return { season: 2, done: j, total: STORY2.length, next: c2 ? { title: c2.title, lvl: c2.lvl, open: lvl >= c2.lvl } : null }; } // второй сезон — когда открыт
    return { done: this.S.story.done, total: STORY.length, next: ch ? { title: ch.title, lvl: ch.lvl, open: lvl >= ch.lvl } : null };
  }
}
