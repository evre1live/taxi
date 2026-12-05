// Сквозная проверка игры: npm test
// Меню → игра → клавиатура и сенсорный стик → заказ автопилотом → магазин → улучшение → сохранение.
import { launch, open, frames } from './lib.mjs';
const res = []; let fail = 0;
const ok = (name, cond, info = '') => { res.push(`${cond ? '  ок ' : 'СБОЙ '} ${name}${info ? ' — ' + info : ''}`); if (!cond) fail++; };
const b = await launch();
const ctx = await b.newContext({ viewport: { width: 960, height: 540 }, hasTouch: false });
const mk = async () => { const p = await ctx.newPage(); p.logs = []; p.on('console', m => { if (m.type() === 'error') p.logs.push(m.text()); }); p.on('pageerror', e => p.logs.push('pageerror: ' + e.message)); await p.goto('file://' + new URL('../public/index.html', import.meta.url).pathname); await p.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 180000 }); return p; };
let page = await mk();
const ev = (js) => page.evaluate(`(() => { const d = window.__dbg; ${js} })()`);

// 1. меню и справка
ok('меню открылось', await ev(`return d.G.state === 'menu' && document.querySelector('#s-menu').classList.contains('on')`));
await page.click('#m-play'); await frames(page, 2);
ok('первый запуск показывает справку', await ev(`return d.G.state`) === 'help');
await page.click('[data-a="helpok"]'); await frames(page, 2);
ok('после справки идёт игра', await ev(`return d.G.state`) === 'play');
await ev(`d.engine.setQuality('low'); d.S.set.quality = 'low'; d.orders.next = 999;`);

// 2. клавиатура: газ и руль
const p0 = await ev(`d.car.place(4.8, 20, Math.PI); return [d.car.x, d.car.z]`);
await page.keyboard.down('KeyW'); await ev(`d.sim(1.5)`); const v1 = await ev(`return d.car.speed`); await page.keyboard.up('KeyW');
ok('W разгоняет машину', v1 > 5, v1.toFixed(1) + ' м/с');
await page.keyboard.down('KeyS'); await ev(`d.sim(1.2)`); const v2 = await ev(`return d.car.vf`); await page.keyboard.up('KeyS');
ok('S тормозит', v2 < 2, v2.toFixed(1) + ' м/с');
await ev(`d.car.place(0, 38, Math.PI)`); await page.keyboard.down('KeyW'); await page.keyboard.down('KeyD'); await ev(`d.sim(1.0)`); const a1 = await ev(`return d.car.a`); await page.keyboard.up('KeyW'); await page.keyboard.up('KeyD');
ok('D поворачивает вправо', a1 < Math.PI - 0.3, 'курс ' + a1.toFixed(2)); void p0;

// 3. заказ: карточка, кнопка «Принять», маршрут
await ev(`d.tp('laundry'); d.order('pier', 'rio');`); await frames(page, 2);
ok('карточка заказа видна', await ev(`return !document.querySelector('#offer').classList.contains('hide') && document.querySelector('#of-route').textContent`) === 'Пирс → Театр «Рио»');
await page.click('#of-btn'); await frames(page, 2);
ok('«Принять» берёт заказ', await ev(`return d.orders.state`) === 'toPickup');
ok('маршрут построен', await ev(`d.sim(0.5); return d.orders.route && d.orders.route.pts.length > 3 && d.orders.route.len > 50`));
// 4. автопилот довозит: подача → посадка → поездка → высадка → оплата
// (автопилот выключаем сразу после первой оплаты, иначе он успевает взять второй заказ)
const log = await ev(`d.G.auto = true; let l = []; for (let i = 0; i < 60 && d.S.stats.trips < 1; i++) l = l.concat(d.sim(5)); d.G.auto = false; d.orders.next = 999; return l.join(' | ')`);
ok('заказ выполнен автопилотом', await ev(`return d.S.stats.trips`) === 1, log.slice(0, 400));
const money = await ev(`return d.S.money`);
ok('деньги начислены', money > 84 && money < 140, '$' + money);
ok('карточка итога показана', await ev(`return /\\+\\$\\d+/.test(document.querySelector('#dn-total').textContent)`));

// 5. пауза и настройки
await ev(`d.sim(8)`); await page.keyboard.press('Escape'); await frames(page, 2);
ok('Esc ставит паузу', await ev(`return d.G.state`) === 'pause');
await page.click('#s-pause [data-a="settings"]'); await frames(page, 3);
ok('настройки открываются из паузы', await ev(`return d.G.state`) === 'settings');
const pv = await ev(`const r = d.ui.previewRect(); return r.w > 100 && r.h > 100 && !!d.engine.viewport`);
ok('окно предпросмотра живое', pv);
await page.click('[data-tab="sound"]'); await page.click('[data-tab="ctrl"]'); await page.click('[data-tab="game"]');
await page.click('[data-tg="mapRot"]'); ok('переключатель меняет настройку', await ev(`return d.S.set.mapRot`) === true);
await page.click('#s-set [data-a="apply"]'); await frames(page, 2);
ok('«Применить» возвращает в паузу', await ev(`return d.G.state`) === 'pause');
await page.click('#s-pause [data-a="resume"]'); await frames(page, 2);
ok('«Продолжить» возвращает в игру', await ev(`return d.G.state`) === 'play');

// 6. автосалон из города (E у остановки) и покупка
await ev(`d.orders.cancel && d.orders.state !== 'free' && d.orders.cancel(); d.orders.next = 999; d.tp('dealer'); d.sim(0.5);`); await frames(page, 2);
await page.keyboard.press('KeyE'); await frames(page, 3);
ok('E у автосалона открывает магазин', await ev(`return d.G.state`) === 'shop');
await page.click('[data-car="marina"]'); await frames(page, 2);
ok('дорогая машина заблокирована', await ev(`return document.querySelector('#sh-btn').classList.contains('lock')`));
await ev(`d.S.money = 700; d.ui.setMoney(700, false); d.ui.renderShop();`);
await page.click('#sh-btn'); await frames(page, 2);
ok('покупка Marina S', await ev(`return d.S.owned.includes('marina') && d.S.car === 'marina' && d.S.money === 100 && d.car.id === 'marina'`));
await page.click('#s-shop [data-a="back"]'); await frames(page, 2);
ok('из магазина возвращаемся в игру', await ev(`return d.G.state`) === 'play');

// 7. гараж и улучшение
await ev(`d.tp('garage'); d.sim(0.5);`); await frames(page, 2); await page.keyboard.press('KeyE'); await frames(page, 3);
ok('E у гаража открывает улучшения', await ev(`return d.G.state`) === 'garage');
const g0 = await ev(`return d.car.P.grip`);
await page.click('#g-btn'); await frames(page, 2);
ok('улучшение шин куплено', await ev(`return d.S.up.marina.tires === 1 && d.S.money === 40`) && await ev(`return d.car.P.grip`) > g0);
await page.click('[data-up="engine"]'); await page.click('#g-btn'); await frames(page, 2);
ok('на двигатель денег не хватает', await ev(`return d.S.up.marina.engine === 0 && d.S.money === 40`));
await page.click('#s-garage [data-a="back"]'); await frames(page, 2);

// 8. сохранение переживает перезагрузку
await page.waitForTimeout(400); const errs1 = page.logs.slice(); await page.close(); page = await mk();
ok('сохранение загружено', await ev(`return d.S.money === 40 && d.S.car === 'marina' && d.S.up.marina.tires === 1 && d.S.stats.trips === 1 && d.S.set.mapRot === true`));
ok('в меню «Продолжить»', await ev(`return document.querySelector('#m-play').textContent`) === 'Продолжить');
await page.click('#m-play'); await frames(page, 2);
ok('справка второй раз не показывается', await ev(`return d.G.state`) === 'play');
const errs2 = page.logs.slice(); await page.close();

// 9. телефон: сенсорный стик ведёт машину
const tctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
page = await tctx.newPage(); page.logs = []; page.on('pageerror', e => page.logs.push('pageerror: ' + e.message));
await page.goto('file://' + new URL('../public/index.html', import.meta.url).pathname); await page.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 180000 });
await page.tap('#m-play'); await frames(page, 2); await page.tap('[data-a="helpok"]'); await frames(page, 2);
ok('телефон: сенсорный интерфейс включён', await ev(`return document.querySelector('#ui').classList.contains('touch') && getComputedStyle(document.querySelector('#touch')).display !== 'none'`));
await ev(`d.engine.setQuality('low'); d.orders.next = 999; d.car.place(0, 38, 0);`);
const client = await tctx.newCDPSession(page);
await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 150, y: 280, id: 1 }] });
await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 230, y: 280, id: 1 }] });
await frames(page, 2);
const s1 = await ev(`d.sim(3.5); return { a: d.car.a, v: d.car.speed, on: d.input.stick.on }`);
await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
ok('стик: тянем вправо — машина едет вправо по экрану', s1.on && s1.v > 4 && Math.abs(s1.a - 2.146) < 0.3, `курс ${s1.a.toFixed(2)} (цель 2,15), ${s1.v.toFixed(1)} м/с`);
await frames(page, 2);
ok('стик отпущен', await ev(`return d.input.stick.on`) === false);
await ev(`d.order('pier', 'rio')`); await frames(page, 2); await page.tap('#of-btn'); await frames(page, 2);
ok('телефон: заказ принимается касанием', await ev(`return d.orders.state`) === 'toPickup');
await page.tap('#btn-pause'); await frames(page, 2);
ok('телефон: кнопка паузы', await ev(`return d.G.state`) === 'pause');
await page.tap('#s-pause [data-a="resume"]'); await frames(page, 2);
await ev(`d.orders.cancel(); d.orders.next = 999; d.tp('dealer'); d.sim(0.4);`); await frames(page, 3);
ok('телефон: у автосалона появляется кнопка «Войти»', await ev(`const h = document.querySelector('#hint'); return !h.classList.contains('hide') && getComputedStyle(h).display !== 'none' && /Автосалон/.test(h.textContent)`));
await page.tap('#hint'); await frames(page, 3);
ok('телефон: «Войти» открывает магазин', await ev(`return d.G.state`) === 'shop');
const errs3 = page.logs.slice();
await b.close();
const errs = [...errs1, ...errs2, ...errs3].filter(l => !l.includes('GPU stall'));
ok('в консоли нет ошибок', errs.length === 0, errs.slice(0, 3).join(' ; '));
console.log(res.join('\n')); console.log(fail ? `\nСбоев: ${fail}` : `\nВсе ${res.length} проверок пройдены`);
process.exit(fail ? 1 : 0);
