const click = sel => `document.querySelector('${sel}').click();`;
export default { w: 390, h: 844, touch: true, dpr: 2, steps: [
  ['menu', `d.G.forceNight = 0;`, 4],
  ['help', `d.H.play();`, 3],
  ['free', `d.H.helpok(); d.orders.next = 999; d.tp('laundry'); d.sim(1.5);`, 4],
  ['offer', `d.order('pier', 'rio');`, 3],
  ['ride', `d.orders.accept(); d.ride('pier', 'rio'); d.car.place(178, 42.8, Math.PI / 2); d.G.cam.x = 178; d.G.cam.z = 42.8; d.G.auto = true; d.sim(1.5); d.G.auto = false;`, 3],
  ['pause', `d.H.pause();`, 3],
  ['set', `d.H.settings();`, 4],
  ['set-ctrl', click('[data-tab="ctrl"]'), 3],
  ['shop', `d.H.back(); d.H.menu(); d.H.shop(); ` + click('[data-car="marina"]'), 4],
  ['garage', `d.H.back(); d.H.garage();`, 4],
] };
