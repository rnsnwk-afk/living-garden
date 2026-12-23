import { $, load, store, toast, icons, calm } from './kit.js';
import { group, slider, choice, cards, toggle, button, row, note, onFrame, quiet, film, isFilming, png, fail, fullscreen } from './studio.js';
import { random, seed } from './rng.js';
import { PLANTS } from './plants.js';
import { SEASONS, HOURS, toward, createWind, step } from './seasons.js';
import { createRenderer } from './render.js';

const KEY = 'sad', LIMIT = 90, canvas = $('canvas'), view = $('.view');
const render = createRenderer(canvas);
if (!render) fail('Сад не запустился', 'Этому браузеру не хватает WebGL2. Обновите его или откройте страницу в другом.');

const saved = load(KEY, null), names = Object.keys(PLANTS);
const state = { kind: 'sakura', season: 'auto', hour: 'day', breeze: 35, ...saved?.set };
if (state.season !== 'auto' && !SEASONS[state.season]) state.season = 'auto';
if (state.hour !== 'auto' && !HOURS[state.hour]) state.hour = 'day';
let season = state.season === 'auto' ? 0.45 : SEASONS[state.season].at, hour = state.hour === 'auto' ? 7 : HOURS[state.hour].at;
let garden = [], time = 0, playing = true, area = null;
const wind = createWind();
const save = () => { clearTimeout(save.t); save.t = setTimeout(() => store(KEY, { set: state, plants: garden.map(({ kind, seed: s, x, y }) => [kind, s, +x.toFixed(4), +y.toFixed(4)]) }), 400); };

// --- посадка ---
const ratio = () => (area ? area.width / (area.height - low()) : 0.5);
const zoom = () => Math.min(1, Math.max(0.78, 0.62 + ratio() * 0.3));
function plant(kind, x, y, { grown = false, wait = 0, id = seed() } = {}) {
  const item = { kind, seed: id, x, y, m: render.plant(kind, id), born: grown ? time - 60 : time + wait };
  garden.push(item);
  if (garden.length > LIMIT) garden.shift().m.drop();
  save();
  refresh();
  return item;
}
/** Сажает несколько растений вразброс: деревья дальше, цветы ближе. */
function sow(count, r = random(seed()), list = null) {
  const half = ratio() / 2;
  let spot = r();
  for (let i = 0; i < count; i++) {
    const kind = list ? list[i % list.length] : r.pick(names), tree = PLANTS[kind].tree;
    spot = (spot + 0.382 + r.range(-0.05, 0.05)) % 1;
    plant(kind, (spot * 2 - 1) * half * 0.88, tree ? r.range(0.1, 0.27) : r.range(0.012, 0.1), { wait: i * 0.35 });
  }
}
const low = () => (document.body.classList.contains('quiet') || !area?.bottom ? 0 : base);
let base = 0;

// --- касания: тап сажает, взмах поднимает ветер ---
const fingers = new Map();
canvas.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch {} fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, px: e.clientX, at: performance.now(), far: 0 }); });
canvas.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const box = canvas.getBoundingClientRect(), dx = e.clientX - f.px;
  f.px = e.clientX;
  f.far = Math.max(f.far, Math.hypot(e.clientX - f.x, e.clientY - f.y));
  if (f.far > 12) wind.gust((e.clientX - box.left) / box.width, Math.max(-0.5, Math.min(0.5, (dx / box.width) * 5)));
});
canvas.addEventListener('pointerup', (e) => {
  const f = fingers.get(e.pointerId);
  fingers.delete(e.pointerId);
  if (!f || f.far > 12 || performance.now() - f.at > 700) return;
  if (document.body.classList.contains('quiet')) { quiet(false); return; }
  hint(false);
  const box = canvas.getBoundingClientRect(), tall = box.height - low(), y = (box.bottom - low() - e.clientY) / tall, x = (e.clientX - box.left - box.width / 2) / tall, tree = PLANTS[state.kind].tree;
  plant(state.kind, x, y > 0.285 ? (tree ? 0.12 + Math.random() * 0.14 : 0.02 + Math.random() * 0.06) : Math.max(0.004, y));
  chime(x / ratio() + 0.5);
  if (!tree && (season < PLANTS[state.kind].span[0] || season > PLANTS[state.kind].span[1])) toast(season > 2.7 || season < 0.2 ? 'Зимой цветы спят. Этот взойдёт весной' : `${PLANTS[state.kind].name}: посажено, зацветёт в своё время`);
});
canvas.addEventListener('pointercancel', (e) => fingers.delete(e.pointerId));

// --- тихий звон при посадке ---
let sound = null, ring = saved?.ring ?? true;
function chime(at) {
  if (!ring) return;
  try {
    sound ??= new AudioContext();
    sound.resume();
    const scale = [0, 2, 4, 7, 9, 12, 14, 16], f = 392 * 2 ** (scale[Math.min(7, Math.max(0, Math.floor(at * 8)))] / 12), t = sound.currentTime;
    for (const [k, power, long] of [[1, 0.09, 1.5], [2.76, 0.03, 0.7], [5.4, 0.012, 0.35]]) {
      const o = sound.createOscillator(), g = sound.createGain();
      o.frequency.value = f * k;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(power, t + 0.006);
      g.gain.exponentialRampToValueAtTime(1e-4, t + long);
      o.connect(g).connect(sound.destination);
      o.start(t);
      o.stop(t + long);
    }
  } catch {}
}

// --- настройки ---
const ui = {};
const pick = (list) => Object.fromEntries(list.map((k) => [k, PLANTS[k].name])), trees = names.filter((k) => PLANTS[k].tree), flowers = names.filter((k) => !PLANTS[k].tree);
const choose = (kind) => { state.kind = kind; ui.trees.set(kind); ui.flowers.set(kind); save(); };
group('Растения', 'leaf', ui.trees = cards('Деревья', pick(trees), { value: state.kind, on: choose }), ui.flowers = cards('Цветы', pick(flowers), { value: state.kind, on: choose }));
const timed = (list) => [...Object.entries(list).map(([k, v]) => [k, v.name]), ['auto', 'По кругу']];
group('Время', 'sun',
  ui.season = choice('Время года', timed(SEASONS), { value: state.season, on: (v) => { state.season = v; save(); } }),
  ui.hour = choice('Время суток', timed(HOURS), { value: state.hour, on: (v) => { state.hour = v; save(); } }));
group('Ветер', 'wave',
  slider('Ветер', { value: state.breeze, text: (v) => (v < 5 ? 'штиль' : v < 40 ? 'лёгкий' : v < 75 ? 'свежий' : 'сильный'), on: (v) => { state.breeze = v; save(); } }),
  toggle('Звон при посадке', { value: ring, on: (v) => { ring = v; store(KEY, { ...load(KEY, {}), ring: v }); } }),
  note('Проведите по саду, и пройдёт порыв ветра.'));
group('Сад', 'download',
  row(button('Посадить 8 растений', 'dice', () => { hint(false); sow(8); }, 'main'), button('Новый сад', 'trash', fresh)),
  row(button('Картинка', 'image', () => picture()), button('Обои 4K', 'screen', () => picture(3840, 2160)), button('Видео, 10 секунд', 'video', () => film(canvas, name(), { seconds: 10 }))));

function fresh() {
  if (!garden.length) return;
  const old = garden;
  garden = [];
  save(); refresh();
  toast('Сад пуст', { label: 'Вернуть', run: () => { garden = [...old, ...garden]; save(); refresh(); } });
}
const name = () => `sad-${new Date().toISOString().slice(0, 10)}`;
const scene = () => ({ plants: garden, season, hour, time, lean: wind.lean, zoom: zoom() });
async function picture(w, h) {
  const k = 3200 / Math.max(canvas.width, canvas.height), out = render.picture(scene(), w || Math.round(canvas.width * k), h || Math.round(canvas.height * k));
  if (!out) return toast('Не хватило памяти на картинку');
  await png(out, `${name()}.png`);
}
function hint(on) { $('.hint').classList.toggle('on', on); }
function refresh() { $('#undo').disabled = !garden.length; }

$('#undo').onclick = () => { const last = garden.pop(); if (!last) return; save(); refresh(); toast(`Убрано: ${PLANTS[last.kind].name.toLowerCase()}`, { label: 'Вернуть', run: () => { garden.push(last); save(); refresh(); } }); };
$('#dice').onclick = () => { hint(false); sow(5); };
$('#full').onclick = () => { quiet(true); toast('Коснитесь экрана, чтобы вернуть кнопки'); };
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input,textarea')) return;
  const list = [...Object.keys(SEASONS), 'auto'], n = +e.key;
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); $('#undo').click(); }
  else if (e.ctrlKey || e.metaKey || e.altKey) return;
  else if (n >= 1 && n <= 5) { state.season = list[n - 1]; ui.season.set(state.season); save(); }
  else if (e.code === 'Space' && !e.target.closest?.('button')) { e.preventDefault(); playing = !playing; }
  else if (e.code === 'KeyR') sow(5);
  else if (e.code === 'KeyH') quiet(!document.body.classList.contains('quiet'));
  else if (e.code === 'KeyF') fullscreen();
  else if (e.code === 'Escape') quiet(false);
});
icons();

let last = performance.now(), slow = 0, limit = 2;
onFrame((a) => {
  // мир стоит над строкой вкладок, открытая вкладка его не сдвигает
  const tabs = $('.tabs').getBoundingClientRect(), panel = $('.panel').getBoundingClientRect();
  base = a.bottom ? Math.max(0, panel.bottom - tabs.top - 14) : 0;
  view.style.setProperty('--low', `${base}px`);
  area = a;
});
function tick(now) {
  requestAnimationFrame(tick);
  const raw = (now - last) / 1000, dt = Math.min(0.1, raw);
  last = now;
  if (document.hidden || !area) return;
  slow = raw < 0.2 ? slow * 0.97 + (raw > 0.026 ? 0.03 : 0) : slow;
  if (slow > 0.8 && limit > 1 && !isFilming()) { limit = limit > 1.5 ? 1.5 : 1; slow = 0; }
  render.fit(limit);
  if (playing) {
    time += dt;
    season = state.season === 'auto' ? (season + dt / 16) % 4 : toward(season, SEASONS[state.season].at, 4, dt * 0.62);
    hour = state.hour === 'auto' ? (hour + dt * 0.42) % 24 : toward(hour, HOURS[state.hour].at, 24, dt * 4.2);
    wind.step(dt, time, (state.breeze / 100) * (calm ? 0.25 : 0.62));
  }
  const s = canvas.width / area.width;
  render.draw(scene(), { width: canvas.width, height: canvas.height, low: low() * s });
  document.documentElement.style.setProperty('--over', hour > 18.4 || hour < 6.6 ? '#fff' : '#0d2438');
}
function begin() {
  if (!area) return requestAnimationFrame(begin);
  render.fit(2);
  const list = (saved?.plants || []).filter((q) => Array.isArray(q) && PLANTS[q[0]] && Number.isFinite(q[2] + q[3])).slice(-LIMIT);
  if (list.length) list.forEach(([kind, id, x, y], i) => plant(kind, x, y, { id: String(id), wait: Math.min(2.5, i * 0.05) - 1 }));
  else {
    const half = ratio() / 2, wide = ratio() > 1;
    [['birch', -0.68, 0.24], ['fir', 0.74, 0.26], ['sakura', -0.22, 0.15], ...(wide ? [['maple', 0.4, 0.2], ['willow', -0.86, 0.1]] : []), ['willow', 0.62, 0.115], ['tulip', -0.6, 0.05], ['poppy', -0.12, 0.028], ['daisy', 0.22, 0.05], ['lavender', 0.55, 0.02], ['bell', -0.82, 0.014], ['daisy', -0.36, 0.012]].forEach(([kind, x, y], i) => plant(kind, x * half, y, { id: `первый${i}`, wait: 0.2 + i * 0.28 }));
    hint(true);
  }
  requestAnimationFrame(tick);
  const all = [...trees, ...flowers], pictures = [];
  const next = () => { const i = pictures.length; if (i === all.length) return; pictures.push(render.thumb(all[i], 208, 124).toDataURL()); (i < trees.length ? ui.trees : ui.flowers).pictures(i < trees.length ? pictures : pictures.slice(trees.length)); setTimeout(next, 70); };
  setTimeout(next, 700);
}
if (render) begin();
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
