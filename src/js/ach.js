// Достижения (этап 12.2): список целей с прогрессом; открытое хранится в S.ach (id → время). Проверка — раз в секунду и после событий.
// c — счётчики игры (main.js собирает из сохранения): поездки, ночные, с улицы, гонки, трамплины, фламинго, трюки, смена и т. д.
import { S, save } from './save.js';
import { RAMP_N } from './ramps.js';

export const ACH = [
  { id: 'trip1', name: 'Первый пассажир', desc: 'Довезите первого пассажира', need: 1, of: c => c.trips },
  { id: 'trip50', name: 'Полсотни', desc: '50 поездок', need: 50, of: c => c.trips },
  { id: 'trip200', name: 'Ветеран такси', desc: '200 поездок', need: 200, of: c => c.trips },
  { id: 'night25', name: 'Ночной таксист', desc: '25 поездок ночью', need: 25, of: c => c.night },
  { id: 'street10', name: 'Поймал на улице', desc: '10 пассажиров с тротуара', need: 10, of: c => c.street },
  { id: 'rush8', name: 'Безумная смена', desc: '8 пассажиров за смену на время', need: 8, of: c => c.rushBest },
  { id: 'rush15', name: 'Мастер смены', desc: '15 пассажиров за смену на время', need: 15, of: c => c.rushBest },
  { id: 'race1', name: 'Ночной гонщик', desc: 'Выиграйте ночную гонку', need: 1, of: c => c.raceWins },
  { id: 'raceBoth', name: 'Король ночи', desc: 'Обгоните и Бьянку, и Хорхе', need: 2, of: c => c.raceBeat },
  { id: 'ramps', name: 'Каскадёр', desc: `Прыгните со всех ${RAMP_N} трамплинов`, need: RAMP_N, of: c => c.ramps },
  { id: 'jump30', name: 'Полёт', desc: 'Прыжок дальше 30 м', need: 30, of: c => c.jumpBest, unit: 'м' },
  { id: 'drift4', name: 'Боком', desc: 'Дрифт 4 секунды', need: 4, of: c => c.driftBest, unit: 'с' },
  { id: 'chain3', name: 'Цепочка', desc: 'Трюки подряд с множителем ×3', need: 3, of: c => c.chainBest, unit: '×' },
  { id: 'flam10', name: 'Охотник за фламинго', desc: 'Найдите 10 розовых фламинго', need: 10, of: c => c.flam },
  { id: 'flamAll', name: 'Вся стая', desc: 'Найдите всех 30 фламинго', need: 30, of: c => c.flam },
  { id: 'heart5', name: 'Личный водитель', desc: '5 сердечек у постоянного клиента', need: 5, of: c => c.hearts },
  { id: 'fleet3', name: 'Своя фирма', desc: 'Три машины в автопарке', need: 3, of: c => c.fleet },
  { id: 'wash', name: 'Чистюля', desc: 'Помойте такси', need: 1, of: c => c.washes },
  { id: 'photo10', name: 'Фотограф', desc: '10 снимков в фоторежиме', need: 10, of: c => c.photos },
  { id: 'km100', name: 'Сто километров', desc: 'Проехать 100 км', need: 100, of: c => c.km, unit: 'км' },
  { id: 'season2', name: 'Фестиваль огней', desc: 'Пройдите второй сезон сюжета', need: 6, of: c => c.s2 },
];

export class Achievements {
  constructor() { this.events = []; this.off = false; }
  get got() { return S.ach || (S.ach = {}); }
  has(id) { return !!this.got[id]; }
  count() { return ACH.filter(a => this.has(a.id)).length; }
  // c — счётчики; новые открытые — в events ({ t: 'ach', a })
  check(c) {
    if (this.off) return 0;
    let n = 0;
    for (const a of ACH) {
      if (this.has(a.id)) continue;
      const v = +a.of(c) || 0;
      if (v >= a.need) { this.got[a.id] = Date.now(); this.events.push({ t: 'ach', a }); n++; }
    }
    if (n) save();
    return n;
  }
  // для экрана: [{ a, have, done }]
  list(c) { return ACH.map(a => ({ a, have: Math.min(a.need, Math.floor((+a.of(c) || 0) * 10) / 10), done: this.has(a.id) })); }
}
