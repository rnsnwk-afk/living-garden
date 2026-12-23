// Рост растений: из зерна получаются ветви и листья. Без экрана и браузера.
// Основание в точке (0, 0), вверх положительное y. Высота экрана равна единице.
import { random } from './rng.js';

// Рисунок листа или цветка в шейдере
export const SHAPE = { sprig: 0, small: 1, maple: 2, needle: 3, willow: 4, blossom: 5, apple: 6, poppy: 10, daisy: 11, tulip: 12, sunflower: 13, lavender: 14, bell: 15, blade: 16 };
// Когда видно: весной и летом листья, весной цвет, осенью плоды, хвоя всегда, опавшее на земле
export const LIFE = { leaf: 0, bloom: 1, fruit: 2, ever: 3, litter: 4, petals: 5, flower: 6 };

const tree = (name, o) => ({ name, tree: true, ...o }), flower = (name, o) => ({ name, tree: false, ...o });
export const PLANTS = {
  sakura: tree('Сакура', { high: 0.33, wide: 0.017, levels: 5, kids: [2, 3], spread: 0.62, ratio: 0.79, curl: 0.17, up: 0.1, droop: 0.02, side: 0.3, leaf: 'small', size: 0.0145, dense: 1, bloom: 2.6, bark: ['#4d3430', '#8a625a'], colors: ['#a8c96a', '#5f9a4a', '#e8893a', '#c9482f'], petal: ['#ffd3e2', '#ff8db5'] }),
  oak: tree('Дуб', { high: 0.35, wide: 0.026, levels: 5, kids: [2, 4], spread: 0.7, ratio: 0.78, curl: 0.12, up: 0.06, droop: 0, side: 0.35, leaf: 'sprig', size: 0.021, dense: 2.3, bark: ['#4a3626', '#8b6a4a'], colors: ['#a5cf4d', '#3f8f38', '#d98a26', '#a85a1f'] }),
  birch: tree('Берёза', { high: 0.46, wide: 0.0125, levels: 2, leader: 15, kids: [2, 3], spread: 0.5, ratio: 0.6, curl: 0.1, up: 0.02, droop: 0.14, side: 0.7, leaf: 'small', size: 0.0132, dense: 3.4, bark: ['#d9d6cf', '#fbfaf6'], marks: 1, colors: ['#b9dc5c', '#5ba83f', '#ffd23f', '#f0a91c'] }),
  maple: tree('Клён', { high: 0.36, wide: 0.021, levels: 5, kids: [2, 3], spread: 0.66, ratio: 0.8, curl: 0.1, up: 0.05, droop: 0.01, side: 0.6, inner: 2, leaf: 'maple', size: 0.0185, dense: 2.2, bark: ['#54443a', '#8f7a68'], colors: ['#b6d65a', '#4f9a3c', '#ff5a1f', '#d5202a'] }),
  apple: tree('Яблоня', { high: 0.25, wide: 0.018, levels: 5, kids: [2, 3], spread: 0.72, ratio: 0.8, curl: 0.16, up: 0.08, droop: 0.02, side: 0.35, leaf: 'sprig', size: 0.018, dense: 2, bloom: 1.5, fruit: 26, bark: ['#4c3a2e', '#836a55'], colors: ['#a9d055', '#4a9440', '#e0b03a', '#c9792a'], petal: ['#ffffff', '#ffc4d6'] }),
  willow: tree('Ива', { high: 0.29, wide: 0.022, levels: 3, kids: [3, 4], spread: 0.62, ratio: 0.74, curl: 0.12, up: 0.1, droop: 0, side: 0.3, strands: true, leaf: 'willow', size: 0.0125, dense: 1, bark: ['#50443a', '#8c7c68'], colors: ['#c8e06a', '#74a845', '#e8c93c', '#cfa22f'] }),
  fir: tree('Ель', { high: 0.44, wide: 0.0135, fir: true, leaf: 'needle', size: 0.03, bark: ['#43312a', '#6f5546'], colors: ['#3f8f5a', '#1f6b45', '#1f6b45', '#17583a'] }),
  poppy: flower('Мак', { head: 'poppy', stems: [2, 4], high: [0.075, 0.12], size: 0.026, leaves: 2, span: [0.55, 2.2], heads: ['#ff3b1f', '#ff5a3c', '#e81e2c'], heart: '#221018', colors: ['#7fb858', '#4f8f45', '#b98f3a', '#8f6a2f'] }),
  daisy: flower('Ромашка', { head: 'daisy', stems: [3, 6], high: [0.05, 0.095], size: 0.02, leaves: 1, span: [0.5, 2.45], heads: ['#ffffff', '#fff7f0'], heart: '#ffc21a', colors: ['#8cc95a', '#4f9a45', '#b99a3a', '#8f7434'] }),
  tulip: flower('Тюльпан', { head: 'tulip', stems: [2, 4], high: [0.07, 0.105], size: 0.024, leaves: 2, broad: 1.6, span: [0.3, 1.75], heads: ['#ff3f5e', '#ffb800', '#ff7ab0', '#a03fe0', '#ff6a2b'], heart: '#fff0b0', colors: ['#7cc06a', '#4c9a55', '#b99a3a', '#8f7434'] }),
  sunflower: flower('Подсолнух', { head: 'sunflower', stems: [1, 2], high: [0.17, 0.25], size: 0.043, leaves: 5, broad: 0.7, span: [0.9, 2.5], heads: ['#ffc400', '#ffab00'], heart: '#5a2f12', colors: ['#8cc04a', '#4f8f35', '#c09030', '#8a6428'] }),
  lavender: flower('Лаванда', { head: 'lavender', stems: [8, 13], high: [0.065, 0.11], size: 0.0046, leaves: 0, spike: 8, span: [0.7, 2.35], heads: ['#8f6bff', '#a87bff', '#7a5af0'], heart: '#d9c8ff', colors: ['#8fb87a', '#6f9a68', '#a8a070', '#8f8a68'] }),
  bell: flower('Колокольчик', { head: 'bell', stems: [2, 4], high: [0.07, 0.115], size: 0.0165, leaves: 2, bells: 4, span: [0.65, 2.2], heads: ['#4a7bff', '#6f8dff', '#8a6bff'], heart: '#e6ecff', colors: ['#83bf5e', '#4c9348', '#b0983e', '#8a7236'] }),
};

/** Растение целиком: branches по 8 чисел (x0, y0, x1, y1, w0, w1, начало, длительность), leaves по 8 (x, y, размер, угол, начало, случай, рисунок, жизнь). */
export function grow(kind, seed) {
  const p = PLANTS[kind], r = random(`${kind} ${seed}`), B = [], L = [];
  const leaf = (x, y, size, angle, t, shape, life) => L.push(x, y, size, angle, t, r(), SHAPE[shape], LIFE[life]);
  const segment = (x0, y0, x1, y1, w0, w1, t, d) => B.push(x0, y0, x1, y1, w0, w1, t, d);
  const tuft = (x, y, a, t, k = 1) => {
    const n = p.dense * k;
    for (let i = 0; i < n && (i + 1 <= n || r.chance(n - i)); i++) leaf(x + r.gauss() * p.size * 0.9, y + r.gauss() * p.size * 0.9, p.size * r.range(0.75, 1.3), a + r.range(-1.3, 1.3), t + r.range(0.1, 0.9), p.leaf, 'leaf');
    if (p.bloom) for (let i = 0; i < p.bloom * k; i++) leaf(x + r.gauss() * p.size * 1.15, y + r.gauss() * p.size * 1.15, p.size * r.range(0.6, 1), r.range(0, 6.28), t + r.range(0.2, 1), 'blossom', 'bloom');
  };

  const branch = (x, y, a, len, w, level, t) => {
    const last = level === p.levels, n = level === 0 ? (p.leader ? p.leader : 4) : 3, step = len / n, dt = (0.62 - level * 0.05) / (p.leader && !level ? 5 : n), end = w * (level ? 0.62 : p.leader ? 0.14 : 0.74), nodes = [];
    for (let i = 0; i < n; i++) {
      a += r.gauss() * p.curl * (level ? 1 : 0.45) - Math.sin(a) * p.up + Math.sign(a) * p.droop * level;
      const x1 = x + Math.sin(a) * step, y1 = y + Math.cos(a) * step, w0 = w + ((end - w) * i) / n, w1 = w + ((end - w) * (i + 1)) / n;
      segment(x, y, x1, y1, w0, w1, t, dt * 1.25);
      t += dt;
      [x, y] = [x1, y1];
      nodes.push([x, y, a, w1, t]);
      if (level >= p.levels - (p.inner || 1) && !p.strands) tuft(x, y, a, t + 0.4, last ? 1 : 0.6);
    }
    if (p.leader && !level) {
      nodes.slice(3).forEach(([nx, ny, na, nw, nt], i, all) => { const k = 1 - i / all.length; tuft(nx, ny, na, nt + 0.6, 0.7); for (const q of [-1, 1]) if (r.chance(0.94)) branch(nx, ny, na + q * r.range(0.6, 0.95) * (0.65 + 0.35 * k), len * (0.08 + 0.2 * Math.sin(Math.PI * (0.1 + 0.68 * k))) * r.range(0.8, 1.15), nw * 0.52, 1, nt); });
      tuft(x, y, a, t + 0.4, 2);
      return;
    }
    if (last) { if (p.strands) strand(x, y, a, t); return; }
    const many = r.int(...p.kids), fan = p.spread * (level ? 1 : 1.05);
    for (let i = 0; i < many; i++) branch(x, y, a + (many > 1 ? (i / (many - 1) - 0.5) * 2 * fan : 0) * r.range(0.75, 1.15) + r.gauss() * 0.09, len * p.ratio * r.range(0.8, 1.12), end * (many > 2 ? 0.72 : 0.8), level + 1, t);
    if (level && r.chance(p.side)) { const [nx, ny, na, nw, nt] = nodes[1]; branch(nx, ny, na + r.pick([-1, 1]) * r.range(0.6, 1), len * p.ratio * 0.72, nw * 0.6, level + 1, nt); }
  };
  // ветви ивы: длинные нити, свисающие почти до земли
  const strand = (x, y, a, t) => {
    for (let q = 0; q < 3; q++) {
      let [sx, sy, sa, st] = [x, y, a + r.range(-0.5, 0.5), t];
      const long = r.range(0.45, 0.92) * (y - 0.012), n = Math.max(4, Math.round(long / 0.022)), way = Math.sign(sa || 1);
      for (let i = 0; i < n; i++) {
        sa += (way * Math.PI * 0.985 - sa) * 0.34;
        const x1 = sx + Math.sin(sa) * (long / n), y1 = sy + Math.cos(sa) * (long / n);
        segment(sx, sy, x1, y1, 0.0016, 0.0012, st, 0.13);
        st += 0.1;
        [sx, sy] = [x1, y1];
        for (const side of [-1, 1]) leaf(sx + side * 0.002, sy, p.size * r.range(0.8, 1.2), sa + side * r.range(0.25, 0.6), st + r.range(0.2, 0.6), 'willow', 'leaf');
      }
    }
  };
  // ель: ветви по кругу, дальние рисуются первыми
  const fir = () => {
    const H = p.high * r.range(0.88, 1.12), n = 16, dt = 0.12;
    let x = 0;
    const spine = [[0, 0]];
    for (let i = 0; i < n; i++) { const x1 = x + r.gauss() * 0.0012, y0 = (H * i) / n, y1 = (H * (i + 1)) / n; segment(x, y0, x1, y1, p.wide * (1 - i / n) + 0.0012, p.wide * (1 - (i + 1) / n) + 0.001, i * dt, dt * 1.3); x = x1; spine.push([x, y1]); }
    const arms = [];
    for (let h = 0.1; h < 0.985; h += 0.026) for (let q = 0; q < 6; q++) arms.push({ h: h + r.range(-0.008, 0.008), turn: (q / 6) * Math.PI * 2 + h * 40 + r.range(-0.3, 0.3) });
    arms.sort((a, b) => Math.sin(a.turn) - Math.sin(b.turn) || a.h - b.h);
    for (const { h, turn } of arms) {
      const [bx, by] = spine[Math.min(n, Math.round(h * n))], R = H * 0.31 * (1 - h) ** 0.86 * r.range(0.86, 1.1) + 0.006, reach = Math.cos(turn) * R, sink = -R * (0.28 - 0.4 * h) - Math.sin(turn) * R * 0.2, y = H * h, t = h * n * dt + 0.3, m = Math.max(1, Math.round(R / 0.021));
      segment(bx, y, bx + reach, y + sink, 0.0028 * (1 - h) + 0.0008, 0.0008, t, 0.5);
      for (let i = 0; i <= m; i++) { const k = (i + 0.4) / (m + 0.4), a = Math.atan2(reach, sink); leaf(bx + reach * k, y + sink * k, p.size * (0.62 + 0.38 * (1 - h)) * r.range(0.85, 1.1), a + r.range(-0.3, 0.3), t + 0.25 + k * 0.45, 'needle', 'ever'); }
    }
    for (let i = 0; i < 4; i++) leaf(x, H + (i - 2) * 0.007, p.size * 0.42, r.range(-0.35, 0.35), n * dt + 0.4, 'needle', 'ever');
  };

  if (p.fir) fir();
  else if (p.tree) branch(0, 0, r.gauss() * 0.05, p.high * (p.leader ? 1 : 0.36) * r.range(0.9, 1.12), p.wide * r.range(0.9, 1.12), 0, 0);
  else {
    const many = r.int(...p.stems);
    for (let s = 0; s < many; s++) {
      const H = r.range(...p.high), n = 6, bx = (s - (many - 1) / 2) * r.range(0.008, 0.017) * (p.head === 'lavender' ? 0.5 : 1), t0 = s * 0.13;
      let x = bx, y = 0, a = r.gauss() * 0.08 + (s - (many - 1) / 2) * (p.head === 'lavender' ? 0.055 : 0.09);
      const nodes = [];
      for (let i = 0; i < n; i++) { a += r.gauss() * 0.06; const x1 = x + Math.sin(a) * (H / n), y1 = y + Math.cos(a) * (H / n), w = (p.head === 'sunflower' ? 0.0046 : p.head === 'tulip' ? 0.0036 : 0.0025) * (1 - (i / n) * 0.35); segment(x, y, x1, y1, w, w * 0.93, t0 + i * 0.1, 0.16); [x, y] = [x1, y1]; nodes.push([x, y, a]); }
      const open = t0 + 0.75;
      for (let i = 0; i < p.leaves; i++) {
        const tulip = p.head === 'tulip', [lx, ly, la] = nodes[Math.min(n - 2, tulip ? 0 : Math.floor((i / p.leaves) * (n - 1)))], q = i % 2 ? 1 : -1;
        const z = H * 0.2 * (p.broad || 1) * r.range(0.8, 1.15), to = la + q * r.range(0.45, 0.85) * (tulip ? 0.5 : 1.15);
        leaf(lx + Math.sin(to) * z * 0.94, ly + Math.cos(to) * z * 0.94, z, to, t0 + 0.3 + i * 0.08, 'blade', 'flower'); // лист отходит от стебля своим черешком
      }
      if (p.spike) for (let i = 0; i < p.spike; i++) for (const q of [-1, 1]) { const k = i / p.spike; leaf(x - Math.sin(a) * H * 0.4 * (1 - k) + q * p.size * 0.78, y - Math.cos(a) * H * 0.4 * (1 - k), p.size * (1.1 - k * 0.5), a + q * 0.75, open + k * 0.4, 'lavender', 'flower'); }
      else if (p.bells) for (let i = 0; i < p.bells; i++) { const q = i % 2 ? 1 : -1, [lx, ly] = nodes[n - 1 - Math.floor(i / 1.4)]; leaf(lx + q * p.size * 0.75, ly - p.size * 0.35, p.size * r.range(0.85, 1.1), Math.PI + q * 0.35, open + i * 0.1, 'bell', 'flower'); }
      else leaf(x, y, p.size * r.range(0.85, 1.15), a + r.range(-0.25, 0.25), open, p.head, 'flower');
    }
  }

  // размеры кроны: по ним считаются объём, тень и откуда падают листья
  let [x0, x1, y0, y1] = [0, 0, 1, 0];
  for (let i = 0; i < L.length; i += 8) { x0 = Math.min(x0, L[i]); x1 = Math.max(x1, L[i]); y0 = Math.min(y0, L[i + 1]); y1 = Math.max(y1, L[i + 1]); }
  const crown = [(x0 + x1) / 2, (y0 + y1) / 2, Math.max(0.01, (x1 - x0) / 2), Math.max(0.01, (y1 - y0) / 2)];
  if (p.tree && !p.fir) {
    const under = crown[2] * 1.15;
    if (p.fruit) for (let i = 0; i < p.fruit; i++) { const k = 8 * r.int(0, L.length / 8 - 1); leaf(L[k], L[k + 1] - 0.006, 0.0098 * r.range(0.85, 1.15), r.range(-0.3, 0.3), 3.6, 'apple', 'fruit'); }
    for (let i = 0; i < 90; i++) { const far = r() ** 0.7 * under * r.pick([-1, 1]); leaf(crown[0] + far, -Math.sqrt(r()) * 0.012 + r.range(-0.004, 0.006), p.size * r.range(0.6, 0.95), r.range(0, 6.28), 0, p.leaf, 'litter'); }
    if (p.bloom) for (let i = 0; i < 110; i++) leaf(crown[0] + r() ** 0.7 * under * r.pick([-1, 1]), -Math.sqrt(r()) * 0.012 + r.range(-0.004, 0.006), p.size * r.range(0.25, 0.45), r.range(0, 6.28), 0, 'blossom', 'petals');
  }
  let time = 0;
  for (let i = 0; i < B.length; i += 8) time = Math.max(time, B[i + 6] + B[i + 7]);
  return { branches: new Float32Array(B), leaves: new Float32Array(L), crown, height: y1, time: time + 1.6 };
}
