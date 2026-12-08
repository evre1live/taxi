// Фоторежим (этап 11.11): игра на паузе, камера свободно облетает машину (тянуть — повернуть, колесо или два пальца — ближе
// и дальше), фильтры и время суток, кнопка «Снять» — кадр без интерфейса сохраняется картинкой.

// фильтры — номера для обработки кадра (post.js, uFilter); время — доля суток (как atmos.js) или null — как есть
export const PHOTO = {
  filters: [['Обычный', 0], ['Тёплый', 1], ['Холодный', 2], ['Ч/б', 3], ['Ретро', 4], ['Нуар', 5]],
  times: [['Сейчас', null], ['День', 70], ['Закат', 190], ['Ночь', 300], ['Рассвет', 412]],
  dist: [3.2, 22], pitch: [-0.05, 1.25], fov: 50,
};

export class Photo {
  constructor() { this.on = false; this.yaw = 0; this.pitch = 0.32; this.dist = 8; this.filter = 0; this.time = 0; this.saved = null; this.shots = 0; }
  // войти: камера — сзади-сбоку машины; time0 — время игры (вернётся при выходе)
  start(car, time0) { this.on = true; this.yaw = car.a + Math.PI + 0.6; this.pitch = 0.32; this.dist = 8; this.time0 = time0; this.time = 0; this.filter = 0; return this; }
  stop() { this.on = false; return this.time0; }
  // тянуть: dx, dy — в долях экрана
  drag(dx, dy) { this.yaw -= dx * 3.2; this.pitch = Math.max(PHOTO.pitch[0], Math.min(PHOTO.pitch[1], this.pitch + dy * 2.2)); }
  zoom(k) { this.dist = Math.max(PHOTO.dist[0], Math.min(PHOTO.dist[1], this.dist * k)); }
  nextFilter() { this.filter = (this.filter + 1) % PHOTO.filters.length; return PHOTO.filters[this.filter]; }
  nextTime() { this.time = (this.time + 1) % PHOTO.times.length; return PHOTO.times[this.time]; }
  get fov() { return PHOTO.fov; }
  // камера: на сфере вокруг машины (чуть выше её середины); ниже земли не опускается
  eye(car, out, target) {
    const y0 = (car.el || 0) + (car.air || 0) + 0.7, c = Math.cos(this.pitch);
    target.set(car.x, y0, car.z);
    out.set(car.x + Math.sin(this.yaw) * c * this.dist, Math.max((car.el || 0) + 0.35, y0 + Math.sin(this.pitch) * this.dist), car.z + Math.cos(this.yaw) * c * this.dist);
  }
}
