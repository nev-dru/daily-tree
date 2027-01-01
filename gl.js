import { add3, cross3, dot3, unit } from "./shape";
const { cos, max, min, round, sin } = Math;
// Strands and stems are rows of points in textures and every bloom is one solid drawn many times, so turning, growing and zooming send almost nothing.
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform mat4 M; uniform vec2 R; uniform vec3 eye, camx, camy, camz; uniform float morph, now, near, deep, mist, px1, flow, shade;
const float PER = 150.0; float behind(float x, float P){ return fract(now * 0.3 - x / PER - P) * PER; }
float back(float far){ return smoothstep(mix(near, deep, 0.12), mix(near, deep, 0.92), far); }
vec3 air(vec3 k, float far, float keep){ float t = back(far) * mist; return mix(k, dot(k, vec3(0.3, 0.55, 0.15)) * vec3(0.42, 0.44, 0.95), 0.55 * t) * mix(1.0, keep, t); }
`;
const CURVE = "vec3 a1 = 0.5 * (p2.xyz - p0.xyz), a2 = p0.xyz - 2.5 * p1.xyz + 2.0 * p2.xyz - 0.5 * p3.xyz, a3 = 1.5 * (p1.xyz - p2.xyz) + 0.5 * (p3.xyz - p0.xyz)";
const ALONG = `uniform sampler2D A, B, O, I; uniform float K, sub, thin, fat; uniform int sides; flat out vec4 ink, own;
vec4 at(sampler2D T, int i, int from){ return texelFetch(T, ivec2(from + clamp(i, 0, int(K) - 1), gl_InstanceID), 0); }
vec4 pt(int i){ return mix(at(A, i, 0), at(B, i, 0), morph); }
vec4 lay(int k, int i, float f){ return mix(at(O, i, k * int(K)), at(O, i + 1, k * int(K)), f); }
void main(){
  int row = sides + 1, ringNo = gl_VertexID / row; float t = min(float(ringNo) / sub, K - 1.0), a = 6.2831853 * float(gl_VertexID % row) / float(sides); int i = int(floor(t)); float f = t - float(i);
  vec4 p0 = pt(i - 1), p1 = pt(i), p2 = pt(i + 1), p3 = pt(i + 2); ${CURVE}, p = p1.xyz + f * (a1 + f * (a2 + f * a3)), T = normalize(a1 + f * (2.0 * a2 + 3.0 * f * a3) + 1e-5);
  ink = texelFetch(I, ivec2(0, gl_InstanceID), 0); own = texelFetch(I, ivec2(1, gl_InstanceID), 0);
`;
const TVERT =
	COMMON +
	`uniform float time, until; out vec3 n, w; out vec4 v; out float far; out vec2 sky;
` +
	ALONG +
	`  float r = max(0.0, mix(p1.w, p2.w, f) * fat);
  vec4 o = lay(0, i, f), b = lay(1, i, f);
  if (time < 1e5) { float e = b.y + 1.0, g = b.x > 1e5 ? 0.0 : clamp((max(0.0, min(time, min(until, e)) - b.x) + max(0.0, e - max(until, b.x))) / max(1.0, e - b.x), 0.0, 1.0); r *= sqrt(g) * step(0.001, g); } float shown = own.x; float head = shown * 1.03 * (b.w); if (shown < 1.0) r *= smoothstep(head, head - 0.07 * b.w, b.z) ;
  sky = lay(2, i, f).xy;
  vec3 N = normalize(o.xyz - T * dot(o.xyz, T) + 1e-5), S = cross(T, N); n = N * cos(a) + S * sin(a); vec4 C = M * vec4(p, 1.0); float least = thin * C.w * px1; if (r > 0.0) r = max(r, least);
  w = p + n * r; gl_Position = M * vec4(w, 1.0); far = C.w; v = vec4(b.z, a, o.w * (0.5 + 0.5 * dot(n, normalize(o.xyz + 1e-5))) + (1.0 - o.w), r / (C.w * px1));
}`;
const TFRAG =
	COMMON +
	`in vec3 n, w; flat in vec4 ink, own; in vec4 v; in float far; in vec2 sky; uniform float lamp, wood; out vec4 o;
void main(){
  vec3 N = normalize(n), V = normalize(eye - w), L = normalize(camy * 0.75 - camx * 0.55 + camz * 0.6); float d = max(dot(N, V), 0.0), k = 0.5 + 0.5 * dot(N, L), rim = pow(max(0.0, 1.0 - d), 2.0), shade = mix(0.16, 1.0, smoothstep(0.05, 0.75, v.z));
  float ridge = 0.5 + 0.5 * cos(v.y * 5.0 + v.x * 0.02); ridge = mix(0.72, mix(0.55, 1.0, ridge * ridge), smoothstep(3.0, 9.0, v.w)); vec3 c = ink.rgb;
  vec3 k1 = c * (0.10 + 1.05 * k * k) * ridge * shade + c * rim * 0.75 * shade + mix(c, vec3(1.0), 0.6) * pow(max(dot(reflect(-L, N), V), 0.0), 18.0) * 0.5 * shade;
  k1 = mix(k1, mix(c, vec3(1.0), 0.12) * mix(0.3, 1.25, own.y * own.y) * (0.35 + 0.9 * d), lamp);
  k1 = (k1 * 1.25 + c * 0.16 * (0.4 + d)) * mix(1.0, mix(0.62, 1.2, sky.x), min(1.0, shade)); k1 += c * (0.25 + 0.75 * d) * 0.9 * sky.y + vec3(0.34, 0.28, 0.9) * 0.55 * rim * (0.35 + 0.65 * k); k1 *= mix(wood, 1.0, smoothstep(1.02, 1.18, ink.a));
  o = vec4(air(k1, far, 0.13) * ink.a, 0.5); // alpha tells the glow what it may take: blooms and moving light, never a branch
}`;
const PULSE = `float shapeOf(float h){ return h < 0.0 ? 0.0 : smoothstep(0.0, 9.0, h) * exp(-max(0.0, h - 9.0) / 26.0); }
float pulse(float x, vec4 own){ float e = own.z > 0.5 ? max(0.09, shapeOf(behind(x, own.z))) : 0.0; if (own.w >= 0.0) e = max(e, shapeOf(own.w - x)); return e * smoothstep(0.0, 10.0, x); }
`;
const RVERT =
	COMMON + PULSE +
	`uniform float dots; out vec3 n, w, axis; out vec4 v; out float far; // O is twice as long where the wire is one of a bundle
` +
	ALONG +
	`  vec4 o = lay(0, i, f), C = M * vec4(p, 1.0); float x = o.w; float px = C.w * px1 * dots, e = pulse(x, own);
  vec3 V = normalize(eye - p), out1 = o.xyz; float hid = clamp(length(out1) - 1.0, 0.0, 1.0) * smoothstep(-0.1, 0.7, -dot(normalize(out1 + 1e-5), V));
  float wire = max(mix(p1.w, p2.w, f) * fat, 0.55 * px), halo = (max(0.9, 3.6 * px) + 2.5 * wire * hid) * sqrt(e), R = e < 0.004 ? 0.0 : wire + halo;
  vec3 N = normalize(V - T * dot(V, T) + 1e-5), S = cross(T, N); n = N * cos(a) + S * sin(a); axis = T; w = p + n * R; gl_Position = M * vec4(w, 1.0); vec4 F = M * vec4(w + V * (1.25 * wire - R * dot(n, V)), 1.0); gl_Position.z = F.z / F.w * gl_Position.w; far = C.w; v = vec4(x, R, wire, halo);
}`;
// The light in a wire lies as deep as the front of its own wire, so that wire never hides it and every strand nearer to the eye does.
const RFRAG =
	COMMON + PULSE +
	`uniform float seen; in vec3 n, w, axis; flat in vec4 ink, own; in vec4 v; in float far; out vec4 o;
void main(){
  vec3 T = normalize(axis), V = eye - w; V = normalize(V - T * dot(V, T) + 1e-5); vec3 N = normalize(n); float d = dot(N, V); if (d <= 0.0) discard; float rho = v.y * sqrt(max(0.0, 1.0 - d * d)), e = pulse(v.x, own);
  float thread = (1.0 - smoothstep(0.55 * v.z, 1.25 * v.z, rho)) * step(1.0, seen), soft = exp(-2.6 * max(0.0, rho - 0.6 * v.z) / max(0.001, v.w)) * (1.0 - smoothstep(0.6, 0.88, rho / v.y)), glow = seen < 1.0 ? 0.25 + 0.95 * e : 1.5 * e, all = max(thread, soft * 0.75); vec3 c = ink.rgb;
  vec3 k = mix(c, vec3(1.0), 0.8 * smoothstep(0.25, 1.0, e)) * thread * (0.5 + 2.4 * e) * smoothstep(0.0, 0.08, e) + c * soft * glow; o = seen * vec4(air(k * flow, far, 0.8) * ink.a, all * (0.5 + 0.5 * min(1.0, 1.6 * e)) * min(1.0, flow) * smoothstep(0.0, 0.08, e));
}`;
const SVERT =
	COMMON +
	`uniform sampler2D D, E; uniform float sign, thin, spin; layout(location=0) in vec3 p; layout(location=1) in vec3 q; layout(location=2) in vec4 e; layout(location=3) in float id;
out vec3 n, w; flat out vec4 ink, own; flat out int part; out vec3 v; out float far, sky;
vec4 get(int k){ return texelFetch(D, ivec2(k, int(id)), 0); }
void main(){
  vec4 a = mix(get(0), get(1), morph), d = mix(get(2), get(3), morph); ink = get(4); own = get(5); part = int(e.y + 0.5); sky = d.w;
  if (part == 8) { w = a.xyz + p + (camx * q.x + camy * q.y) * max(0.42, 1.35 * thin * (M * vec4(a.xyz + p, 1.0)).w * px1); n = camz; v = vec3(q.xy, e.x); gl_Position = M * vec4(w, 1.0); far = gl_Position.w; return; }
  if (part == 7) { float z = (M * vec4(a.xyz, 1.0)).w, px = z * px1; n = camz; far = z; vec2 o;
    { float t = own.w > 0.0 ? -log(own.w) * 0.42 : fract(now * 0.3 - own.z) / 0.3, env = smoothstep(0.0, 0.06, t) * exp(-2.3 * t) * (0.62 + 0.38 * cos(t * 19.0)), rad = max(a.w * sign * 3.6, 22.0 * px) * (0.45 + 0.75 * exp(-1.6 * t)), h = 0.12 + 0.35 * t; if (env < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } o = mat2(cos(h), sin(h), -sin(h), cos(h)) * q.xy * rad; v = vec3(q.xy, env); }
    w = a.xyz + camx * o.x + camy * o.y; gl_Position = M * vec4(w, 1.0); vec4 F = M * vec4(w + camz * 2.0 * a.w, 1.0); gl_Position.z = F.z / F.w * gl_Position.w; return; } float grown = own.x, s = a.w * sign * grown; vec3 c = a.xyz; vec4 C = M * vec4(c, 1.0); far = C.w;
  vec3 Y = normalize(d.xyz), X = normalize(cross(Y, abs(Y.z) > 0.9 ? vec3(1, 0, 0) : vec3(0, 0, 1))), Z = cross(X, Y); float t = own.z * 6.2831853 + spin * (0.6 + 0.8 * fract(own.z * 7.0)) * (e.z > 0.5 && part < 17 ? -1.4 : 1.0) + (1.0 - grown) * 3.0, cs = cos(t), sn = sin(t);
  mat3 W = mat3(X, Y, Z) * mat3(cs, 0, sn, 0, 1, 0, -sn, 0, cs); float r = e.x * s; vec3 O = W * q; w = c + W * p * s;
  if (part == 6) { w = c + (camx * q.x + camy * q.y) * (s * (e.x + 0.07 * (own.y > 1.5 && own.y < 2.5 ? sin(now * 2.2) : 0.0)) + q.z * max(0.045 * s, 1.1 * far * px1)); n = camz; }
  else { n = O; if (e.x > 0.0) { r = max(r, thin * far * px1 * (part == 1 ? 1.5 : 1.0)); w += O * r; } }
  if (part >= 19 && part <= 21) {
    float s0 = a.w * sign, u = max(0.0, -p.y - 0.96) * 13.0 / 3.1, k = length(p.xz); int i = int(min(12.0, floor(u))); float f = min(1.0, u - float(i));
    vec4 p0 = texelFetch(E, ivec2(i, int(id)), 0), p1 = texelFetch(E, ivec2(i + 1, int(id)), 0), p2 = texelFetch(E, ivec2(i + 2, int(id)), 0), p3 = texelFetch(E, ivec2(i + 3, int(id)), 0); ${CURVE}, c0 = p1.xyz + f * (a1 + f * (a2 + f * a3));
    vec3 T = -normalize(a1 + f * (2.0 * a2 + 3.0 * f * a3)), X1 = mix(texelFetch(E, ivec2(i + 17, int(id)), 0).xyz, texelFetch(E, ivec2(i + 18, int(id)), 0).xyz, f); X1 = normalize(X1 - T * dot(X1, T)); vec3 Z1 = cross(X1, T); float sr = max(mix(p1.w, p2.w, f), thin * far * px1); k = k < 0.1 ? sr / 0.1 : s * texelFetch(E, ivec2(16, int(id)), 0).w * (k - 0.1) / k + sr / k;
    n = X1 * q.x + T * q.y + Z1 * q.z; w = c + c0 * (s / s0) + Y * max(0.0, p.y + 0.96) * s + (X1 * p.x + Z1 * p.z) * k + n * (e.x > 0.0 ? max(r, thin * far * px1) : 0.0); }
  v = vec3(e.w, length(p), part >= 17 ? e.z : q.z); gl_Position = M * vec4(w, 1.0); if (grown <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const SFRAG =
	COMMON +
	`in vec3 n, w; flat in vec4 ink, own; flat in int part; in vec3 v; in float far, sky; out vec4 o;
vec3 hue(vec3 c, float a){ vec3 k = vec3(0.57735); return max(vec3(0.0), c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cos(a))); }
vec4 facet(vec3 c, vec3 N, vec3 V, vec3 L){
  float t = clamp(v.x, 0.0, 1.0), s = min(1.0, abs(v.z)), wide = min(1.0, fwidth(v.z)), f = min(1.0, abs(dot(N, V))); vec3 N2 = dot(N, V) < 0.0 ? -N : N, H = normalize(L + V + 1e-4); float l = 0.5 + 0.5 * dot(N2, L), rim = pow(max(0.0, 1.0 - f), 2.0), shine = pow(max(dot(N2, H), 0.0), 20.0);
  if (part == 19) c = mix(c, vec3(1.0, 0.12, 0.08) * 1.35, smoothstep(0.0, 0.2, t)); else if (part == 25) c = vec3(1.0, 0.66, 0.12); else if (part == 20) c = mix(c, vec3(0.80, 0.86, 1.0), 0.55);
  vec3 low = hue(c, -0.5) * 0.55, top = hue(c, 0.22), q = mix(low, top, t), hot = mix(c * 1.15, mix(c, vec3(1.0), 0.6), 1.0 - smoothstep(0.06, 0.3, wide)), k;
  float line = smoothstep(1.0 - max(0.09, 1.7 * wide), 1.0 - 0.4 * max(0.04, wide), s), fine = (1.0 - smoothstep(0.02, 0.05 + wide, abs(s - 0.66))) * (1.0 - smoothstep(0.06, 0.2, wide));
  if (part == 21 || part == 28) { k = mix(c, hot, 0.8 * t) * (0.3 + 0.95 * l); return vec4(k, 0.5 + 0.5 * smoothstep(0.8, 1.0, t)); }
  if (part == 18) { float away = smoothstep(0.08, 0.35, wide); k = (q * (0.10 + 0.85 * l * l) + q * rim * 0.25) * (1.0 - 0.15 * away) + hot * line * 0.95 * (1.0 - 0.35 * away); k *= dot(N, V) < 0.0 ? 0.8 : 1.0; return vec4(k, 0.5 + 0.45 * line); }
  if (part == 27) return vec4(c * (0.045 + 0.16 * l * l + 0.55 * rim) + hot * shine * 0.18, 0.5);
  if (part == 23) q *= mix(1.0, 0.45, smoothstep(0.9, 2.2, v.y));
  if (part == 26) q = mix(q, hot, 0.35);
  k = q * (0.10 + 0.80 * l * l) + q * rim * 0.25 + hot * shine * 0.22 + hot * line * (0.45 + 0.5 * t) + q * fine * 0.55;
  if (part == 22) { vec3 ring = hue(c, 2.35), out2 = hue(c, 0.75); float e = 1.5 * wide; k = q * (0.25 + 0.6 * l); k = mix(k, out2 * (0.55 + 0.6 * l), smoothstep(0.86 + e, 0.86 - e, s)); k = mix(k, vec3(0.012, 0.01, 0.03), smoothstep(0.70 + e, 0.70 - e, s)); k = mix(k, ring * (0.6 + 0.75 * l), smoothstep(0.60 + e, 0.60 - e, s)); k = mix(k, vec3(0.012, 0.01, 0.03), smoothstep(0.33 + e, 0.33 - e, s)); k = mix(k, vec3(1.3), smoothstep(0.12 + e, 0.12 - e, s) * step(e, 0.3)); k += hot * line * 0.8; }
  return vec4(k, 0.5 + 0.45 * line);
}
void main(){
  if (part == 8) { float l = max(0.0, 1.0 - dot(v.xy, v.xy)); o = vec4(air(ink.rgb * v.z * l * ink.a, far, 0.12), 0.0); return; }
  if (part == 7) { vec3 c = ink.rgb, p = mix(c, vec3(1.0), 0.85), k; float r2 = dot(v.xy, v.xy);
    { vec2 a = abs(v.xy), b = abs(vec2(v.x + v.y, v.x - v.y)) * 0.7071; float ray = exp(-26.0 * a.x - 2.6 * a.y) + exp(-26.0 * a.y - 2.6 * a.x) + 0.45 * (exp(-34.0 * b.x - 6.5 * b.y) + exp(-34.0 * b.y - 6.5 * b.x)); k = (p * 2.6 * ray + p * 1.6 * exp(-60.0 * r2) + c * 0.6 * exp(-9.0 * r2)) * (1.0 - smoothstep(0.75, 1.0, max(a.x, a.y))) * v.z * 1.5; }
    o = vec4(air(k * flow, far, 0.8) * ink.a, 0.0); return; }
  vec3 V = normalize(eye - w), N = normalize(n), L = normalize(camy * 0.75 - camx * 0.55 + camz * 0.6), c = ink.rgb, k; float f = abs(dot(N, V)), lit = 0.5 + 0.5 * dot(N, L), a = 1.0; vec3 pale = mix(c, vec3(1.0), 0.62);
  if (part == 0) k = c * (0.55 + 0.95 * lit) * (v.x < 0.0 ? 0.42 : 1.0);
  else if (part == 1) k = mix(c, vec3(1.0), 0.72) * (0.6 + 1.3 * lit * lit);
  else if (part == 2) { float rim = pow(max(0.0, 1.0 - f), 2.2), g = pow(max(dot(reflect(-L, N), V), 0.0), 26.0); k = c * (0.05 + 0.62 * rim + 0.09 * lit + 0.24 * v.x * lit) + pale * g * 0.7; a = 0.42 + 0.35 * rim; }
  else if (part == 3) k = mix(c, vec3(1.0), 0.55 * f) * (0.8 + 0.9 * f);
  else if (part == 4) { vec3 M2 = dot(N, V) < 0.0 ? -N : N; float l = 0.5 + 0.5 * dot(M2, L), rim = pow(max(0.0, 1.0 - f), 2.0); k = c * (0.10 + 0.55 * l * l) * mix(0.5, 1.15, v.x) + pale * 0.5 * smoothstep(0.72, 1.0, v.x) + c * rim * 0.55; }
  else if (part == 14) k = mix(c, vec3(1.0), 0.75) * (0.35 + 1.6 * lit * lit);
  else if (part >= 17) { vec4 q = facet(c, N, V, L); k = clamp(q.rgb, vec3(0.0), vec3(12.0)); a = q.a; }
  else { float z = 1.0 - abs(v.z), st = own.y, b = 0.5 + 0.5 * sin(now * 2.2 + own.z * 40.0); k = c; a = smoothstep(0.0, 0.5, z); if (st < 1.5) a = 0.0; else if (st < 2.5) { k = vec3(1.0, 0.62, 0.16) * (0.75 + 0.45 * b); } else if (st < 3.5) { a *= step(0.42, fract(v.x * 12.0 - now * 0.35)); k = mix(c, vec3(1.0), 0.3); } else a = 0.0; k *= a; }
  if (part >= 3 && own.y > 0.5) { if (own.y < 1.5) k *= 1.2 + 2.2 * flow * exp(-1.1 * fract(now * 0.3 - own.z) / 0.3); else if (own.y > 1.5 && own.y < 2.5 && part == 3) k = vec3(1.0, 0.62, 0.16) * 2.2; }
  if (own.y > 3.5) { k *= 0.45; }
  k *= (1.0 + 2.5 * own.w) * mix(1.0, mix(0.45, 1.1, sky), min(1.0, shade)); o = vec4(air(k, far, 0.14) * ink.a, a);
}`;
const FULL = `#version 300 es
out vec2 u; void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); u = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const BLUR = `#version 300 es
precision highp float; in vec2 u; uniform sampler2D T; uniform vec2 d; out vec4 o; vec3 at(vec2 p){ vec4 c = texture(T, p); return c.rgb * clamp(c.a * 2.0 - 1.0, 0.0, 1.0); } void main(){ vec3 s = at(u) * 0.227; s += (at(u + d * 1.385) + at(u - d * 1.385)) * 0.316; s += (at(u + d * 3.231) + at(u - d * 3.231)) * 0.07; o = vec4(s, 1.0); }`;
const LAST = `#version 300 es
precision highp float; in vec2 u; uniform sampler2D T, Z, G1, G2, G3; uniform float glow, clear, shade, dots, stars, back; uniform vec2 R, nr; uniform vec3 view, aura, heart; out vec4 o;
float lin(vec2 p){ float d = texture(Z, p).r; return d > 0.99999 ? 1e6 : 2.0 * nr.x * nr.y / (nr.x + nr.y - (2.0 * d - 1.0) * (nr.y - nr.x)); }
float shadow(){ float z = lin(u), s = 0.0; if (z > 1e5) return 1.0; for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854 + 0.3; vec2 e = vec2(cos(a), sin(a)) * dots / R; s += 0.5 * smoothstep(1.0, 9.0, z - lin(u + e * 1.3)) + 0.4 * smoothstep(4.0, 26.0, z - lin(u + e * 3.6)) + 0.35 * smoothstep(12.0, 50.0, z - lin(u + e * 7.5)); } return exp(-0.3 * shade * s); }
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec3 s = texture(T, u).rgb * (shade > 0.0 ? shadow() : 1.0), g = texture(G1, u).rgb * 0.35 + texture(G2, u).rgb * 0.75 + texture(G3, u).rgb * 0.95; vec3 c = s + g * glow;
  vec2 q = u - 0.5; vec3 bg = mix(vec3(0.024, 0.019, 0.062), vec3(0.008, 0.008, 0.018), mix(1.0, smoothstep(0.0, 0.75, length(q * vec2(1.0, 0.8) + vec2(0.0, -0.05))), back)); vec2 hq = (u - heart.xy) * vec2(R.x / R.y, 1.0) / max(0.05, heart.z); bg += back * aura * (0.75 * exp(-2.2 * dot(hq, hq)) + 0.25 * exp(-0.5 * dot(hq, hq)));
  for (int i = 0; i < 2; i++) { float z = 26.0 + 22.0 * float(i); vec2 p = (u + vec2(view.x * (0.05 + 0.03 * float(i)), view.y * 0.04)) * vec2(R.x / R.y, 1.0) * z, f = floor(p), r = fract(p) - 0.5; float n = h(f + 7.0 * float(i)); if (n > 0.93) { vec2 e = (vec2(h(f + 3.1), h(f + 9.7)) - 0.5) * 0.7; float l = length(r - e) * R.y / z; bg += stars * vec3(0.75, 0.82, 1.0) * (0.10 + 0.5 * h(f + 1.7)) * smoothstep(1.5, 0.2, l) * 0.8; } }
  float top = max(c.r, max(c.g, c.b)) + 1e-5; vec3 m = mix(1.0 - exp(-c * 1.35), c / top * (1.0 - exp(-top * 1.35)), 0.7); o = vec4(bg * (1.0 - 0.85 * clamp(2.0 * texture(T, u).a, 0.0, 1.0)) + m + (h(u * R) - 0.5) / 255.0, 1.0); if (clear > 0.5) o = vec4(m, min(1.0, max(texture(T, u).a, max(m.r, max(m.g, m.b)))));
}`;
const SIDES = 7;
function Plant(cv, keep = 20e6) {
	const g = cv.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power", preserveDrawingBuffer: false });
	if (!g) return null;
	let hdr = !!(g.getExtension("EXT_color_buffer_float") || g.getExtension("EXT_color_buffer_half_float"));
	g.getExtension("OES_texture_float_linear");
	const prog = (a, b) => {
		const p = g.createProgram();
		for (const [t, s] of [[g.VERTEX_SHADER, a], [g.FRAGMENT_SHADER, b]]) {
			const h = g.createShader(t);
			g.shaderSource(h, s);
			g.compileShader(h);
			if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(h));
			g.attachShader(p, h);
		}
		g.linkProgram(p);
		if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
		const u = {}, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS);
		for (let i = 0; i < n; i++) {
			const w = g.getActiveUniform(p, i).name;
			u[w.replace("[0]", "")] = g.getUniformLocation(p, w);
		}
		return { p, u };
	};
	const tube = prog(TVERT, TFRAG), beam = prog(RVERT, RFRAG), solid = prog(SVERT, SFRAG), blur = prog(FULL, BLUR),
		last = prog(FULL, LAST), none = g.createVertexArray();
	const tex = (f) => {
			const t = g.createTexture();
			g.bindTexture(g.TEXTURE_2D, t);
			for (const [k, v] of [
				[g.TEXTURE_MIN_FILTER, f], [g.TEXTURE_MAG_FILTER, f], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE],
				[g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE],
			])
				g.texParameteri(g.TEXTURE_2D, k, v);
			return t;
		},
		fill = (t, w, h, d) => {
			g.bindTexture(g.TEXTURE_2D, t);
			g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, w, max(1, h), 0, g.RGBA, g.FLOAT, d);
		};
	const grids = new Map(),
		grid = (rings) => {
			if (!grids.has(rings)) {
				const ix = new Uint16Array((rings - 1) * SIDES * 6), row = SIDES + 1;
				let k = 0;
				for (let i = 0; i < rings - 1; i++)
					for (let j = 0; j < SIDES; j++) {
						const a = i * row + j, b = a + row;
						ix.set([a, b, a + 1, a + 1, b, b + 1], k);
						k += 6;
					}
				const vao = g.createVertexArray(), buf = g.createBuffer();
				g.bindVertexArray(vao);
				g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, buf);
				g.bufferData(g.ELEMENT_ARRAY_BUFFER, ix, g.STATIC_DRAW);
				g.bindVertexArray(null);
				grids.set(rings, { vao, n: k });
			}
			return grids.get(rings);
		};
	const tubes = { lines: { K: 2, n: 0 }, stems: { K: 2, n: 0 }, more: { K: 2, n: 0 } }, MOST = g.getParameter(g.MAX_TEXTURE_SIZE);
	const ray = { K: 2, n: 0 }, kinds = { ...tubes, ray };
	for (const t of Object.values(kinds)) for (const k of ["A", "B", "O", "I"]) t[k] = tex(g.NEAREST);
	const data = tex(g.NEAREST), bend = tex(g.NEAREST), ids = g.createBuffer(), meshes = new Map();
	fill(bend, 32, 1, new Float32Array(128));
	let nt = 0, held = 0, drawing = 0;
	const mesh = (key, make) => {
		let k = meshes.get(key);
		if (!k) {
			const m = make(), vao = g.createVertexArray();
			g.bindVertexArray(vao);
			const vb = g.createBuffer();
			g.bindBuffer(g.ARRAY_BUFFER, vb);
			g.bufferData(g.ARRAY_BUFFER, m.v, g.STATIC_DRAW);
			for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) {
				g.enableVertexAttribArray(i);
				g.vertexAttribPointer(i, n, g.FLOAT, false, 40, o);
			}
			const ib = g.createBuffer(), all = new Uint16Array(m.solid.length + m.glass.length);
			all.set(m.solid);
			all.set(m.glass, m.solid.length);
			g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib);
			g.bufferData(g.ELEMENT_ARRAY_BUFFER, all, g.STATIC_DRAW);
			g.enableVertexAttribArray(3);
			g.vertexAttribDivisor(3, 1);
			g.bindVertexArray(null);
			k = { vao, vb, ib, ns: m.solid.length, ng: m.glass.length, bytes: m.v.byteLength + all.byteLength, at: 0 };
			meshes.set(key, k);
			held += k.bytes;
		}
		k.at = drawing;
		return k;
	};
	function trim() {
		if (held <= keep) return;
		for (const [key, k] of [...meshes].sort((a, b) => a[1].at - b[1].at)) {
			if (held <= keep || k.at === drawing) return;
			g.deleteVertexArray(k.vao);
			g.deleteBuffer(k.vb);
			g.deleteBuffer(k.ib);
			meshes.delete(key);
			held -= k.bytes;
		}
	}
	let size = "", scene = null, many = null, small = [];
	function fit() {
		const w = cv.width, h = cv.height;
		if (size === w + "/" + h) return;
		size = w + "/" + h;
		const drop = (s) => {
			g.deleteFramebuffer(s.f);
			g.deleteTexture(s.t);
			if (s.d) g.deleteTexture(s.d);
		};
		for (const s of [scene, ...small.flat()]) if (s) drop(s);
		if (many) {
			g.deleteFramebuffer(many.f);
			g.deleteRenderbuffer(many.c);
			g.deleteRenderbuffer(many.d);
		}
		const target = (w, h, deep) => {
			const t = tex(g.LINEAR);
			g.texImage2D(g.TEXTURE_2D, 0, hdr ? g.RGBA16F : g.RGBA8, w, h, 0, g.RGBA, hdr ? g.HALF_FLOAT : g.UNSIGNED_BYTE, null);
			const f = g.createFramebuffer();
			g.bindFramebuffer(g.FRAMEBUFFER, f);
			g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
			let d = null;
			if (deep) {
				d = tex(g.NEAREST);
				g.texImage2D(g.TEXTURE_2D, 0, g.DEPTH_COMPONENT24, w, h, 0, g.DEPTH_COMPONENT, g.UNSIGNED_INT, null);
				g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, d, 0);
			}
			return { t, f, w, h, d };
		};
		scene = target(w, h, 1);
		if (hdr && g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) {
			hdr = false;
			drop(scene);
			scene = target(w, h, 1);
		}
		const format = hdr ? g.RGBA16F : g.RGBA8, most = max(0, ...(g.getInternalformatParameter(g.RENDERBUFFER, format, g.SAMPLES) || [])), n = min(4, most);
		many = { f: g.createFramebuffer(), c: g.createRenderbuffer(), d: g.createRenderbuffer() };
		g.bindFramebuffer(g.FRAMEBUFFER, many.f);
		for (const [b, f, at] of [[many.c, format, g.COLOR_ATTACHMENT0], [many.d, g.DEPTH_COMPONENT24, g.DEPTH_ATTACHMENT]]) {
			g.bindRenderbuffer(g.RENDERBUFFER, b);
			g.renderbufferStorageMultisample(g.RENDERBUFFER, n, f, w, h);
			g.framebufferRenderbuffer(g.FRAMEBUFFER, at, g.RENDERBUFFER, b);
		}
		small = [2, 5, 12].map((k) => [0, 1].map(() => target(max(2, round(w / k)), max(2, round(h / k)))));
	}
	return {
		g, most: MOST,
		get held() {
			return held;
		},
		sizeOf: (key) => (meshes.has(key) ? meshes.get(key).bytes : 0),
		end() {
			const x = g.getExtension("WEBGL_lose_context");
			if (x) x.loseContext();
		},
		rows(kind, a, b, o, n, K) {
			if (kind === "stems") {
				const m = min(n, MOST), w = 4 * K * m;
				if (n > m) this.rows("more", a.subarray(w), b.subarray(w), o.subarray(3 * w), n - m, K);
				else tubes.more.n = 0;
				n = m;
			}
			const t = kinds[kind];
			t.n = n;
			t.K = K;
			if (!n) return;
			const c = 4 * K * n;
			fill(t.A, K, n, a.subarray(0, c));
			fill(t.B, K, n, b.subarray(0, c));
			fill(t.O, kind === "ray" ? K : 3 * K, n, o.subarray(0, kind === "ray" ? c : 3 * c));
		},
		tint(kind, d) {
			const t = kinds[kind];
			if (t.n) fill(t.I, 2, t.n, d.subarray(0, 8 * t.n));
			if (kind === "stems" && tubes.more.n) this.tint("more", d.subarray(8 * MOST));
		},
		things(d, n) {
			nt = n;
			fill(data, 6, d.length / 24, d);
		},
		bends(d, n) {
			fill(bend, 32, n, d);
		},
		draw({
			L, batches, list, morph = 1, near, deep, now = 0, time = 1e9, until = 0, glow = 0.5, mist = 0.6, thin = 0.5, fine = 0.35,
			sub = 2, view = [0, 0, 0], sign = 1, fat = 1, lamp = 0, wood = 1, flow = 0, shade = 0, aura = [0, 0, 0],
			heart = [0.5, 0.6, 0.4], stars = 1, back = 1, dots = 1, spin = 0, air = false, clear = 0,
		}) {
			fit();
			drawing++;
			const w = cv.width, h = cv.height;
			g.bindFramebuffer(g.FRAMEBUFFER, many.f);
			g.viewport(0, 0, w, h);
			g.clearColor(0, 0, 0, 0);
			g.depthMask(true);
			g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
			g.enable(g.DEPTH_TEST);
			g.disable(g.BLEND);
			const set = (p, o) => {
					g.useProgram(p.p);
					for (const k in o) {
						const l = p.u[k], v = o[k];
						if (l === undefined) continue;
						if (typeof v === "number") g.uniform1f(l, v);
						else if (v.length === 2) g.uniform2fv(l, v);
						else if (v.length === 3) g.uniform3fv(l, v);
						else g.uniformMatrix4fv(l, false, v);
					}
				},
				bind = (p, name, unit, t) => {
					g.activeTexture(g.TEXTURE0 + unit);
					g.bindTexture(g.TEXTURE_2D, t);
					g.uniform1i(p.u[name], unit);
				},
				run = (p, t, sub) => {
					g.uniform1i(p.u.sides, SIDES);
					["A", "B", "O", "I"].forEach((k, i) => bind(p, k, i, t[k]));
					const q = grid((t.K - 1) * sub + 1);
					g.bindVertexArray(q.vao);
					g.drawElementsInstanced(g.TRIANGLES, q.n, g.UNSIGNED_SHORT, 0, t.n);
				};
			const both = {
				M: L.M, R: [w, h], eye: L.eye, camx: L.x, camy: L.y, camz: L.z, morph, now, near, deep, mist, flow, shade,
				px1: 1 / (L.f * h * 0.5),
			};
			if (air) {
				g.enable(g.BLEND);
				g.blendFunc(g.ONE, g.ONE);
				g.depthMask(false);
			}
			for (const t of Object.values(tubes))
				if (t.n) {
					const s = t !== tubes.lines ? (t.K < 30 ? min(2, sub) : 1) : t.K > 100 ? (sub > 2 && t.n < 600 ? 2 : 1) : sub;
					set(tube, { ...both, K: t.K, sub: s, thin, time, until, fat, lamp, wood });
					run(tube, t, s);
				}
			if (air) {
				g.disable(g.BLEND);
				g.depthMask(true);
			}
			const light = (seen) => {
				if (!ray.n || flow <= 0) return;
				set(beam, { ...both, K: ray.K, sub: 2, thin, fat, dots, seen });
				g.enable(g.BLEND);
				g.blendEquation(g.MAX);
				g.blendFunc(g.ONE, g.ONE);
				g.depthMask(false);
				if (seen < 1) g.depthFunc(g.GREATER);
				run(beam, ray, 2);
				g.blendEquation(g.FUNC_ADD);
				g.depthMask(true);
				g.disable(g.BLEND);
				g.depthFunc(g.LESS);
			};
			light(0.45);
			if (nt && list.length) {
				set(solid, { ...both, sign, thin: fine, spin });
				bind(solid, "D", 0, data);
				bind(solid, "E", 1, bend);
				g.bindBuffer(g.ARRAY_BUFFER, ids);
				g.bufferData(g.ARRAY_BUFFER, list, g.DYNAMIC_DRAW);
				for (const glass of [0, 1]) {
					if (glass) {
						g.enable(g.BLEND);
						g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
						g.depthMask(false);
					}
					// veil: how solid a batch is drawn over what is there already.
					for (const [key, make, from, n, veil = 1] of batches) {
						const m = mesh(key, make), c = glass ? m.ng : m.ns;
						if (!c || !n) continue;
						g.bindVertexArray(m.vao);
						g.bindBuffer(g.ARRAY_BUFFER, ids);
						g.vertexAttribPointer(3, 1, g.FLOAT, false, 0, from * 4);
						if (veil < 1) {
							g.enable(g.BLEND);
							g.blendColor(0, 0, 0, veil);
							g.blendFunc(g.CONSTANT_ALPHA, glass ? g.ONE : g.ONE_MINUS_CONSTANT_ALPHA);
						}
						g.drawElementsInstanced(g.TRIANGLES, c, g.UNSIGNED_SHORT, glass ? m.ns * 2 : 0, n);
						if (veil < 1) {
							g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
							if (!glass) g.disable(g.BLEND);
						}
					}
				}
				g.depthMask(true);
			}
			light(1);
			g.bindFramebuffer(g.READ_FRAMEBUFFER, many.f);
			g.bindFramebuffer(g.DRAW_FRAMEBUFFER, scene.f);
			g.blitFramebuffer(0, 0, w, h, 0, 0, w, h, g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT, g.NEAREST);
			g.disable(g.BLEND);
			g.disable(g.DEPTH_TEST);
			g.bindVertexArray(none);
			let from = scene.t;
			if (glow > 0)
				for (const [a, b] of small) {
					g.useProgram(blur.p);
					g.viewport(0, 0, a.w, a.h);
					for (const [src, to, d] of [[from, a, [1 / a.w, 0]], [a.t, b, [0, 1 / a.h]]]) {
						g.bindFramebuffer(g.FRAMEBUFFER, to.f);
						bind(blur, "T", 0, src);
						g.uniform2fv(blur.u.d, d);
						g.drawArrays(g.TRIANGLES, 0, 3);
					}
					from = b.t;
				}
			g.bindFramebuffer(g.FRAMEBUFFER, null);
			g.viewport(0, 0, w, h);
			set(last, { glow, clear, shade, dots, aura, heart, stars, back, nr: [L.n, L.r], R: [w, h], view });
			bind(last, "T", 0, scene.t);
			bind(last, "Z", 4, scene.d);
			small.forEach((s, i) => bind(last, "G" + (i + 1), i + 1, s[1].t));
			g.drawArrays(g.TRIANGLES, 0, 3);
			trim();
		},
	};
}
// core: where the light and the depth are measured from. A hand may hold a nearer part, which changes at and far but not the picture.
function lens({ at, yaw, pitch, far, core = at }, w, h, fov = 0.5) {
	const cp = cos(pitch), z = [sin(yaw) * cp, sin(pitch), cos(yaw) * cp], x = unit(cross3([0, 1, 0], z)), y = cross3(z, x), e = add3(at, z, far), f = 1 / Math.tan(fov / 2), mid = dot3(add3(e, core, -1), z), n = max(1, mid * 0.05),
		r = max(60, mid) * 8, a = w / h;
	const V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot3(x, e), -dot3(y, e), -dot3(z, e), 1],
		P = [f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, (2 * r * n) / (n - r), 0], M = new Float32Array(16);
	for (let i = 0; i < 4; i++)
		for (let j = 0; j < 4; j++) {
			let s = 0;
			for (let k = 0; k < 4; k++) s += P[k * 4 + j] * V[i * 4 + k];
			M[i * 4 + j] = s;
		}
	return {
		M, eye: e, x, y, z, f, n, r, far, w, h,
		px: (p) => {
			const c = [0, 1, 3].map((j) => M[j] * p[0] + M[4 + j] * p[1] + M[8 + j] * p[2] + M[12 + j]);
			return [((c[0] / c[2]) * 0.5 + 0.5) * w, (0.5 - (c[1] / c[2]) * 0.5) * h, c[2]];
		},
		unit: (f * h) / 2 / far, mid, scale: (f * h) / 2 / max(20, mid),
	};
}

export { Plant, lens };
