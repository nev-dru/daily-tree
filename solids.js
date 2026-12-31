// The simple buds: wire solids with lit corners. A solid is about 1 in radius round 0, 0, 0 and its stem comes from below.
// Each vertex: a point, a way out from it, how far, its part, its layer, a place along it.
import { GOLD, PHI, TAU, add3, cross3, hash, times, unit } from "./shape";
const { abs, cos, hypot, max, min, sin, sqrt } = Math;
const PART = { wire: 0, bead: 1, glass: 2, core: 3, halo: 6 };
const nearPairs = (v, k = 1.01) => {
	let m = 9;
	const d = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), out = [];
	for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) m = min(m, d(v[i], v[j]));
	for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (d(v[i], v[j]) < m * k) out.push([i, j]);
	return out;
};
const PM = [-1, 1], cyc = (l) => l.flatMap(([a, b, c]) => [[a, b, c], [c, a, b], [b, c, a]]), ball = (l) => l.map(unit),
	corners = (each = (a, b, c) => [a, b, c]) => PM.flatMap((a) => PM.flatMap((b) => PM.map((c) => each(a, b, c)))),
	planes = (y, z) => cyc(PM.flatMap((a) => PM.map((b) => [0, a * y, b * z])));
const TETRA = ball([[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]),
	OCTA = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], CUBE = ball(corners()), ICOSA = ball(planes(1, PHI)),
	DODECA = ball([...corners(), ...planes(1 / PHI, PHI)]), CUBOCTA = ball(planes(1, 1)),
	ICOSIDO = ball([...OCTA.map((p) => p.map((x) => x * PHI)), ...cyc(corners((a, b, c) => [a / 2, (b * PHI) / 2, (c * PHI * PHI) / 2]))]);
const threes = (v, e) => {
	const s = new Set(e.map(([a, b]) => a + "/" + b)), t = (a, b) => s.has(min(a, b) + "/" + max(a, b)), out = [];
	for (const [a, b] of e) for (let c = b + 1; c < v.length; c++) if (t(a, c) && t(b, c)) out.push([a, b, c]);
	return out;
};
function geodesic() {
	const v = [...ICOSA], e0 = nearPairs(ICOSA), mids = new Map(), e = new Set(), f = [],
		mid = (a, b) => {
			const k = min(a, b) + "/" + max(a, b);
			if (!mids.has(k)) {
				v.push(unit(add3(v[a], v[b])));
				mids.set(k, v.length - 1);
			}
			return mids.get(k);
		};
	for (const [a, b, c] of threes(ICOSA, e0)) {
		const x = mid(a, b), y = mid(b, c), z = mid(a, c);
		for (const t of [[a, x, z], [x, b, y], [z, y, c], [x, y, z]]) {
			f.push(t);
			for (let i = 0; i < 3; i++) e.add([t[i], t[(i + 1) % 3]].sort((p, q) => p - q).join("/"));
		}
	}
	return { v, e: [...e].map((k) => k.split("/").map(Number)), f };
}
const GEO = geodesic(),
	spread = (n, k = 0) =>
		times(n, (i) => {
			const y = 1 - (2 * (i + 0.5)) / n, r = sqrt(1 - y * y), a = i * GOLD + k;
			return [r * cos(a), y, r * sin(a)];
		});
function maker() {
	const v = [], solid = [], glass = [],
		put = (p, n, rad, part, layer = 0, t = 0) => {
			v.push(p[0], p[1], p[2], n[0], n[1], n[2], rad, part, layer, t);
			return v.length / 10 - 1;
		};
	const m = {
		v, put, solid, glass,
		wire(a, b, r0 = 0.03, r1 = r0, { layer = 0, part = PART.wire, sides = 4, ta = 0, tb = 1 } = {}) {
			const T = unit(add3(b, a, -1)), X = unit(cross3(T, abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), Y = cross3(T, X), id = [];
			for (let i = 0; i < sides; i++) {
				const c = (i * TAU) / sides, n = add3(add3([0, 0, 0], X, cos(c)), Y, sin(c));
				id.push([put(a, n, r0, part, layer, ta), put(b, n, r1, part, layer, tb)]);
			}
			for (let i = 0; i < sides; i++) {
				const [a, b] = id[i], [c, d] = id[(i + 1) % sides];
				solid.push(a, c, b, b, c, d);
			}
		},
		bead(p, r = 0.07, { layer = 0, part = PART.bead, fine = 0, t = 0 } = {}) {
			const V = fine ? GEO.v : OCTA, F = fine ? GEO.f : threes(OCTA, nearPairs(OCTA)),
				id = V.map((n) => put(p, n, r, part, layer, t));
			for (const f of F) solid.push(...f.map((i) => id[i]));
		},
		shell(r, { layer = 0, t = 0 } = {}) {
			const id = GEO.v.map((n) => put([n[0] * r, n[1] * r, n[2] * r], n, 0, PART.glass, layer, t));
			for (const f of GEO.f) glass.push(...f.map((i) => id[i]));
		},
		pane(a, b, c, { layer = 0, t = 0, part = PART.glass } = {}) {
			const n = unit(cross3(add3(b, a, -1), add3(c, a, -1)));
			glass.push(put(a, n, 0, part, layer, t), put(b, n, 0, part, layer, t), put(c, n, 0, part, layer, t));
		},
		net(V, E, r, wire, bead, o = {}) {
			const P = V.map((p) => p.map((x) => x * r));
			for (const [a, b] of E) m.wire(P[a], P[b], wire, wire, o);
			if (bead) for (const p of P) m.bead(p, bead, o);
			return P;
		},
		done() {
			return { v: new Float32Array(v), solid: new Uint16Array(solid), glass: new Uint16Array(glass) };
		},
	};
	return m;
}
const E_ = new Map(),
	edges = (v) => {
		if (!E_.has(v)) E_.set(v, nearPairs(v));
		return E_.get(v);
	};
const KERNELS = [OCTA, ICOSA, CUBE, TETRA, DODECA, CUBOCTA];
const own = (s) => {
	const r = (n) => hash("solid" + s + "/" + n);
	return { s, r, kernel: KERNELS[s % 6], k: s % 6 };
};
const DARK = { ta: -1, tb: -1 };
const SETS = {
	pr(m, o, far) {
		const ways = [ICOSA, spread(10, 1), CUBE, [...OCTA, ...CUBE], spread(13, 0.4), CUBOCTA][o.k], many = ways.length;
		if (!far) {
			m.net(o.kernel, edges(o.kernel), 0.4, 0.022, 0.045, { layer: 1 });
		}
		m.bead([0, 0, 0], far ? 0.3 : 0.17, { part: PART.core, fine: 1 });
		ways.forEach((d, i) => {
			const long = far ? 1 : i % 2 ? 0.8 : 1.06, w = (far ? 0.27 : 0.2) * sqrt(12 / many),
				X = unit(cross3(d, abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), Y = cross3(d, X), a = d.map((x) => x * 0.2),
				z = d.map((x) => x * long),
				q = [0, 1, 2].map((j) => {
					const c = (j * TAU) / 3 + 0.6;
					return add3(d.map((x) => x * 0.47), add3(X.map((x) => x * cos(c)), Y, sin(c)), w);
				});
			for (let j = 0; j < 3; j++) {
				const b = q[j], c = q[(j + 1) % 3];
				m.pane(b, c, z, { t: 1 });
				if (!far) {
					m.pane(c, b, a, { t: 0.2 });
					m.wire(b, z, 0.022, 0.012, { ta: 0.5 });
					m.wire(a, b, 0.012, 0.022, { ta: 0, tb: 0.5 });
				}
			}
			if (far) m.wire(a, z, 0.09, 0.03, { sides: 3 });
			m.bead(z, far ? 0.075 : 0.042);
		});
	},
	local(m, o, far) {
		m.shell(0.9);
		m.bead([0, 0, 0], far ? 0.34 : 0.2, { part: PART.core, fine: 1 });
		if (far)
			return spread(26, o.s).forEach((p) => m.bead(p.map((x) => x * 0.95), 0.1));
		m.net(o.kernel, edges(o.kernel), 0.46, 0.02, 0.05, { layer: 1 });
		if (o.k === 0) m.net(GEO.v, GEO.e, 0.96, 0.016, 0.075, DARK);
		else if (o.k === 2) m.net(DODECA, edges(DODECA), 0.96, 0.03, 0.1, DARK);
		else if (o.k === 4) m.net(ICOSIDO, edges(ICOSIDO), 0.96, 0.024, 0.085, DARK);
		else {
			const n = o.k === 1 ? 64 : 44 + Math.floor(40 * o.r("n")), P = spread(n, o.s).map((p) => p.map((x) => x * 0.96));
			P.forEach((p) => m.bead(p, 0.074));
			const step = o.k === 1 ? [8, 13] : o.k === 3 ? [5] : [13];
			for (const s of step)
				for (let i = 0; i + s < n; i++)
					if (hypot(...add3(P[i], P[i + s], -1)) < 0.75) m.wire(P[i], P[i + s], 0.012, 0.012, DARK);
		}
	},
	task(m, o, far) {
		const rot = (v, a, ax) =>
				v.map((p) => {
					const q = [...p], i = (ax + 1) % 3, j = (ax + 2) % 3;
					q[i] = p[i] * cos(a) - p[j] * sin(a);
					q[j] = p[i] * sin(a) + p[j] * cos(a);
					return q;
				}),
			T8 = TAU / 8,
			all = [
				[CUBE, OCTA], [CUBE, rot(CUBE, T8, 1), rot(CUBE, T8, 0)], [OCTA, rot(OCTA, T8, 0), rot(OCTA, T8, 1)], [ICOSA, DODECA],
				[ICOSA, OCTA], [CUBOCTA, rot(CUBE, T8, 1)],
			][o.k];
		m.bead([0, 0, 0], far ? 0.26 : 0.13, { part: PART.core, fine: 1 });
		m.wire([0, -0.98, 0], [0, -0.1, 0], far ? 0.05 : 0.022, 0.012);
		if (!far) m.shell(0.3, { t: 0.6 });
		all.slice(0, far ? 1 : 3).forEach((V, i) => {
			const E = edges(V), A = m.net(V, E, 0.98 - 0.1 * i, far ? 0.05 : 0.02 - 0.004 * i, far ? 0.11 : 0.052 - 0.008 * i);
			if (!far) {
				const B = m.net(V, E, 0.5 - 0.04 * i, 0.011, 0.024, { layer: 1 });
				if (!i) A.forEach((p, j) => m.wire(p, B[j], 0.008, 0.008, DARK));
			}
		});
	},
	push(m, o, far) {
		const n = far ? 12 : 34 + 4 * o.k, P = spread(n, o.s);
		m.bead([0, 0, 0], 0.16, { part: PART.core, fine: !far });
		P.forEach((d, i) => {
			const L = i % 3 ? 1 : 0.68;
			m.wire(d.map((x) => x * 0.1), d.map((x) => x * L), 0.014, 0.01, { sides: 3 });
			m.bead(d.map((x) => x * L), far ? 0.11 : 0.062);
		});
	},
};
const BUD = (() => {
	const m = maker(),
		P = [0, 1, 2, 3].map((i) => {
			const a = (i * TAU) / 4 + 0.4;
			return [0.42 * cos(a), -0.2, 0.42 * sin(a)];
		}),
		lo = [0, -1, 0], hi = [0, 1.05, 0];
	m.bead([0, -0.2, 0], 0.22, { part: PART.core, fine: 1 });
	P.forEach((p, i) => {
		const q = P[(i + 1) % 4];
		m.wire(lo, p, 0.02, 0.035, { sides: 4 });
		m.wire(p, hi, 0.035, 0.02, { sides: 4 });
		m.wire(p, q, 0.03, 0.03, { sides: 3 });
		m.pane(p, q, hi, { t: 1 });
		m.pane(q, p, lo, { t: 0.5 });
	});
	m.bead(hi, 0.07);
	return m.done();
})();
const LIVE = (() => {
	const v = [], ix = [], n = 56;
	for (let i = 0; i <= n; i++) {
		const a = (i * TAU) / n;
		for (const side of [-1, 1]) v.push(0, 0, 0, cos(a), sin(a), side, 1.3, PART.halo, 0, i / n);
		if (i < n) {
			const k = 2 * i;
			ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
		}
	}
	const b = BUD.v.length / 10;
	return { v: new Float32Array([...BUD.v, ...v]), solid: BUD.solid, glass: new Uint16Array([...BUD.glass, ...ix.map((i) => i + b)]) };
})();
const REACH = { pr: 0.35, local: 0.95, task: 0.96, push: 0.2 };
const solidOf = (kind, s, far) => {
	const m = maker();
	SETS[kind](m, own(s), far);
	return m.done();
};
const QUAD = [[-1, -1], [1, -1], [1, 1], [-1, 1]],
	SPARK = {
		v: new Float32Array(QUAD.flatMap(([x, y]) => [0, 0, 0, x, y, 0, 0, 7, 0, 0])), solid: new Uint16Array(0),
		glass: new Uint16Array([0, 1, 2, 0, 2, 3]),
	};
const FLOOR = (() => {
	const v = [], ix = [];
	for (let i = 4; i < 900; i++) {
		const r = 4.1 * sqrt(i), a = i * GOLD, k = v.length / 10, l = 0.85 * Math.exp(-((r / 78) ** 2));
		for (const [x, y] of QUAD) v.push(r * cos(a), 0, r * sin(a), x, y, 0, l, 8, 0, 0);
		ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
	}
	return { v: new Float32Array(v), solid: new Uint16Array(0), glass: new Uint16Array(ix) };
})();

const ownOf = own, edgesOf = edges;

export { FLOOR, LIVE, PART, REACH, SPARK, edgesOf, maker, ownOf, solidOf };
