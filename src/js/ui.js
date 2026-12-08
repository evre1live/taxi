// Интерфейс: HUD, карточки заказа, меню, пауза, настройки, магазин и гараж.
import { CARS, CAR_ORDER, PAINTS, RIMS } from './vehicles.js';
import { S, UPG, UPG_ORDER } from './save.js';
import { KINDS, fmtRating } from './talk.js';
import { REGS, heartsText } from './regulars.js';
import { stripHTML } from './comic.js';
import { taskProgress } from './career.js';

const sv = (vb, body, cls = '') => `<svg viewBox="${vb}" class="${cls}" aria-hidden="true">${body}</svg>`;
export const ICON = {
  taxi: sv('0 0 84 40', '<rect x="33" y="1" width="18" height="8" rx="2" fill="#f7b731"/><path d="M4 23c0-4 3-6 7-6l9-9c2-2 4-2 6-2h30c3 0 5 1 7 3l8 8c6 0 9 3 9 7v6c0 2-1 3-3 3H7c-2 0-3-1-3-3z" fill="#f7b731"/><path d="M25 10h14v8H19zM43 10h13l7 8H43z" fill="#441c2c"/><circle cx="21" cy="33" r="7" fill="#f7b731" stroke="#441c2c" stroke-width="3"/><circle cx="62" cy="33" r="7" fill="#f7b731" stroke="#441c2c" stroke-width="3"/>'),
  pin: sv('0 0 30 36', '<path d="M15 1C7 1 2 7 2 14c0 9 13 21 13 21s13-12 13-21C28 7 23 1 15 1z" fill="#f8e8d2"/><circle cx="15" cy="14" r="5" fill="#441c2c"/>'),
  check: sv('0 0 40 40', '<circle cx="20" cy="20" r="20" fill="#62eeae"/><path d="M10 20l7 7 13-14" fill="none" stroke="#441c2c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'),
  pause: sv('0 0 42 50', '<rect x="3" y="2" width="12" height="46" rx="4" fill="#62eeae"/><rect x="27" y="2" width="12" height="46" rx="4" fill="#62eeae"/>'),
  pauseS: sv('0 0 24 26', '<rect x="2" y="1" width="7" height="24" rx="2.5" fill="#f8e8d2"/><rect x="15" y="1" width="7" height="24" rx="2.5" fill="#f8e8d2"/>'),
  back: sv('0 0 46 40', '<path d="M20 4L4 20l16 16M5 20h38" fill="none" stroke="#f8e8d2" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'),
  wallet: sv('0 0 52 44', '<path d="M6 12l28-9c2-1 4 0 4 2v5" fill="none" stroke="#f8e8d2" stroke-width="4" stroke-linejoin="round"/><rect x="3" y="11" width="44" height="30" rx="6" fill="none" stroke="#f8e8d2" stroke-width="4"/><path d="M33 21h16v10H33a5 5 0 010-10z" fill="#3c1a2b" stroke="#f8e8d2" stroke-width="4"/><circle cx="37" cy="26" r="2.4" fill="#f8e8d2"/>'),
  seat: sv('0 0 72 62', '<path d="M40 6c5-2 10 1 10 6l-5 26c-1 4-3 6-7 6H18c-5 0-8 3-8 7s3 7 8 7h28c8 0 13-5 15-12l6-30c1-8-5-14-13-14-6 0-11 2-14 4z" fill="#f8e8d2"/>'),
  gauge: sv('0 0 72 62', '<path d="M8 50a30 30 0 1156 0" fill="none" stroke="#f8e8d2" stroke-width="6" stroke-linecap="round"/><path d="M36 46l14-20" stroke="#f8e8d2" stroke-width="6" stroke-linecap="round"/><circle cx="36" cy="46" r="6" fill="#f8e8d2"/><path d="M14 44l5-2M20 26l4 4M36 18v6M54 28l-4 3" stroke="#f8e8d2" stroke-width="4" stroke-linecap="round"/>'),
  lock: sv('0 0 46 52', '<path d="M12 22v-8a11 11 0 0122 0v8" fill="none" stroke="#d9c2c6" stroke-width="6"/><rect x="5" y="22" width="36" height="27" rx="6" fill="#d9c2c6"/><circle cx="23" cy="33" r="4" fill="#6c4454"/><rect x="21" y="34" width="4" height="9" rx="2" fill="#6c4454"/>'),
  ok: sv('0 0 46 40', '<path d="M5 21l12 12L41 6" fill="none" stroke="#3a1728" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'),
  cam: sv('0 0 58 52', '<rect x="3" y="14" width="36" height="28" rx="6" fill="#f8e8d2"/><path d="M41 24l14-8v24l-14-8z" fill="#f8e8d2"/><rect x="9" y="6" width="14" height="8" rx="3" fill="#f8e8d2"/><circle cx="21" cy="28" r="6" fill="#34142c"/>'),
  nav: sv('0 0 58 52', '<path d="M52 4L6 24l20 5 6 20z" fill="#f8e8d2"/>'),
  clock: sv('0 0 48 48', '<circle cx="24" cy="26" r="17" fill="none" stroke="currentColor" stroke-width="5"/><path d="M24 15v11l8 5M18 4h12" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>'),
  camera: sv('0 0 48 48', '<path d="M5 15h9l4-6h12l4 6h9v25H5z" fill="currentColor"/><circle cx="24" cy="27" r="8" fill="#441c2c"/>'),
  star: sv('0 0 48 48', '<path d="M24 3l6.5 13.5L45 18.5 34.5 29l2.5 15L24 37l-13 7 2.5-15L3 18.5l14.5-2z" fill="currentColor"/>'),
  book: sv('0 0 48 48', '<path d="M24 12C19 8 12 7 5 8v28c7-1 14 0 19 4 5-4 12-5 19-4V8c-7-1-14 0-19 4z" fill="currentColor"/><path d="M24 12v28" stroke="#441c2c" stroke-width="3"/>'),
  box: sv('0 0 48 48', '<path d="M6 16l18-9 18 9v18l-18 9-18-9z" fill="currentColor"/><path d="M6 16l18 9 18-9M24 25v18" fill="none" stroke="#441c2c" stroke-width="3.5"/>'),
  fuel: sv('0 0 48 52', '<path d="M6 48V10a6 6 0 016-6h14a6 6 0 016 6v38z" fill="currentColor"/><rect x="11" y="10" width="16" height="12" rx="2" fill="#441c2c"/><path d="M32 20h4a5 5 0 015 5v13a3.5 3.5 0 007 0V18l-7-8" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><rect x="3" y="46" width="32" height="5" rx="2" fill="currentColor"/>'),
  bolt: sv('0 0 48 52', '<path d="M28 2L8 30h13l-4 20 23-30H26z" fill="currentColor"/>'),
  cop: sv('0 0 48 52', '<path d="M24 3l19 7v14c0 13-8 21-19 26C13 45 5 37 5 24V10z" fill="currentColor"/><path d="M24 14l3.3 6.8 7.5 1-5.4 5.2 1.3 7.4L24 30.9l-6.7 3.5 1.3-7.4-5.4-5.2 7.5-1z" fill="#441c2c"/>'),
  paint: sv('0 0 64 64', '<rect x="5" y="6" width="44" height="19" rx="5" fill="currentColor"/><path d="M49 15h8v18H33v8" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><rect x="26" y="39" width="13" height="21" rx="4" fill="currentColor"/>', 'i'),
  repair: sv('0 0 64 64', '<path d="M41 6a15 15 0 00-14 20L6 47a6 6 0 008 9l21-21a15 15 0 0020-14l-9 9-9-3-3-9 9-9a15 15 0 00-3-3z" fill="currentColor"/><circle cx="12" cy="52" r="3" fill="var(--bgc,#3c1a2b)"/>', 'i'),
  wash: sv('0 0 64 64', '<path d="M32 4c6 10 14 17 14 27a14 14 0 0 1-28 0c0-10 8-17 14-27z" fill="currentColor"/><circle cx="12" cy="46" r="6" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="52" cy="50" r="8" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="26" cy="58" r="3.5" fill="currentColor"/><path d="M26 28a7 7 0 0 0 6 9" fill="none" stroke="var(--bgc,#3c1a2b)" stroke-width="3.5" stroke-linecap="round"/>', 'i'),
  dirt: sv('0 0 48 48', '<path d="M24 5c5 0 7 5 11 6s9 1 9 7-4 7-4 11 3 6 0 10-8 2-12 4-7 3-11 0-2-7-6-9-7-4-6-9 5-6 5-10 2-10 8-10c3 0 4 0 6 0z" fill="#a8794f"/><circle cx="18" cy="20" r="3" fill="#7a5234"/><circle cx="29" cy="29" r="4" fill="#7a5234"/><circle cx="33" cy="16" r="2.2" fill="#7a5234"/>'),
  play: sv('0 0 48 48', '<path d="M14 7l28 17-28 17z" fill="currentColor"/>'),
  moon: sv('0 0 48 48', '<path d="M31 4a21 21 0 1 0 13 30A17 17 0 0 1 31 4z" fill="#f8e8d2"/><circle cx="38" cy="12" r="2.2" fill="#f8e8d2"/><circle cx="43" cy="22" r="1.6" fill="#f8e8d2"/>'),
  flame: sv('0 0 48 48', '<path d="M25 2c2 9 12 13 12 25a13 13 0 0 1-26 0c0-6 3-9 5-13 1 4 3 6 5 6 1-6 1-12 4-18z" fill="#ffc24a"/><path d="M24 44a7 7 0 0 1-7-7c0-4 4-6 5-10 4 3 9 6 9 10a7 7 0 0 1-7 7z" fill="#ff7d4a"/>'),
  gig: sv('0 0 46 46', '<circle cx="23" cy="23" r="21" fill="#441c2c" stroke="#ff8fd0" stroke-width="3"/><path d="M19 31V14l14-3v16" fill="none" stroke="#ff8fd0" stroke-width="3.4" stroke-linejoin="round"/><ellipse cx="15.5" cy="31.5" rx="4.8" ry="3.8" fill="#ff8fd0"/><ellipse cx="29.5" cy="27.5" rx="4.8" ry="3.8" fill="#ff8fd0"/>'),
  hot: sv('0 0 46 46', '<circle cx="23" cy="23" r="21" fill="#441c2c" stroke="#ffc24a" stroke-width="3"/><path d="M24 7c1.6 7 9 10 9 19a10 10 0 0 1-20 0c0-4.6 2.3-7 3.8-10 .8 3 2.3 4.6 3.8 4.6C21.4 16 21.4 11.6 24 7z" fill="#ffc24a"/>'),
  rain: sv('0 0 58 52', '<path d="M16 30a10 10 0 0 1 2-20 13 13 0 0 1 25 3 9 9 0 0 1 1 17z" fill="#f8e8d2"/><path d="M19 36l-3 9M30 36l-3 9M41 36l-3 9" stroke="#f8e8d2" stroke-width="4" stroke-linecap="round"/>'),
  map: sv('0 0 58 52', '<path d="M4 14l14-6 16 6 0 32-16-6-14 6zM18 8v32M34 46l16-6V26" fill="none" stroke="#f8e8d2" stroke-width="4" stroke-linejoin="round"/><path d="M44 2c-5 0-8 4-8 8 0 6 8 13 8 13s8-7 8-13c0-4-3-8-8-8z" fill="#f8e8d2"/><circle cx="44" cy="10" r="3" fill="#34142c"/>'),
  hand: sv('0 0 48 48', '<circle cx="24" cy="24" r="22" fill="#62eeae"/><path d="M17 33V19a2.4 2.4 0 014.8 0v8-12a2.4 2.4 0 014.8 0v12-10a2.4 2.4 0 014.8 0v12-6a2.4 2.4 0 014.8 0v9c0 6-4 10-10 10h-1c-4 0-6-2-8-5l-4-6a2.3 2.3 0 013.6-2.8z" fill="#3a1728"/>'),
  cup: sv('0 0 48 48', '<path d="M12 6h24v8a12 12 0 01-24 0zM12 9H5c0 7 3 11 8 12M36 9h7c0 7-3 11-8 12" fill="none" stroke="currentColor" stroke-width="4"/><path d="M12 6h24v8a12 12 0 01-24 0z" fill="currentColor"/><path d="M20 28h8v7h-8zM14 40h20v4H14z" fill="currentColor"/>'),
  stopw: sv('0 0 48 48', '<circle cx="24" cy="27" r="16" fill="none" stroke="currentColor" stroke-width="5"/><path d="M24 27V17M19 4h10M24 4v6" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>'),
  phone: sv('0 0 58 52', '<rect x="17" y="2" width="24" height="48" rx="5" fill="#f8e8d2"/><rect x="21" y="8" width="16" height="32" rx="2" fill="#3a1728"/><circle cx="29" cy="45" r="2.4" fill="#3a1728"/>'),
  gfx: sv('0 0 58 52', '<path d="M22 6l5 13 13 5-13 5-5 13-5-13-13-5 13-5zM44 28l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#f8e8d2"/>'),
  note: sv('0 0 58 52', '<path d="M20 40V10l28-6v30" fill="none" stroke="#f8e8d2" stroke-width="5" stroke-linejoin="round"/><ellipse cx="13" cy="41" rx="9" ry="7" fill="#f8e8d2"/><ellipse cx="41" cy="35" rx="9" ry="7" fill="#f8e8d2"/>'),
  gift: sv('0 0 48 48', '<path d="M6 19h36v8H6zM9 27h30v16H9z" fill="currentColor"/><path d="M24 19v24" stroke="#441c2c" stroke-width="4"/><path d="M24 18c-3-8-12-9-12-3 0 4 7 4 12 3zm0 0c3-8 12-9 12-3 0 4-7 4-12 3z" fill="none" stroke="currentColor" stroke-width="3.5"/>'),
  bus: sv('0 0 48 48', '<path d="M10 8a5 5 0 0 1 5-5h18a5 5 0 0 1 5 5v28a3 3 0 0 1-3 3v4a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-4H20v4a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-4a3 3 0 0 1-3-3zm4 3v12h20V11zm1 18a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm18 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" fill="currentColor" fill-rule="evenodd"/>'),
  flag: sv('0 0 48 48', '<path d="M10 45V5h4v3h24l-6 9 6 9H14v19z" fill="currentColor"/>'),
  riv_bianca: sv('0 0 46 46', '<circle cx="23" cy="23" r="21" fill="#441c2c" stroke="#c29bff" stroke-width="3"/><path d="M15 35V11h3v2h14l-4 6 4 6H18v10z" fill="#c29bff"/>'),
  riv_jorge: sv('0 0 46 46', '<circle cx="23" cy="23" r="21" fill="#441c2c" stroke="#62f0b4" stroke-width="3"/><path d="M15 35V11h3v2h14l-4 6 4 6H18v10z" fill="#62f0b4"/>'),
  heart: sv('0 0 48 48', '<path d="M24 43S5 31 5 17.5C5 10.6 10.4 6 16.3 6c3.6 0 6.2 1.9 7.7 4.4C25.5 7.9 28.1 6 31.7 6 37.6 6 43 10.6 43 17.5 43 31 24 43 24 43z" fill="currentColor"/>'),
  plane: sv('0 0 48 48', '<path d="M45 22c0-2-2-3.5-4.5-3.5H30L19.5 4h-5l5.5 14.5H10L6 13.5H2.5L5.5 24 2.5 34.5H6l4-5h10L14.5 44h5L30 29.5h10.5c2.5 0 4.5-1.5 4.5-3.5z" fill="currentColor"/>'),
  crate: sv('0 0 48 48', '<rect x="5" y="9" width="38" height="31" rx="3" fill="currentColor"/><path d="M5 19.5h38M5 29.5h38M11 19.5l26 10" fill="none" stroke="#441c2c" stroke-width="3.4"/>'),
  stops: sv('0 0 48 48', '<path d="M34 3c-6 0-10.5 4.5-10.5 10.5C23.5 21 34 31 34 31s10.5-10 10.5-17.5C44.5 7.5 40 3 34 3z" fill="currentColor"/><circle cx="34" cy="13.5" r="3.8" fill="#441c2c"/><circle cx="11" cy="37" r="7" fill="currentColor"/><path d="M16 31l3.5-4M22 24l3.5-4" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>'),
  aim: sv('0 0 48 48', '<circle cx="24" cy="24" r="14" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="24" cy="24" r="4.5" fill="currentColor"/><path d="M24 2v11M24 35v11M2 24h11M35 24h11" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>'),
  mask: sv('0 0 48 48', '<path d="M3 17c7-5 14-5 21 0 7-5 14-5 21 0-1 11-6 17-12.5 17-4.5 0-6.8-3.4-8.5-6.6-1.7 3.2-4 6.6-8.5 6.6C9 34 4 28 3 17z" fill="currentColor"/><ellipse cx="14.5" cy="23" rx="4.6" ry="3.2" fill="#441c2c"/><ellipse cx="33.5" cy="23" rx="4.6" ry="3.2" fill="#441c2c"/>'),
  target: sv('0 0 46 46', '<circle cx="23" cy="23" r="21" fill="#441c2c" stroke="#ff4f6a" stroke-width="3"/><circle cx="23" cy="23" r="10" fill="none" stroke="#ff4f6a" stroke-width="3.4"/><circle cx="23" cy="23" r="3.4" fill="#ff4f6a"/><path d="M23 6v8M23 32v8M6 23h8M32 23h8" stroke="#ff4f6a" stroke-width="3.4" stroke-linecap="round"/>'),
  arrowR: sv('0 0 46 46', '<path d="M23 3l17 34-17-9-17 9z" fill="#ff4f6a" stroke="#441c2c" stroke-width="3" stroke-linejoin="round"/>'),
  tree: sv('0 0 48 48', '<path d="M24 5l7 10h-4l8 11h-5l9 12H9l9-12h-5l8-11h-4z" fill="currentColor"/><path d="M21 38h6v6h-6z" fill="currentColor"/>'),
  nytree: sv('0 0 46 46', '<circle cx="23" cy="23" r="21" fill="#12402a" stroke="#ffcf40" stroke-width="3"/><path d="M23 9l6 8h-3.5l6.5 8h-4l7 9H11l7-9h-4l6.5-8H17z" fill="#62e08a"/><path d="M23 6l1.6 3.4 3.6.4-2.7 2.4.8 3.6L23 14l-3.3 1.8.8-3.6-2.7-2.4 3.6-.4z" fill="#ffcf40"/><circle cx="19" cy="27" r="1.8" fill="#ff5a6a"/><circle cx="27" cy="22" r="1.8" fill="#ffcf40"/><circle cx="26" cy="31" r="1.8" fill="#8fd0ff"/>'),
  vol: sv('0 0 58 52', '<path d="M5 19h10l14-12v38L15 33H5z" fill="#f8e8d2"/><path d="M37 16c5 5 5 15 0 20M44 9c9 9 9 25 0 34" fill="none" stroke="#f8e8d2" stroke-width="5" stroke-linecap="round"/>'),
  pad: sv('0 0 58 52', '<circle cx="29" cy="26" r="22" fill="none" stroke="#f8e8d2" stroke-width="5"/><circle cx="29" cy="26" r="6" fill="#f8e8d2"/><path d="M29 4v16M9 34l15-5M49 34l-15-5" stroke="#f8e8d2" stroke-width="5"/>'),
  person: sv('0 0 46 46', '<circle cx="23" cy="23" r="22" fill="#441c2c" stroke="#62eeae" stroke-width="2"/><circle cx="23" cy="16" r="7" fill="#62eeae"/><path d="M9 38c0-9 6-13 14-13s14 4 14 13z" fill="#62eeae"/>'),
  dest: sv('0 0 46 46', '<path d="M23 2C13 2 7 9 7 18c0 11 16 26 16 26s16-15 16-26C39 9 33 2 23 2z" fill="#ff5f8a" stroke="#441c2c" stroke-width="2"/><circle cx="23" cy="18" r="6.5" fill="#fff3dc"/>'),
  arrow: sv('0 0 46 46', '<path d="M23 3l17 34-17-9-17 9z" fill="#62eeae" stroke="#441c2c" stroke-width="3" stroke-linejoin="round"/>'),
  chev: sv('0 0 22 34', '<path d="M4 4l13 13L4 30" fill="none" stroke="#3a1728" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>', 'ch'),
  route: sv('0 0 84 88', '<path d="M64 6c-8 0-13 6-13 13 0 9 13 20 13 20s13-11 13-20c0-7-5-13-13-13z" fill="none" stroke="#62eeae" stroke-width="5"/><circle cx="64" cy="19" r="4" fill="#62eeae"/><circle cx="16" cy="72" r="9" fill="none" stroke="#62eeae" stroke-width="6"/><path d="M26 70c14-4 14-18 26-22 6-2 10-4 12-8" fill="none" stroke="#62eeae" stroke-width="5" stroke-linecap="round"/>'),
  horn: sv('0 0 46 46', '<path d="M6 17h9l14-10v32L15 29H6z" fill="currentColor"/><path d="M35 15c4 4 4 12 0 16" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>'),
  left: sv('0 0 46 46', '<path d="M30 6L12 23l18 17" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'),
  right: sv('0 0 46 46', '<path d="M16 6l18 17-18 17" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'),
  tires: sv('0 0 64 64', '<circle cx="32" cy="32" r="28" fill="currentColor"/><circle cx="32" cy="32" r="17" fill="var(--bgc,#3c1a2b)"/><circle cx="32" cy="32" r="11" fill="currentColor"/><g stroke="var(--bgc,#3c1a2b)" stroke-width="4"><path d="M32 4v10M32 50v10M4 32h10M50 32h10M12 12l7 7M45 45l7 7M52 12l-7 7M19 45l-7 7"/></g>', 'i'),
  brakes: sv('0 0 64 64', '<circle cx="32" cy="32" r="26" fill="none" stroke="currentColor" stroke-width="8"/><circle cx="32" cy="32" r="9" fill="currentColor"/><g fill="currentColor"><circle cx="32" cy="16" r="3.5"/><circle cx="48" cy="32" r="3.5"/><circle cx="32" cy="48" r="3.5"/><circle cx="16" cy="32" r="3.5"/></g><path d="M50 8a30 30 0 0110 24" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>', 'i'),
  engine: sv('0 0 64 64', '<path d="M14 22h8l4-6h14v6h8l6 8h6v18h-6l-4 6H22l-6-8H8V30h6z" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><path d="M24 12h20M4 30v18" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>', 'i'),
  susp: sv('0 0 64 64', '<g transform="rotate(35 32 32)"><rect x="27" y="2" width="10" height="12" rx="3" fill="currentColor"/><rect x="27" y="50" width="10" height="12" rx="3" fill="currentColor"/><path d="M20 16h24M20 24h24M20 32h24M20 40h24M20 48h24" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M44 16L20 24M44 24L20 32M44 32L20 40M44 40L20 48" stroke="currentColor" stroke-width="3"/></g>', 'i'),
};
const PIC = {
  wash: sv('0 0 230 230', '<ellipse cx="115" cy="206" rx="84" ry="12" fill="rgba(0,0,0,.3)"/><path d="M30 150c0-22 10-30 28-32l22-36c5-8 12-10 20-10h46c10 0 16 4 22 12l22 30c14 2 20 12 20 28v22c0 6-4 10-10 10H40c-6 0-10-4-10-10z" fill="#f7b731"/><path d="M92 86h30v30H74zM132 86h20l20 30h-40z" fill="#441c2c"/><circle cx="72" cy="182" r="16" fill="#441c2c"/><circle cx="158" cy="182" r="16" fill="#441c2c"/><g fill="#fff6ea" opacity=".92"><circle cx="60" cy="130" r="13"/><circle cx="82" cy="140" r="9"/><circle cx="150" cy="128" r="15"/><circle cx="176" cy="146" r="10"/><circle cx="112" cy="152" r="11"/><circle cx="196" cy="118" r="7"/></g><g fill="#7fe0f0"><path d="M58 26c5 9 10 13 10 20a10 10 0 0 1-20 0c0-7 5-11 10-20z"/><path d="M112 14c5 9 10 13 10 20a10 10 0 0 1-20 0c0-7 5-11 10-20z"/><path d="M168 30c5 9 10 13 10 20a10 10 0 0 1-20 0c0-7 5-11 10-20z"/></g>'),
  repair: sv('0 0 230 230', '<ellipse cx="115" cy="206" rx="84" ry="12" fill="rgba(0,0,0,.3)"/><path d="M30 150c0-22 10-30 28-32l22-36c5-8 12-10 20-10h46c10 0 16 4 22 12l22 30c14 2 20 12 20 28v22c0 6-4 10-10 10H40c-6 0-10-4-10-10z" fill="#f7b731"/><path d="M92 86h30v30H74zM132 86h20l20 30h-40z" fill="#441c2c"/><path d="M60 136l14 12-10 14 16 10" fill="none" stroke="#b8791a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="72" cy="176" r="20" fill="#2a2230"/><circle cx="72" cy="176" r="9" fill="#cfd6da"/><circle cx="164" cy="176" r="20" fill="#2a2230"/><circle cx="164" cy="176" r="9" fill="#cfd6da"/><g transform="translate(150 22) rotate(38)"><rect x="-7" y="18" width="14" height="60" rx="5" fill="#cfd6da"/><path d="M-16 0a16 16 0 0132 0v10l-9 8h-14l-9-8z" fill="#cfd6da"/><rect x="-6" y="-4" width="12" height="12" fill="#3c1a2b"/></g>'),
  tires: sv('0 0 230 230', '<ellipse cx="115" cy="205" rx="80" ry="12" fill="rgba(0,0,0,.3)"/><circle cx="115" cy="110" r="96" fill="#2a2230"/><circle cx="115" cy="110" r="96" fill="none" stroke="#4a3f50" stroke-width="10" stroke-dasharray="6 9"/><circle cx="115" cy="110" r="62" fill="#cfd6da"/><circle cx="115" cy="110" r="50" fill="#eef2f4"/><g fill="#8c949a"><circle cx="115" cy="76" r="9"/><circle cx="147" cy="99" r="9"/><circle cx="135" cy="137" r="9"/><circle cx="95" cy="137" r="9"/><circle cx="83" cy="99" r="9"/></g><circle cx="115" cy="110" r="14" fill="#6d7880"/>'),
  brakes: sv('0 0 230 230', '<ellipse cx="115" cy="205" rx="80" ry="12" fill="rgba(0,0,0,.3)"/><circle cx="115" cy="110" r="92" fill="#cfd6da"/><circle cx="115" cy="110" r="92" fill="none" stroke="#9aa3a8" stroke-width="5" stroke-dasharray="3 14"/><circle cx="115" cy="110" r="40" fill="#8c949a"/><circle cx="115" cy="110" r="16" fill="#3a2f3a"/><path d="M150 26a92 92 0 0152 70l-34 8a58 58 0 00-30-44z" fill="#e8452f"/><g fill="#3a2f3a"><circle cx="115" cy="84" r="6"/><circle cx="141" cy="110" r="6"/><circle cx="115" cy="136" r="6"/><circle cx="89" cy="110" r="6"/></g>'),
  engine: sv('0 0 230 230', '<ellipse cx="115" cy="208" rx="86" ry="11" fill="rgba(0,0,0,.3)"/><rect x="40" y="86" width="150" height="96" rx="12" fill="#9aa3a8"/><rect x="56" y="52" width="118" height="44" rx="8" fill="#e8452f"/><g fill="#3a2f3a"><rect x="68" y="34" width="14" height="24" rx="4"/><rect x="96" y="34" width="14" height="24" rx="4"/><rect x="124" y="34" width="14" height="24" rx="4"/><rect x="152" y="34" width="14" height="24" rx="4"/></g><circle cx="78" cy="140" r="24" fill="#3a2f3a"/><circle cx="78" cy="140" r="12" fill="#cfd6da"/><circle cx="152" cy="150" r="16" fill="#3a2f3a"/><path d="M78 116l74 18M78 164l74 2" stroke="#2a2230" stroke-width="7"/><rect x="186" y="110" width="26" height="30" rx="6" fill="#6d7880"/>'),
  susp: sv('0 0 230 230', '<ellipse cx="115" cy="210" rx="60" ry="10" fill="rgba(0,0,0,.3)"/><rect x="100" y="14" width="30" height="40" rx="8" fill="#6d7880"/><rect x="104" y="170" width="22" height="36" rx="8" fill="#6d7880"/><rect x="108" y="50" width="14" height="124" fill="#cfd6da"/><g fill="none" stroke="#62eeae" stroke-width="13" stroke-linecap="round"><path d="M72 62h86M72 90h86M72 118h86M72 146h86M72 174h86"/></g><g stroke="#3fc48c" stroke-width="8"><path d="M158 62L72 90M158 90L72 118M158 118L72 146M158 146L72 174"/></g>'),
};
const KIND_ICON = { reg: 'heart', rush: 'clock', tourist: 'camera', vip: 'star', fragile: 'box', gig: 'note', after: 'note', santa: 'gift', nyto: 'tree', nyfrom: 'tree', flight: 'plane', cargo: 'crate', multi: 'stops', chase: 'aim', fugitive: 'mask' };
const KIND_HINT = { rush: 'вовремя — +30%', tourist: 'плавно — чаевые ×2', vip: 'без ударов и рывков', fragile: 'за удары — вычет', gig: 'к «Рио» · тариф ×1,3', after: 'компания · тариф ×1,6', santa: 'подарки · тариф ×1,5', nyto: 'к ёлке · тариф ×1,3', nyfrom: 'с праздника · тариф ×1,6',
  flight: 'успеть к рейсу — +50%', cargo: 'ящик · за удары — вычет', multi: 'остановка по пути', chase: 'не упусти · тариф ×2', fugitive: 'прячься от патрулей · ×2,5' };
// как зовётся строка надбавки или вычета на карточке итога у разных заказов
const BONUS_T = { flight: 'Успел на рейс' }, CUT_T = { cargo: 'Побитый груз', flight: 'Рейс улетел', chase: 'Упустили' };
const routeText = (o) => o.via ? `${o.from.short} → ${o.via.short} → ${o.to.short}` : `${o.from.short} → ${o.to.short}`;
// Приложение такси (этап 11.11): пассажир в карточке заказа — имя, буква в кружке, рейтинг. Имя — от адресов и цены (случайные числа
// заказов не тратятся: от них зависит, какие заказы придут); у постоянного клиента — его имя
const PAX_NAMES = ['Анна', 'Карлос', 'Мария', 'Диего', 'София', 'Лукас', 'Изабелла', 'Марко', 'Валерия', 'Хуан', 'Камила', 'Андрес', 'Елена', 'Пабло', 'Нина', 'Рафаэль', 'Ольга', 'Тони', 'Лаура', 'Мигель', 'Ирина', 'Хорхе', 'Дарья', 'Луис'];
const PAX_COLS = ['#ff8fa8', '#8fd9bb', '#7fc8ff', '#ffc94a', '#c9a0ff', '#ffb08f'];
export function paxOf(o) {
  const key = `${o.from.id}|${o.to.id}|${o.fare}|${o.n}|${o.kind}`; let h = 2166136261; for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  const reg = o.reg && REGS[o.reg], name = reg ? reg.short || reg.name : o.story ? (o.story.who || 'Пассажир') : PAX_NAMES[h % PAX_NAMES.length];
  return { name, more: Math.max(0, (o.n || 1) - 1), col: PAX_COLS[(h >>> 8) % PAX_COLS.length], rating: (4.5 + ((h >>> 12) % 6) / 10).toFixed(1).replace('.', ',') };
}
const routeHTML = (o) => { const pt = (cls, p) => `<span class="pt ${cls}">${p.short}</span>`, sep = '<span class="sep"> → </span>'; return pt('a', o.from) + sep + (o.via ? pt('v', o.via) + sep : '') + pt('b', o.to); };
const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };

export class UI {
  constructor(root, H) {
    this.root = root; this.H = H; this.marks = {}; this.moneyShown = S.money; this.cur = null; this.tab = 'game'; this.shopSel = S.car; this.garSel = 'tires'; this.garMode = 'all'; this.place = null; this.lookSel = null; this.thumbs = {};
    root.innerHTML = `
<div id="hud" class="hide">
  <div class="tl">
    <div class="pill status" id="status">${ICON.taxi}<i class="bar"></i><span id="st-text">Свободен</span></div>
    <div class="sub hide" id="st-sub"></div>
    <div class="card offer hide" id="offer">
      <div class="app"><span class="lg">${ICON.taxi.replace('<svg', '<svg style="width:calc(var(--h)*40);height:calc(var(--h)*19)"')}</span><b>Пальма Такси</b><span class="clk" id="of-clk"></span></div>
      <div class="row">${ICON.taxi.replace('<svg', '<svg style="width:calc(var(--h)*84);height:calc(var(--h)*40)"')}<i class="bar"></i><span id="of-head">Новый заказ</span></div>
      <div class="pax" id="of-pax"></div>
      <div class="line"></div>
      <div class="row route" id="of-route"></div>
      <div class="meta" id="of-meta"></div>
      <div class="kind hide" id="of-kind"></div>
      <div class="riv hide" id="of-riv"></div>
      <button class="btn-accept" id="of-btn">Принять<span id="of-key">E</span><i id="of-bar"></i></button>
    </div>
    <div class="card shiftc hide" id="shiftc"><div class="row"><span class="chk">${ICON.check}</span><span id="sc-h">Итог смены</span></div><div id="sc-body"></div><div class="sc-x">коснитесь, чтобы закрыть</div></div>
    <div class="card done hide" id="done">
      <div class="row"><span class="chk">${ICON.check}</span><span>Заказ выполнен</span></div>
      <div class="pax hide" id="dn-pax"></div>
      <div class="stars" id="dn-stars"></div>
      <div class="quote hide" id="dn-quote"></div>
      <div class="r2"><span>Поездка</span><span id="dn-fare"></span></div>
      <div class="r2 hide" id="dn-extra-r"><span id="dn-extra-t"></span><span id="dn-extra"></span></div>
      <div class="r2"><span>Чаевые</span><span id="dn-tip"></span></div>
      <div class="r2 hide" id="dn-style"><span>За стиль</span><span id="dn-style-v"></span></div>
      <div class="r2 dirt hide" id="dn-dirt"><span>Грязная машина: чаевые</span><span id="dn-dirt-v"></span></div>
      <div class="r2 mood hide" id="dn-mood"><span>Разговор</span><span id="dn-mood-v"></span></div>
      <div class="r2 reg hide" id="dn-reg"><span id="dn-reg-t"></span><span id="dn-reg-v"></span></div>
      <div class="r2 beat hide" id="dn-beat"><span id="dn-beat-t"></span><span id="dn-beat-v"></span></div>
      <div class="r2 sty hide" id="dn-story"><span id="dn-story-t"></span><span id="dn-story-v"></span></div>
      <div class="line"></div>
      <div class="total" id="dn-total"></div>
      <div class="rate" id="dn-rate"></div>
      <div class="xp hide" id="dn-xp"></div>
      <div class="lvl hide" id="dn-lvl"></div>
    </div>
  </div>
  <div class="pill money" id="money"><em>$</em><span id="money-v">0</span></div>
  <div class="pill fuel" id="fuel" title="Топливо"><span id="fuel-i">${ICON.fuel}</span><div class="fbars"><div class="fbar"><i id="fuel-v"></i></div><div class="fbar bat hide" id="fuel-b2"><i id="fuel-v2"></i></div></div><span class="dirt hide" id="dirt-i" title="Машина грязная: чаевых меньше">${ICON.dirt}</span></div>
  <div class="pill cop hide" id="cop" title="Патруль рядом">${ICON.cop}</div>
  <div class="pill wanted hide" id="wanted"><span id="wn-t"></span><div class="wbar"><i id="wn-b"></i></div></div>
  <button class="pill" id="btn-pause" aria-label="Пауза">${ICON.pauseS}</button>
  <button class="pill" id="btn-cam" aria-label="Вид камеры" title="Вид камеры (C)">${ICON.cam}</button>
  <canvas id="minimap" width="392" height="396"></canvas>
  <div class="pill" id="toast"></div>
  <div id="stylepop"><b id="sp-t"></b><i id="sp-k"></i></div>
  <div class="fps hide" id="fps"></div>
  <div class="rushp hide" id="rushp">${ICON.stopw}<b id="rs-t">2:00</b><span id="rs-n">0 пасс.</span><span id="rs-sum">$0</span><i id="rs-add"></i><button class="rs-x" data-a="rushStop" aria-label="Закончить смену">×</button></div>
  <div class="cd hide" id="cd"></div>
  <div class="achp hide" id="achp">${ICON.cup}<div><b id="ap-n"></b><span id="ap-d"></span></div></div>
  <div class="bench hide" id="bench"><b>Проверка скорости</b><span id="bn-v"></span><div class="bn-bar"><i id="bn-fill"></i></div><button class="pill" data-a="benchStop">Отмена</button></div>
  <button class="pill rp-offer hide" id="rp-offer" data-a="replay">${ICON.play}<span>Повтор</span><i class="key">R</i></button>
  <div class="say hide" id="say"><span id="say-t"></span></div>
  <div class="hide" id="reply"></div>
  <div class="pill hide" id="hint"></div>
  <div id="marks"></div>
  <div id="touch">
    <div id="stickzone"></div><div id="stickbase"><div id="stickknob"></div></div>
    <button class="tbtn" id="tb-left" aria-label="Влево">${ICON.left}</button><button class="tbtn" id="tb-right" aria-label="Вправо">${ICON.right}</button>
    <button class="tbtn" id="tb-gas">ГАЗ</button><button class="tbtn" id="tb-brake">ТОРМОЗ</button><button class="tbtn" id="tb-horn" aria-label="Сигнал">${ICON.horn}</button><button class="tbtn" id="tb-hand" aria-label="Ручник">РУЧНИК</button>
  </div>
</div>
<div class="screen on" id="s-load"><div class="logo">ТАКСИ<div class="chk">${'<i></i>'.repeat(12)}</div><small>Пальма-Бэй · 1984</small></div><div class="lbar"><i id="l-bar"></i></div><div class="ltxt" id="l-txt">Строим город…</div></div>
<div class="screen" id="s-menu">
  <div class="menu-col">
    <div class="logo">ТАКСИ<div class="chk">${'<i></i>'.repeat(12)}</div><small>Пальма-Бэй · 1984</small></div>
    <button class="btn mint" data-a="play" id="m-play">Играть</button>
    <div class="btn2"><button class="btn" data-a="rush">${ICON.stopw}На время</button><button class="btn" data-a="ach">${ICON.cup}Награды</button></div>
    <button class="btn" data-a="settings">Настройки</button>
    <div class="menu-note">Машины, улучшения и ремонт — на местах в городе: автосалон, автосервис, детейлинг</div>
    <div class="menu-stats" id="m-stats"></div>
  </div>
  <div class="panel career" id="m-career"></div>
  <div class="ver">сборка ${typeof __BUILD__ !== 'undefined' ? __BUILD__ : ''}</div>
</div>
<div class="screen" id="s-map">
  <canvas id="map-ov"></canvas>
  <div class="map-bar">
    <button class="pill map-x" data-a="mapClose" aria-label="Закрыть карту">${ICON.back}</button>
    <div class="pill map-title">${ICON.map}<span>Карта</span></div>
    <div class="pill map-hint" id="map-hint"></div>
  </div>
  <div class="map-tools">
    <button class="pill" data-a="mapZin" aria-label="Ближе">+</button><button class="pill" data-a="mapZout" aria-label="Дальше">−</button><button class="pill map-me" data-a="mapMe" aria-label="К машине">${ICON.taxi}</button>
  </div>
  <button class="btn hide" data-a="mapClear" id="map-clear">Убрать точку</button>
</div>
<div class="screen" id="s-pause">
  <div class="panel pausebox"><h2>${ICON.pause}Пауза</h2>
    <button class="btn mint" data-a="resume">Продолжить</button><button class="btn" data-a="map">Карта</button><button class="btn" data-a="photo">Фото</button><div class="btn2"><button class="btn" data-a="rush">${ICON.stopw}На время</button><button class="btn" data-a="ach">${ICON.cup}Награды</button></div><button class="btn" data-a="settings">Настройки</button><button class="btn" data-a="menu">В главное меню</button></div>
  <div class="panel career" id="p-career"></div>
  <div class="panel curr hide" id="curr">${ICON.route}<div><b>Текущий заказ</b><span id="cu-route"></span><em id="cu-dist"></em></div></div>
</div>
<div class="screen" id="s-photo">
  <div class="ph-top"><button class="back" data-a="photoExit" aria-label="Назад">${ICON.back}</button><i class="bar"></i><b>Фоторежим</b><span class="ph-hint">тяните — повернуть, колесо или два пальца — ближе</span></div>
  <div class="ph-bar"><button class="pill ph-chip" data-a="photoFilter" id="ph-f"></button><button class="shutter" data-a="photoShot" aria-label="Снять"><i></i></button><button class="pill ph-chip" data-a="photoTime" id="ph-t"></button></div>
  <div class="ph-prev hide" id="ph-prev"><img id="ph-img" alt="Снимок"><div class="ph-act"><a class="btn mint" id="ph-save" download="palma-bay.png">Сохранить</a><button class="btn hide" data-a="photoShare" id="ph-share">Поделиться</button><button class="btn" data-a="photoBack">Ещё снимок</button></div></div>
</div>
<div class="screen" id="s-replay"><div class="rp-bar t"></div><div class="rp-bar b"></div><div class="rp-tag"><i></i>ПОВТОР</div><button class="pill rp-x" data-a="replayExit">Выйти</button></div>
<div class="screen" id="s-ach">
  <div class="set-h"><button class="back" data-a="achBack" aria-label="Назад">${ICON.back}</button><i class="bar"></i>Награды<span class="ach-sum" id="ach-sum"></span></div>
  <div class="ach-x" id="ach-x"></div>
  <div class="ach-list" id="ach-list"></div>
</div>
<div class="screen" id="s-set">
  <div id="preview"></div>
  <div class="set-h"><button class="back" data-a="back" aria-label="Назад">${ICON.back}</button><i class="bar"></i>Настройки</div>
  <div class="tabs"><button data-tab="game" class="on">Игра</button><i class="bar"></i><button data-tab="sound">Звук</button><i class="bar"></i><button data-tab="ctrl">Управление</button><i class="bar"></i><button data-tab="phone">Телефон</button></div>
  <div class="set-body" id="set-body"></div>
  <div class="prev-l">Предпросмотр</div>
  <button class="btn mint apply" data-a="apply">${ICON.ok}<i class="bar"></i>Применить</button>
</div>
<div class="screen" id="s-shop">
  <div class="head"><button class="back" data-a="back" aria-label="Назад">${ICON.back}</button><i class="bar c"></i><span id="sh-head">Магазин авто</span><div class="wal">${ICON.wallet}<i class="bar c"></i><span class="wal-v"></span></div></div>
  <div class="panel shop-info"><h3 class="it" id="sh-name"></h3><div class="mu"></div>
    <div class="stats"><div class="stat">${ICON.seat}<i class="bar"></i><span id="sh-seats"></span></div><div class="stat">${ICON.gauge}<i class="bar"></i><span id="sh-kmh"></span></div><div class="stat en" id="sh-en-r"><span id="sh-en-i"></span><i class="bar"></i><span id="sh-en"></span></div></div>
    <div class="cl"></div><button class="btn" id="sh-btn"></button><div class="note" id="sh-note"></div><button class="btn fl hide" id="sh-fleet"></button></div>
  <div class="cars" id="sh-cars"></div>
</div>
<div class="screen" id="s-garage">
  <div class="head"><button class="back" data-a="back" aria-label="Назад">${ICON.back}</button><i class="bar c"></i><span id="g-head">Улучшения</span><div class="wal">${ICON.wallet}<i class="bar c"></i><span class="wal-v"></span></div></div>
  <div class="panel g-name it"><span id="g-car"></span><div class="mu"></div></div>
  <div class="panel g-list" id="g-list"></div>
  <div class="panel g-det"><h4 class="it" id="g-title"></h4><div class="pic" id="g-pic"></div><div class="look hide" id="g-look"></div><div class="lv" id="g-lv"></div><div class="dots" id="g-dots"></div><div class="cl"></div><div class="st" id="g-stat"></div><div class="pc" id="g-pct"></div><button class="btn mint" id="g-btn"></button></div>
</div>
<div class="screen" id="s-comic"><div class="cm-wrap" id="cm-wrap"></div></div>
<div class="screen" id="s-help"><div class="panel helpbox"><h2>Как играть</h2><div id="help-body"></div><button class="btn mint" data-a="helpok">Поехали</button></div></div>
<div class="newv hide" id="newv"><span>Вышла новая версия игры</span><button data-a="update">Обновить</button></div>`;
    this.el = id => root.querySelector('#' + id);
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (b) { H.click && H.click(); this.act(b.dataset.a); return; }
      const t = e.target.closest('[data-tab]'); if (t) { H.click && H.click(); this.tab = t.dataset.tab; this.renderSettings(); }
    });
    this.el('of-btn').addEventListener('click', () => H.accept());
    this.el('reply').addEventListener('click', e => { const b = e.target.closest('.rp'); if (b && H.reply) H.reply(+b.dataset.i); }); // ответ пассажиру (этап 11.5)
    this.el('btn-pause').addEventListener('click', () => H.pause());
    this.el('btn-cam').addEventListener('click', () => H.cam()); // классика → следом → сзади → сверху
    this.el('minimap').addEventListener('click', () => H.map && H.map()); // мини-карта открывает карту на весь экран
    this.el('sh-btn').addEventListener('click', () => this.shopAction());
    this.el('sh-fleet').addEventListener('click', () => { if (this.H.fleet) { this.H.fleet(this.shopSel); this.renderShop(); } }); // автопарк (этап 11.7)
    this.el('shiftc').addEventListener('click', () => this.hideShift());
    this.el('g-btn').addEventListener('click', () => { if (this.garSel === 'repair') H.repair(); else if (this.garSel === 'wash') { if (H.wash) H.wash(); } else if (this.garSel === 'look') { if (this.lookSel) H.lookApply(this.lookSel.paint, this.lookSel.rim); } else H.upgrade(this.garSel); });
    this.scale(); addEventListener('resize', () => this.scale());
    this.setMoney(S.money, false);
  }
  scale() {
    const w = innerWidth, h = innerHeight, port = h > w;
    const base = Math.min(w / 1672, h / 941);
    const s = port ? Math.min(w / 900, h / 1500) : base;
    const touch = this.root.classList.contains('touch');
    const hs = port ? Math.min(0.78, Math.max(w / 660, 0.5)) : Math.max(base, touch ? Math.min(0.62, h / 620) : 0.5);
    this.s = s; this.hs = hs;
    document.documentElement.style.setProperty('--s', s + 'px'); document.documentElement.style.setProperty('--h', hs + 'px');
  }
  setTouch(on, mode) { this.root.classList.toggle('touch', on); this.root.classList.toggle('mode-stick', mode === 'stick'); this.root.classList.toggle('mode-pedals', mode !== 'stick'); this.el('of-key').classList.toggle('hide', on); this.scale(); }
  act(a) { const H = this.H; if (H[a]) H[a](); }
  // строка на карте: что за точка и сколько до неё; кнопка «Убрать точку» — когда точка есть
  mapInfo(text, has) { this.el('map-hint').textContent = text || 'Нажмите на улицу или адрес — туда поведут стрелки'; this.el('map-clear').classList.toggle('hide', !has); }
  screen(name) {
    this.cur = name;
    for (const s of this.root.querySelectorAll('.screen')) s.classList.toggle('on', s.id === 's-' + name);
    this.el('hud').classList.toggle('hide', !!name && name !== 'pause' && name !== 'help'); this.root.classList.toggle('scr', !!name); this.root.classList.toggle('paused', name === 'pause'); // в паузе карточки заказа над меню не висят (этап 12.2)
    if (name === 'menu') this.renderMenu(); if (name === 'settings' || name === 'set') this.renderSettings(); if (name === 'shop') this.renderShop(); if (name === 'garage') this.renderGarage();
  }
  // новая версия игры на сайте (этап 12.2): кнопка «Обновить» вверху экрана
  newVersion(on) { this.el('newv').classList.toggle('hide', !on); }
  loading(p, txt) { this.el('l-bar').style.width = Math.round(p * 100) + '%'; if (txt) this.el('l-txt').textContent = txt; }
  // --- HUD
  setStatus(text, sub) { this.el('st-text').textContent = text; const s = this.el('st-sub'); if (sub) { s.innerHTML = sub; s.classList.remove('hide'); } else s.classList.add('hide'); }
  showOffer(o, kmText) {
    this.el('done').classList.add('hide');
    this.el('of-route').innerHTML = routeHTML(o); // откуда и куда — точки на линии, как в приложении (текст — «А → Б»)
    { const P = o.pax = paxOf(o); this.el('of-pax').innerHTML = `<span class="ava" style="background:${P.col}">${P.name.charAt(0)}</span><b>${P.name}</b>${P.more ? `<em>+${P.more}</em>` : ''}<span class="rt">★ ${P.rating}</span>`; }
    this.el('of-clk').textContent = this.H.clock ? this.H.clock() : '';
    this.el('of-meta').innerHTML = `<span><b>${kmText}</b></span><span>≈ <b>$${o.fare}</b>${o.rain ? `<i class="wetfare" title="Дождь: тариф +25%">${ICON.rain}</i>` : ''}${o.night ? `<i class="wetfare night" title="Ночной тариф: +20%">${ICON.moon}</i>` : ''}${o.hot > 1 ? `<i class="wetfare hot" title="Высокий спрос: тариф ×1,5">${ICON.flame}</i>` : ''}</span><span><b>${o.n}</b> ${o.n === 1 ? 'пассажир' : o.n < 5 ? 'пассажира' : 'пассажиров'}${o.lug ? ' · багаж' : ''}</span>`;
    const K = KINDS[o.kind], kd = this.el('of-kind'), ch = o.story;
    this.el('of-head').textContent = ch ? `${ch.season === 2 ? 'Сезон 2' : 'Сюжет'} · глава ${ch.idx + 1} из ${ch.total}` : 'Новый заказ';
    if (ch) { kd.className = 'kind k-story'; kd.innerHTML = `${ICON.book}<b>${ch.title}</b><span>${ch.tag}</span>`; }
    else if (o.reg && REGS[o.reg]) { const G = REGS[o.reg], h = this.H.hearts ? this.H.hearts(o.reg) : 0; kd.className = 'kind k-reg'; kd.innerHTML = `${ICON.heart}<b>${G.name}</b><span class="hearts">${heartsText(h)}</span>`; }
    else if (K && K.name) { kd.className = 'kind k-' + o.kind; kd.innerHTML = `${ICON[KIND_ICON[o.kind]]}<b>${K.name}</b><span>${KIND_HINT[o.kind]}</span>`; } else kd.className = 'kind hide';
    // соперник тоже едет за этим пассажиром (этап 11.6)
    const rv = this.el('of-riv'), R = o.rival && this.H.rival ? this.H.rival(o.rival) : null;
    if (R) { rv.innerHTML = `${ICON.flag}<span><b style="color:${R.col}">${R.name}</b> тоже едет за этим пассажиром</span>`; rv.style.color = R.col; rv.classList.remove('hide'); } else rv.classList.add('hide');
    const c = this.el('offer'); c.classList.remove('hide'); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); this.syncTL();
  }
  offerTime(k) { this.el('of-bar').style.transform = `scaleX(${Math.max(0, k)})`; }
  hideOffer() { this.el('offer').classList.add('hide'); this.syncTL(); }
  // плашка статуса уступает место карточке заказа или итога
  syncTL() { const card = !this.el('offer').classList.contains('hide') || !this.el('done').classList.contains('hide') || !this.el('shiftc').classList.contains('hide'); this.el('status').classList.toggle('hide', card); this.el('hud').classList.toggle('card-on', card); }
  showDone(r) {
    this.el('offer').classList.add('hide');
    this.el('dn-fare').textContent = '$' + r.fare; this.el('dn-tip').textContent = '$' + r.tip; this.el('dn-total').textContent = '+$' + r.total;
    // оценка пассажира: звёзды, его слова, надбавка за скорость или вычет за груз, рейтинг водителя
    { const px = this.el('dn-pax'), P = r.pax; if (P) { px.innerHTML = `<span class="ava" style="background:${P.col}">${P.name.charAt(0)}</span><b>${P.name}</b><span class="rt">оценивает поездку</span>`; px.classList.remove('hide'); } else px.classList.add('hide'); } // приложение такси (этап 11.11)
    const st = r.stars || 5; this.el('dn-stars').innerHTML = [1, 2, 3, 4, 5].map(i => `<i class="${i <= st ? '' : 'off'}">${ICON.star}</i>`).join('');
    const q = this.el('dn-quote'); if (r.line) { q.textContent = '«' + r.line + '»'; q.classList.remove('hide'); } else q.classList.add('hide');
    const md = this.el('dn-mood'); if (r.mood) { md.classList.remove('hide'); this.el('dn-mood-v').textContent = r.mood > 0 ? `+${Math.round(12 * r.mood)}% чаевых` : `−${Math.round(-12 * r.mood)}% чаевых`; md.classList.toggle('neg', r.mood < 0); } else md.classList.add('hide'); // разговор (этап 11.5)
    const rg = this.el('dn-reg'); if (r.reg) { rg.classList.remove('hide'); this.el('dn-reg-t').textContent = r.reg.short; this.el('dn-reg-v').textContent = heartsText(r.reg.hearts) + (r.reg.gift ? ` · подарок +$${r.reg.gift}` : ''); rg.classList.toggle('up', r.reg.d > 0); } else rg.classList.add('hide');
    const bt = this.el('dn-beat'); if (r.beat) { bt.classList.remove('hide'); this.el('dn-beat-t').textContent = `Обогнали: ${r.beat.name}`; this.el('dn-beat-v').textContent = '+$' + r.beat.sum; } else bt.classList.add('hide'); // соперник (этап 11.6)
    { const dd = this.el('dn-dirt'); if (r.dirt > 0) { dd.classList.remove('hide'); this.el('dn-dirt-v').textContent = '−$' + r.dirt; } else dd.classList.add('hide'); } // этап 11.11
    const sy = this.el('dn-style'); if (r.style > 0) { sy.classList.remove('hide'); this.el('dn-style-v').textContent = '+$' + r.style; } else sy.classList.add('hide'); // надбавка за езду со стилем (этап 11.3)
    const ex = this.el('dn-extra-r');
    if (r.bonus) { ex.classList.remove('hide'); this.el('dn-extra-t').textContent = BONUS_T[r.kind] || 'За скорость'; this.el('dn-extra').textContent = '+$' + r.bonus; }
    else if (r.cut) { ex.classList.remove('hide'); this.el('dn-extra-t').textContent = CUT_T[r.kind] || 'Помятый груз'; this.el('dn-extra').textContent = '−$' + r.cut; }
    else ex.classList.add('hide');
    // глава сюжета: строка с номером главы и премией
    const sr = this.el('dn-story'); if (r.story) { sr.classList.remove('hide'); this.el('dn-story-t').textContent = `${r.story.season === 2 ? 'Сезон 2' : 'Сюжет'} · глава ${r.story.n} из ${r.story.total}`; this.el('dn-story-v').textContent = r.story.pay ? '+$' + r.story.pay : 'без премии'; } else sr.classList.add('hide');
    const rt = this.el('dn-rate');
    if (r.rating != null) { const d = Math.round((r.rating - r.ratingWas) * 100) / 100; rt.innerHTML = `Рейтинг <b>★ ${fmtRating(r.rating)}</b>${d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'}</em>` : ''}`; rt.classList.remove('hide'); } else rt.classList.add('hide');
    // опыт за поездку и новый уровень, если он взят
    const xp = this.el('dn-xp'), lv = this.el('dn-lvl');
    if (r.xp) { xp.innerHTML = `Опыт <b>+${r.xp}</b>`; xp.classList.remove('hide'); } else xp.classList.add('hide');
    if (r.levels && r.levels.length) { const L = r.levels[r.levels.length - 1]; lv.innerHTML = `Уровень <b>${L.lvl}</b> · ${L.title}<em>+$${r.levels.reduce((s, q) => s + q.pay, 0)}</em>`; lv.classList.remove('hide'); } else lv.classList.add('hide');
    const c = this.el('done'); c.classList.remove('hide'); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); this.syncTL();
  }
  hideDone() { this.el('done').classList.add('hide'); this.syncTL(); }
  // итог смены (этап 11.7): строки — поездки, заработок, чаевые, лучший заказ, оценка, штрафы, пробег, автопарк, место за день, план
  showShift(r, place) {
    const row = (t, v, cls = '') => `<div class="r2${cls ? ' ' + cls : ''}"><span>${t}</span><span>${v}</span></div>`;
    this.el('sc-h').textContent = `Итог смены №${r.n}`;
    this.el('sc-body').innerHTML = row('Поездок', r.trips) + row('Заработано', '$' + r.earned) + row('Чаевые', '$' + r.tips)
      + (r.best ? row('Лучший заказ', `$${r.best.total}`, 'best') : '') + (r.stars ? row('Оценка', '★ ' + String(r.stars).replace('.', ',')) : '')
      + row('Пробег', String(r.km).replace('.', ',') + ' км') + (r.fines ? row('Штрафы', '−$' + r.fines, 'neg') : '')
      + (r.fleet ? row('Автопарк', '+$' + r.fleet, 'fl') : '') + (place ? row('Место за день', place) : '')
      + `<div class="sc-plan${r.planDone ? ' ok' : ''}">${r.planDone ? `План смены $${r.plan} выполнен` : `План смены $${r.plan} — не выполнен`}${r.record ? ' · рекорд смены!' : ''}</div>`;
    this.el('offer').classList.add('hide'); this.el('done').classList.add('hide');
    const c = this.el('shiftc'); c.classList.remove('hide'); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); this.syncTL(); this.shiftT = 11;
  }
  hideShift() { this.el('shiftc').classList.add('hide'); this.shiftT = 0; this.syncTL(); }
  setMoney(v, anim = true) {
    this.moneyTarget = v;
    if (!anim) { this.moneyShown = v; this.el('money-v').textContent = v; for (const e of this.root.querySelectorAll('.wal-v')) e.textContent = '$' + v; return; }
    const m = this.el('money'); m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop');
  }
  tick(dt) {
    this.sayTick(dt);
    if (this.moneyShown !== this.moneyTarget) {
      const d = this.moneyTarget - this.moneyShown, st = Math.sign(d) * Math.max(1, Math.ceil(Math.abs(d) * dt * 5));
      this.moneyShown = Math.abs(st) >= Math.abs(d) ? this.moneyTarget : this.moneyShown + st;
      this.el('money-v').textContent = this.moneyShown; for (const e of this.root.querySelectorAll('.wal-v')) e.textContent = '$' + this.moneyShown;
    }
    if (this.cur) { /* открыта пауза или другой экран: подсказка скрыта (стили) и ждёт — доиграет, когда экран закроют */ }
    else if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) { this.el('toast').classList.remove('on'); this.toastGap = 0.35; } }
    else if (this.toastQ && this.toastQ.length) { this.toastGap = (this.toastGap || 0) - dt; if (this.toastGap <= 0) { const q = this.toastQ.shift(); this.toast(q[0], q[1], q[2]); } } // следующая из очереди — после короткой паузы
  }
  // езда со стилем: надпись трюка над машиной — что сделано, очки, множитель цепочки; live — дрифт ещё идёт (без очков)
  // повтор лучшего момента (этап 11.11): кнопка после трюка
  replayOffer(on) { if (on === this.rpOn) return; this.rpOn = on; this.el('rp-offer').classList.toggle('hide', !on); }
  // фоторежим: подписи кнопок и снимок
  photoLabels(f, t) { this.el('ph-f').textContent = 'Фильтр: ' + f; this.el('ph-t').textContent = 'Время: ' + t; }
  photoPreview(url, share) { this.el('ph-img').src = url; this.el('ph-save').href = url; this.el('ph-share').classList.toggle('hide', !share); this.el('ph-prev').classList.remove('hide'); }
  photoHide() { this.el('ph-prev').classList.add('hide'); }
  stylePop(text, pts, k, kind, live = false) {
    const e = this.el('stylepop'); this.el('sp-t').textContent = text; this.el('sp-k').textContent = live ? '' : `+${pts}${k > 1 ? ' · ×' + String(k).replace('.', ',') : ''}`;
    e.className = 'on k-' + kind + (live ? ' live' : ''); if (!live) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
    this.styleT = live ? 0.25 : 1.7;
  }
  styleTick(dt) { if (this.styleT > 0) { this.styleT -= dt; if (this.styleT <= 0) this.el('stylepop').classList.remove('on'); } }
  // облачко с репликой пассажира над машиной; место задаёт sayAt каждый кадр
  say(text, d = 3.2) { const e = this.el('say'); this.el('say-t').textContent = text; e.classList.remove('hide'); e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); this.sayT = d; this.sayText = text; this.sayW = this.el('say-t').offsetWidth; } // ширину облачка знает main.js: длинная реплика не должна вылезать за край экрана
  sayAt(x, y) { if (this.sayT > 0) this.el('say').style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
  sayTick(dt) { if (this.sayT > 0) { this.sayT -= dt; if (this.sayT <= 0) this.el('say').classList.add('hide'); } }
  // cls: 'bad' — штраф и прочие неприятности, 'good' — удача
  toast(t, d = 2.6, cls = '') { const e = this.el('toast'); e.textContent = t; e.className = 'pill on' + (cls ? ' ' + cls : ''); this.toastT = d; }
  // подсказка в очередь: покажется, когда уйдёт текущая (задания, уровни — их бывает несколько разом)
  toastLater(t, d = 3.2, cls = '') { if (!(this.toastT > 0) && !(this.toastQ && this.toastQ.length)) this.toast(t, d, cls); else (this.toastQ || (this.toastQ = [])).push([t, d, cls]); }
  // указатель топлива: доля бака; мало — краснеет и мигает
  // kind: 'fuel' | 'ev' | 'hybrid'; у гибрида вторая, тонкая шкала — батарея (k2)
  // грязь (этап 11.11): значок у бака, когда чаевых уже меньше
  setDirt(d, from) { const e = this.el('dirt-i'), on = d >= from; if (on !== this.dirtOn) { this.dirtOn = on; e.classList.toggle('hide', !on); } if (on) e.style.opacity = (0.55 + 0.45 * Math.min(1, (d - from) / (1 - from))).toFixed(2); }
  setFuel(k, low, kind = 'fuel', k2 = 0) {
    const key = Math.round(k * 100) + (low ? 'L' : '') + kind + Math.round(k2 * 100); if (key === this.fuelKey) return; this.fuelKey = key;
    this.el('fuel-v').style.transform = `scaleX(${Math.max(0.02, Math.min(1, k)).toFixed(3)})`;
    const f = this.el('fuel'); f.classList.toggle('low', !!low); f.classList.toggle('ev', kind === 'ev');
    if (kind !== this.fuelKind) { this.fuelKind = kind; this.el('fuel-i').innerHTML = kind === 'ev' ? ICON.bolt : ICON.fuel; f.title = kind === 'ev' ? 'Заряд батареи' : kind === 'hybrid' ? 'Бензин и заряд батареи' : 'Топливо'; this.el('fuel-b2').classList.toggle('hide', kind !== 'hybrid'); }
    if (kind === 'hybrid') this.el('fuel-v2').style.transform = `scaleX(${Math.max(0.02, Math.min(1, k2)).toFixed(3)})`;
  }
  // значок полиции: '' — никого, 'near' — патруль рядом и всё видит, 'hot' — требуют остановиться или гонятся
  setCop(mode) { if (mode === this.copMode) return; this.copMode = mode; const e = this.el('cop'); e.classList.toggle('hide', !mode); e.classList.toggle('hot', mode === 'hot'); }
  // плашка «остановитесь» или «погоня»: текст и полоска (сколько осталось); cls 'amb' — «скорая сзади» (этап 11.9)
  wanted(text, k = 1, cls = '') { const e = this.el('wanted'); if (!text) { if (this.wantedOn) { this.wantedOn = false; e.classList.add('hide'); } return; } if (!this.wantedOn) { this.wantedOn = true; e.classList.remove('hide'); } e.classList.toggle('amb', cls === 'amb'); if (text !== this.wantedText) { this.wantedText = text; this.el('wn-t').textContent = text; } this.el('wn-b').style.transform = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`; }
  hint(html) { const e = this.el('hint'); if (!html) { e.classList.add('hide'); return; } e.innerHTML = html; e.classList.remove('hide'); }
  // сценка-комикс (этап 11.8): панели появляются по одной. comicNext — следующая панель; false — сценка кончилась
  showComic(sc) { const w = this.el('cm-wrap'); w.innerHTML = stripHTML(sc); this.cmN = 0; this.cmP = [...w.querySelectorAll('.cm-p')]; this.comicNext(); }
  comicNext() { if (!this.cmP || this.cmN >= this.cmP.length) return false; const p = this.cmP[this.cmN++]; p.classList.add('on'); this.el('cm-wrap').classList.toggle('last', this.cmN >= this.cmP.length); return true; }
  // ответы пассажиру (этап 11.5): кнопки внизу (на клавиатуре — 1, 2, 3), полоска — сколько осталось думать
  showReply(A, keys) {
    const e = this.el('reply'); if (!A) { e.classList.add('hide'); this.replyOn = false; return; }
    e.innerHTML = A.q.a.map((a, i) => `<button class="rp" data-i="${i}">${keys ? `<kbd>${i + 1}</kbd>` : ''}<span>${a[0]}</span></button>`).join('') + '<i class="rpbar"><b id="rp-b"></b></i>';
    e.classList.remove('hide'); this.replyOn = true;
  }
  replyTime(k) { const b = this.el('rp-b'); if (b) b.style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; }
  // табличка над местом в городе (табло автобусной остановки, этап 11.9): html — что написать, null — спрятать
  tag(id, html, x, y) {
    const T = this.tags || (this.tags = {}); let m = T[id];
    if (!html) { if (m && m.on) { m.on = false; m.el.style.display = 'none'; } return; }
    if (!m) { m = T[id] = { el: document.createElement('div'), html: null, on: false }; m.el.className = 'tag'; this.el('marks').appendChild(m.el); }
    if (m.html !== html) { m.html = html; m.el.innerHTML = html; }
    if (!m.on) { m.on = true; m.el.style.display = ''; }
    m.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
  }
  // маркер на экране: kind = person | dest | arrow | target | arrowR | null
  mark(id, kind, x, y, rot = 0, bob = false) {
    let m = this.marks[id];
    if (!kind) { if (m) m.el.style.display = 'none'; return; }
    if (!m) { m = this.marks[id] = { el: document.createElement('div'), kind: null }; m.el.className = 'mark'; this.el('marks').appendChild(m.el); }
    if (m.kind !== kind) { m.kind = kind; m.el.innerHTML = ICON[kind]; }
    m.el.classList.toggle('bob', bob);
    m.el.style.display = ''; m.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${rot.toFixed(3)}rad)`;
  }
  // --- меню
  renderMenu() {
    this.el('m-play').textContent = S.stats.trips > 0 ? 'Продолжить' : 'Играть';
    this.el('m-stats').innerHTML = S.stats.trips > 0 ? `В кошельке <b>$${S.money}</b> · поездок <b>${S.stats.trips}</b> · заработано <b>$${S.stats.earned}</b> · рейтинг <b>★ ${fmtRating(S.stats.rating)}</b>` : 'Развози пассажиров по Пальма-Бэй, копи на новые машины и улучшения.';
    this.renderCareer('m-career');
  }
  // уровень водителя, что откроет следующий, задания на сегодня (в меню и на паузе)
  renderCareer(id) {
    const c = this.H.career ? this.H.career() : null, e = this.el(id); if (!c) { e.classList.add('hide'); return; }
    const D = c.daily, left = D ? D.tasks.filter(t => !t.done).length : 0;
    e.classList.remove('hide');
    e.innerHTML = `<div class="cr-top"><div class="cr-lvl">${c.lvl}</div><div class="cr-name"><b>Уровень ${c.lvl}</b><em>${c.title}</em></div><div class="cr-xp">${c.need ? `${c.cur} / ${c.need}` : 'максимум'}</div></div>
      <div class="cr-bar"><i style="width:${Math.round(c.k * 100)}%"></i></div>
      ${c.next ? `<div class="cr-next">Уровень ${c.lvl + 1}: ${c.next}</div>` : ''}
      ${c.story ? `<div class="cr-story">${ICON.book}<span>${c.story.season === 2 ? 'Сезон 2' : 'Сюжет'}: <b>${c.story.done} из ${c.story.total}</b>${c.story.next ? (c.story.next.open ? ` · дальше — «${c.story.next.title}»` : ` · дальше — с уровня ${c.story.next.lvl}`) : ' · пройден'}</span></div>` : ''}
      ${c.shift ? `<div class="cr-shift">${ICON.clock}<span>Смена №${c.shift.n}: <b>$${c.shift.earned}</b> из $${c.shift.plan}${c.shift.done ? ' ✓' : ''} · до рассвета ${Math.floor(c.shift.left / 60)}:${String(c.shift.left % 60).padStart(2, '0')}${c.shift.fleet ? ` · автопарк: ${c.shift.fleet} ${c.shift.fleet === 1 ? 'машина' : 'машины'}, в копилке $${c.shift.bank}` : ''}</span></div>` : ''}
      ${c.city ? `<div class="cr-city">${ICON.bus}<span>Город: ${c.city}</span></div>` : ''}
      ${c.rivals ? `<div class="cr-riv">${ICON.flag}<span>Таблица дня: ${c.rivals.map(q => q.id === 'me' ? `<b>Вы $${q.sum}</b>` : `<em style="color:${q.col}">${q.name}</em> $${q.sum}`).join(' · ')}</span></div>` : ''}
      ${c.regs && c.regs.length ? `<div class="cr-regs">${ICON.heart}<span>Постоянные: ${c.regs.map(q => `<b>${q.short}</b> <em>${heartsText(q.hearts)}</em>`).join(' · ')}</span></div>` : ''}
      ${D ? `<div class="cr-h">Задания на сегодня${D.streak ? `<span>дней подряд: ${D.streak}</span>` : ''}</div>
      ${D.tasks.map(t => `<div class="cr-task${t.done ? ' done' : ''}"><span class="t">${t.text}</span><span class="r">${t.done ? '✓' : '+$' + t.pay}</span><div class="tb"><i style="width:${Math.round(Math.min(1, t.have / t.need) * 100)}%"></i></div><span class="p">${t.done ? 'выполнено' : taskProgress(t)}</span></div>`).join('')}
      <div class="cr-all${D.bonus ? ' done' : ''}">${D.bonus ? 'Все задания выполнены — до завтра!' : `Все три — ещё <b>+$${c.bonusPay}</b>${left === 1 ? ' · осталось одно' : ''}`}</div>` : ''}`;
  }
  pauseInfo(o, dist) { this.renderCareer('p-career'); const c = this.el('curr'); if (!o) { c.classList.add('hide'); return; } c.classList.remove('hide'); this.el('cu-route').textContent = routeText(o); this.el('cu-dist').textContent = dist; }
  // --- настройки
  renderSettings() {
    for (const b of this.root.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === this.tab);
    const st = S.set, body = this.el('set-body'), H = this.H;
    const slider = (id, v) => `<div class="sl" data-sl="${id}"><div class="tr"></div><div class="fi" style="width:${v * 100}%"></div><div class="kn" style="left:${v * 100}%"></div></div>`;
    const seg = (id, opts, cur) => `<div class="seg" data-seg="${id}">${opts.map(([v, l]) => `<button data-v="${v}" class="${v === cur ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    if (this.tab === 'game') body.innerHTML = `
      <div class="srow">${ICON.cam}<i class="bar"></i><span>Камера</span>${seg('cam', [['iso', 'Классика'], ['follow', 'Следом'], ['chase', 'Сзади'], ['top', 'Сверху']], st.cam || 'iso')}</div>
      <div class="srow">${ICON.cam}<i class="bar"></i><span>Масштаб камеры</span><span class="val" id="v-zoom">${Math.round(st.zoom * 100)}%</span>${slider('zoom', (st.zoom - 0.7) / 0.8)}</div>
      <div class="srow">${ICON.nav}<i class="bar"></i><span>Стрелки маршрута</span><button class="tg ${st.arrows ? 'on' : ''}" data-tg="arrows" role="switch" aria-checked="${st.arrows}" aria-label="Стрелки маршрута"></button></div>
      <div class="srow">${ICON.map}<i class="bar"></i><span>Вращение мини-карты</span><button class="tg ${st.mapRot ? 'on' : ''}" data-tg="mapRot" role="switch" aria-checked="${st.mapRot}" aria-label="Вращение мини-карты"></button></div>
      <div class="srow">${ICON.rain}<i class="bar"></i><span>Дождь</span><button class="tg ${st.rain !== false ? 'on' : ''}" data-tg="rain" role="switch" aria-checked="${st.rain !== false}" aria-label="Дождь"></button></div>
      <div class="srow">${ICON.gfx}<i class="bar"></i><span>Графика</span>${seg('quality', [['auto', 'Авто'], ['low', 'Низк.'], ['mid', 'Средн.'], ['high', 'Выс.']], st.quality)}</div>`;
    else if (this.tab === 'sound') body.innerHTML = `
      <div class="srow">${ICON.note}<i class="bar"></i><span>Музыка</span><span class="val" id="v-music">${Math.round(st.music * 100)}%</span>${slider('music', st.music)}</div>
      <div class="srow">${ICON.vol}<i class="bar"></i><span>Звуки</span><span class="val" id="v-sfx">${Math.round(st.sfx * 100)}%</span>${slider('sfx', st.sfx)}</div>`;
    else if (this.tab === 'phone') { // этап 12.1: скорость, установка, перенос сохранения
      const I = H.phoneInfo(), bn = I.bench, QN = { high: 'высокая', mid: 'средняя', low: 'низкая', min: 'мин.' }, VN = ['классика', 'следом', 'сзади', 'сверху'];
      const bText = I.msg.bench || (bn ? bn.fps.map((f, i) => `${VN[i]} <b>${f}</b>`).join(', ') + ' к/с' + (bn.rec && bn.rec !== bn.q ? (I.auto ? `; графика — ${QN[I.q]}` : `; советую «${QN[bn.rec]}»`) : '') : 'около 20 с: проедем по городу во всех видах');
      const inst = { done: ['установлена ✓', ''], prompt: ['на весь экран, без строки браузера', '<button class="sb" data-a="install">Установить</button>'], ios: ['Safari: «Поделиться» → «На экран „Домой“»', ''], frame: [`с сайта ${I.site}`, ''], other: ['меню браузера → «Установить приложение»', ''] }[I.install] || ['', ''];
      body.innerHTML = `
      <div class="srow ph">${ICON.gfx}<i class="bar"></i><span>Кадры в секунду<em class="sm">${I.fps ? `сейчас ${I.fps} · ${QN[I.q] || I.q}${I.scale < 0.999 ? ` · чёткость ${Math.round(I.scale * 100)}%` : ''}` : 'счётчик вверху экрана'}</em></span><button class="tg ${st.fps ? 'on' : ''}" data-tg="fps" role="switch" aria-checked="${!!st.fps}" aria-label="Кадры в секунду"></button></div>
      <div class="srow ph">${ICON.gauge}<i class="bar"></i><span>Тест скорости<em class="sm" id="bn-res">${bText}</em></span><button class="sb" data-a="bench">${bn ? 'Ещё раз' : 'Проверить'}</button></div>
      <div class="srow ph">${ICON.phone}<i class="bar"></i><span>На экран «Домой»<em class="sm" id="inst-t">${inst[0]}</em></span>${inst[1]}</div>
      <div class="srow ph sv">${ICON.box}<i class="bar"></i><span>Сохранение<em class="sm" id="sv-t">${I.msg.save || 'перенос в другой браузер'}</em></span>${I.pasted ? '<button class="sb" data-a="saveApply">Заменить</button>' : '<div class="sbs"><button class="sb alt" data-a="saveCopy">Скопировать</button><button class="sb alt" data-a="savePaste">Вставить</button></div>'}</div>
      ${I.gpu ? `<div class="sinfo">Видеокарта: ${I.gpu.replace(/[<>&"]/g, '')}</div>` : ''}`;
    }
    else body.innerHTML = `
      <div class="srow">${ICON.pad}<i class="bar"></i><span>На телефоне</span>${seg('touch', [['stick', 'Стик'], ['pedals', 'Руль и педали']], st.touch)}</div>
      <div class="srow col"><div class="keys"><div><kbd>W A S D</kbd>или стрелки — газ, тормоз, руль</div><div><kbd>Пробел</kbd>ручной тормоз</div><div><kbd>E</kbd>принять заказ · <kbd>H</kbd>сигнал</div><div><kbd>Esc</kbd>пауза · <kbd>K</kbd>карта · <kbd>M</kbd>музыка · <kbd>C</kbd>камера</div><div>Стик на телефоне: куда тянешь — туда едет.</div></div></div>`;
    for (const t of body.querySelectorAll('[data-tg]')) t.onclick = () => { const k = t.dataset.tg; S.set[k] = !S.set[k]; t.classList.toggle('on', S.set[k]); t.setAttribute('aria-checked', S.set[k]); H.click && H.click(); H.setting(k, S.set[k]); };
    for (const g of body.querySelectorAll('[data-seg]')) for (const b of g.querySelectorAll('button')) b.onclick = () => { const k = g.dataset.seg; S.set[k] = b.dataset.v; for (const o of g.querySelectorAll('button')) o.classList.toggle('on', o === b); H.click && H.click(); H.setting(k, S.set[k]); };
    for (const sl of body.querySelectorAll('[data-sl]')) {
      const k = sl.dataset.sl;
      const set = (e) => { const r = sl.getBoundingClientRect(); const v = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); sl.querySelector('.fi').style.width = v * 100 + '%'; sl.querySelector('.kn').style.left = v * 100 + '%'; const val = k === 'zoom' ? Math.round((0.7 + v * 0.8) * 20) / 20 : Math.round(v * 20) / 20; S.set[k] = val; const lab = this.el('v-' + k); if (lab) lab.textContent = Math.round(val * 100) + '%'; H.setting(k, val); };
      sl.onpointerdown = (e) => { sl.setPointerCapture(e.pointerId); set(e); sl.onpointermove = set; };
      sl.onpointerup = sl.onpointercancel = () => { sl.onpointermove = null; };
    }
  }
  // этап 12.2: «Безумная смена» — часы, пассажиры, деньги; «+N с» за пассажира; итог — в карточке смены
  rush(on) { this.el('rushp').classList.toggle('hide', !on); }
  rushTime(t, n, sum) {
    const s = Math.max(0, Math.ceil(t)), txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (txt !== this.rsT) { this.rsT = txt; this.el('rs-t').textContent = txt; this.el('rushp').classList.toggle('low', s <= 15); }
    const nn = `${n} пасс.`, ss = '$' + sum; if (nn !== this.rsN) { this.rsN = nn; this.el('rs-n').textContent = nn; } if (ss !== this.rsS) { this.rsS = ss; this.el('rs-sum').textContent = ss; }
  }
  rushAdd(sec) { const e = this.el('rs-add'); e.textContent = '+' + sec + ' с'; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  showRush(e) {
    const row = (t, v, cls = '') => `<div class="r2${cls ? ' ' + cls : ''}"><span>${t}</span><span>${v}</span></div>`, b = e.best;
    this.el('sc-h').textContent = e.quit ? 'Смена на время прервана' : 'Безумная смена: время вышло';
    this.el('sc-body').innerHTML = row('Пассажиров', e.n) + row('Заработано', '$' + e.sum) + (b ? row('Рекорд', `${b.n} пасс. · $${b.sum}`, 'best') : '')
      + `<div class="sc-plan${e.rec ? ' ok' : ''}">${e.rec ? 'Новый рекорд!' : e.quit ? 'Рекорд не засчитан' : 'Рекорд не побит — ещё раз?'}</div><button class="btn mint sc-again" data-a="rush">${ICON.stopw}Ещё раз</button>`;
    this.el('offer').classList.add('hide'); this.el('done').classList.add('hide');
    const c = this.el('shiftc'); c.classList.remove('hide'); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); this.syncTL(); this.shiftT = 14;
  }
  // отсчёт ночной гонки: крупно в середине экрана
  countdown(t) { const e = this.el('cd'); e.textContent = t; e.classList.remove('hide'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); clearTimeout(this.cdT); this.cdT = setTimeout(() => e.classList.add('hide'), t.length > 2 ? 1300 : 950); }
  // достижение открыто: плашка с кубком
  achPop(name, desc) { this.el('ap-n').textContent = 'Награда: ' + name; this.el('ap-d').textContent = desc; const e = this.el('achp'); e.classList.remove('hide'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); clearTimeout(this.apT); this.apT = setTimeout(() => e.classList.add('hide'), 4200); }
  // экран наград: список с прогрессом; вверху — фламинго, трамплины и рекорд смены
  renderAch(list, got, total, x) {
    this.el('ach-sum').textContent = `${got} из ${total}`;
    this.el('ach-x').innerHTML = `<span class="fl">Фламинго: <b>${x.flam} из ${x.flamOf}</b></span><span>Трамплины: <b>${x.ramps} из ${x.rampsOf}</b></span><span>Смена на время: <b>${x.rush ? `${x.rush.n} пасс. · $${x.rush.sum}` : '—'}</b></span>`;
    const fmt = (v, a) => (a.unit === 'км' || a.unit === 'с' ? String(Math.round(v * 10) / 10).replace('.', ',') : Math.round(v)) + (a.unit && a.unit !== '×' ? ' ' + a.unit : '');
    this.el('ach-list').innerHTML = list.map(({ a, have, done }) => `<div class="ach${done ? ' done' : ''}"><i class="ic">${ICON.cup}</i><div class="tx"><b>${a.name}</b><span>${a.desc}</span>
      <div class="pb"><i style="width:${Math.round(Math.min(1, have / a.need) * 100)}%"></i></div><em>${done ? 'получено' : `${a.unit === '×' ? '×' : ''}${fmt(have, a)} из ${a.unit === '×' ? '×' : ''}${fmt(a.need, a)}`}</em></div></div>`).join('');
  }
  // счётчик кадров (этап 12.1): цифра, уровень графики, чёткость; цвет — хорошо, терпимо, мало
  showFps(on) { this.el('fps').classList.toggle('hide', !on); }
  setFps(fps, q, scale, auto) {
    const e = this.el('fps'), QN = { high: 'выс.', mid: 'средн.', low: 'низк.', min: 'мин.' };
    e.textContent = `${fps} к/с · ${QN[q] || q}${auto ? ' авто' : ''}${scale < 0.999 ? ` · ${Math.round(scale * 100)}%` : ''}`;
    e.className = 'fps' + (fps < 30 ? ' bad' : fps < 50 ? ' mid' : '');
  }
  // проверка скорости: карточка с видом и полоской
  bench(on) { this.el('bench').classList.toggle('hide', !on); this.root.classList.toggle('benching', !!on); }
  benchStep(i, n, name) { this.el('bn-v').textContent = `${name} · ${i + 1} из ${n}`; }
  benchProg(k) { this.el('bn-fill').style.width = Math.round(Math.min(1, k) * 100) + '%'; }
  previewRect() { const r = this.el('preview').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }
  // --- магазин
  renderShop() {
    const id = this.shopSel, c = CARS[id], owned = S.owned.includes(id), lvl = this.H.career ? this.H.career().lvl : 99;
    { const t = this.place ? this.place.name : 'Магазин авто', e = this.el('sh-head'); e.textContent = t; e.classList.toggle('long', t.length > 15); } // у автосалона в городе — его имя
    this.el('sh-name').textContent = c.name; this.el('sh-name').classList.toggle('long', c.name.length > 9);
    { // чем питается и на сколько хватает (в игровых километрах, как на карточке заказа)
      const km = (m) => Math.round(m * 0.0025), ev = c.energy === 'ev', hy = c.energy === 'hybrid';
      this.el('sh-en-i').innerHTML = ev || hy ? ICON.bolt : ICON.fuel; this.el('sh-en-r').className = 'stat en' + (ev ? ' ev' : hy ? ' hy' : '');
      this.el('sh-en').textContent = ev ? `Электро · ${km(c.erange)} км` : hy ? `Гибрид · ${km(c.erange)} + ${km(c.range)} км` : `Бензин · ${km(c.range)} км`; }
    this.el('sh-seats').textContent = `${c.seats} ${c.seats < 5 ? 'пассажира' : 'пассажиров'}`; this.el('sh-kmh').textContent = `${c.kmh} км/ч`;
    const b = this.el('sh-btn'), n = this.el('sh-note');
    b.className = 'btn';
    if (owned && S.car === id) { b.innerHTML = 'В гараже · выбрана'; b.classList.add('lock'); n.textContent = ''; }
    else if (owned) { b.innerHTML = `${ICON.ok}<i class="bar"></i>Выбрать`; b.classList.add('mint'); n.textContent = 'Машина уже ваша'; }
    else if (c.lvl && lvl < c.lvl) { b.innerHTML = `${ICON.lock}<i class="bar"></i>С уровня ${c.lvl}`; b.classList.add('lock'); n.textContent = `Цена $${c.price} · ваш уровень ${lvl}`; }
    else if (S.money >= c.price) { b.innerHTML = `Купить за $${c.price}`; b.classList.add('mint'); n.textContent = `Останется $${S.money - c.price}`; }
    else { b.innerHTML = `${ICON.lock}<i class="bar"></i>Купить за $${c.price}`; b.classList.add('lock'); n.textContent = `Не хватает $${c.price - S.money}`; }
    { // автопарк (этап 11.7): у купленной машины, на которой сам не ездишь, — водитель
      const f = this.el('sh-fleet'), F = this.H.fleetInfo ? this.H.fleetInfo(id) : null;
      const on = !!F && owned && S.car !== id; this.root.querySelector('.shop-info').classList.toggle('fl-on', on); // с кнопкой автопарка панель плотнее
      if (!on) f.classList.add('hide');
      else { f.classList.remove('hide'); f.className = 'btn fl' + (F.on ? ' on' : F.can ? ' mint' : ' lock'); n.textContent = ''; // вместо «Машина уже ваша» — кнопка автопарка
        f.innerHTML = F.on ? `Водитель работает · +$${F.net} за смену · снять` : F.can ? `Нанять водителя · +$${F.net} за смену` : F.why; }
    }
    this.el('sh-cars').classList.toggle('many', CAR_ORDER.length > 3); this.el('sh-cars').classList.toggle('lots', CAR_ORDER.length > 6);
    this.el('sh-cars').innerHTML = CAR_ORDER.map(k => { const q = CARS[k], ow = S.owned.includes(k); return `<button class="carc ${k === id ? 'on' : ''}" data-car="${k}"><div><b>${q.name}</b><span>${ow ? (S.car === k ? 'В гараже' : 'Куплена') : q.lvl && lvl < q.lvl ? `<i class="bar"></i>ур. ${q.lvl}` : `<i class="bar"></i>$${q.price}`}</span></div>${this.thumbs[k] ? `<img src="${this.thumbs[k]}" alt="">` : ''}</button>`; }).join('');
    for (const el of this.el('sh-cars').querySelectorAll('[data-car]')) el.onclick = () => { this.shopSel = el.dataset.car; this.H.click && this.H.click(); this.renderShop(); this.H.shopShow(this.shopSel); };
    { const st = this.el('sh-cars'), on = st.querySelector('.carc.on'); if (on && st.scrollWidth > st.clientWidth) st.scrollLeft = on.offsetLeft - (st.clientWidth - on.offsetWidth) / 2; } // лента прокручивается: выбранная машина — посередине
    for (const e of this.root.querySelectorAll('.wal-v')) e.textContent = '$' + this.moneyShown;
  }
  shopAction() { const id = this.shopSel, c = CARS[id], lvl = this.H.career ? this.H.career().lvl : 99; if (S.owned.includes(id)) { if (S.car !== id) this.H.select(id); } else if (S.money >= c.price && !(c.lvl && lvl < c.lvl)) this.H.buy(id); else { this.H.deny && this.H.deny(); const b = this.el('sh-btn'); b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 220 }); } }
  // --- гараж
  renderGarage() {
    const car = S.car, up = S.up[car], k = this.garSel, U = UPG[k], lv = up[k];
    const rp = this.H.repairInfo ? this.H.repairInfo() : { n: 0, damage: 0, price: 0, speed: 0, tips: 0 }; // кузов: вмятины, цена ремонта, чем он мешает
    const li = this.H.lookInfo(), lk = k === 'look'; // краска и диски этой машины
    const wi = this.H.washInfo ? this.H.washInfo() : { d: 0, pct: 0, price: 0, tips: 0 }; // грязь и цена мойки (этап 11.11)
    const nm = (list, id) => (list.find(q => q.id === id) || list[0]).name;
    const lookName = li.cur.paint === 'stock' && li.cur.rim === 'stock' ? 'заводской вид' : (li.cur.paint === 'stock' ? 'диски: ' + nm(RIMS, li.cur.rim) : nm(PAINTS, li.cur.paint) + (li.cur.rim === 'stock' ? '' : ' · ' + nm(RIMS, li.cur.rim))).toLowerCase();
    if (!lk && this.lookSel) { this.lookSel = null; this.H.lookPreview(); } // ушёл с покраски, не применив, — машина снова как была
    this.root.querySelector('.g-det').classList.toggle('lk', lk); this.el('g-look').classList.toggle('hide', !lk);
    for (const id of ['g-pic', 'g-lv', 'g-pct']) this.el(id).classList.toggle('hide', lk);
    this.el('g-car').textContent = CARS[car].name;
    // место в городе: автосервис — только улучшения, детейлинг — ремонт и покраска; из меню — всё
    const mode = this.garMode || 'all', ups = mode !== 'detail', body = mode !== 'service';
    { const t = mode === 'all' ? 'Улучшения' : this.place ? this.place.name : mode === 'detail' ? 'Детейлинг' : 'Автосервис', e = this.el('g-head'); e.textContent = t; e.classList.toggle('long', t.length > 15); }
    this.el('g-list').innerHTML = (ups ? UPG_ORDER.map(q => `<button class="g-item ${q === k ? 'on' : ''}" data-up="${q}" style="--bgc:${q === k ? '#62eeae' : '#3c1a2b'}">${ICON[q]}<i class="bar"></i><div>${UPG[q].name}<small>ур. ${up[q] + 1} из 4</small></div>${ICON.chev}</button>`).join('') : '')
      + (body ? `<button class="g-item ${k === 'repair' ? 'on' : ''}${rp.n ? ' warn' : ''}" data-up="repair" style="--bgc:${k === 'repair' ? '#62eeae' : '#3c1a2b'}">${ICON.repair}<i class="bar"></i><div>Ремонт<small>${rp.n ? 'вмятин: ' + rp.n : 'кузов цел'}</small></div>${ICON.chev}</button>`
      + (mode === 'detail' ? `<button class="g-item ${k === 'wash' ? 'on' : ''}${wi.tips ? ' warn' : ''}" data-up="wash" style="--bgc:${k === 'wash' ? '#62eeae' : '#3c1a2b'}">${ICON.wash}<i class="bar"></i><div>Мойка<small>${wi.pct >= 2 ? 'грязь: ' + wi.pct + '%' : 'машина чистая'}</small></div>${ICON.chev}</button>` : '') // мойка — только в детейлинге (этап 11.11)
      + `<button class="g-item ${k === 'look' ? 'on' : ''}" data-up="look" style="--bgc:${k === 'look' ? '#62eeae' : '#3c1a2b'}">${ICON.paint}<i class="bar"></i><div>Покраска<small>${lookName}</small></div>${ICON.chev}</button>` : '')
      + (mode === 'service' ? `<div class="g-note">Ремонт и покраска — в детейлинге</div>` : mode === 'detail' ? `<div class="g-note">Улучшения — в автосервисе</div>` : '');
    for (const el of this.el('g-list').querySelectorAll('[data-up]')) el.onclick = () => { this.garSel = el.dataset.up; this.H.click && this.H.click(); this.renderGarage(); this.H.garageShow(this.garSel); };
    this.el('g-dots').classList.toggle('hide', k === 'repair' || k === 'wash' || lk);
    if (lk) { // покраска и диски: выбор сразу виден на машине, платишь — когда применяешь
      const cur = li.cur, sel = this.lookSel || (this.lookSel = { paint: cur.paint, rim: cur.rim });
      const hex = (c) => '#' + c.toString(16).padStart(6, '0');
      const sw = (list, key, stock) => list.map(q => `<button class="sw${q.id === sel[key] ? ' on' : ''}${q.col == null ? ' fac' : ''}" data-sw="${key}:${q.id}" style="--c:${hex(q.col == null ? stock : q.col)}" aria-label="${q.name}"></button>`).join('');
      this.el('g-title').textContent = 'Покраска и диски';
      this.el('g-look').innerHTML = `<div class="lk-l">Кузов<i class="bar c"></i><b>${nm(PAINTS, sel.paint)}</b></div><div class="sw-row">${sw(PAINTS, 'paint', li.stock.body)}</div><div class="lk-l">Диски<i class="bar c"></i><b>${nm(RIMS, sel.rim)}</b></div><div class="sw-row">${sw(RIMS, 'rim', li.stock.rim)}</div>`;
      for (const el of this.el('g-look').querySelectorAll('[data-sw]')) el.onclick = () => { const [key, id] = el.dataset.sw.split(':'); sel[key] = id; this.H.click && this.H.click(); this.H.lookPreview(sel.paint, sel.rim); this.renderGarage(); };
      const cost = li.cost(sel.paint, sel.rim), same = sel.paint === cur.paint && sel.rim === cur.rim;
      this.el('g-stat').textContent = `Краска — $${li.prices.paint} · диски — $${li.prices.rims}`;
      const b = this.el('g-btn'); b.className = 'btn';
      if (same) { b.textContent = 'Выберите цвет'; b.classList.add('lock'); }
      else if (!cost) { b.textContent = 'Вернуть бесплатно'; b.classList.add('mint'); }
      else if (S.money >= cost) { b.textContent = `Применить за $${cost}`; b.classList.add('mint'); }
      else { b.innerHTML = `${ICON.lock}<i class="bar c"></i>Нужно $${cost}`; b.classList.add('lock'); }
      for (const e of this.root.querySelectorAll('.wal-v')) e.textContent = '$' + this.moneyShown;
      return;
    }
    if (k === 'wash') { // мойка (этап 11.11): цена — по грязи
      this.el('g-title').textContent = 'Мойка'; this.el('g-pic').innerHTML = PIC.wash;
      this.el('g-lv').textContent = wi.price ? `Грязь: ${wi.pct}%` : 'Машина чистая';
      this.el('g-stat').textContent = wi.tips ? `Чаевые\u00a0−${wi.tips}%` : wi.price ? 'Чаевые пока в норме' : 'Блестит!';
      this.el('g-pct').textContent = wi.price ? `$${wi.price}` : '✓';
      const b = this.el('g-btn'); b.className = 'btn';
      if (!wi.price) { b.textContent = 'Мыть нечего'; b.classList.add('lock'); }
      else if (S.money >= wi.price) { b.textContent = `Помыть за $${wi.price}`; b.classList.add('mint'); }
      else { b.innerHTML = `${ICON.lock}<i class="bar c"></i>Нужно $${wi.price}`; b.classList.add('lock'); }
      for (const e of this.root.querySelectorAll('.wal-v')) e.textContent = '$' + this.moneyShown;
      return;
    }
    if (k === 'repair') { // ремонт кузова: платный, цена — по повреждению
      this.el('g-title').textContent = 'Ремонт кузова'; this.el('g-pic').innerHTML = PIC.repair;
      this.el('g-lv').textContent = rp.n ? `Вмятин: ${rp.n}` : 'Кузов цел';
      this.el('g-stat').textContent = rp.n ? `Скорость\u00a0−${rp.speed}% · чаевые\u00a0−${rp.tips}%` : 'Скорость и чаевые — в норме';
      this.el('g-pct').textContent = rp.n ? `$${rp.price}` : '✓';
      const b = this.el('g-btn'); b.className = 'btn';
      if (!rp.n) { b.textContent = 'Чинить нечего'; b.classList.add('lock'); }
      else if (S.money >= rp.price) { b.textContent = `Починить за $${rp.price}`; b.classList.add('mint'); }
      else { b.innerHTML = `${ICON.lock}<i class="bar c"></i>Нужно $${rp.price}`; b.classList.add('lock'); }
      for (const e of this.root.querySelectorAll('.wal-v')) e.textContent = '$' + this.moneyShown;
      return;
    }
    this.el('g-title').textContent = U.levels[Math.min(3, lv + (lv < 3 ? 1 : 0))];
    this.el('g-pic').innerHTML = PIC[k];
    this.el('g-dots').innerHTML = [0, 1, 2, 3].map(i => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('');
    const b = this.el('g-btn'); b.className = 'btn';
    if (lv >= 3) { this.el('g-lv').textContent = 'Уровень 4 — максимум'; this.el('g-stat').textContent = U.stat; this.el('g-pct').textContent = `+${U.pct * 3}%`; b.textContent = 'Установлено'; b.classList.add('lock'); }
    else {
      const price = U.price[lv];
      this.el('g-lv').textContent = `Уровень ${lv + 1} → ${lv + 2}`; this.el('g-stat').textContent = U.stat; this.el('g-pct').textContent = `+${U.pct}%`;
      if (S.money >= price) { b.textContent = `Улучшить за $${price}`; b.classList.add('mint'); } else { b.innerHTML = `${ICON.lock}<i class="bar c"></i>Нужно $${price}`; b.classList.add('lock'); }
    }
    for (const e of this.root.querySelectorAll('.wal-v')) e.textContent = '$' + this.moneyShown;
  }
  help(touch) {
    this.el('help-body').innerHTML = touch
      ? '<p>Тяни <b>стик</b> слева — машина едет туда, куда тянешь. <b>Тормоз</b> справа, рядом — <b>ручник</b> для заносов.</p><p>Жми <b>«Принять»</b>, когда придёт заказ, и езжай по <b>мятным стрелкам</b>.</p><p>Остановись в <b>мятной рамке</b> у бордюра — пассажир сядет или выйдет сам. Довёз быстро и без аварий — получи чаевые.</p><p>На <b>красный</b> не езди и не бейся, когда рядом полиция: оштрафуют. Следи за <b>баком</b> или <b>батареей</b> — заправки и зарядки есть на карте.</p><p>Нажми на <b>мини-карту</b> — откроется карта. На ней места для машины: <b>детейлинг</b> чинит и красит, <b>автосервис</b> ставит улучшения, <b>автосалон</b> продаёт машины.</p><p><b>Задания на день</b> и уровень водителя — в меню и на паузе.</p>'
      : '<p><b>W A S D</b> или стрелки — газ, тормоз, руль. <b>Пробел</b> — ручник.</p><p>Жми <b>E</b>, когда придёт заказ, и езжай по <b>мятным стрелкам</b>.</p><p>Остановись в <b>мятной рамке</b> у бордюра — пассажир сядет или выйдет сам. Довёз быстро и без аварий — получи чаевые.</p><p>На <b>красный</b> не езди и не бейся, когда рядом полиция: оштрафуют. Следи за <b>баком</b> или <b>батареей</b> — заправки и зарядки есть на карте.</p><p><b>K</b> или клик по <b>мини-карте</b> — карта города. На ней места для машины: <b>детейлинг</b> чинит и красит, <b>автосервис</b> ставит улучшения, <b>автосалон</b> продаёт машины.</p><p><b>Задания на день</b> и уровень водителя — в меню и на паузе.</p>';
    this.screen('help');
  }
}
void $;
