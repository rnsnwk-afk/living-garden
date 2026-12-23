// Шейдеры сада. Мир: высота экрана над панелью равна 1, x от 0 до ширины.
const BASE = `#version 300 es
precision highp float;
precision highp int;
`;
const WORLD = `uniform vec4 frame; // ширина мира, доля экрана под панелью, размер точки, время
uniform float lean[24];
vec4 clip(vec2 p) { return vec4(p.x / frame.x * 2.0 - 1.0, (p.y * (1.0 - frame.y) + frame.y) * 2.0 - 1.0, 0.0, 1.0); }
float windAt(float x) { float k = clamp(x / frame.x, 0.0, 1.0) * 22.99; int i = int(k); return mix(lean[i], lean[i + 1], fract(k)); }
`;
// Изгиб зависит только от места на растении, поэтому ветви и листья не отрываются друг от друга
const BEND = `uniform vec4 base; // x, y, размер, гибкость
vec2 bend(vec2 p) {
  float h = max(p.y, 0.0), w = windAt(base.x), t = frame.w;
  float shake = sin(t * 2.1 + p.x * 19.0 + p.y * 11.0 + base.x * 7.0) * 0.010 + sin(t * 3.7 + p.x * 41.0 - p.y * 23.0) * 0.004;
  float move = base.w * pow(h, 1.45) * w * 0.34 + shake * h * (0.25 + abs(w));
  return base.xy + (p + vec2(move, -move * move * 1.3)) * base.z;
}
`;
const LIGHT = `uniform vec3 light, haze;
uniform float mist;
vec3 lit(vec3 c) { return mix(c * light, haze, mist); }
`;
const HASH = `vec4 hash4(float n) { return fract(sin(vec4(n, n + 17.3, n + 41.7, n + 73.1) * vec4(12.9898, 78.233, 37.719, 93.989)) * 43758.5453); }
`;

export const BRANCH_V = `${BASE}layout(location=0) in vec4 a;
layout(location=1) in vec4 b;
${WORLD}${BEND}uniform float age;
out vec3 q; // поперёк, вдоль, направление вверх
void main() {
  float g = clamp((age - b.z) / b.w, 0.0, 1.0), grown = 0.22 + 0.78 * smoothstep(0.0, 2.6, age - b.z);
  g = 1.0 - (1.0 - g) * (1.0 - g);
  vec2 p0 = bend(a.xy), p1 = bend(mix(a.xy, a.zw, g)), d = p1 - p0;
  float l = length(d);
  d = l > 1e-6 ? d / l : vec2(0.0, 1.0);
  float end = float(gl_VertexID & 1), side = float(gl_VertexID >> 1) * 2.0 - 1.0, w = max(mix(b.x, b.y, end) * grown * base.z * 0.5, frame.z * 0.55);
  vec2 n = vec2(-d.y, d.x), p = mix(p0, p1, end) + d * (end * 2.0 - 1.0) * w * 0.55 + n * side * (w + frame.z);
  q = vec3(side * (w + frame.z) / w, (mix(a.y, a.w, end) + mix(a.x, a.z, end)), n.y * side);
  gl_Position = g > 0.0 ? clip(p) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const BRANCH_F = `${BASE}in vec3 q;
out vec4 color;
uniform vec3 bark, barkLight;
uniform float marks, snow, sunny;
${LIGHT}${HASH}void main() {
  float v = q.x, e = fwidth(v), a = 1.0 - smoothstep(1.0 - e, 1.0 + e * 0.4, abs(v));
  vec3 c = mix(bark, barkLight, smoothstep(-0.9, 0.9, v * sunny) * 0.85);
  c *= 0.93 + 0.14 * hash4(floor(q.y * 420.0)).x;
  if (marks > 0.0) { vec4 h = hash4(floor(q.y * 150.0)); c = mix(c, vec3(0.13, 0.12, 0.12), step(0.7, h.x) * smoothstep(0.1, 0.0, abs(v - (h.y * 1.6 - 0.8)) - h.z * 0.5)); }
  c = mix(c, vec3(0.94, 0.97, 1.0), snow * smoothstep(-0.12, 0.2, q.z));
  color = vec4(lit(c) * a, a);
}`;

export const LEAF_V = `${BASE}layout(location=0) in vec4 a; // x, y, размер, угол
layout(location=1) in vec4 b; // начало, случай, рисунок, жизнь
${WORLD}${BEND}uniform float age, season, snow, sunny;
uniform vec4 crown;
uniform vec3 leafs[4], head, heart;
out vec2 q;
out vec2 up;
flat out int shape;
flat out vec3 tint, second;
flat out float cap;
void main() {
  float r = b.y, r2 = fract(r * 7.31), r3 = fract(r * 17.7), show = 1.0, s = season;
  int life = int(b.w + 0.5);
  shape = int(b.z + 0.5);
  vec3 fresh = mix(leafs[0], leafs[1], smoothstep(0.7, 1.35, s)), old = mix(leafs[2], leafs[3], r2);
  float fade = smoothstep(1.85 + 0.45 * r, 2.2 + 0.45 * r, s);
  tint = mix(fresh, old, fade);
  second = tint;
  if (life == 0) show = smoothstep(0.22 + 0.36 * r3, 0.6 + 0.36 * r3, s) * (1.0 - smoothstep(2.4 + 0.5 * r3, 2.46 + 0.5 * r3, s));
  else if (life == 1) { show = smoothstep(0.1 + 0.3 * r3, 0.4 + 0.3 * r3, s) * (1.0 - smoothstep(0.86 + 0.3 * r3, 0.98 + 0.3 * r3, s)); tint = mix(head, heart, r2 * 0.75); second = heart; }
  else if (life == 2) { show = smoothstep(1.2 + 0.3 * r3, 1.8 + 0.3 * r3, s) * (1.0 - smoothstep(2.5 + 0.3 * r3, 2.56 + 0.3 * r3, s)); tint = mix(vec3(0.55, 0.75, 0.2), mix(vec3(0.9, 0.12, 0.1), vec3(1.0, 0.45, 0.12), r2), smoothstep(1.4, 2.0, s)); }
  else if (life == 3) tint = mix(leafs[0], leafs[1], r2);
  else if (life == 4) { show = smoothstep(2.4 + 0.45 * r3, 2.5 + 0.45 * r3, s) * (1.0 - smoothstep(2.95 + 0.25 * r3, 3.2 + 0.25 * r3, s)); tint = old * 0.94; }
  else if (life == 5) { show = smoothstep(0.75 + 0.35 * r3, 0.85 + 0.35 * r3, s) * (1.0 - smoothstep(1.3 + 0.2 * r3, 1.45 + 0.2 * r3, s)); tint = mix(head, heart, r2 * 0.6); second = heart; }
  else if (shape != 16) { tint = head; second = heart; }
  float pop = clamp((age - b.x) / 0.7, 0.0, 1.0);
  pop = 1.0 + 2.2 * pow(pop - 1.0, 3.0) + 1.2 * pow(pop - 1.0, 2.0);
  float w = windAt(base.x + a.x), flutter = (life == 4 || life == 5) ? 0.0 : sin(frame.w * (2.4 + 2.0 * r) + r * 40.0) * (0.06 + 0.24 * abs(w)) + w * 0.22;
  float size = a.z * max(pop, 0.0) * show, t = a.w + flutter * (shape >= 10 && shape < 14 ? 0.35 : 1.0);
  vec2 k = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  q = k;
  vec2 m = vec2(k.x * (life <= 1 ? 0.82 + 0.18 * cos(frame.w * (1.1 + r) + r * 30.0) : 1.0), (life == 4 || life == 5) ? k.y * 0.5 : k.y);
  mat2 turn = mat2(cos(t), -sin(t), sin(t), cos(t));
  up = vec2(sin(t), cos(t));
  if (life < 4) { vec2 n = clamp((a.xy - crown.xy) / crown.zw, -1.2, 1.2); tint *= 0.80 + 0.26 * n.y + 0.12 * n.x * sunny + (r - 0.5) * 0.24; }
  cap = life == 3 ? snow * (0.45 + 0.55 * r3) : 0.0;
  vec2 p = bend(a.xy) + turn * m * size * base.z;
  gl_Position = size > 1e-4 ? clip(p) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const LEAF_F = `${BASE}in vec2 q;
in vec2 up;
flat in int shape;
flat in vec3 tint, second;
flat in float cap;
out vec4 color;
${LIGHT}
mat2 rot(float t) { float s = sin(t), c = cos(t); return mat2(c, s, -s, c); }
// лист от черешка (0,-1) к кончику (0,1), wide — ширина
vec2 blade(vec2 p, float wide) { float k = clamp((p.y + 1.0) * 0.5, 0.0, 1.0), w = wide * pow(sin(3.14159 * pow(k, 0.8)), 0.9); return vec2(abs(p.x) - w, abs(p.x)); }
void main() {
  vec2 p = q;
  float d = 1.0, l = length(p), t = atan(p.x, p.y), a;
  vec3 c = tint;
  if (shape == 0) { // веточка из трёх листьев
    float best = 1.0; vec2 z = p;
    for (int i = -1; i <= 1; i++) { vec2 o = rot(float(i) * 0.95) * (p + vec2(0.0, 0.92)) / 0.98 - vec2(0.0, 1.0); vec2 b = blade(o, 0.46); if (b.x < best) { best = b.x; z = o; } }
    d = best; c *= 1.0 + 0.10 * sign(z.x); c = mix(c, c * 1.35, 1.0 - smoothstep(0.02, 0.06, abs(z.x)));
  } else if (shape == 1) { d = blade(p, 0.62).x; c *= 1.0 + 0.09 * sign(p.x); c = mix(c, c * 1.3, 1.0 - smoothstep(0.02, 0.07, abs(p.x))); }
  else if (shape == 2) { vec2 o = p + vec2(0.0, 0.18); float u = atan(o.x, o.y), z = abs(cos(u * 2.5)); d = length(o) - (0.34 + 0.62 * pow(z, 1.5)) * (0.72 + 0.28 * cos(u * 0.5)); d = min(d, max(abs(p.x) - 0.035, abs(p.y + 0.75) - 0.24)); c = mix(c, c * 1.3, smoothstep(0.88, 1.0, z) * 0.7); }
  else if (shape == 3) { // еловая лапка
    float k = (p.y + 1.0) * 0.5, w = 0.58 * (1.0 - k * 0.72) * smoothstep(0.0, 0.12, k), f = fract((p.y - abs(p.x) * 0.95) * 5.5), e = fwidth(p.y) * 5.5, comb = smoothstep(0.62, 0.62 - max(e, 0.12), abs(f - 0.5) * 2.0);
    d = abs(p.x) - w; comb = mix(comb, 0.62, clamp(e * 1.4 - 0.3, 0.0, 1.0)); a = max(comb, 1.0 - smoothstep(0.05, 0.1, abs(p.x)));
    a *= 1.0 - smoothstep(-fwidth(d), 0.02, d); c *= 0.82 + 0.4 * k;
    c = mix(c, vec3(0.93, 0.97, 1.0), cap * smoothstep(-0.35, 0.5, dot(p, up)));
    if (a < 0.02) discard;
    color = vec4(lit(c) * a, a); return;
  } else if (shape == 4) { d = blade(p, 0.24).x; c *= 1.0 + 0.08 * sign(p.x); }
  else if (shape == 5) { float z = abs(cos(t * 2.5)); d = l - (0.52 + 0.45 * sqrt(z)); c = mix(second, c, smoothstep(0.1, 0.55, l)); c = mix(vec3(1.0, 0.86, 0.35), c, smoothstep(0.13, 0.2, l)); }
  else if (shape == 6) { vec2 o = p * vec2(1.0, 1.05); d = length(o) - 0.86 + 0.09 * exp(-abs(o.x) * 9.0) * step(0.0, o.y); c = mix(c, c * 0.62, smoothstep(0.1, 0.95, length(o - vec2(-0.22, 0.26)))); c += vec3(0.5) * (1.0 - smoothstep(0.08, 0.2, length(o - vec2(-0.32, 0.36)))); }
  else if (shape == 10) { float z = 0.5 + 0.5 * cos(t * 4.0 + 0.6); d = l - (0.80 + 0.13 * z); c *= 0.86 + 0.22 * smoothstep(0.2, 0.9, l) + 0.07 * cos(t * 26.0); c *= 1.0 - 0.16 * smoothstep(0.12, 0.0, abs(fract(t / 1.5708 + 0.35) - 0.5)); c = mix(second, c, smoothstep(0.2, 0.3, l)); c = mix(c, vec3(0.10, 0.05, 0.08), (1.0 - smoothstep(0.02, 0.05, abs(l - 0.36) - 0.02)) * step(0.45, fract(t * 3.2))); }
  else if (shape == 11) { float z = abs(cos(t * 6.5)); d = l - (0.46 + 0.52 * pow(z, 0.42)); c *= 0.86 + 0.14 * smoothstep(0.25, 0.8, l); float m = 1.0 - smoothstep(0.27, 0.31, l); c = mix(c, second * (0.82 + 0.3 * smoothstep(0.3, 0.0, length(p - vec2(-0.08, 0.1)))), m); }
  else if (shape == 12) { float k = (p.y + 1.0) * 0.5, w = 0.62 * pow(sin(3.14159 * clamp(k * 0.72 + 0.06, 0.0, 1.0)), 0.55), z = abs(fract(p.x * 1.55 + 0.5) - 0.5); d = max(abs(p.x) - w, p.y - 0.92 + z * 0.85); c *= 0.78 + 0.34 * k; float fold = abs(abs(p.x) - 0.24 - 0.1 * p.y); c *= 1.0 - 0.2 * (1.0 - smoothstep(0.0, 0.06, fold)); c = mix(c, c * 1.2, 1.0 - smoothstep(0.0, 0.2, abs(p.x))); }
  else if (shape == 13) { float z = abs(cos(t * 9.0)), z2 = abs(sin(t * 9.0)); float o1 = l - (0.56 + 0.42 * pow(z, 0.75)), o2 = l - (0.56 + 0.36 * pow(z2, 0.75)); d = min(o1, o2); c = mix(c * 0.84, c, step(o1, 0.0)); c *= 0.8 + 0.25 * smoothstep(0.4, 0.9, l); float m = 1.0 - smoothstep(0.5, 0.54, l), seeds = 0.72 + 0.4 * step(0.5, fract(l * 9.0 + t * 1.59)) ; c = mix(c, second * seeds * (1.25 - l * 0.9), m); }
  else if (shape == 14) { d = blade(p, 0.66).x; c = mix(c * 0.66, mix(c, second, 0.5), smoothstep(-0.7, 0.8, p.y)); }
  else if (shape == 15) { float k = (p.y + 1.0) * 0.5, w = 0.26 + 0.36 * smoothstep(0.0, 0.4, k) + 0.24 * smoothstep(0.7, 1.0, k); float z = abs(fract(p.x * 1.6 + 0.5) - 0.5); d = max(abs(p.x) - w, p.y - 0.95 + z * 0.4); d = max(d, -p.y - 0.9 + p.x * p.x); c = mix(c * 0.8, mix(c, second, 0.3), k); c *= 1.0 + 0.1 * cos(p.x * 9.0); }
  else { d = blade(p, 0.3).x; c *= 1.0 + 0.10 * sign(p.x); c = mix(c, c * 1.28, 1.0 - smoothstep(0.015, 0.05, abs(p.x))); }
  float e = fwidth(d);
  a = 1.0 - smoothstep(-e * 0.8, e * 0.6, d);
  if (a < 0.02) discard;
  color = vec4(lit(c) * a, a);
}`;

export const GRASS_V = `${BASE}${WORLD}${HASH}uniform vec3 near, far;
uniform vec2 band; // ближний и дальний край полосы, доли глубины
uniform float snow, bright, high, shift;
out vec3 tint;
void main() {
  vec4 h = hash4(float(gl_InstanceID) * 1.618 + band.x * 91.0 + shift);
  float d = mix(band.x, band.y, h.y), y = 0.30 * d, s = 1.0 - y / 0.52, x = h.x * (frame.x + 0.1) - 0.05;
  float k = float(gl_VertexID >> 1) / 3.0, side = float(gl_VertexID & 1) * 2.0 - 1.0, tall = (0.014 + 0.028 * h.z * h.z) * s * high, w = (0.0011 + 0.0011 * h.w) * s * (1.0 - k * 0.92);
  float l = (h.w - 0.5) * 0.9 + windAt(x) * 0.62 + sin(frame.w * 2.4 + h.x * 90.0) * 0.07;
  vec2 p = vec2(x + side * max(w, frame.z * 0.5) + l * tall * k * k, y + tall * k * (1.0 - 0.18 * abs(l) * k));
  tint = mix(near, far, d) * (0.80 + 0.36 * k + (h.z - 0.5) * 0.25);
  tint = mix(tint, vec3(0.93, 0.96, 1.0), snow * (0.62 + 0.34 * k));
  gl_Position = h.w * 0.98 > snow * 0.86 ? clip(p) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const GRASS_F = `${BASE}in vec3 tint;
out vec4 color;
${LIGHT}void main() { color = vec4(lit(tint), 1.0); }`;

export const SHADE_V = `${BASE}${WORLD}uniform vec4 spot; // центр, радиусы
out vec2 q;
void main() { q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0; gl_Position = clip(spot.xy + q * spot.zw); }`;
export const SHADE_F = `${BASE}in vec2 q;
out vec4 color;
uniform float power;
void main() { float a = power * smoothstep(1.0, 0.1, length(q)); color = vec4(vec3(0.02, 0.05, 0.10) * a, a); }`;

export const FLY_V = `${BASE}${WORLD}${HASH}uniform int kind, count;
uniform float amount;
uniform vec4 crowns[12];
uniform vec4 inks[12]; // цвет и высота земли
out vec2 q;
flat out vec4 tint;
flat out float flap;
void main() {
  vec4 h = hash4(float(gl_InstanceID) * 2.399 + float(kind) * 50.0 + 3.0);
  float t = frame.w, size, a = 1.0, turn = 0.0;
  vec2 p, k = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  q = k; flap = 1.0;
  if (kind == 0) { // снег
    float w = windAt(h.x * frame.x);
    p = vec2(fract(h.x + t * (0.006 + 0.012 * h.z) + w * 0.03 + sin(t * 0.8 + h.w * 30.0) * 0.012) * (frame.x + 0.06) - 0.03, 1.06 - fract(h.y + t * (0.05 + 0.055 * h.z)) * 1.12);
    size = 0.0016 + 0.0042 * h.z * h.z; a = step(h.w, amount) * (0.55 + 0.45 * h.z); tint = vec4(1.0);
  } else if (kind == 1) { // листья и лепестки
    int i = min(int(h.x * float(count)), count - 1);
    vec4 c = crowns[i]; float T = 4.6 + 3.0 * h.z, g = t / T + h.y, f = fract(g); vec4 j = hash4(floor(g) + h.w * 77.0);
    p = c.xy + vec2(j.x * 2.0 - 1.0, j.y * 1.5 - 0.75) * c.zw * 0.85;
    p = vec2(p.x + sin(f * 9.0 + j.z * 6.0) * 0.022 + windAt(p.x) * f * 0.24, mix(p.y, inks[i].w + (j.w - 0.5) * 0.02, f * (0.6 + 0.4 * f)));
    size = 0.0062 + 0.003 * j.z; a = step(j.w * 0.999, amount) * smoothstep(0.0, 0.08, f) * smoothstep(1.0, 0.93, f); turn = t * (1.2 + 2.0 * j.x) + j.y * 6.0; q = k; k.x *= 0.35 + 0.65 * abs(cos(t * 2.2 + j.z * 9.0)); tint = vec4(inks[i].rgb * (0.85 + 0.3 * j.y), 1.0);
  } else if (kind == 2) { // светлячки
    p = vec2(h.x * frame.x + sin(t * 0.31 + h.z * 40.0) * 0.07 + sin(t * 0.83 + h.w * 20.0) * 0.02, 0.05 + 0.36 * h.y * h.y + 0.12 * h.y + cos(t * 0.43 + h.x * 30.0) * 0.035);
    size = 0.016; a = amount * pow(max(0.0, sin(t * (0.7 + h.w) + h.z * 50.0)), 2.0); tint = vec4(0.85, 1.0, 0.42, 1.0);
  } else { // бабочки
    float s = t * (0.10 + 0.05 * h.w) + h.x * 20.0;
    p = vec2(frame.x * (0.5 + 0.44 * sin(s * 1.3 + h.y * 9.0) * cos(s * 0.37)), 0.10 + 0.20 * (0.5 + 0.5 * sin(s * 1.9 + h.z * 5.0)) + 0.012 * sin(t * 7.0 + h.z * 9.0));
    size = 0.0105 + 0.003 * h.z; a = amount; flap = 0.25 + 0.75 * abs(sin(t * 9.0 + h.x * 9.0)); turn = 0.35 * sin(s * 5.0); k.x *= flap;
    tint = h.w < 0.34 ? vec4(1.0, 0.62, 0.12, 1.0) : h.w < 0.67 ? vec4(0.42, 0.66, 1.0, 1.0) : vec4(1.0, 0.95, 0.72, 1.0);
  }
  tint.a = a;
  p += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * k * size;
  gl_Position = a > 0.004 ? clip(p) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const FLY_F = `${BASE}in vec2 q;
flat in vec4 tint;
flat in float flap;
out vec4 color;
uniform int kind;
${LIGHT}void main() {
  float l = length(q), a; vec3 c = tint.rgb;
  if (kind == 0) { a = smoothstep(1.0, 0.35, l) * 0.95; c = mix(c * light, vec3(1.0), 0.25); }
  else if (kind == 1) { float d = length(q * vec2(1.55, 1.0)) - 0.95 + 0.25 * q.y * q.y; a = 1.0 - smoothstep(-0.1, 0.05, d); c *= light * (1.0 + 0.1 * sign(q.x)); }
  else if (kind == 2) { a = exp(-l * l * 26.0) + exp(-l * 4.2) * 0.42 * smoothstep(1.0, 0.7, l); color = vec4(c * a * tint.a, 0.0); return; }
  else { vec2 p = vec2(abs(q.x), q.y); float up_ = length((p - vec2(0.50, 0.34)) * vec2(1.0, 1.15)) - 0.45, low = length((p - vec2(0.38, -0.42)) * vec2(1.1, 1.0)) - 0.36, body = max(p.x - 0.07, abs(q.y) - 0.6); float d = min(min(up_, low), body); a = 1.0 - smoothstep(-0.05, 0.03, d); c = mix(c, c * 0.35, smoothstep(-0.14, -0.04, min(up_, low))); c = mix(c, vec3(0.12, 0.09, 0.08), step(body, 0.0)); c *= light; }
  a *= tint.a;
  color = vec4(c * a, a);
}`;

/** Бесшовная плитка с шумом: облачный шум в красном, мелкий в синем. Считается один раз. */
export const TILE_F = `${BASE}in vec2 uv;
out vec4 color;
float cell(vec2 p, float n) { p = mod(p, n); return fract(sin(dot(p, vec2(127.1, 311.7)) + n * 7.0) * 43758.5453); }
float noise(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(cell(i, n), cell(i + vec2(1, 0), n), f.x), mix(cell(i + vec2(0, 1), n), cell(i + vec2(1, 1), n), f.x), f.y); }
void main() {
  float s = 0.0, k = 0.5, n = 8.0;
  for (int i = 0; i < 6; i++) { s += k * noise(uv * n + 0.37 * float(i), n); n *= 2.0; k *= 0.5; }
  color = vec4(s, 0.0, noise(uv * 32.0, 32.0), 1.0);
}`;

export const SKY_F = `${BASE}in vec2 uv;
out vec4 color;
uniform vec4 frame;
uniform vec3 top, low, near, far, light;
uniform vec3 disc; // место и вид: 1 солнце, 0 луна
uniform float stars, snow, clouds, bright;
${HASH}
uniform sampler2D tile;
float cell(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { return texture(tile, p / 32.0).b; }
float fbm(vec2 p) { return texture(tile, p / 8.0).r; }
void main() {
  vec2 p = vec2(uv.x * frame.x, (uv.y - frame.y) / (1.0 - frame.y));
  float t = frame.w, mid = p.x - frame.x * 0.5;
  vec3 c = mix(low, top, pow(clamp((p.y - 0.26) / 0.74, 0.0, 1.0), 0.75));
  if (stars > 0.0) {
    vec2 g = p * 46.0, i = floor(g); vec4 h = hash4(dot(i, vec2(1.0, 57.0)));
    float l = length(fract(g) - 0.2 - 0.6 * h.xy) / 46.0 / frame.z;
    c += stars * step(0.62, h.z) * exp(-l * l * 0.9) * (0.35 + 0.65 * h.w) * (0.75 + 0.25 * sin(t * (1.0 + h.x * 2.0) + h.y * 40.0)) * smoothstep(0.3, 0.6, p.y);
  }
  vec2 at = vec2(disc.x * frame.x, disc.y); float r = length(p - at);
  vec3 lamp = disc.z > 0.5 ? mix(vec3(1.0, 0.72, 0.42), vec3(1.0, 0.97, 0.84), bright) : vec3(0.93, 0.95, 1.0);
  c = mix(c, lamp, clamp((exp(-r * 9.0) * 0.62 + exp(-r * 2.8) * 0.26) * (disc.z > 0.5 ? 1.0 : 0.4), 0.0, 1.0));
  float ball = smoothstep(0.034, 0.034 - frame.z * 1.6, r);
  if (disc.z < 0.5) { vec2 o = (p - at) / 0.034; lamp *= 0.9 + 0.1 * smoothstep(0.35, 0.65, noise(o * 2.2 + 5.0)); ball *= smoothstep(0.80, 0.90, length(o - vec2(0.62, 0.28))); }
  c = mix(c, lamp * 1.02, ball);
  vec2 w = vec2(mid * 2.1 + t * 0.014, p.y * 4.6);
  float f = 0.68 * fbm(w + fbm(w * 1.7) * 0.7) + 0.32 * fbm(w * 2.9 + 1.3), puff = smoothstep(0.60 - clouds * 0.24, 0.80 - clouds * 0.20, f) * smoothstep(0.36, 0.52, p.y) * smoothstep(1.12, 0.8, p.y);
  vec3 fluff = mix(mix(low, vec3(1.0), 0.55) * light, low, 0.25);
  c = mix(c, fluff * (0.82 + 0.3 * smoothstep(0.3, 0.7, fbm(w * 1.4 + vec2(0.1, -0.35)))), puff * 0.85);
  // дальние холмы
  for (int i = 0; i < 3; i++) {
    float k = float(i), h = 0.405 - k * 0.036 + (0.055 - k * 0.012) * (noise(vec2(mid * (1.8 + k * 0.9) + k * 17.0 + 30.0, k)) - 0.35) + 0.004 * noise(vec2(mid * 60.0 + k * 9.0, 2.0));
    vec3 hill = mix(mix(far, vec3(0.92, 0.95, 1.0), snow * 0.85) * light, low, 0.62 - k * 0.2);
    c = mix(c, hill * (1.0 - 0.10 * smoothstep(h - 0.05, h, p.y)), smoothstep(h + frame.z, h - frame.z, p.y));
  }
  // земля
  float edge = 0.30 + 0.010 * sin(mid * 3.1 + 1.0) + 0.006 * sin(mid * 7.3);
  if (p.y < edge + frame.z) {
    float k = clamp(p.y / 0.30, 0.0, 1.0); vec2 g = vec2(mid / (1.0 - p.y / 0.52), 1.0 / (0.56 - p.y)); float m = fbm(g * vec2(3.0, 5.0)), m2 = noise(g * vec2(26.0, 34.0));
    vec3 land = mix(near, far, k) * (0.74 + 0.34 * m + 0.12 * m2);
    vec3 white = mix(vec3(0.80, 0.87, 0.97), vec3(0.97, 0.98, 1.0), smoothstep(0.3, 0.75, m + 0.12 * m2));
    land = mix(land, white, clamp(snow * 1.5 - (1.0 - snow) * m * 1.2, 0.0, 1.0));
    land = mix(land * light, low, 0.26 * k * k);
    c = mix(c, land, smoothstep(edge + frame.z, edge - frame.z, p.y));
  }
  color = vec4(c + (cell(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;
