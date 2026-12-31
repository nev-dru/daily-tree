// Room between flowers: the geometric ones are larger than the buds the layout spaced, so each looks for a place of its own.
// Branches and plain buds stay where they are.
import { GOLD, clamp, ease, times } from "./shape";
const { ceil, floor, hypot, max, min, round, sqrt } = Math;
export function bodyOf(g) {
	const at = new Map();
	let low = 1e9, high = -1e9, wide = 0;
	for (let i = 0; i < g.v.length; i += 10) {
		const r = g.v[i + 6], x = g.v[i] + g.v[i + 3] * r, y = g.v[i + 1] + g.v[i + 4] * r, z = g.v[i + 2] + g.v[i + 5] * r,
			w = hypot(x, z), k = round(y * 8);
		if (y < -0.95) continue;
		at.set(k, max(at.get(k) || 0, w));
		low = min(low, y);
		high = max(high, y);
		wide = max(wide, w);
	}
	const n = clamp(round((high - low) / max(0.5, 1.5 * wide)), 1, 4), out = [], L = [...at].map(([k, w]) => [k / 8, w]);
	for (let i = 0; i < n; i++) {
		const a = low + ((high - low) * i) / n, b = low + ((high - low) * (i + 1)) / n, l = L.filter(([y]) => y > a - 0.07 && y < b + 0.07);
		if (!l.length) continue;
		let best = null;
		for (let k = 0; k <= 12; k++) {
			const y = a + ((b - a) * k) / 12, r = max(...l.map(([q, w]) => hypot(q - y, w)));
			if (!best || r < best[1]) best = [y, r];
		}
		out.push(best);
	}
	return out;
}
function field(CELL) {
	const cells = new Map();
	let most = 0;
	const key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512);
	const F = {
		seen: 0,
		add(x, y, z, r, own = null, w = 1) {
			most = max(most, r);
			const k = key(floor(x / CELL), floor(y / CELL), floor(z / CELL));
			const l = cells.get(k), b = [x, y, z, r, own, w];
			l ? l.push(b) : cells.set(k, [b]);
		},
		into(x, y, z, r, own, stop = 1e9) {
			const R = r + most, x0 = floor((x - R) / CELL), x1 = floor((x + R) / CELL), y0 = floor((y - R) / CELL),
				y1 = floor((y + R) / CELL), z0 = floor((z - R) / CELL), z1 = floor((z + R) / CELL);
			let sum = 0;
			for (let i = x0; i <= x1; i++)
				for (let j = y0; j <= y1; j++)
					for (let k = z0; k <= z1; k++) {
						const l = cells.get(key(i, j, k));
						if (l)
							for (const b of l) {
								F.seen++;
								if (own && b[4] === own) continue;
								const q = r + b[3], d = (b[0] - x) ** 2 + (b[1] - y) ** 2 + (b[2] - z) ** 2;
								if (d < q * q) {
									sum += (q - sqrt(d)) * b[5];
									if (sum > stop) return sum;
								}
							}
					}
			return sum;
		},
	};
	return F;
}
const along = (F, pts, own, gap, w = 1) => {
	for (let i = 1; i < pts.length; i++) {
		const a = pts[i - 1], b = pts[i], n = max(1, ceil(hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / gap));
		for (let k = 0; k < n; k++) {
			const f = k / n;
			F.add(a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2]), a[3] + f * (b[3] - a[3]), own, w);
		}
	}
};
// A layout may try so many places and compare so many things, so a tree of very many flowers is still laid out in time.
// EACH tries are held back for every flower still to come: the newest days come last, and must not go without.
const MOST = 120000, MOST_SEEN = 56e6, EACH = 60, MANY = 1100;
const WAYS = times(22, (i) => {
	const y = 1 - (2 * i + 1) / 22, r = sqrt(1 - y * y);
	return [r * Math.cos(i * GOLD), y, r * Math.sin(i * GOLD)];
});
const MARKED = {
	sprouts: (n) => [0.65 + min(0.42 * n, 2.3), 0.62], thorns: (n) => [0.3 + min(0.3 * n, 2.35), 0.42],
	leaves: (n) => [0.6 + 0.34 * n, 0.45],
};
export function sized(S, by) {
	for (const t of S.rows) {
		const k = by(t.q);
		if (k === 1) continue;
		const s = S.stems.find((s) => s.row === t && s.id === t.q.id), tip = s && s.pts.at(-1);
		if (tip) t.end = [0, 1, 2].map((j) => tip[j] + (t.end[j] - tip[j]) * k);
		t.size *= k;
	}
}
export function roomy(S, { sign, fixed, body, counts }) {
	const move = S.rows.filter((t) => !fixed(t.q));
	for (const t of S.rows) {
		t.fit = 1;
		t.marks = 1;
	}
	S.tries = 0;
	if (!move.length) return S;
	const mean = (sign * move.reduce((a, t) => a + t.size, 0)) / move.length, fine = max(1, mean / 3.6), cell = max(9, 2.6 * mean), wood = field(cell), blooms = field(cell), stem = new Map();
	for (const s of S.stems) if (s.row && s.id === s.row.q.id) stem.set(s.row, s);
	for (const l of S.lines) along(wood, l.pts, null, 1.6 * fine);
	for (const l of S.limbs) if (l.pts) along(wood, l.pts, null, 1.6 * fine);
	for (const s of S.stems)
		if (!(s.row && s.id === s.row.q.id)) along(wood, s.pts, null, 1.4 * fine);
		else if (fixed(s.row.q)) along(wood, s.pts, s.row, 1.2 * fine);
	const settle = (t, at = t.end, k = 1) => {
		for (const [y, r] of body(t.q)) {
			const s = t.size * sign * k;
			blooms.add(at[0] + t.dir[0] * y * s, at[1] + t.dir[1] * y * s, at[2] + t.dir[2] * y * s, r * s, t);
		}
	};
	for (const t of S.rows) if (fixed(t.q)) settle(t);
	const seen = () => wood.seen + blooms.seen,
		// counted in steps of 32 flowers, so that one more changes nothing for the others
		N = 32 * ceil(move.length / 32), held = min(EACH / MOST, 0.95 / N), apart = min(2, max(1, N / MANY));
	let to = 1;
	const room = () => S.tries < MOST * to && seen() < MOST_SEEN * to, late = () => seen() > 1.5 * MOST_SEEN * to;
	for (const [i, t] of move.entries()) {
		const left = N - i - 1;
		to = 1 - held * left * (1.5 - (0.5 * left) / N);
		const s = t.size * sign, B = body(t.q), st = stem.get(t), P = st.pts, n = P.length - 1,
			R = s * max(...B.map(([y, r]) => r + 0.5 * Math.abs(y))), c = counts(t.q);
		let l = 0;
		const back = Array(n + 1).fill(0);
		for (let i = n - 1; i >= 0; i--) {
			l += hypot(P[i][0] - P[i + 1][0], P[i][1] - P[i + 1][1], P[i][2] - P[i + 1][2]);
			back[i] = l;
		}
		const grown = Object.entries(MARKED).filter(([k]) => c[k]).map(([k, f]) => f(c[k])),
			fat = (d, m = 1) => grown.reduce((a, [down, out]) => (d < down * s * m && d < 0.8 * l ? max(a, out * s * m) : a), 0), pick = [];
		for (let i = round(0.25 * n); i <= n; i += max(1, round(n / 14))) pick.push(i);
		const cost = (o, k = 1, stop = 1e9, m = 1) => {
			let sum = 0;
			S.tries++;
			for (const [y, r] of B) {
				const q = s * y * k, x = t.end[0] + o[0] + t.dir[0] * q, z = t.end[2] + o[2] + t.dir[2] * q,
					h = t.end[1] + o[1] + t.dir[1] * q;
				sum += 2 * blooms.into(x, h, z, r * s * k, t, stop) + wood.into(x, h, z, r * s * k * 0.96, t, stop);
				if (sum > stop) return sum;
			}
			for (const i of pick) {
				const e = ease(i / n), x = P[i][0] + o[0] * e, y = P[i][1] + o[1] * e, z = P[i][2] + o[2] * e, w = fat(back[i], m);
				sum += blooms.into(x, y, z, max(P[i][3], w), t, stop);
				if (w && back[i] > 0.1 * s) sum += 0.35 * wood.into(x, y, z, 0.7 * w, t, stop);
				if (sum > stop) return sum;
			}
			return sum;
		};
		let best = { o: [0, 0, 0], c: late() ? 1 : cost([0, 0, 0]) };
		const far = max(2.4 * R, 15), step = apart * max(0.28 * R, 1.1);
		for (let d = step; d <= far && best.c > 0.05 && room(); d += step) {
			let here = null;
			for (const w of WAYS) {
				const o = [w[0] * d, w[1] * d, w[2] * d], lean = 0.12 * d * (1 - w[0] * t.dir[0] - w[1] * t.dir[1] - w[2] * t.dir[2]),
					v = cost(o, 1, best.c);
				if (v < 0.05) {
					if (!here || lean < here.lean) here = { o, c: 0, lean };
				} else if (v + 0.02 * d < best.c) best = { o, c: v };
			}
			if (here) best = here;
		}
		const o = best.o;
		let k = 1;
		if (best.c > 0.05)
			for (const f of [0.9, 0.8, 0.7, 0.62, 0.55]) {
				k = f;
				if (!late() && cost(o, f) < 0.05) break;
			}
		t.gone = hypot(...o);
		if (t.gone) {
			st.pts = P.map((p, i) => {
				const e = ease(i / n);
				return [p[0] + o[0] * e, p[1] + o[1] * e, p[2] + o[2] * e, ...p.slice(3)];
			});
			t.end = [t.end[0] + o[0], t.end[1] + o[1], t.end[2] + o[2]];
		}
		if (k < 1) {
			const tip = st.pts[n];
			t.end = [0, 1, 2].map((j) => tip[j] + (t.end[j] - tip[j]) * k);
			t.size *= k;
			t.fit = k;
		}
		if (grown.length) {
			const Q = st.pts,
				tight = (m) => {
					for (let i = 1; i < n; i++) {
						const w = fat(back[i], m * k);
						if (
							w && back[i] > 0.12 * s &&
							(wood.into(Q[i][0], Q[i][1], Q[i][2], w, t, 0.02) > 0.02 ||
								blooms.into(Q[i][0], Q[i][1], Q[i][2], w, t, 0.02) > 0.02)
						)
							return true;
					}
					return false;
				};
			for (const m of [1, 0.85, 0.72, 0.6, 0.5, 0.42]) {
				t.marks = m;
				if (!late() && !tight(m)) break;
			}
		}
		settle(t);
		along(wood, st.pts, t, 1.2 * fine);
		if (grown.length)
			for (const i of pick) {
				const w = fat(back[i], t.marks * k);
				if (w && back[i] > 0.1 * s) wood.add(...st.pts[i].slice(0, 3), 0.85 * w, t, 0.7);
			}
	}
	S.seen = seen();
	return S;
}
