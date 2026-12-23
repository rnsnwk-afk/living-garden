import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANTS, LIFE, grow } from '../plants.js';
import { SEASONS, HOURS, toward, snowAt, fallAt, skyAt, landAt, createWind } from '../seasons.js';

const lives = (shape) => { const set = {}; for (let i = 7; i < shape.leaves.length; i += 8) set[shape.leaves[i]] = (set[shape.leaves[i]] || 0) + 1; return set; };

test('одно зерно выращивает одно и то же растение', () => {
  for (const kind in PLANTS) {
    assert.deepEqual(grow(kind, 'а'), grow(kind, 'а'), kind);
    assert.notDeepEqual(grow(kind, 'а').branches, grow(kind, 'б').branches, kind);
  }
});

test('растение стоит на земле, помещается на экран и не тяжелее, чем вытянет телефон', () => {
  for (const kind in PLANTS) for (let i = 0; i < 25; i++) {
    const g = grow(kind, `п${i}`), tree = PLANTS[kind].tree;
    assert.ok([...g.branches, ...g.leaves, ...g.crown].every(Number.isFinite), kind);
    assert.ok(Math.abs(g.branches[1]) < 1e-6, `${kind} не от земли`);
    assert.ok(g.height > (tree ? 0.2 : 0.03) && g.height < (tree ? 0.8 : 0.3), `${kind} высотой ${g.height}`);
    assert.ok(g.branches.length / 8 < 5200 && g.leaves.length / 8 < 11000, `${kind}: ветвей ${g.branches.length / 8}, листьев ${g.leaves.length / 8}`);
  }
});

test('ветви начинаются там, где кончились другие, и растут после них', () => {
  for (const kind of ['oak', 'birch', 'willow', 'fir']) {
    const { branches: b } = grow(kind, 'связь'), ends = new Map([['0.00000,0.00000', 0]]), key = (x, y) => `${x.toFixed(5)},${y.toFixed(5)}`;
    for (let i = 0; i < b.length; i += 8) ends.set(key(b[i + 2], b[i + 3]), b[i + 6]);
    let loose = 0;
    for (let i = 0; i < b.length; i += 8) { const from = ends.get(key(b[i], b[i + 1])); if (from === undefined) loose++; else assert.ok(b[i + 6] >= from - 1e-6, `${kind}: ветвь раньше ствола`); }
    if (kind !== 'fir') assert.equal(loose, 0, `${kind}: оторванных ветвей ${loose}`);
  }
});

test('сакура цветёт, у яблони есть плоды, ель вечнозелёная', () => {
  assert.ok(lives(grow('sakura', 'ц'))[LIFE.bloom] > 500);
  assert.equal(lives(grow('apple', 'ц'))[LIFE.fruit], PLANTS.apple.fruit);
  assert.deepEqual(Object.keys(lives(grow('fir', 'ц'))), [String(LIFE.ever)]);
});

test('время года идёт только вперёд и останавливается точно на месте', () => {
  let s = SEASONS.winter.at, way = 0;
  for (let i = 0; i < 1000 && s !== SEASONS.spring.at; i++) { const next = toward(s, SEASONS.spring.at, 4, 0.03); way += (next - s + 4) % 4; s = next; }
  assert.equal(s, SEASONS.spring.at);
  assert.ok(Math.abs(way - ((SEASONS.spring.at - SEASONS.winter.at + 4) % 4)) < 1e-6);
  assert.equal(toward(1.5, 1.5, 4, 0.1), 1.5);
});

test('снег только зимой, листопад осенью, лепестки весной', () => {
  assert.equal(snowAt(SEASONS.winter.at), 1);
  for (const k of ['spring', 'summer', 'autumn']) assert.equal(snowAt(SEASONS[k].at), 0, k);
  assert.ok(fallAt(SEASONS.autumn.at).leaves > 0.9 && fallAt(SEASONS.summer.at).leaves === 0);
  assert.ok(fallAt(SEASONS.spring.at).petals > 0.8 && fallAt(SEASONS.autumn.at).petals === 0);
});

test('небо и трава меняются без скачков в течение суток и года', () => {
  const bytes = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), jump = (a, b) => Math.max(...bytes(a).map((v, i) => Math.abs(v - bytes(b)[i])));
  for (let h = 0; h < 24; h += 0.05) { const a = skyAt(h), b = skyAt(h + 0.05); for (const k of ['top', 'low', 'light']) assert.ok(jump(a[k], b[k]) < 14, `${k} в ${h.toFixed(2)}`); assert.ok(a.disc.every(Number.isFinite)); }
  for (let s = 0; s < 4; s += 0.02) landAt(s).forEach((c, i) => assert.ok(jump(c, landAt((s + 0.02) % 4)[i]) < 14, `сезон ${s.toFixed(2)}`));
  for (const k in HOURS) assert.ok(skyAt(HOURS[k].at).disc[1] < 0.95);
});

test('порыв раскачивает растения, потом всё успокаивается', () => {
  const w = createWind();
  w.gust(0.5, 1.5);
  let top = 0;
  for (let i = 0; i < 60; i++) { w.step(1 / 60, i / 60, 0); top = Math.max(top, Math.abs(w.lean[12])); }
  assert.ok(top > 0.4 && top < 3);
  for (let i = 0; i < 900; i++) w.step(1 / 60, i / 60, 0);
  assert.ok(Math.max(...w.lean.map(Math.abs)) < 0.01);
});

test('на медленном телефоне ветер не разгоняется до бесконечности', () => {
  const w = createWind();
  for (let i = 0; i < 400; i++) { w.gust(Math.random(), 2); w.step(0.1, i * 0.1, 1); }
  assert.ok(w.lean.every((v) => Number.isFinite(v) && Math.abs(v) < 6));
});
