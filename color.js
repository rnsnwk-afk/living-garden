// Цвета в OKLCH: шаги светлоты и оттенка выглядят для глаза равными, в отличие от HSL.
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const hexOf = (c) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
export function parse(text) {
  let s = String(text).trim().replace(/^#/, '').toLowerCase();
  if (/^[\da-f]{3}$/.test(s)) s = [...s].map((c) => c + c).join('');
  if (/^[\da-f]{6}$/.test(s)) return '#' + s;
  const m = String(text).match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  return m ? hexOf(m.slice(1, 4).map(Number)) : null;
}
export function lab(hex) {
  const [r, g, b] = rgb(hex).map((v) => lin(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function raw([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
export const labHex = (c) => hexOf(raw(c).map((v) => gam(Math.max(0, v)) * 255));
export function lch(hex) {
  const [L, a, b] = lab(hex);
  return [L, Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360];
}
const inside = (c) => raw(c).every((v) => v >= -0.0005 && v <= 1.0005);
/** Если такого цвета на экране нет, снижает насыщенность, а не портит оттенок */
export function lchHex([L, C, h]) {
  const l = Math.min(1, Math.max(0, L)), t = (h * Math.PI) / 180, at = (c) => [l, c * Math.cos(t), c * Math.sin(t)];
  if (inside(at(C))) return labHex(at(C));
  let lo = 0, hi = C;
  for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (inside(at(mid))) lo = mid; else hi = mid; }
  return labHex(at(lo));
}
export const luminance = (hex) => { const [r, g, b] = rgb(hex).map((v) => lin(v / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const readable = (hex) => (contrast(hex, '#ffffff') >= contrast(hex, '#111111') ? '#ffffff' : '#111111');
/** Промежуточный цвет: space = 'oklch' | 'oklab' | 'srgb' */
export function mix(a, b, t, space = 'oklab') {
  if (space === 'srgb') { const x = rgb(a), y = rgb(b); return hexOf(x.map((v, i) => v + (y[i] - v) * t)); }
  if (space === 'oklch') {
    const x = lch(a), y = lch(b);
    if (x[1] < 0.02) x[2] = y[2];
    if (y[1] < 0.02) y[2] = x[2];
    const d = ((y[2] - x[2] + 540) % 360) - 180;
    return lchHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, (x[2] + d * t + 360) % 360]);
  }
  const x = lab(a), y = lab(b);
  return labHex(x.map((v, i) => v + (y[i] - v) * t));
}
