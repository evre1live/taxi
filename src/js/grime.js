// Грязь и мойка (этап 11.11): такси пачкается в пути — быстрее в дождь (брызги с мокрой дороги) и на газоне, песке и грунте.
// Грязная машина видна (налёт снизу кузова, на колёсах и порогах — шейдер краски, uDirt) и стоит денег: пассажиры дают меньше
// чаевых и говорят об этом. Помыть — в детейлинге (тот же вход, что ремонт и покраска), цена растёт с грязью.

// perM — грязи за метр пути (полностью грязная — за 28 км по сухому); wet — во сколько раз быстрее на мокрой дороге;
// off — на газоне, песке, грунте; tipFrom — с какой грязи режутся чаевые; tipMax — сколько срезается у совсем грязной;
// warn — с какой грязи напоминать о мойке; price — цена мойки: base + per × грязь
export const GRIME = { perM: 1 / 28000, wet: 3.2, off: 9, tipFrom: 0.35, tipMax: 0.5, warn: 0.6, price: { base: 4, per: 10 }, y: [0.18, 1.05] };

// сколько срезать чаевых у машины с грязью d (доля 0…tipMax)
export function tipCut(d) { return d <= GRIME.tipFrom ? 0 : Math.min(1, (d - GRIME.tipFrom) / (1 - GRIME.tipFrom)) * GRIME.tipMax; }
// цена мойки
export function washPrice(d) { return d < 0.02 ? 0 : Math.round(GRIME.price.base + GRIME.price.per * d); }
// слова пассажира о грязной машине (одна реплика за поездку)
export const DIRTY_LINES = ['Ну и грязища у вас…', 'Вы машину когда мыли последний раз?', 'Сиденье хоть чистое?', 'Грязно у вас, шеф.', 'Брр, ну и пылища.'];

export class Grime {
  // S — сохранение (S.dirt — грязь каждой машины по её названию)
  constructor(S) { this.S = S; if (!S.dirt || typeof S.dirt !== 'object') S.dirt = {}; this.events = []; this.warned = false; this.off = false; }
  get(id) { return Math.max(0, Math.min(1, this.S.dirt[id] || 0)); }
  set(id, v) { this.S.dirt[id] = Math.max(0, Math.min(1, v)); }
  // dist — проехано за шаг, м; wet — мокрота дороги 0…1; ground — колёса не на асфальте (газон, песок, грунт)
  update(id, dist, wet, ground) {
    if (this.off || dist <= 0) return this.get(id);
    const k = ground ? GRIME.off : 1 + (GRIME.wet - 1) * Math.min(1, wet);
    const was = this.get(id), now = Math.min(1, was + dist * GRIME.perM * k);
    this.set(id, now);
    if (now >= GRIME.warn && !this.warned) { this.warned = true; this.events.push({ t: 'dirty', d: now }); }
    return now;
  }
  // помыли: грязь — 0; вернуть цену (0 — мыть нечего)
  wash(id) { const p = washPrice(this.get(id)); if (!p) return 0; this.set(id, 0); this.warned = false; this.events.push({ t: 'wash', price: p }); return p; }
}
