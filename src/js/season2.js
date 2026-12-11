// Второй сезон сюжета: «Фестиваль огней» (этап 11.8). Город готовит фестиваль, а таксист помогает старым знакомым:
// конкуренту Хорхе, Сеньоре Розе с письмом Дона Мигеля, Марко с потерянной гитарой, мэру, Капитану Санчо с салютом и Рите Соль —
// в финале на площади весь город, и мэр вручает «Лучший таксист Пальма-Бэй». Главы — как в первом сезоне (story.js);
// перед главой — сценка-комикс (comic.js), после — короткая развязка.
const ROSA = { cast: 'lady', legs: 'dress', top: 0xff8fb8, hat: 'straw', glasses: true, hairLong: true, hair: 0xd8d0c8, bag: 'tote', bagCol: 0xff5a7a };
const MARCO = { cast: 'guy', legs: 'shorts', top: 0x62e0d0, hat: 'cap', hatCol: 0xff5a8a, glasses: true, bag: 'backpack', bagCol: 0x8a5a40 };
const SANCHO = { cast: 'guy', legs: 'pants', top: 0x2a4a8a, bottom: 0x2a2a3a, hat: 'cap', hatCol: 0xfff6ea, hair: 0xe8e0d8, glasses: false, bag: null };
const JORGE = { cast: 'guy', legs: 'pants', top: 0x62f0b4, bottom: 0x3a3a4a, hat: 'cap', hatCol: 0x2a8a5a, hair: 0x2a1c1c, glasses: false, bag: null };
const BIANCA = { cast: 'girl', legs: 'skirt', top: 0xc29bff, bottom: 0x3a2a4a, hairLong: true, hair: 0x2a1c1c, glasses: true, bag: null };
const MAYOR = { cast: 'suit', legs: 'pants', top: 0x2a4a8a, bottom: 0x2a2a3a, hat: null, hair: 0xb8b0a8, glasses: true, bag: null };
const RITA = { cast: 'lady', legs: 'dress', top: 0x7a3a8a, bottom: 0x7a3a8a, hat: null, glasses: true, hairLong: true, hair: 0x2a1c1c, bag: null };
const NELSON = { cast: 'guy', legs: 'pants', hat: 'cap', hatCol: 0x3a2a36, hair: 0xd9d4cc, top: 0xffc94a, bottom: 0x2a2a3a, glasses: false };
const TAXI = 0xffc94a;
export const S2_LOOKS = { ROSA, MARCO, SANCHO, JORGE, BIANCA, MAYOR, RITA, NELSON };

export const STORY2 = [
  { id: 'jorge', title: 'Конкурент на обочине', who: 'Хорхе', lvl: 9, from: 'garage', to: 'club', kind: 'rush', tag: 'спешит', n: 1, pay: 60, xp: 60, look: JORGE,
    lines: { hello: ['Моё мятное такси заглохло. Подбросишь конкурента?'], slow: ['Давай, давай, у меня клиенты!'], mid: ['Бьянка не поверит, что меня вёз ты!'], crash: ['Эй, у меня ещё смена!'],
      good: ['Ладно, признаю: ты лучший. Пока что.'], bad: ['Буду знать, кого не советовать.'] } },
  { id: 'letter', title: 'Письмо Дона Мигеля', who: 'Сеньора Роза', lvl: 10, from: 'market', to: 'light', kind: 'tourist', tag: 'бережно', n: 1, pay: 80, xp: 70, female: true, look: ROSA,
    lines: { hello: ['Нашла в лавке письмо. Дон Мигель писал Нельсону!'], mid: ['Сорок лет назад они спорили, кто лучше знает город.', 'Мигель всегда говорил: город помнит каждого водителя.'], crash: ['Ох! Письмо!'],
      good: ['Нельсон заплакал, представляешь? Спасибо, сынок.'], bad: ['Растрясла себе все нервы…'] } },
  { id: 'guitar', title: 'Пропавшая гитара', who: 'Марко', lvl: 11, from: 'pier', to: 'rio', kind: 'rush', tag: 'спешит', n: 1, pay: 90, xp: 80, look: MARCO,
    lines: { hello: ['Шеф! Гитара осталась у Бьянки, а она у «Рио»!'], slow: ['Концерт через десять минут!'], mid: ['Без гитары я просто парень в шортах.'], crash: ['Аккуратнее, мне ещё играть!'],
      good: ['Вон Бьянка с гитарой! Ты спас концерт!'], bad: ['Успели… но нервы мне больше не сыграть.'] } },
  { id: 'mayor', title: 'Мэр в пробке', who: 'Мэр Кастильо', lvl: 12, from: 'hall', to: 'stadium', kind: 'vip', tag: 'VIP · мэр', n: 1, pay: 120, xp: 90, look: MAYOR,
    lines: { hello: ['В «Хумо», на открытие фестиваля. И без тряски: у меня речь.'], mid: ['Говорят, лучшее такси города — ваше. Проверим.'], crash: ['Моя речь! Все листки перемешались!'],
      good: ['Блестяще. Фестиваль откроется вовремя!'], bad: ['Речь я помню. Вашу езду — тоже запомню.'] } },
  { id: 'fireworks', title: 'Ящик с салютом', who: 'Капитан Санчо', lvl: 13, from: 'port', to: 'square', kind: 'cargo', tag: 'груз · салют', n: 1, lug: true, pay: 140, xp: 100, look: { ...SANCHO, bagCol: 0xe35d4f },
    lines: { hello: ['В ящике — салют. Тряхнёшь — бабахнет раньше времени!'], mid: ['Тридцать лет возил порох — ни разу не бабахнуло. Не подведи!'], crash: ['Тысяча медуз! Это же салют!'],
      good: ['Целёхонек! Вечером посмотришь, как он полетит.'], bad: ['Половина ракет помята… Салют будет поскромнее.'] } },
  { id: 'festival', title: 'Фестиваль огней', who: 'Рита Соль', lvl: 14, from: 'casino', to: 'square', kind: 'vip', tag: 'финал · VIP', n: 1, pay: 300, xp: 150, female: true, look: RITA,
    lines: { hello: ['На площадь! Сегодня я пою для всего города.'], mid: ['Там все твои пассажиры: Роза, Марко, Санчо… даже Хорхе с Бьянкой!'], crash: ['Голос! Мне сейчас петь!'],
      good: ['Поднимайся на сцену — сегодня твой праздник!'], bad: ['Ох… главное — доехали.'] } },
];

// Сценки: in — перед главой (когда заказ принят), out — развязка (после итога поездки). Координаты облачков — в процентах панели.
// img — кадр, нарисованный в GPT Image (этап 13, стиль «комикс 80-х»): comics/<имя>.webp; подписи и реплики ложатся поверх отдельным слоем.
// Остальное (bg, people, cars) — прежний рисунок кодом: он виден, только если картинка не загрузилась. capB — подпись внизу кадра
const P = (o) => o;
export const COMICS = {
  start: { title: 'Сезон 2 · Фестиваль огней', panels: [
    P({ img: 'start-1', bg: 'street', t: 'dusk', cap: 'Пальма-Бэй готовится к Фестивалю огней.', fx: [{ t: 'sparks' }], cars: [{ x: 250, col: TAXI }], say: [] }),
    P({ img: 'start-2', bg: 'street', t: 'day', capB: true, cap: 'А у такси — свои хлопоты: город теперь знает тебя в лицо.', people: [{ look: ROSA, x: 110, s: 0.9, mood: 'smile' }, { look: MARCO, x: 290, s: 0.9, mood: 'grin', flip: true, seed: 2 }],
      say: [{ text: 'Сынок, это ты!', x: 6, y: 3, tail: 'r' }, { text: 'Шеф, подвезёшь?', x: 52, y: 3, tail: 'l' }] }),
  ] },
  jorge: {
    in: { title: 'Глава 1 · Конкурент на обочине', panels: [
      P({ img: 'jorge-in-1', bg: 'street', t: 'day', cars: [{ x: 210, col: 0x62f0b4, smoke: true }], fx: [{ t: 'boom', x: 320, y: 70, r: 42, text: 'ПФФ!' }], cap: 'Мятное такси встало посреди улицы.' }),
      P({ img: 'jorge-in-2', bg: 'street', t: 'day', people: [{ look: JORGE, x: 200, s: 1.05, mood: 'shock', seed: 1 }], say: [{ text: 'Мотор! Только не сейчас!', x: 50, y: 9, tail: 'l' }] }),
      P({ img: 'jorge-in-3', bg: 'street', t: 'day', people: [{ look: JORGE, x: 120, s: 0.95, mood: 'grin', seed: 1 }], cars: [{ x: 300, col: TAXI, s: 0.75 }], say: [{ text: 'Эй, жёлтое такси! Подбросишь конкурента?', x: 34, y: 10, tail: 'l' }] }),
    ] },
    out: { title: 'Развязка', panels: [P({ img: 'jorge-out', bg: 'night', people: [{ look: JORGE, x: 140, s: 0.95, mood: 'smile', seed: 1 }, { look: BIANCA, x: 290, s: 0.9, mood: 'shock', flip: true, seed: 3 }],
      say: [{ text: 'Меня вёз тот самый жёлтый!', x: 4, y: 4, tail: 'l' }, { text: 'Да ну?!', x: 68, y: 15, tail: 'r' }] })] },
  },
  letter: {
    in: { title: 'Глава 2 · Письмо Дона Мигеля', panels: [
      P({ img: 'letter-in-1', bg: 'street', t: 'day', people: [{ look: ROSA, x: 200, s: 1.05, mood: 'shock' }], say: [{ text: 'Да это же почерк Мигеля!', x: 42, y: 4, tail: 'l' }] }),
      P({ img: 'letter-in-2', bg: 'sea', t: 'day', cap: '«Нельсон, если ты это читаешь — я проиграл наш спор. Город знает лучше тот, кто его возит…»' }),
      P({ img: 'letter-in-3', bg: 'street', t: 'day', people: [{ look: ROSA, x: 150, s: 0.95, mood: 'smile' }], cars: [{ x: 320, col: TAXI, s: 0.7 }], say: [{ text: 'Сынок, к маяку! Только бережно.', x: 30, y: 3, tail: 'l' }] }),
    ] },
    out: { title: 'Развязка', panels: [P({ img: 'letter-out', bg: 'sea', t: 'dusk', people: [{ look: NELSON, x: 140, s: 0.95, mood: 'sad' }, { look: ROSA, x: 290, s: 0.9, mood: 'smile', flip: true }],
      say: [{ text: 'Старый упрямец… Проиграл-таки.', x: 2, y: 7, tail: 'l' }] })] },
  },
  guitar: {
    in: { title: 'Глава 3 · Пропавшая гитара', panels: [
      P({ img: 'guitar-in-1', bg: 'street', t: 'day', people: [{ look: MARCO, x: 200, s: 1.05, mood: 'shock', seed: 2 }], fx: [{ t: 'boom', x: 150, y: 42, r: 33, text: 'АХ!' }], say: [{ text: 'Гитара! Она в лиловом такси!', x: 49, y: 11, tail: 'l' }] }),
      P({ img: 'guitar-in-2', bg: 'night', cars: [{ x: 200, col: 0xc29bff }], cap: 'Бьянка уже едет к «Рио» — а концерт через десять минут.' }),
      P({ img: 'guitar-in-3', bg: 'street', t: 'dusk', people: [{ look: MARCO, x: 130, s: 0.95, mood: 'grin', seed: 2 }], cars: [{ x: 310, col: TAXI, s: 0.7 }], say: [{ text: 'Шеф, жми! Без гитары я никто!', x: 36, y: 4, tail: 'l' }] }),
    ] },
    out: { title: 'Развязка', panels: [P({ img: 'guitar-out', bg: 'stage', people: [{ look: MARCO, x: 200, s: 1, mood: 'grin', seed: 2 }], fx: [{ t: 'notes', x: 270, y: 110 }], say: [{ text: 'Эта песня — для жёлтого такси!', x: 3, y: 3, tail: 'r' }] })] },
  },
  mayor: {
    in: { title: 'Глава 4 · Мэр в пробке', panels: [
      P({ img: 'mayor-in-1', bg: 'street', t: 'day', cap: 'Мэрия. До открытия фестиваля — полчаса.', people: [{ look: MAYOR, x: 200, s: 1.05, mood: 'calm', seed: 1 }], say: [{ text: 'Где мой лимузин?!', x: 44, y: 24, tail: 'l' }] }),
      P({ img: 'mayor-in-2', bg: 'street', t: 'day', cars: [{ x: 210, col: 0x2a2230, smoke: true }], cap: 'Лимузин в пробке. Но жёлтое такси — рядом.' }),
      P({ img: 'mayor-in-3', bg: 'street', t: 'day', people: [{ look: MAYOR, x: 140, s: 0.95, mood: 'smile', seed: 1 }], cars: [{ x: 310, col: TAXI, s: 0.7 }], say: [{ text: 'В «Хумо». И помните: у меня речь.', x: 38, y: 3, tail: 'l' }] }),
    ] },
    out: { title: 'Развязка', panels: [P({ img: 'mayor-out', bg: 'stage', people: [{ look: MAYOR, x: 200, s: 1, mood: 'grin', seed: 1 }], fx: [{ t: 'sparks' }], say: [{ text: 'Объявляю Фестиваль огней открытым!', x: 4, y: 5, tail: 'r' }] })] },
  },
  fireworks: {
    in: { title: 'Глава 5 · Ящик с салютом', panels: [
      P({ img: 'fireworks-in-1', bg: 'port', people: [{ look: SANCHO, x: 200, s: 1.05, mood: 'grin', seed: 2 }], say: [{ text: 'Салют для фестиваля! Довезёшь, юнга?', x: 34, y: 4, tail: 'l' }] }),
      P({ img: 'fireworks-in-2', bg: 'port', fx: [{ t: 'boom', x: 336, y: 122, r: 56, text: 'БАБАХ?!' }], cap: 'Один сильный удар — и салют начнётся прямо в багажнике.' }),
    ] },
    out: { title: 'Развязка', panels: [P({ img: 'fireworks-out', bg: 'night', fx: [{ t: 'sparks' }], people: [{ look: SANCHO, x: 200, s: 1, mood: 'grin', seed: 2 }], say: [{ text: 'Целёхонек! Вечером — смотри в небо!', x: 3, y: 3, tail: 'r' }] })] },
  },
  festival: {
    in: { title: 'Глава 6 · Фестиваль огней', panels: [
      P({ img: 'festival-in-1', bg: 'night', people: [{ look: RITA, x: 200, s: 1.05, mood: 'smile', seed: 3 }], say: [{ text: 'Сегодня я пою для всего города. Отвезёшь?', x: 30, y: 3, tail: 'l' }] }),
      P({ img: 'festival-in-2', bg: 'stage', cap: 'На площади — все твои пассажиры: Роза, Марко, Санчо, Доктор Ли… даже Хорхе с Бьянкой.', people: [{ look: ROSA, x: 90, s: 0.7 }, { look: MARCO, x: 200, s: 0.7, mood: 'grin', seed: 2 }, { look: JORGE, x: 310, s: 0.7, mood: 'smile', flip: true, seed: 1 }] }),
    ] },
    out: { title: 'Финал сезона', panels: [
      P({ img: 'festival-out-1', bg: 'stage', people: [{ look: RITA, x: 120, s: 0.95, mood: 'grin', seed: 3 }, { look: MAYOR, x: 290, s: 0.95, mood: 'smile', flip: true, seed: 1 }], fx: [{ t: 'notes', x: 40, y: 120 }],
        say: [{ text: 'Лучший таксист Пальма-Бэй — наш водитель!', x: 46, y: 4, tail: 'r' }] }),
      P({ img: 'festival-out-2', bg: 'night', fx: [{ t: 'sparks' }, { t: 'hearts', x: 200, y: 150 }], cars: [{ x: 200, col: TAXI }], cap: 'Сезон 2 пройден. Город — твой. Фестиваль огней — тоже.' }),
    ] },
  },
};
