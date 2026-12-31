// The geometric flowers, and the thorns, curls and panes that grow on their stems.
import { PART, edgesOf, ownOf } from "./solids";
import { GOLD, PHI, TAU, add3, cross3, lerp, mix3, times, unit } from "./shape";
const { PI, abs, ceil, cos, exp, floor, hypot, max, min, round, sin, sqrt } = Math;
const SKIN = { face: 17, band: 18, thorn: 19, pane: 20, vine: 21, eye: 22, shard: 23, gold: 25, roof: 26, dark: 27, thread: 28 };
export const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const on = (a, r, y) => [r * cos(a), y, r * sin(a)], len = (a) => hypot(...a),
	sum = (...l) => l.reduce((a, [v, k]) => add3(a, v, k), [0, 0, 0]), mid = (l) => l.reduce((a, p) => add3(a, p, 1 / l.length), [0, 0, 0]),
	mix = (a, b, k) => add3(a.map((x) => x * (1 - k)), b, k);
const wob = (i, k) => {
	const v = sin(i * 12.9898 + k * 78.233) * 43758.5453;
	return v - floor(v);
};
const spin = (p, a) => [p[0] * cos(a) - p[2] * sin(a), p[1], p[0] * sin(a) + p[2] * cos(a)];
const across = (D) => {
	const X = unit(cross3(D, abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
	return [X, cross3(D, X)];
};
export const SIDES = [4, 3, 6, 5, 8];
const way = (P) => {
	let n = [0, 0, 0];
	for (let i = 0; i < P.length; i++) {
		const a = P[i], b = P[(i + 1) % P.length];
		n = add3(n, cross3(a, b));
	}
	return len(n) > 1e-9 ? unit(n) : [0, 1, 0];
};
function face(m, P, { t = 1, c, tc, part = SKIN.face, glass = false } = {}) {
	const N = way(P), T = (i) => (typeof t === "number" ? t : t[i]), to = glass ? m.glass : m.solid,
		o = m.put(c || mid(P), N, 0, part, 0, tc ?? P.reduce((a, _, i) => a + T(i) / P.length, 0)),
		id = P.map((p, i) => m.put(p, N, 0, part, 1, T(i)));
	id.forEach((v, i) => to.push(o, v, id[(i + 1) % id.length]));
}
const tri = (m, a, b, c, ta = 0, tb = 1, tc = tb, part = SKIN.face, glass = false) => {
	const N = way([a, b, c]);
	(glass ? m.glass : m.solid).push(m.put(a, N, 0, part, 0, ta), m.put(b, N, 0, part, 1, tb), m.put(c, N, 0, part, 1, tc));
};
const band = (m, corners, t, N = way(corners.slice(0, 3).map((c) => c[0]))) => {
	const id = corners.map(([p, side, at = t]) => m.put(p, N, 0, SKIN.band, side, at));
	m.solid.push(id[0], id[1], id[2], id[0], id[2], id[3]);
};
function gem(
	m, a, z, w, p, { waist = 0.35, roll = 0, part = SKIN.face, far = 0, lit = 0.04, t0 = 0, t1 = 1, low = 1, flat = 0 } = {},
) {
	const D = unit(add3(z, a, -1)), [X, Y] = across(D), L = len(add3(z, a, -1)),
		ring = (k, r) =>
			times(p, (i) => {
				const q = roll + (i * TAU) / p;
				return sum([a, 1], [D, k * L], [X, r * cos(q)], [Y, r * sin(q)]);
			}),
		A = ring(waist, w), B = flat ? ring(flat, w * 0.86) : A, tw = lerp(t0, t1, waist);
	for (let i = 0; i < p; i++) {
		const j = (i + 1) % p;
		if (flat && !far) face(m, [A[i], A[j], B[j], B[i]], { t: [tw, tw, 0.75, 0.75], part });
		if (far) tri(m, flat ? A[i] : B[i], B[j], z, tw, tw, t1, part);
		else face(m, [B[i], B[j], z], { t: [flat ? 0.75 : tw, flat ? 0.75 : tw, t1], part });
		if (low && !far) tri(m, a, A[i], A[j], t0, tw, tw, part);
	}
	if (lit) m.bead(z, lit);
	return A;
}
const foot = (m, p, r = 0.17, y = -0.74) => {
	const A = times(p, (i) => on((i * TAU) / p, r, y));
	A.forEach((q, i) => tri(m, [0, -1.12, 0], q, A[(i + 1) % p], 0, 0.35));
	face(m, A, { t: 0.35 });
};
const heart = (m, v, y = 0, r = 0.3) => {
	const { k, h, far } = v;
	const at = (p) => add3([0, y, 0], p, r), V = ownOf(k).kernel;
	m.bead([0, y, 0], r * (far ? 0.75 : 0.44) * (h ? 1.6 : 1), { part: PART.core, fine: 1 });
	if (!far) for (const [a, b] of edgesOf(V)) m.wire(at(V[a]), at(V[b]), 0.017, 0.017, { layer: 1 });
	if (!far) for (const q of V) m.bead(at(q), 0.036, { layer: 1 });
	if (!far)
		V.filter((_, i) => i % ceil(V.length / 3) === 0).forEach((q) =>
			m.wire([0, y, 0], at(q), 0.01, 0.01, { layer: 1, sides: 3, ta: 0.2, tb: 0.5 }),
		);
	if (h) collar(m, v);
};
const collar = (m, { far, p }) => {
	{
		const F = [0, 1].map((g) => times(p, (i) => on((i * TAU) / p + g * (PI / p), 0.92 - 0.3 * g, -0.8 - 0.1 * g)));
		F.slice(0, far ? 1 : 2).forEach((P, g) =>
			P.forEach((q, i) => {
				m.wire(q, P[(i + 1) % p], far ? 0.04 : 0.024, far ? 0.04 : 0.024, { part: 14, sides: 3 });
				m.bead(q, far ? 0.08 : 0.055 - 0.015 * g);
				if (!far || i % 2 < 1) m.wire(q, [0, -0.95, 0], 0.012, 0.012, { part: 14, sides: 3 });
			}),
		);
	}
};
const struts = (m, n, y, R, far, from = [0, y, 0]) => {
	for (let i = 0; i < n; i++) {
		const u = (i + 0.5) / n, D = on(i * GOLD + 0.7, sqrt(1 - (0.95 - 0.8 * u) ** 2), 0.95 - 0.8 * u), at = (k) => add3([0, y, 0], D, k), L = R * (1 + 0.12 * wob(i, 5));
		m.wire(from, at(far ? L + 0.16 : L), 0.016, 0.012, { part: SKIN.gold, sides: 3 });
		gem(m, at(L - 0.1), at(L + 0.16), far ? 0.1 : 0.075, 4, { waist: 0.45, part: SKIN.gold, lit: 0, far });
	}
};
const tie = (m, at, far, { r = 0.013, steps = 8 } = {}) => {
	const N = far ? 3 : steps;
	vine(
		m, times(N + 1, (i) => at(i / N)), (u) => r * (1.3 - 0.5 * u), { sides: far ? 3 : 4, t: (u) => 0.15 + 0.5 * u, part: SKIN.thread },
	);
};
const thread = (m, a, b, r = 0.012) => m.wire(a, b, r, r, { part: SKIN.thread, sides: 3, ta: 0.2, tb: 0.5 });
const sag = (a, z, dip) => (u) => add3(mix(a, z, u), [0, -1, 0], dip * sin(PI * u) * (1 - 0.35 * u));
const flatOf = (P) => {
	const N = way(P), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
	for (const p of P)
		for (let j = 0; j < 3; j++) {
			lo[j] = min(lo[j], p[j]);
			hi[j] = max(hi[j], p[j]);
		}
	return { P, N, w: N[0] * P[0][0] + N[1] * P[0][1] + N[2] * P[0][2], lo, hi };
};
const through = (A, B) => {
	for (let i = 0; i < A.P.length; i++) {
		const a = A.P[i], b = A.P[(i + 1) % A.P.length], n = B.N, x = n[0] * a[0] + n[1] * a[1] + n[2] * a[2] - B.w,
			y = n[0] * b[0] + n[1] * b[1] + n[2] * b[2] - B.w;
		if (x > 0 === y > 0) continue;
		const f = x / (x - y), q = mix3(a, b, f);
		let inside = true;
		for (let j = 0; inside && j < B.P.length; j++) {
			const c = B.P[j], d = B.P[(j + 1) % B.P.length], e = [d[0] - c[0], d[1] - c[1], d[2] - c[2]],
				g = [q[0] - c[0], q[1] - c[1], q[2] - c[2]];
			inside = (e[1] * g[2] - e[2] * g[1]) * n[0] + (e[2] * g[0] - e[0] * g[2]) * n[1] + (e[0] * g[1] - e[1] * g[0]) * n[2] >= 0;
		}
		if (inside) return true;
	}
	return false;
};
const boxes = (A, B) =>
	A.lo[0] <= B.hi[0] && B.lo[0] <= A.hi[0] && A.lo[1] <= B.hi[1] && B.lo[1] <= A.hi[1] && A.lo[2] <= B.hi[2] && B.lo[2] <= A.hi[2];
const flats = (A, B) => {
	for (const a of A) for (const b of B) if (boxes(a, b) && (through(a, b) || through(b, a))) return true;
	return false;
};
const balls = (A, B) => {
	for (const a of A)
		for (const b of B) {
			const r = a[3] + b[3];
			if ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 < r * r) return true;
		}
	return false;
};
// Two parts that would cut through each other both shrink. Parts only shrink, so a pair that is apart stays apart.
function room(n, make, { hits = flats, step = 0.88, least = 0.16, wide = 1.05 } = {}) {
	const K = Array(n).fill(1), get = (i) => (hits === flats ? make(i, K[i] * wide).map(flatOf) : make(i, K[i])),
		F = K.map((_, i) => get(i));
	let hot = K.map((_, i) => i), close = null;
	for (let pass = 0; pass < 20 && hot.length; pass++) {
		const bad = new Set(), now = new Set(hot), pairs = [];
		if (close) {
			for (const p of close) if ((now.has(p[0]) || now.has(p[1])) && hits(F[p[0]], F[p[1]])) bad.add(p[0]).add(p[1]);
		}
		else
			for (let i = 0; i < n; i++)
				for (let j = i + 1; j < n; j++)
					if (hits(F[i], F[j])) {
						pairs.push([i, j]);
						bad.add(i).add(j);
					}
		close ||= pairs;
		hot = [...bad].filter((i) => K[i] > least);
		for (const i of hot) {
			K[i] *= step;
			F[i] = get(i);
		}
	}
	return K;
}
const twigs = () => {
	const all = [];
	return {
		add: (i, l) => all.push([i, l]),
		fit: (i, make) => {
			for (const k of [1, 0.75, 0.55, 0.4]) {
				const l = make(k);
				if (!all.some(([j, o]) => j !== i && balls(l, o))) {
					all.push([i, l]);
					return k;
				}
			}
			return 0;
		},
	};
};
const grow = (n) => ((n - 1) / 33) ** 0.45;
// n: turns, o: open (0 to 1), d: how often it repeats its own shape smaller (0 to 3), p: sides, c: twist, st: gold struts,
// k: the project's own numbers, h: high priority, far: seen from far away, so plainer
function star(m, v) {
	const { n, o, d, p, c, st, far } = v, y0 = 0.05, R = lerp(0.72, 1.75, o) * lerp(0.8, 1, grow(n)),
		w = clamp(0.86 / sqrt(n), 0.16, 0.42) * lerp(1.1, 0.85, o);
	foot(m, p);
	m.wire([0, -0.8, 0], [0, y0, 0], 0.05, 0.03);
	heart(m, v, y0, 0.3);
	const O = [0, y0, 0],
		line = (i) => {
			const y = n < 2 ? 1 : 1 - (1.72 * i) / (n - 1), D = on(i * GOLD, sqrt(max(0, 1 - y * y)), y), L = R * (i % 2 ? 0.68 : 1), z = add3(O, unit(spin(D, 0.85 * c)), L);
			return [add3(O, D, n > 9 ? 0.2 : 0.14), n < 2 ? add3(z, [0.5 * c, -0.25 * c, 0]) : z];
		};
	const ball = (i, k) => {
			const [a, z] = line(i);
			return [0.01, 0.07, 0.13, 0.19, 0.25, 0.31, 0.36, 0.42, 0.49, 0.56, 0.64, 0.72, 0.81, 0.9].map((u) => [
				...mix(a, z, u),
				w * k * (u < 0.36 ? u / 0.36 : (1 - u) / 0.64),
			]);
		},
		K = room(n, ball, { hits: balls, step: 0.93, least: 0.08 }), T = twigs();
	for (let i = 0; i < n; i++) T.add(i, ball(i, K[i]));
	for (let i = 0; i < n; i++) {
		const [a, z2] = line(i);
		thread(m, O, far ? z2 : mix(a, z2, 0.06));
		const A = gem(m, a, z2, w * K[i], p, { waist: 0.36, roll: i, far, lit: far ? 0.075 : 0.045 });
		if (!far && d && !(i % 2))
			for (let j = 0; j < min(p, d + 1); j++) {
				const q = A[floor((j * p) / min(p, d + 1))],
					e = unit(sum([unit(add3(q, O, -1)), 0.8], [unit(add3(q, mix(a, z2, 0.36), -1)), 1])),
					l = (0.14 + 0.07 * d) * lerp(0.7, 1.2, o),
					g = T.fit(i, (k) =>
						[0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1].map((u) => [
							...add3(q, e, l * k * u),
							0.38 * w * k * min(1, (1 - u) / 0.75) + 0.012,
						]),
					);
				if (g)
					gem(m, add3(q, e, -0.03), add3(q, e, l * g), 0.36 * w * g, p < 5 ? p : 4, { waist: 0.25, lit: 0.024, t0: 0.4 });
			}
	}
	struts(m, st, y0, R + 0.25, far);
}
function tower(m, v) {
	const { n, o, d, p, c, st, far } = v, H = lerp(1.35, 3.0, o) * lerp(0.7, 1, grow(n)), y0 = -0.72, W = lerp(0.72, 1, grow(n)),
		R = (u) => W * lerp(sin(PI * clamp(0.13 + 0.77 * u)) ** 0.75, 0.86 * (1 - u) ** 0.8 + 0.1, o),
		wind = (u) => add3(on(5 * c * u, 0.42 * c * sin(PI * clamp(u, 0, 1)), 0), [0, 1, 0], y0 + H * u), every = far ? ceil(n / 9) : 1, some = ceil((n * p) / 90);
	foot(m, p, 0.2);
	m.wire([0, -0.8, 0], [0, y0 + 0.12, 0], 0.05, 0.03);
	heart(m, v, y0 + 0.12, 0.24);
	if (n > 1) m.wire(wind(0), wind(1), 0.05, 0.03);
	else m.wire([0, y0 + 0.12, 0], add3(wind(0.08), [c, 0, 0], 0.3), 0.04, 0.03);
	const gap = H / n, half = (i) => (n < 2 ? 0.42 * H : clamp((1.05 * H) / n, 0.1, 0.85 * R((i + 0.5) / n) + 0.1)),
		neck = (i) => {
			const a = R((i - 0.5) / n), b = R((i + 0.5) / n);
			return i < 1 || i >= n ? 0 : 0.5 * (a * max(0, 1 - gap / 2 / half(i - 1)) + b * max(0, 1 - gap / 2 / half(i)));
		},
		T = twigs();
	const clearOf = (q, w) => {
		const u = (q[1] - y0) / H, x = wind(u);
		return u > 1 || hypot(q[0] - x[0], q[2] - x[2]) > R(clamp(u)) + w;
	};
	for (let i = 0; i < n; i++) {
		const u = (i + 0.5) / n, r = n < 2 ? 0.8 : R(u), h = half(i), last = i === n - 1, roll = (n < 7 ? (i * PI) / p : 0) + 3.4 * c * u, t0 = 0.55 * u, t1 = 0.35 + 0.65 * u,
			lie = (u, r) => {
				const x = wind(u);
				return times(p, (j) => add3(x, on(roll + (j * TAU) / p, r, 0)));
			},
			A = lie(u, r);
		for (const up of [0, 1]) {
			const w = neck(i + up), tip = wind(up ? u + (h / H) * (last ? 1.35 : 1) : u - h / H), e = max(w, 0.02),
				B = w > 0 ? lie(up ? (i + 1) / n : i / n, e) : null,
				z =
					n < 2 && !up
						? add3(tip, [c, 0, 0], 0.3)
						: w > 0 ? null : (up && !last) || (!up && i) ? wind(up ? min(u + h / H, (i + 1) / n) : max(u - h / H, i / n)) : tip,
				tz = up ? t1 : t0, tw = (t0 + t1) / 2;
			for (let j = 0; j < p; j++) {
				const k = (j + 1) % p;
				if (B) {
					if (far) {
						tri(m, A[j], B[k], B[j], tw, tz, tz);
						tri(m, A[j], A[k], B[k], tw, tw, tz);
					} else face(m, [A[j], A[k], B[k], B[j]], { t: [tw, tw, tz, tz] });
				} else if (far) tri(m, A[j], A[k], z, tw, tw, tz);
				else face(m, [A[j], A[k], z], { t: [tw, tw, tz] });
			}
			if (B && !far) face(m, B, { t: tz });
			if (last && up) m.bead(z, far ? 0.09 : 0.055);
		}
		A.forEach((q, j) => {
			if (i % every === 0) m.bead(q, far ? 0.066 : lerp(0.052, 0.034, grow(n)));
			if (far || d < 1 || (i + j) % some || (d < 2 && i % 2)) return;
			const e = unit(sum([unit(add3(q, wind(u), -1)), 1], [[0, 1, 0], 0.55])), l0 = r * (0.22 + 0.1 * d) + 0.06,
				body = (k) => [0.3, 0.65, 1].map((v) => [...add3(q, e, l0 * k * v), 0.3 * l0 * k * min(1, (1 - v) / 0.65) + 0.01]),
				k =
					[1, 0.7, 0.5].find(
						(k) => 0.3 * l0 * k < 1.4 * h && body(k).slice(1).every(([x, y, z, w]) => clearOf([x, y, z], w)),
					) || 0,
				l = k && l0 * k * T.fit(i * p + j, (v) => body(k * v));
			if (!l) return;
			const b = gem(m, add3(q, e, -0.04), add3(q, e, l), 0.3 * l, 4, { low: 0, waist: 0.35, lit: 0.022, t0: 0.4 });
			thread(m, q, add3(q, e, 0.98 * l), 0.014);
			if (d > 2)
				for (const x of [b[0], b[2]]) {
					const z = add3(x, unit(add3(unit(add3(x, q, -1)), e, 0.9)), 0.45 * l);
					gem(m, x, z, 0.11 * l, 3, { low: 0, waist: 0.3, lit: 0, t0: 0.6 });
					thread(m, x, mix(x, z, 0.96), 0.008);
				}
		});
	}
	struts(m, st, y0 + 0.4 * H, 1.45, far, wind(0.4));
}
function frames(m, v) {
	const { n, o, d, p, c, st, far } = v, H = lerp(0.45, 2.05, grow(n)), W = lerp(0.5, 1.35, o), F = (0.5 * TAU) / p,
		flare = lerp(1.7, 0.8, o), row = [];
	foot(m, p);
	heart(m, v, n < 3 ? 0 : -0.25, 0.27);
	m.wire([0, -0.8, 0], [0, n < 3 ? 0 : -0.25, 0], 0.05, 0.02);
	for (let i = 0; i < n; i++) {
		const u = n < 2 ? 1 : i / (n - 1), r = lerp(0.3, W, u ** flare), y = n < 2 ? 0 : -0.62 + H * u,
			a = F + 2.6 * c * u * (n < 2 ? 0 : 1) * lerp(0.6, 1.4, grow(n)) + (n < 2 ? 0.4 * c : 0),
			b = clamp(0.6 / sqrt(n), 0.13, 0.24) * r + 0.02, tip = c && n > 1 ? min(0.35 * b, (0.42 * H) / (n - 1)) : 0.35 * b,
			q = (r, dy) => times(p, (j) => on(a + (j * TAU) / p, r, y + dy)), I = q(r - b, -tip), O = q(r, tip);
		for (let j = 0; j < p; j++) {
			const e = (j + 1) % p;
			band(m, [[I[j], -1], [O[j], 1], [O[e], 1], [I[e], -1]], 0.25 + 0.75 * u);
			if (!far || i === n - 1) m.bead(O[j], far ? 0.085 : lerp(0.05, 0.034, grow(n)));
			if (row.length && (!far || i % 3 === 0 || j === i % p))
				m.wire(row[j], O[j], 0.012, 0.012, { sides: 3, ta: -1, tb: -1 });
		}
		if (!i) O.forEach((q) => tie(m, sag([0, n < 3 ? min(0, y) : -0.74, 0], q, 0.1 * r), far, { steps: 5 }));
		row.splice(0, row.length, ...O);
		if (i === n - 1) {
			let k = (r - b) * 0.98, g = a, k0 = r - b, h0 = -tip;
			for (let e = 0; e < (far ? min(1, d) : d + 1); e++) {
				k *= cos(PI / p) * 0.97;
				g += PI / p;
				const J = (k, dy) => times(p, (j) => on(g + (j * TAU) / p, k, y + dy)), w = 0.16 * k, A = J(k - w, -0.07 * (e + 1)), B = J(k, -0.05 * (e + 1));
				for (let j = 0; j < p; j++) {
					const f = (j + 1) % p;
					band(m, [[A[j], -1], [B[j], 1], [B[f], 1], [A[f], -1]], 0.9 - 0.2 * e);
					if (!far) m.bead(B[j], 0.03);
					thread(m, B[j], on(g + (j * TAU) / p, k0 * cos(PI / p), y + h0), 0.014);
				}
				k -= w;
				k0 = k;
				h0 = -0.07 * (e + 1);
			}
		}
	}
	struts(m, st, n < 3 ? 0 : -0.2, 1.75, far);
}
function lantern(m, v) {
	const { n, o, d, p, c, st, far } = v, N = far ? 4 : 8, H = lerp(1.35, 1.9, grow(n)), high = H * lerp(1, 0.86, o),
		form = (u) =>
			[
				sin(PI * u) ** 0.75, 1 - abs(2 * u - 1) ** 1.2, u < 0.18 ? u / 0.18 : 1, 0.5 + 0.5 * cos(TAU * u) * 0.85 + 0.16,
				sin(PI * u ** 1.9) ** 0.8,
			][SIDES.indexOf(p)] *
			(1 - (p === 6 ? 0.25 * clamp((u - 0.8) / 0.2) : 0));
	let out = null;
	const cage = (k, dir, w, tb) => {
		const lift = (1 - k) * 0.55, wall = out,
			R0 = (u) => {
				const f = form(u);
				return (k * lerp(0.75, 1.02, grow(n)) * lerp(f, max(f * 0.95, 0.2 + 0.95 * u ** 1.8), clamp(1.4 * o - 0.45)) + 0.07);
			},
			R = (u) => (wall ? max(0.03, min(R0(u), 0.8 * wall(lift + high * k * u) - 0.35 * w - 0.05)) : R0(u));
		out = (y) => R(clamp((y - lift) / (high * k)));
		const r0 = R(0), low = -0.72 + lift,
			fold = r0 + 0.3 * min(w * (0.25 + 0.75 * sin(PI * 0.08) ** 0.7), 1.3 * r0, (n > 1 ? (0.9 * TAU) / n : 9) * max(0.12, r0));
		if (r0 > 0.1)
			for (let i = 0; i < n; i++)
				tie(m, sag([0, low - 0.1, 0], on((i * TAU) / n, fold, low + 0.01), 0.12 * r0), far, { steps: 4 });
		else if (k < 1) m.bead([0, low, 0], r0 + 0.03, { part: SKIN.thread, fine: 1, t: 0.4 });
		for (let i = 0; i < n; i++) {
			const at = (u) => [(i * TAU) / n + dir * 2.7 * c * u, R(u), -0.72 + lift + high * k * u],
				wide = (u) => {
					const r = R(u);
					return min(
						w * (0.25 + 0.75 * sin(PI * clamp(0.08 + 0.86 * u)) ** 0.7), 1.3 * r, (n > 1 ? (0.9 * TAU) / n : 9) * max(0.12, r),
					);
				};
			let was = null;
			for (let j = 0; j <= N; j++) {
				const u = j / N, [a, r, y] = at(u), e = wide(u) / max(0.12, r), L = on(a - e / 2, r, y), Q = on(a + e / 2, r, y),
					C = on(a, r + 0.3 * wide(u), y);
				if (was)
					for (const [s, A, B, D, E] of [[-1, was[0], was[1], C, L], [1, was[1], was[2], Q, C]]) {
						const t = tb + (1 - tb) * (u - 1 / N), t2 = tb + (1 - tb) * u, lo = min(s, 0), hi = max(s, 0);
						band(m, [[A, lo, t], [B, hi, t], [D, hi, t2], [E, lo, t2]], 0, way([A, B, D, E]));
					}
				was = [L, C, Q];
				if (j === N && k === 1) m.bead(C, far ? 0.08 : 0.045);
			}
		}
	};
	foot(m, p);
	cage(1, 1, clamp(4.6 / n, 0.15, 0.62), 0);
	if (!far) for (let g = 1; g <= min(2, d); g++) cage(1 - 0.27 * g, -1, clamp(1.6 / n, 0.05, 0.2), 0.35);
	heart(m, v, -0.72 + 0.48 * H, 0.42);
	m.bead([0, -0.72 + 0.48 * H, 0], 0.25, { part: PART.core, fine: 1 });
	m.wire([0, -0.8, 0], [0, -0.72 + 0.48 * H, 0], 0.03, 0.02);
	struts(m, st, 0.1, 1.65, far, [0, -0.72 + 0.48 * H, 0]);
}
function forks(m, v) {
	const { n, o, d, p, c, st, far } = v, root = [0, -0.95, 0], top = lerp(0.4, 1.55, o), R = lerp(1.35, 2.25, grow(n)),
		size = min(0.72, 0.9 * R * sqrt((2 * (1 - cos(top))) / n)),
		ends = times(n, (i) => {
			const th = n < 2 ? 0 : Math.acos(1 - ((i + 0.5) / n) * (1 - cos(top))), D = on(i * GOLD, sin(th), cos(th));
			return { i, D, p: add3(root, D, R * (0.88 + 0.2 * wob(i, 1))) };
		});
	const rays = (q, D, s, roll) => {
			const [X, Z] = across(D), up = lerp(0.85, -0.1, o);
			return times(2 * p, (i) => {
				const tip = i % 2 === 0, a = roll + ((i + (tip ? 1.1 * c : 0)) * PI) / p, r = s * (tip ? 1 : p === 3 ? 0.3 : 0.44),
					h = s * (tip ? up : 0.3 * up);
				return sum([q, 1], [X, r * cos(a)], [Z, r * sin(a)], [D, h]);
			});
		},
		star = (q, D, s, roll) => {
			const P = rays(q, D, s, roll),
				ring = (k, h, t) => {
					const C = add3(q, D, s * h), B = P.map((x) => add3(mix(q, x, k), D, s * (h > 0.13 ? h - 0.09 : 0)));
					B.forEach((b, i) => tri(m, C, b, B[(i + 1) % B.length], t, i % 2 ? 0.55 : 1, i % 2 ? 1 : 0.55));
				};
			thread(m, q, add3(q, D, s * (0.15 + (far ? 0 : 0.06 * d))), 0.014);
			ring(1, 0.12, 0.25);
			if (!far) for (let g = 1; g <= d; g++) ring(1 - 0.27 * g, 0.12 + 0.06 * g, 0.4);
			m.bead(add3(q, D, s * (0.15 + (far ? 0 : 0.06 * d))), s * 0.13, { part: PART.core, fine: !far && n < 9 ? 1 : 0 });
			if (!far) for (let i = 0; i < 2 * p; i += 2) m.bead(P[i], 0.028);
		};
	const set = [],
		K = () =>
			room(n, (i, k) => {
				const { q, D, s, roll } = set[i], P = rays(q, D, s * k, roll), C = add3(q, D, 0.12 * s * k), l = [];
				for (let j = 0; j < 2 * p; j += 2) l.push([C, P[(j + 2 * p - 1) % (2 * p)], P[j], P[j + 1]]);
				return l;
			});
	const thick = (k) => 0.014 + 0.017 * sqrt(k),
		far2 = (a, l) => l.reduce((b, e) => (len(add3(e.p, a, -1)) > len(add3(b.p, a, -1)) ? e : b));
	const go = (q, l, deep) => {
		if (l.length < 2) {
			const e = l[0];
			m.wire(q, e.p, thick(1), thick(1), { sides: far ? 3 : 4 });
			set[e.i] = {
				q: e.p, D: unit(add3(e.D, unit(add3(e.p, q, -1)), 0.7)), s: size * (0.85 + 0.25 * wob(l[0].p[0], 2)),
				roll: wob(l[0].p[1], 3) * 3,
			};
			return;
		}
		const c0 = mid(l.map((e) => e.p)), e = add3(q, add3(c0, q, -1), deep ? 0.46 : 0.36);
		m.wire(q, e, thick(l.length), thick(l.length * 0.8), { sides: far ? 3 : 5 });
		if (!far) m.bead(e, thick(l.length) * 1.9, { fine: 0 });
		const a = far2(c0, l), b = far2(a.p, l), ax = add3(b.p, a.p, -1), dot = (x) => x.p[0] * ax[0] + x.p[1] * ax[1] + x.p[2] * ax[2],
			s = [...l].sort((x, y) => dot(x) - dot(y)), k = clamp(round(l.length / PHI), 1, l.length - 1);
		go(e, s.slice(0, k), deep + 1);
		go(e, s.slice(k), deep + 1);
	};
	foot(m, p, 0.13, -0.84);
	go(root, ends, 0);
	K().forEach((k, i) => {
		const { q, D, s, roll } = set[i];
		star(q, D, s * k, roll);
	});
	heart(m, v, -0.62, 0.2);
	struts(m, st, -0.6, 1.6, far);
}
function plumes(m, v) {
	const { n, o, d, p, c, st, far } = v, y0 = -0.62, L = lerp(1.45, 2.0, grow(n)), big = clamp(1.25 / sqrt(n), 0.24, 0.52),
		most = lerp(lerp(0.42, 0.85, grow(n)), 1.72, o);
	const one = (i, k) => {
		const u = n < 2 ? 0.25 : sqrt((i + 0.6) / n), a = i * GOLD, tilt = most * u,
			path = (k) => {
				const b = tilt * (0.75 + 0.35 * k), h = a + 1.5 * c * k * k;
				return add3([0, y0, 0], on(h, L * k * sin(b), L * k * cos(b)), 1);
			},
			plate = (x, r) => {
				const q = path(x), T = unit(add3(path(x + 0.04), path(x - 0.04), -1)),
					S0 = unit(cross3(T, unit(add3(on(a + 1.5 * c * x * x, 1, 0), [0, 1.2, 0])))), U = cross3(S0, T), roll = 0.9 * c,
					S = sum([S0, cos(roll)], [U, sin(roll)]);
				return {
					P: times(p, (j) => {
						const g = (j * TAU) / p;
						return sum([q, 1], [T, r * 1.25 * cos(g)], [S, r * sin(g)]);
					}),
					q, T, S, U,
				};
			},
			B = big * k, top = plate(0.84, B), { q, T, S, U } = top, w = 0.42 * B, f = path(0.03 + 0.1 * grow(n)), g = path(0.5);
		return {
			eyes: [top, ...times(far ? 0 : d, (j) => plate(0.64 - 0.2 * j, B * (0.5 - 0.12 * j)))], f, g, r1: add3(q, T, -B * 0.9), l: add3(g, S, -w), r: add3(g, S, w), e: add3(g, U, 0.35 * w),
		};
	};
	const K = room(n, (i, k) => {
		const b = one(i, k);
		return [...b.eyes.map((x) => x.P), [b.f, b.l, b.e], [b.e, b.l, b.r1], [b.f, b.e, b.r], [b.e, b.r1, b.r]];
	});
	foot(m, p);
	m.wire([0, -0.8, 0], [0, y0 + 0.3, 0], 0.05, 0.02);
	heart(m, v, y0 + 0.3, 0.25);
	for (let i = 0; i < n; i++) {
		const { eyes, f, g, r1, l, r, e } = one(i, K[i]);
		thread(m, [0, y0, 0], mix(f, g, 0.03), 0.018);
		thread(m, r1, eyes[0].q);
		eyes.forEach(({ P }, j) => {
			if (j) {
				const x = 0.84 - 0.2 * j, x0 = 0.03 + 0.1 * grow(n);
				thread(m, eyes[j].q, x > 0.5 ? mix(g, r1, (x - 0.5) / 0.3) : mix(f, g, clamp((x - x0) / (0.5 - x0))));
			}
			face(m, P, { t: 1, tc: 1, part: SKIN.eye });
			m.bead(P[0], far ? 0.07 : 0.036);
		});
		if (far) {
			tri(m, g, f, r1, 0.4, 0, 0.8);
			tri(m, f, l, r1, 0, 0.5, 0.9);
			tri(m, f, r, r1, 0, 0.5, 0.9);
		} else {
			tri(m, e, f, l, 0.3, 0, 0.5);
			tri(m, e, l, r1, 0.3, 0.5, 0.9);
			tri(m, e, f, r, 0.3, 0, 0.5);
			tri(m, e, r, r1, 0.3, 0.5, 0.9);
		}
	}
	struts(m, st, y0 + 0.3, 1.9, far);
}
function shell(m, v) {
	const { n, o, d, p, c, st, far } = v, y0 = 0, R = lerp(0.62, 0.85, grow(n)), s = clamp(1.95 / sqrt(n), 0.24, 0.85) * R * 1.15;
	foot(m, p);
	m.wire([0, -0.8, 0], [0, y0, 0], 0.05, 0.02);
	heart(m, v, y0, 0.42);
	const one = (i, w) => {
		const y = n < 2 ? 0.75 : 1 - (1.8 * (i + 0.3)) / n, D = on(i * GOLD, sqrt(max(0, 1 - y * y)), y), late = wob(i, 4),
			fly = lerp(0.04, 1.1, o) * (0.15 + 0.85 * late ** 2), q = sum([[0, y0, 0], 1], [D, R + fly], [[0, -1, 0], 0.42 * fly * fly]), turn = c * 2.6 * (0.3 + late) + 0.5 * fly,
			[X, Z] = across(D), D2 = unit(sum([D, cos(turn)], [X, sin(turn)])), X2 = cross3(Z, D2), k = s * w * (1 - 0.28 * clamp(fly)),
			P = times(p, (j) => {
				const a = i + (j * TAU) / p;
				return sum([q, 1], [X2, k * cos(a)], [Z, k * sin(a)]);
			}),
			C = add3(q, D2, 0.3 * k);
		return { P, C, D, D2, X, Z, q, k, fly };
	};
	const skin = (i, w) => {
			const { P, C } = one(i, w);
			return [P, ...P.map((b, j) => [C, b, P[(j + 1) % p]])];
		},
		K = room(n, skin), all = far ? [] : K.map((k, i) => skin(i, k).map(flatOf));
	for (let i = 0; i < n; i++) {
		const { P, C, D, D2, X, Z, q, k, fly } = one(i, K[i]), way = R + fly, curl = 0.05 * way * (i % 2 ? 1 : -1);
		tie(
			m,
			(u) => {
				if (u === 1) return C;
				const g = u / 0.875, e = max(0, way * g - R);
				return sum([[0, y0, 0], 1], [D, way * g], [[0, -1, 0], 0.42 * e * e], [X, curl * sin(TAU * g)], [Z, curl * sin(PI * g)]);
			},
			far,
		);
		P.forEach((b, j) => tri(m, C, b, P[(j + 1) % p], 0.3, 1, 1, SKIN.shard));
		if (!far) P.forEach((b) => m.bead(b, 0.03));
		m.bead(C, far ? 0.06 : 0.035);
		if (!far)
			for (let g = 0; g < d - (i % 2); g++) {
				const w = add3(
						q, unit(sum([D, 1], [X, wob(i, 7 + g) - 0.5], [Z, wob(i, 9 + g) - 0.5], [[0, -1, 0], 0.4])),
						0.8 * k + 0.17 * (g + 1) + 0.12 * o,
					),
					e = add3(w, D2, 0.16),
					f = [[e, add3(w, X, 0.1), add3(w, Z, 0.12)], [e, add3(w, Z, 0.12), add3(w, X, -0.1)]].map(flatOf);
				if (all.some((o) => flats(o, f))) continue;
				const z = add3(w, Z, 0.12), l = (b) => hypot(z[0] - b[0], z[1] - b[1], z[2] - b[2]),
					ways = [...P].sort((a, b) => l(a) - l(b)).slice(0, 3)
						.flatMap((b) => [0.2, 0.08, -0.12].map((s) => sag(b, z, s * l(b)))),
					clear = (at) => {
						const F = [0.04, 0.25, 0.5, 0.75].map((u, i) => {
							const a = at(u), e = at(0.25 * (i + 1));
							return flatOf([a, e, add3(e, X, 0.012)]);
						});
						return !all.some((o) => flats(o, F));
					},
					go = ways.find(clear);
				if (!go) continue;
				all.push(f);
				tie(m, go, far, { r: 0.0065, steps: 4 });
				tri(m, e, add3(w, X, 0.1), add3(w, Z, 0.12), 1, 0.7, 0.7, SKIN.shard);
				tri(m, e, add3(w, Z, 0.12), add3(w, X, -0.1), 1, 0.7, 0.7, SKIN.shard);
			}
	}
	struts(m, st, y0, R + 0.95, far);
}
function pyramid(m, v) {
	const { n, o, d, p, c, st, far } = v, S = lerp(0.85, 1.5, grow(n)), gap = lerp(1, 1.5, o), y0 = -0.62;
	foot(m, p);
	m.wire([0, -0.8, 0], [0, y0 + 0.45, 0], 0.05, 0.02);
	const base = (q, r, a) => times(p, (j) => add3(q, on(a + (j * TAU) / p, r, 0))),
		one = (q, r, a) => {
			const B = base(q, r, a), z = add3(q, [0, 1.35 * r, 0]);
			B.forEach((b, j) => {
				const e = B[(j + 1) % p];
				far ? tri(m, b, e, z, 0.2, 0.4, 1) : face(m, [b, e, z], { t: [0.2, 0.2, 1] });
			});
			if (far) thread(m, q, z);
			else face(m, B, { t: 0.1 });
			m.bead(z, far ? 0.07 : 0.034);
			if (!far && r > 0.12) B.forEach((b) => m.bead(b, 0.026));
			if (!far && d)
				for (let g = 1; g <= d; g++)
					B.forEach((b, j) => {
						const e = B[(j + 1) % p], k = 0.25 * g;
						m.wire(mix(b, z, k), mix(e, z, k), 0.009, 0.009, { sides: 3 });
					});
		};
	const side = c ? 1 : times(floor(p / 4), (i) => cos((TAU * (i + 1)) / p)).reduce((a, x) => a + x, 1),
		k = c ? sin(PI / p) / (1 + sin(PI / p)) : 1 / (2 * side),
		turn = times(p, (j) => ((j * ceil(p / 2)) % p) + (p % 2 ? 0 : floor(j / 2) - (((j * p) / 2) % p) + (j % 2) * (p / 2)));
	let left = n - 1;
	const all = [[[0, y0 + 0.1, 0], S, 0.3]],
		hang = (a, z, r) =>
			tie(m, sag(a, z, 0.16 * hypot(z[0] - a[0], z[2] - a[2])), far, { r: clamp(0.009 + 0.008 * r, 0.01, 0.018), steps: 6 });
	while (left > 0) {
		const at = all.reduce((b, x, i) => (x[1] > all[b][1] + 1e-9 ? i : b), 0), [q, r, a] = all.splice(at, 1)[0], e = r * k,
			B = base(q, (r - e) * gap, a), few = min(left, p) + 1;
		for (const j of turn.slice(0, few)) {
			all.push([B[j], e, a + 1.2 * c]);
			hang(q, B[j], r);
		}
		if (few > p) {
			const z = [q[0], q[1] + 1.35 * e * gap, q[2]];
			all.push([z, r - e, a + 1.2 * c]);
			hang(q, z, r);
		}
		left -= few - 1;
	}
	all.forEach(([q, r, a]) => one(q, r, a));
	heart(m, v, y0 + 0.45, 0.22);
	struts(m, st, 0, 1.75, far, [0, y0 + 0.45, 0]);
}
function globe(m, v) {
	const { n, o, d, p, c, st, h, k, far } = v, y0 = 0.05, O = [0, y0, 0], R = lerp(0.52, 0.78, grow(n)), w0 = min(0.46, 1.5 / sqrt(n)) * R, tall = lerp(0.07, 1.05, o ** 1.5) * lerp(1.1, 0.88, grow(n));
	foot(m, p);
	m.wire([0, -0.8, 0], [0, y0 - R + 0.05, 0], 0.07, 0.07);
	m.bead(O, R, { part: SKIN.dark, fine: 1 });
	if (!far) {
		const at = (q) => add3(O, q, R * 1.004), V = ownOf(k).kernel,
			arc = (a, b) => {
				let was = at(a);
				for (let g = 1; g <= 5; g++) {
					const x = at(unit(mix(a, b, g / 5)));
					m.wire(was, x, 0.011, 0.011, { sides: 3, ta: -1, tb: -1 });
					was = x;
				}
			};
		for (const [a, b] of edgesOf(V)) arc(V[a], V[b]);
		for (const q of V) m.bead(at(q), 0.045);
	}
	if (h) collar(m, v);
	const one = (i, k) => {
		const y = n < 2 ? 0.86 : 1 - (1.86 * (i + 0.5)) / n, D = on(i * GOLD + 0.9, sqrt(max(0, 1 - y * y)), y),
			side = unit(add3(cross3([0, 1, 0], D), [0.001, 0, 0])), A = unit(add3(D, side, 0.95 * c)), [X, Z] = across(D),
			H = tall * (0.32 + 0.68 * wob(i, 6)) + 0.05, S = d + 1, l = [];
		let r = w0 * k, sunk = far ? 0.2 : 0.07, base = add3(O, D, R * (1 - sunk)), a = i;
		for (let g = 0; g < S; g++) {
			const top = add3(base, A, H / S + (g ? 0 : sunk * R)), a2 = a + 0.95 * c,
				ring = (q, a) =>
					times(p, (j) => {
						const x = a + (j * TAU) / p;
						return sum([q, 1], [X, r * cos(x)], [Z, r * sin(x)]);
					});
			l.push([ring(base, a), ring(top, a2), r]);
			base = top;
			a = a2;
			r *= 0.66;
		}
		return { l, end: base, r };
	};
	const K = room(n, (i, k) =>
		one(i, k).l.flatMap(([P, Q]) =>
			P.map((q, j) => {
				const e = (j + 1) % p;
				return [q, P[e], Q[e], Q[j]];
			}).concat([Q]),
		),
	);
	for (let i = 0; i < n; i++) {
		const { l, end, r } = one(i, K[i]), S = l.length;
		l.forEach(([P, Q, r], g) => {
			const t0 = 0.25 + (0.6 * g) / S, t1 = 0.25 + (0.6 * (g + 1)) / S;
			P.forEach((q, j) => {
				const e = (j + 1) % p;
				if (!far) face(m, [q, P[e], Q[e], Q[j]], { t: [t0, t0, t1, t1] });
				else {
					tri(m, q, Q[e], Q[j], t0, t1, t1);
					tri(m, q, P[e], Q[e], t0, t0, t1);
				}
			});
			if (far) Q.slice(2).forEach((q, j) => tri(m, Q[0], Q[j + 1], q, t1, t1, t1));
			else face(m, Q, { t: 0.4 + 0.6 * t1, part: g === S - 1 ? SKIN.roof : SKIN.face });
			if (!far) Q.forEach((q) => m.bead(q, clamp(0.13 * r, 0.014, 0.034)));
		});
		m.bead(end, far ? 0.075 : clamp(0.36 * r + 0.012, 0.03, 0.06));
	}
	struts(m, st, y0, R + tall + 0.2, far);
}
export const DRAW = { star, tower, frames, lantern, forks, plumes, shell, pyramid, globe };
const LOW = -1.18, node = (i, gap) => LOW - gap * (i + 0.5);
function vine(m, pts, rad, { sides = 5, t = (u) => u, part = SKIN.vine } = {}) {
	const n = pts.length - 1, id = [];
	let X = null;
	for (let i = 0; i <= n; i++) {
		const T = unit(add3(pts[min(n, i + 1)], pts[max(0, i - 1)], -1));
		X = X || across(T)[0];
		X = unit(add3(X, T, -(X[0] * T[0] + X[1] * T[1] + X[2] * T[2])));
		const Y = cross3(T, X), u = i / n;
		id.push(times(sides, (j) => m.put(pts[i], sum([X, cos((j * TAU) / sides)], [Y, sin((j * TAU) / sides)]), rad(u), part, 0, t(u))));
	}
	for (let i = 0; i < n; i++)
		for (let j = 0; j < sides; j++) {
			const k = (j + 1) % sides;
			m.solid.push(id[i][j], id[i + 1][j], id[i][k], id[i][k], id[i + 1][j], id[i + 1][k]);
		}
}
export const MARK = {
	stalk: (m) => m.wire([0, -0.9, 0], [0, -8, 0], 0.055, 0.05, { sides: 6 }),
	sprouts: (m, n) => {
		const gap = min(0.42, 2.3 / n), big = n > 6 ? 0.8 : n > 3 ? 0.92 : 1.05;
		for (let i = 0; i < n; i++) {
			const a = i * GOLD + 0.4, y = node(i, gap) - 0.3, hand = i % 2 ? 1 : -1, N = 46, P = [];
			let r = 0.055, q = y - 0.12, b = 0.16, z = 0;
			const arm = 0.95 * big * (0.85 + 0.3 * wob(i, 1)), A = 14, R0 = 0.36 * big, turns = 2 * TAU, G = Math.log(PHI) / PI,
				step = (d) => {
					P.push(add3(on(a, r, q), [-sin(a), 0, cos(a)], z));
					r += sin(b) * d;
					q += cos(b) * d;
					z += hand * d * 0.3 * min(1, P.length / A);
				};
			for (let j = 0; j < A; j++) {
				step(arm / A);
				b += (0.5 + 1.5 * (j / A) ** 2) / A;
			}
			for (let j = 0; j < N; j++) {
				const th = (j / N) * turns, d = turns / N;
				step(R0 * exp(-G * th) * d);
				b += d * min(1, 0.35 + j / 5);
			}
			const M = P.length - 1, along = (u) => min(1, (u * M) / A) * 0.5 + max(0, (u * M - A) / (M - A)) * 0.5;
			vine(m, P, (u) => 0.046 * (1 - along(u)) ** 0.7 * (1 + 0.9 * exp(-along(u) * 13)) + 0.013, { t: (u) => 0.9 * along(u) });
			const E = P[M], k = 0.05 * big;
			for (const [x, w, e] of [
				[[k, 0, 0], [0, k, 0], [0, 0, k]], [[-k, 0, 0], [0, 0, k], [0, k, 0]], [[-k, 0, 0], [0, k, 0], [0, 0, -k]],
				[[k, 0, 0], [0, 0, -k], [0, k, 0]], [[k, 0, 0], [0, 0, k], [0, -k, 0]], [[-k, 0, 0], [0, -k, 0], [0, 0, k]],
				[[-k, 0, 0], [0, 0, -k], [0, -k, 0]], [[k, 0, 0], [0, -k, 0], [0, 0, -k]],
			])
				tri(m, add3(E, x), add3(E, w), add3(E, e), 1, 1, 1, SKIN.vine);
		}
	},
	thorns: (m, n) => {
		const gap = min(0.3, 2.35 / n), big = n < 5 ? 1.05 : n < 13 ? 0.9 : 0.76;
		for (let i = 0; i < n; i++) {
			const a = i * GOLD + 2.2, y = node(i, gap) - 0.04, s = big * (0.8 + 0.45 * wob(i, 3)), O = on(a, 1, 0),
				S = [-sin(a), 0, cos(a)], at = (r, h, x) => sum([O, r], [[0, 1, 0], y + h * s], [S, x * s]), top = at(0.05, 0.24, 0),
				l = at(0.05, -0.14, -0.1), r = at(0.05, -0.14, 0.1), z = at(0.08 + 0.52 * s, -0.2, 0);
			face(m, [top, l, z], { t: [0, 0, 1], part: SKIN.thorn });
			face(m, [top, z, r], { t: [0, 1, 0], part: SKIN.thorn });
			face(m, [l, r, z], { t: [0, 0, 1], part: SKIN.thorn });
		}
	},
	leaves: (m, n) => {
		for (let i = 0; i < n; i++) {
			const a = i * GOLD + 4.1, y = LOW - 0.58 - 0.34 * i, O = on(a, 1, 0), S = [-sin(a), 0, cos(a)], s = 1 - 0.05 * i,
				at = (r, h, x) => sum([O, 0.05 + r * s], [[0, 1, 0], y + h * s], [S, x * s]);
			vine(m, [at(0, -0.12, 0), at(0.12, 0.0, 0), at(0.22, 0.1, 0), at(0.3, 0.2, 0)], (u) => 0.034 - 0.014 * u, { t: () => 0.2 });
			face(m, [at(0.3, 0.2, 0), at(0.42, 0.44, -0.24), at(0.54, 0.68, 0), at(0.42, 0.44, 0.24)], {
				t: [0.4, 0.8, 1, 0.8],
				part: SKIN.pane,
			});
		}
	},
};
