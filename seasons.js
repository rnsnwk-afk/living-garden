// Время года, время суток и ветер. Без экрана и браузера.
import { mix } from './color.js';

export const SEASONS = { spring: { name: 'Весна', at: 0.72 }, summer: { name: 'Лето', at: 1.5 }, autumn: { name: 'Осень', at: 2.42 }, winter: { name: 'Зима', at: 3.45 } };
export const HOURS = { morning: { name: 'Утро', at: 7.2 }, day: { name: 'День', at: 12.5 }, evening: { name: 'Вечер', at: 18.8 }, night: { name: 'Ночь', at: 23.2 } };
export const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Идёт вперёд по кругу к нужному значению, назад не возвращается. */
export function toward(now, goal, round, move) {
  const left = (((goal - now) % round) + round) % round;
  return left < 1e-3 || left > round - 1e-3 ? goal : (now + Math.min(left, move)) % round;
}

/** Сколько снега лежит: 0 — нет, 1 — всё белое. */
export const snowAt = (s) => step(2.8, 3.15, s) * (1 - step(3.72, 3.98, s));
/** Сколько листьев и лепестков летит. */
export const fallAt = (s) => ({ leaves: step(2.2, 2.4, s) * (1 - step(2.8, 3, s)), petals: step(0.55, 0.75, s) * (1 - step(1.05, 1.3, s)) });

// Небо по часам: верх, низ, цвет света на растениях, яркость звёзд
const SKY = [
  [0, '#070b24', '#1d2b5a', '#6a80c4', 1], [4.6, '#0d1536', '#33396e', '#7484c0', 0.9], [6, '#3a4c92', '#ff9d7a', '#ffc0a0', 0.15], [7.4, '#5aa2e6', '#ffd9b0', '#ffe6cc', 0], [10, '#2f8fe8', '#c4e8fb', '#fffaf0', 0],
  [15.5, '#3390e4', '#cdeaf7', '#fff6e4', 0], [17.8, '#4f79c4', '#ffc98a', '#ffd9a6', 0], [19, '#3c3f86', '#ff7d58', '#ff9f7c', 0.05], [20.3, '#1a2152', '#7a4a86', '#9088c8', 0.55], [21.8, '#090e2a', '#233066', '#6f84c6', 1], [24, '#070b24', '#1d2b5a', '#6a80c4', 1],
];
export function skyAt(hour) {
  const h = ((hour % 24) + 24) % 24, i = Math.max(1, SKY.findIndex(([t]) => t > h)), a = SKY[i - 1], b = SKY[i], k = (h - a[0]) / (b[0] - a[0]);
  const turn = ((h - 6) / 13) * Math.PI, night = ((h > 12 ? h - 19 : h + 5) / 11) * Math.PI, sun = h > 5.2 && h < 19.8;
  return { top: mix(a[1], b[1], k), low: mix(a[2], b[2], k), light: mix(a[3], b[3], k), stars: a[4] + (b[4] - a[4]) * k, sun, disc: sun ? [0.5 - 0.42 * Math.cos(turn), 0.2 + 0.62 * Math.sin(turn)] : [0.5 - 0.4 * Math.cos(night), 0.24 + 0.58 * Math.sin(night)], bright: sun ? step(5, 9, h) * (1 - step(16, 20, h)) : 0 };
}

const LAND = [['#8fcf57', '#4f9c3f'], ['#74b545', '#3d8437'], ['#cfa54a', '#94702f'], ['#b9b48a', '#8a8562']];
/** Цвет травы: плавно меняется от сезона к сезону. */
export function landAt(s) {
  const i = Math.floor(s) % 4, k = step(0.45, 1, s - Math.floor(s)), next = (i + 1) % 4;
  return [0, 1].map((q) => mix(LAND[i][q], LAND[next][q], k));
}

/** Ветер в столбцах экрана: воздух затухает, а растения качаются как пружины. */
export function createWind(columns = 24) {
  const air = new Float32Array(columns), lean = new Float32Array(columns), speed = new Float32Array(columns);
  return {
    lean,
    /** Порыв от взмаха: x от 0 до 1, power со знаком направления. */
    gust(x, power) { for (let i = 0; i < columns; i++) { const d = i / (columns - 1) - x; air[i] += power * Math.exp(-d * d * 60); } for (let i = 0; i < columns; i++) air[i] = Math.max(-2.2, Math.min(2.2, air[i])); },
    step(dt, time, base) {
      const flow = air.slice();
      for (let i = 0; i < columns; i++) {
        const x = i / (columns - 1), breeze = base * (0.45 + 0.5 * Math.sin(time * 0.7 - x * 3) + 0.28 * Math.sin(time * 1.7 - x * 7 + 1) + 0.12 * Math.sin(time * 3.9 - x * 13));
        const near = (flow[Math.max(0, i - 1)] + flow[Math.min(columns - 1, i + 1)]) / 2;
        air[i] = (flow[i] + (near - flow[i]) * Math.min(1, dt * 5)) * Math.exp(-dt * 1.1);
        const steps = Math.max(1, Math.ceil(dt / 0.02)), h = dt / steps;
        for (let q = 0; q < steps; q++) { speed[i] += ((breeze + air[i] - lean[i]) * 26 - speed[i] * 3.4) * h; lean[i] += speed[i] * h; }
      }
    },
  };
}
