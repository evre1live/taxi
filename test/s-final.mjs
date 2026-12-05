// Итоговые снимки для заказчика (1672×941)
const click = sel => `document.querySelector('${sel}').click();`;
export default { w: 1672, h: 941, steps: [
  ['01-menu', `d.G.forceNight = 0;`, 5],
  ['02-free', `d.S.set.seenHelp = true; d.H.play(); d.orders.next = 999; d.sim(1.5);`, 5],
  ['03-offer', `d.order('pier', 'rio');`, 4],
  ['_a', `d.orders.accept(); d.tp('pier', 13); d.G.auto = true; d.sim(1.2); d.G.auto = false;`, 3],
  ['04-pickup', ``, 3],
  ['05-boarding', `d.tp('pier'); d.sim(0.95); return d.orders.state;`, 3],
  ['_b', `d.sim(9); d.car.place(176, 42.8, Math.PI / 2); d.G.cam.x = 176; d.G.cam.z = 42.8; d.G.auto = true; d.sim(1.6); d.G.auto = false; return d.orders.state;`, 3],
  ['06-bridge', ``, 4],
  ['07-pause', `d.H.pause();`, 4],
  ['08-settings', `d.H.settings();`, 5],
  ['_c', `d.H.back(); d.H.resume(); d.G.forceNight = 0.9; d.tp('rio', 18); d.G.auto = true; d.sim(2.6); return d.orders.state + ' ' + d.car.speed.toFixed(1);`, 4],
  ['09-arrive-rio', ``, 3],
  ['10-alight', `d.sim(1.9); return d.orders.state;`, 3],
  ['11-done', `d.sim(2.0); d.G.auto = false; return d.orders.state + ' ' + d.S.money;`, 4],
  ['12-shop', `d.H.pause(); d.H.menu(); d.H.shop(); ` + click('[data-car="marina"]'), 6],
  ['13-garage', `d.H.back(); d.H.garage();`, 6],
] };
