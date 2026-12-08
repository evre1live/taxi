// Правила города: штрафы, топливо, ремонт. Только числа и счёт — без сцены и интерфейса, чтобы проверять отдельно.

// топливо: цена за литр, с какой доли бака предупреждать, буксир (цена и сколько нальют), скорость заправки (л/с)
export const FUEL = { price: 0.4, low: 0.2, tow: 20, towShare: 0.18, rate: 13 };
// расход: бака хватает на range метров ровной езды, при полном газе уходит на 40 % больше
export const fuelUse = (meters, thr, tank, range) => meters * (1 + 0.4 * Math.max(0, thr) * Math.max(0, thr)) * tank / range;
// k — скидка уровня водителя (career.js): 0,9 — бензин на 10 % дешевле
export const fuelCost = (liters, k = 1) => Math.max(1, Math.round(liters * FUEL.price * k));
// сколько литров зальют: до полного бака, но не больше, чем хватает денег
// Зарядка: цена киловатт-часа, скорость (кВт·ч в секунду). Километр на батарее выходит дешевле, чем на бензине, но заряжаться дольше
export const CHARGE = { price: 0.22, rate: 3.4 };
export const chargeCost = (kwh, k = 1) => Math.max(1, Math.round(kwh * CHARGE.price * k));
// Покраска и диски в гараже: платишь за новый цвет, заводской вид возвращают бесплатно
export const LOOK = { paint: 40, rims: 30 };
export const lookCost = (p0, r0, p1, r1) => (p1 !== p0 && p1 !== 'stock' ? LOOK.paint : 0) + (r1 !== r0 && r1 !== 'stock' ? LOOK.rims : 0);
export const chargeFill = (have, cap, money, k = 1) => Math.max(0, Math.min(cap - have, Math.floor(money / (CHARGE.price * k))));
export const fuelFill = (have, tank, money, k = 1) => Math.max(0, Math.min(tank - have, Math.floor(money / (FUEL.price * k))));

// нарушения: сумма штрафа и как оно называется в квитанции
export const FINES = {
  red: { sum: 12, name: 'красный свет' },
  crash: { sum: 14, name: 'авария' },
  ped: { sum: 10, name: 'опасная езда у пешехода' },
  hide: { sum: 30, name: 'укрывательство беглеца' }, // заказ «Беглец» (этап 11.4)
  amb: { sum: 25, name: 'не уступил дорогу скорой' }, // камера скорой (этап 11.9)
};
export const RUN_K = 2;         // попытка скрыться удваивает штраф
export const FINE_MAX = 60;     // больше этого за один раз не возьмут, сколько бы ни набедокурил
export const fineSum = (list, k = 1) => Math.min(FINE_MAX, Math.round(list.reduce((s, v) => s + (FINES[v] ? FINES[v].sum : 0), 0) * k));
export const fineText = (list) => [...new Set(list)].map(v => FINES[v] ? FINES[v].name : v).join(', ');
// как штраф бьёт по рейтингу водителя
export const fineRating = (rating, ran) => Math.max(1, Math.round((rating - (ran ? 0.06 : 0.03)) * 100) / 100);

// ремонт: цена растёт с повреждением; битая машина едет медленнее, и чаевых на ней меньше
export const repairPrice = (damage, dents, k = 1) => (dents > 0 ? Math.round((8 + 44 * Math.min(1, damage)) * k) : 0);
export const DMG = { speed: 0.1, tips: 0.25 };
