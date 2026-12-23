// Рисование сада: небо и земля, трава полосами по глубине, растения от дальних к ближним, снег и листопад.
import { open, FULL, toCanvas } from './gl.js';
import { vec, flat } from './palettes.js';
import { PLANTS, grow } from './plants.js';
import { snowAt, fallAt, skyAt, landAt, step } from './seasons.js';
import * as S from './shaders.js';

const BANDS = 7;
export const groundScale = (y) => 1 - y / 0.52;

export function createRenderer(canvas) {
  const g = open(canvas);
  if (!g) return null;
  const { gl } = g, sky = g.program(FULL, S.SKY_F), branch = g.program(S.BRANCH_V, S.BRANCH_F), leaf = g.program(S.LEAF_V, S.LEAF_F), grass = g.program(S.GRASS_V, S.GRASS_F), shade = g.program(S.SHADE_V, S.SHADE_F), fly = g.program(S.FLY_V, S.FLY_F);
  const tile = g.target(512, 512, { wrap: gl.REPEAT });
  g.program(FULL, S.TILE_F).set({});
  g.fill(tile);
  const empty = gl.createVertexArray(), still = new Float32Array(24);

  function buffer(data) {
    const vao = gl.createVertexArray(), b = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
    return { vao, count: data.length / 8, drop() { gl.deleteVertexArray(vao); gl.deleteBuffer(b); } };
  }
  /** Готовит растение: рост считается один раз, дальше всё движение на видеокарте. */
  function plant(kind, seed) {
    const p = PLANTS[kind], shape = grow(kind, seed), pick = [...String(seed)].reduce((s, c) => s + c.codePointAt(0), 0);
    const heads = p.tree ? p.petal || ['#ffffff', '#ffffff'] : [p.heads[pick % p.heads.length], p.heart];
    const woods = p.bark || ['#6fae52', '#a9dc80'];
    return { p, crown: shape.crown, height: shape.height, time: shape.time, wood: buffer(shape.branches), leaves: buffer(shape.leaves), woods: woods.map(vec), colors: flat(p.colors), head: vec(heads[0]), heart: vec(heads[1]), drop() { this.wood.drop(); this.leaves.drop(); } };
  }
  const rise = (p, season) => (p.tree ? 1 : step(p.span[0], p.span[0] + 0.3, season) * (1 - step(p.span[1], p.span[1] + 0.35, season)));

  function paintPlant(m, base, age, common, season) {
    const k = rise(m.p, season);
    if (k < 0.01) return;
    const own = { ...common, base: [base[0], base[1], base[2] * k, m.p.tree ? (m.p.strands ? 1.7 : m.p.fir ? 0.6 : 1) : 7], age };
    if (!m.p.tree) own.snow = 0;
    branch.set({ ...own, bark: m.woods[0], barkLight: m.woods[1], marks: m.p.marks || 0 });
    gl.bindVertexArray(m.wood.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.wood.count);
    leaf.set({ ...own, season, crown: m.crown, leafs: m.colors, head: m.head, heart: m.heart });
    gl.bindVertexArray(m.leaves.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.leaves.count);
  }

  /** scene: { plants: [{ m, x, y, born }], season, hour, time, wind, lean } */
  function draw(scene, { width, height, low = 0, place = null }) {
    const { season, hour, time, lean, zoom = 1 } = scene, tall = height - low, ratio = width / tall, frame = [ratio, low / height, 1 / tall, time], air = skyAt(hour), snow = snowAt(season), fall = fallAt(season), land = landAt(season).map(vec);
    const [top, below, light] = [air.top, air.low, air.light].map(vec), sunny = air.disc[0] < 0.5 ? -1 : 1, cloudy = 0.35 + 0.25 * snow + 0.12 * Math.sin(time * 0.02);
    gl.disable(gl.BLEND);
    sky.set({ tile, frame, top, low: below, near: land[1], far: land[0], light, disc: [...air.disc, air.sun ? 1 : 0], stars: air.stars, snow, clouds: cloudy, bright: air.bright });
    g.fill(place);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const list = [...scene.plants].sort((a, b) => b.y - a.y), common = { frame, lean, snow, sunny, light, haze: below };
    let next = 0;
    const blades = Math.round(Math.min(900, 420 * ratio + 160));
    for (let i = BANDS - 1; i >= 0; i--) {
      const from = i / BANDS, to = (i + 1) / BANDS, mist = 0.24 * from;
      grass.set({ ...common, near: land[1], far: land[0], band: [from, to], high: (0.75 + 0.35 * step(0.3, 1.2, season) - 0.25 * step(2, 3, season)) * (1 - 0.45 * snow), shift: 5, bright: air.bright, mist });
      gl.bindVertexArray(empty);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 8, blades);
      while (next < list.length && (list[next].y >= from * 0.3 || i === 0)) {
        const { m, x, y, born } = list[next++], s = groundScale(y) * (m.p.tree ? zoom : 1), px = ratio / 2 + x, age = time - born, size = m.p.tree ? m.crown[2] * 1.05 : 0.016;
        shade.set({ frame, spot: [px + (m.crown[0] - sunny * size * 0.25) * s, y - 0.002, size * s, Math.max(0.004, size * 0.15) * s], power: (0.2 + 0.16 * air.bright) * Math.min(1, age / 3) * rise(m.p, season) * (m.p.tree && !m.p.fir ? 1 - 0.6 * snow : 1) }); // голая крона почти не даёт тени
        gl.bindVertexArray(empty);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        paintPlant(m, [px, y, s], age, { ...common, mist: (y / 0.3) * 0.26 }, season);
      }
    }
    // летающее
    gl.bindVertexArray(empty);
    const trees = list.filter((q) => q.m.p.tree && !q.m.p.fir && time - q.born > 3), swarm = (kind, count, extra) => { if (count < 1) return; fly.set({ frame, lean, light, haze: below, mist: 0, kind, ...extra }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(count)); };
    const drop = (some, amount, color, many) => {
      const part = some.slice(-12);
      if (!part.length || amount < 0.01) return;
      const crowns = new Float32Array(48), inks = new Float32Array(48);
      part.forEach(({ m, x, y }, i) => { const s = groundScale(y) * zoom; crowns.set([ratio / 2 + x + m.crown[0] * s, y + m.crown[1] * s, m.crown[2] * s, m.crown[3] * s], i * 4); inks.set([...color(m, i), y], i * 4); });
      swarm(1, many * part.length, { crowns, inks, count: part.length, amount });
    };
    drop(trees, fall.leaves, (m, i) => m.colors.slice(i % 2 ? 6 : 9, i % 2 ? 9 : 12), 16);
    drop(trees.filter((q) => q.m.p.bloom), fall.petals, (m) => m.head, 26);
    const night = 1 - step(0.02, 0.3, air.bright), warm = step(0.6, 1.1, season) * (1 - step(2, 2.4, season));
    swarm(3, 5, { amount: warm * step(0.2, 0.6, air.bright) });
    swarm(2, 46, { amount: warm * night * step(0.2, 0.7, air.stars) });
    swarm(0, 520 * Math.min(2.2, ratio + 0.4), { amount: step(2.92, 3.2, season) * (1 - step(3.6, 3.85, season)) });
  }

  function target(width, height, run) {
    const place = g.target(width, height);
    if (!place.ok) { place.drop(); return null; }
    run(place);
    const out = toCanvas(gl, place);
    place.drop();
    return out;
  }
  return {
    plant, draw, fit: g.fit, gl,
    picture: (scene, width, height) => target(width, height, (place) => draw(scene, { width, height, place })),
    /** Картинка растения для кнопки. */
    thumb(kind, width, height) {
      const m = plant(kind, 'образец'), season = { sakura: 0.74, apple: 1.95, maple: 2.32, fir: 1.5, birch: 1.5 }[kind] ?? (m.p.tree ? 1.45 : (m.p.span[0] + m.p.span[1]) / 2 + 0.1), ratio = width / height, top = (m.p.tree ? 0.86 : 0.8) / Math.max(m.height, 0.02), k = Math.min(top, (ratio * 0.47) / Math.max(m.crown[2], 0.01) / (m.p.tree ? 1 : 1.25));
      const out = target(width, height, (place) => {
        g.into(place);
        gl.clearColor(0.87, 0.95, 0.99, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        paintPlant(m, [ratio / 2 - m.crown[0] * k, 0.06, k], 99, { frame: [ratio, 0, 1 / height, 1], lean: still, snow: 0, sunny: 1, light: [1, 1, 1], haze: [1, 1, 1], mist: 0 }, season);
      });
      m.drop();
      return out;
    },
  };
}
