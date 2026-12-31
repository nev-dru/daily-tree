// The plant's shape: every project is a few strands up the trunk, every day a branch of them, every finish a stem with a bloom.
const { PI, cos, floor, hypot, imul, max, min, round, sin, sqrt } = Math;
const TAU = PI * 2, PHI = (1 + sqrt(5)) / 2, GOLD = TAU * (2 - PHI);
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), lerp = (a, b, t) => a + (b - a) * t,
	ease = (t) => {
		t = clamp(t);
		return t * t * (3 - 2 * t);
	},
	frac = (v) => v - floor(v);
const times = (n, each) => Array.from({ length: n }, (_, i) => each(i));
const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
	mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
	turned = (N, B, a) => add3(add3([0, 0, 0], N, cos(a)), B, sin(a)), dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
	cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
	unit = (a) => {
		const l = hypot(...a) || 1;
		return [a[0] / l, a[1] / l, a[2] / l];
	};
function hash(s) {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) h = imul(h ^ s.charCodeAt(i), 16777619);
	h ^= h >>> 15;
	h = imul(h, 2246822519);
	h ^= h >>> 13;
	return (h >>> 0) / 4294967296;
}
const wave = (s, seed) => sin(s + seed * 40) * 0.6 + sin(s * 2.3 + seed * 91) * 0.3 + sin(s * 4.1 + seed * 17) * 0.14;
const FOOT = 30;
// a bloom's size is its working time, by the square root, so a minute and seven hours both fit
const sizeOf = (q) => q.live ? 2.9 : q.k === "push" ? 2.9 : 2.9 + 3.6 * sqrt(clamp(q.m == null ? 15 : q.m, 0, 480) / 480);
function ring(rs) {
	let a = 0, b = 0;
	for (const r of rs) {
		a += r;
		b += r * r;
	}
	const n = b ? (a * a) / b : 1, m = b ? b / a : 0;
	let c = 0;
	return {
		R: n < 1.02 ? 0 : (m / sin(PI / max(2, n))) * clamp((n - 1) * 2),
		at: rs.map((r) => {
			const v = a ? (TAU * (c + r / 2)) / a : 0;
			c += r;
			return v;
		}),
		m,
	};
}
// a bundle's ring is worked out once for every half step along it
const halves = (list, wide, kept = new Map()) => (v) => {
	const k = round(v * 2);
	if (!kept.has(k)) kept.set(k, ring(list.map((s) => wide(s, v))));
	return kept.get(k);
};
const hourOf = (at) => {
	const t = new Date(at);
	return t.getHours() + t.getMinutes() / 60;
};
// Finishes close together in time grow as one twig: a pause of 40 minutes starts the next, or 20 once a twig holds four, and none holds more than nine.
function burstsOf(list) {
	const out = [];
	let c = null, was = 0;
	list.forEach((q, j) => {
		if (q.live) return;
		const gap = max(0, (q.at - was) / 60000);
		if (!c || gap > 40 || (c.l.length > 3 && gap > 20) || c.l.length > 8)
			out.push((c = { l: [], gap: c ? gap / 60 : 0, hour: hourOf(q.at), from: q.at }));
		c.l.push({ q, j });
		was = q.at;
	});
	return out;
}
function forksOf(d, h, pace, wide) {
	const all = burstsOf(d.list), at = [];
	let s = 20 + 9 * h + pace * 2.2 * (all[0] ? all[0].hour : 12) ** 0.8;
	all.forEach((c, i) => {
		if (i) s += wide * (6 + 2.2 * sqrt(all[i - 1].l.length)) + pace * 5 * c.gap ** 0.6;
		c.s = s;
		for (const o of c.l) at[o.j] = s;
	});
	const live = d.list.length - all.reduce((a, c) => a + c.l.length, 0);
	if (live) {
		if (all.length) s += 12;
		for (let j = d.list.length - live; j < d.list.length; j++) at[j] = s;
	}
	return { all, at, end: s };
}
const sunAt = (hour, side) => {
	const a = ((hour - 13) / 12) * PI, x = sin(a) * (sin(a) < 0 ? 0.55 : 1), y = cos(a) * (cos(a) < 0 ? 0.55 : 1);
	return [side[0] * x, y, side[2] * x];
};
// One finish at a time, so what has grown stays where it is. Nothing leaves the neck under a bloom.
function twigOf(P, T, ends, wild, curl, seed) {
	const nodes = [{ P, T, up: null, l: 0 }];
	return ends.map((o, k) => {
		let from = nodes[0], cost = 1e9;
		for (const n of nodes) {
			const v = add3(o.at, n.P, -1), d = hypot(...v), f = dot3(v, n.T) / (d || 1), c = d * (1 + 2.2 * max(0, 0.55 - f));
			if (c < cost) {
				cost = c;
				from = n;
			}
		}
		const d = hypot(...add3(o.at, from.P, -1)), m = max(4, round(d / (curl ? 1.1 : 2.2))), mine = [];
		let up = from;
		const X = unit(cross3(add3(o.at, from.P, -1), [0.3, 1, 0.2])), Y = unit(cross3(add3(o.at, from.P, -1), X)), r = hash(seed + k),
			coil = curl * min(6, 0.26 * d) * lerp(0.7, 1.15, r), turns = max(1, round(d / 11)) * (r < 0.5 ? -1 : 1);
		for (let i = 1; i <= m; i++) {
			const u = i / m, u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = u3 - 2 * u2 + u, c = 3 * u2 - 2 * u3, e = u3 - u2,
				swell = sin(PI * u), w = 0.09 * wild * d * swell * wave(u * 4, r) + coil * swell * cos(TAU * turns * u),
				z = coil * swell * sin(TAU * turns * u);
			const q = [0, 1, 2].map(
					(j) => a * from.P[j] + 0.95 * d * b * from.T[j] + c * o.at[j] + 0.8 * d * e * o.dir[j] + w * X[j] + z * Y[j],
				),
				step = add3(q, up.P, -1);
			up = { P: q, T: i === m ? o.dir : unit(step), up, l: up.l + hypot(...step) };
			mine.push(up);
		}
		for (const n of mine) if (up.l - n.l > o.neck) nodes.push(n);
		const line = [];
		for (let n = up; n; n = n.up) line.unshift(n);
		return { line, split: from.l, len: up.l };
	});
}
function roomFor(taken, size, tryAt) {
	let best = null, room = -1e9;
	for (let i = 0; i < 9; i++) {
		const o = tryAt(i);
		let r = 1e9;
		for (const t of taken)
			r = min(r, hypot(t.P[0] - o.top[0], t.P[1] - o.top[1], t.P[2] - o.top[2]) - 1.12 * (t.size + size));
		if (r > room) {
			room = r;
			best = o;
		}
		if (r > 0) break;
	}
	taken.push({ P: best.top, size });
	return best;
}
function even(line, K) {
	const out = [], len = line.at(-1).l;
	let i = 0;
	for (let v = 0; v < K; v++) {
		const l = (len * v) / (K - 1);
		while (i < line.length - 2 && line[i + 1].l < l) i++;
		const a = line[i], b = line[i + 1];
		out.push({ P: mix3(a.P, b.P, clamp((l - a.l) / (b.l - a.l || 1))), l });
	}
	return out;
}
// days: [{ day, gap, tips: [{ id, p, at, m, k, ev }], live }] in date order, each in time order
function shapeOf(days, { wild: asked = 1, pace = 1, twist = 1, loose = 1, sign = 1, reach = () => 0.9 } = {}) {
	const curl = clamp((asked - 1) / 2), wild = min(1, asked) + 0.3 * curl, fine = curl > 0 || twist > 3.5;
	const KL = fine ? 112 : 44, KS = fine ? 44 : 22, KR = fine ? 36 : 15, KT = fine ? 10 : 8;
	const n = days.length, lines = [], stems = [], rows = [], limbs = [], roots = [], share = new Map();
	let total = 0;
	for (const d of days) {
		d.list = [...d.tips.filter((q) => q.k !== "push"), ...d.live];
		total += d.list.length;
		for (const q of d.list) share.set(q.p, (share.get(q.p) || 0) + 1);
	}
	const off = days.reduce((a, d, i) => a + (i ? 1 + 0.35 * min(3, d.gap || 0) : 0), 0) || 1,
		rise = 22 + 9.5 * (n > 30 ? 30 * sqrt(n / 30) : n), low = 50,
		C = (y) => {
			const k = ease(y / 90), v = curl * 11 * ease((y - FOOT) / 60);
			return [wild * 13 * sin(y / 58 + 0.6) * k + v * cos(y / 11), y, wild * 13 * sin(y / 66 + 2.4) * k + v * sin(y / 11)];
		};
	{
		let y = 0;
		days.forEach((d, i) => {
			y += i ? 1 + 0.35 * min(3, d.gap || 0) : 0;
			d.up = low + (rise * y) / off;
		});
	}
	const thick = 0.42 * loose * min(1, 240 / max(1, total)) ** 0.3, turn = twist * 0.03 + curl * 0.07,
		when = (q) => (q.ev && q.ev.i != null ? q.ev.i : 1e6),
		span = (l) => {
			const r = l.map((o) => o.w).filter((w) => w < 1e6);
			return r.length ? [min(...r), max(...r)] : [1e6, 1e6];
		};
	const order = [...share].sort((a, b) => b[1] - a[1]), strands = [];
	for (const [p, c] of order) {
		const m = max(1, min(6, c, round((11 * c) / max(1, total)))), mine = [];
		days.forEach((d, i) => {
			for (const q of d.list) if (q.p === p) mine.push({ q, i, up: d.up, w: when(q) });
		});
		for (let j = 0; j < m; j++) {
			const part = mine.slice(round((j * c) / m), round(((j + 1) * c) / m));
			strands.push({ p, j, m, part, last: part.at(-1).i, n: c });
		}
	}
	const holds = new Map();
	strands.forEach((s, i) => {
		for (const o of s.part) holds.set(o.q, i);
	});
	const fat = (s, y) => {
		let v = 0;
		for (const o of s.part) v += clamp((o.up + 6 - y) / 22);
		return v <= 0.01 ? 0 : thick * (0.55 * ease(v * 2) + sqrt(v));
	};
	const bundle = halves(strands, fat);
	const onTrunk = (i, y) => {
		const b = bundle(y), a = b.at[i] + turn * y + 0.25 * wild * wave(y / 40, 0.3),
			R = b.R * (1 + 0.9 * curl) * (1 + 0.45 * Math.exp(-max(0, y - FOOT) / 16)) * (1 + 0.1 * wave(y / 22, hash(strands[i].p + i))),
			c = C(y);
		return { P: [c[0] + R * cos(a), y, c[2] + R * sin(a)], O: [cos(a), 0, sin(a)], a, tight: b.R > 0 ? 1 : 0 };
	};
	const wide = order.map(([, c]) => max(0.05, c / max(1, total))), circle = wide.reduce((a, v) => a + v, 0) || 1,
		foot = strands.length ? onTrunk(0, FOOT).a - bundle(FOOT).at[0] : 0;
	let from = foot;
	const big = max(1, ...order.map((o) => o[1])), face = PI / 2 + 0.25 - (from + (TAU * (wide[0] || 0)) / circle);
	order.forEach(([p, c], k) => {
		const part = (TAU * wide[k]) / circle, own = strands.filter((s) => s.p === p), ways = [];
		own.forEach((s, j) => {
			const i = strands.indexOf(s), r = hash(p + "/" + j), a1 = from + (part * (j + 0.5)) / own.length, st = onTrunk(i, FOOT),
				len = lerp(0.8, 1.1, hash(j + "len" + p)) * (34 + 34 * sqrt(c / big));
			let da = a1 - st.a;
			da -= TAU * round(da / TAU);
			s.way = (q) => {
				const e = st.a + da * ease(q * 1.6) + wild * 0.5 * wave(q * 2.6, r) * q,
					R = hypot(st.P[0] - C(FOOT)[0], st.P[2] - C(FOOT)[2]) + 7 * ease(q * 2) + len * q ** 1.45, c0 = C(FOOT * (1 - q)),
					v = curl * 13 * ease(q * 1.8), f = TAU * (3.4 * q + r), out = R + v * cos(f), on = v * sin(f);
				return [
					c0[0] + out * cos(e) - on * sin(e),
					FOOT * (1 - q) ** 2.6 - 7 * q * q - 2 * q + 4 * wild * wave(q * 4.4, r) * q * (1 - 0.5 * q) + 0.35 * v * sin(f + 1),
					c0[2] + out * sin(e) + on * cos(e),
				];
			};
			ways.push(s.way);
			const pts = [], out = [], [b0, b1] = span(s.part), end = days[s.last].up, r0 = fat(s, FOOT);
			for (let v = 0; v < KR; v++) {
				const q = 1 - v / KR, P = s.way(q);
				pts.push([...P, r0 * lerp(1, 0.16, q ** 0.8), b0 - 0.4 * q, b1]);
				out.push([...unit([cos(st.a), 0.6 * q, sin(st.a)]), (1 - ease(q * 3)) * st.tight]);
			}
			for (let v = 0; v < KL - KR; v++) {
				const y = lerp(FOOT, end + 5, v / (KL - KR - 1)), o = onTrunk(i, y), rest = s.part.filter((x) => x.up > y - 8);
				pts.push([...o.P, fat(s, y), ...(rest.length ? span(rest) : [b1, b1])]);
				out.push([...o.O, o.tight]);
			}
			lines.push({ id: "t" + p + j, p, d: null, pts, out, w: b1 });
			s.i = i;
			for (const at of own.length > 3 ? [0.55] : [0.4, 0.66]) {
				const h = hash(p + j + at), side = h < 0.5 ? -1 : 1, q0 = s.way(at), q1 = s.way(at + 0.04),
					t = Math.atan2(q1[2] - q0[2], q1[0] - q0[0]) + side * 0.75, L = len * 0.42 * (0.6 + h), pts = [], out = [];
				for (let v = 0; v < KS; v++) {
					const u = v / (KS - 1), a = t - side * 0.7 * u + 0.4 * wild * wave(u * 4, h) + curl * side * 4.5 * u * u, b = L * u;
					pts.push([
						q0[0] + b * cos(a), q0[1] - 3 * u + 1.6 * wave(u * 5, h) * u, q0[2] + b * sin(a), 0.4 * r0 * (1 - u) + 0.14, b0, b1,
					]);
					out.push([0, 1, 0, 0]);
				}
				stems.push({ id: "s" + p + j + at, p, d: null, pts, out });
			}
		});
		roots.push({ p, n: c, a: from + part / 2, ways, end: ways[ways.length >> 1](1) });
		from += part;
	});
	days.forEach((d, di) => {
		const c = d.list.length, up = d.up, az = di * GOLD + 0.4, h = hash(d.day), last = di === n - 1, t = n > 1 ? di / (n - 1) : 1,
			done = d.list.filter((q) => !q.live);
		const forks = forksOf(d, h, pace, 1 + 0.35 * (sign - 1)), at = forks.at, len = c ? forks.end + (d.list.at(-1).live ? 0.5 : 1) : 16;
		const push = d.tips.filter((q) => q.k === "push");
		{
			const on = new Map();
			for (const q of push) {
				let j = d.list.findIndex((o) => o.live || o.at >= q.at);
				if (j < 0) j = at.length - 1;
				const v = at.length ? at[j] : 14, k = on.get(v) || 0;
				on.set(v, k + 1);
				q.s = max(6, v - 2 - 2.2 * k);
			}
		}
		const side = [cos(az), 0, sin(az)], e0 = last ? 1.2 : lerp(0.02, 0.6, t ** 1.3) + 0.3 * (h - 0.5), e1 = lerp(0.75, 1.3, t), L = max(26, len), path = [];
		let P = C(up), T = unit([side[0] * 0.8, 0.8, side[2] * 0.8]), N = unit(cross3(T, [side[2], 0, -side[0]]));
		if (last) {
			const a = C(up - 2);
			T = unit(add3(P, a, -1));
			N = unit(cross3(T, [side[2], 0, -side[0]]));
		}
		for (let i = 0, ds = 2.5; i * ds <= L + 40; i++) {
			const v = i * ds, e = lerp(e0, e1, ease(v / max(70, L))), a = az + wild * 0.9 * wave(v / 38, h),
				sway = 0.42 * wild * ease(v / 18),
				want = [
					cos(a) * cos(e) + sway * sin(v / 17 + h * 6), sin(e) + wild * 0.3 * wave(v / 24, h + 0.37),
					sin(a) * cos(e) + sway * cos(v / 21 + h * 9),
				];
			path.push({ P, T, N, B: cross3(T, N) });
			T = unit(mix3(T, unit(want), i < 2 ? 0.14 : 0.18));
			P = add3(P, T, ds);
			N = unit(add3(N, T, -dot3(N, T)));
		}
		const base = (v) => {
			const f = clamp(v / 2.5, 0, path.length - 1.001), i = floor(f), a = path[i], b = path[i + 1];
			return { P: mix3(a.P, b.P, f - i), T: mix3(a.T, b.T, f - i), N: mix3(a.N, b.N, f - i), B: mix3(a.B, b.B, f - i) };
		};
		const coil = (v) => curl * 7.5 * ease(v / 26) * (0.72 + 0.5 * wave(v / 27, h + 0.2)),
			angle = (v) => (h < 0.5 ? -1 : 1) * TAU * (v / 19 + 0.35 * wave(v / 44, h + 0.6)) + h * 6,
			wound = (v) => {
				const o = base(v), a = angle(v), out = turned(o.N, o.B, a);
				return { P: add3(o.P, out, coil(v)), out };
			};
		const on = (v) => {
			if (!curl) return base(v);
			const a = wound(v), T = unit(add3(wound(v + 0.4).P, wound(max(0, v - 0.4)).P, -1)), N = unit(add3(a.out, T, -dot3(a.out, T)));
			return { P: a.P, T, N, B: cross3(T, N) };
		};
		limbs.push({ d, on, len, up, az, n: c, bursts: forks.all });
		const by = new Map();
		d.list.forEach((q, j) => {
			if (!by.has(q.p)) by.set(q.p, []);
			by.get(q.p).push({ q, s: at[j], w: when(q) });
		});
		const cords = [];
		for (const [p, list] of by) {
			const real = list.filter((o) => !o.q.live), use = real.length ? real : list, m = max(1, min(4, round(use.length / 5)));
			for (let j = 0; j < m; j++) {
				const part = use.slice(floor((j * use.length) / m), floor(((j + 1) * use.length) / m));
				cords.push({ p, j, part, n: use.length });
			}
		}
		cords.sort((a, b) => order.findIndex((o) => o[0] === a.p) - order.findIndex((o) => o[0] === b.p) || a.j - b.j);
		const cordOf = (q, s) => {
			const own = cords.map((c, i) => [c, i]).filter(([c]) => c.p === q.p),
				it = own.find(([c]) => c.part.some((o) => o.q === q)) || own.find(([c]) => c.part.at(-1).s >= s) || own.at(-1);
			return it ? it[1] : 0;
		};
		for (const c of cords) c.out = c.part.at(-1).s;
		[...d.list, ...push].forEach((q, j) => {
			const s = q.k === "push" && !q.live ? q.s : at[j], c = cords[cordOf(q, s)];
			if (c) c.out = max(c.out, s);
		});
		const slim = (k, v) => {
				let w = 0;
				for (const o of k.part) w += clamp((o.s + 3 - v) / 9);
				w = max(w, 0.12 * clamp((k.out + 3 - v) / 3));
				return w <= 0.01 ? 0 : thick * (0.62 * ease(w * 2) + 0.9 * sqrt(w));
			},
			pack = halves(cords, slim);
		const onLimb = (i, v) => {
			const o = on(v), b = pack(v), a = b.at[i] + twist * 0.055 * v + h * 6, R = b.R * (1 + 0.12 * wave(v / 13, h + i * 0.3)),
				O = turned(o.N, o.B, a);
			return { P: add3(o.P, O, R), O, tight: b.R > 0 ? 1 : 0, T: o.T };
		};
		cords.forEach((k, i) => {
			const pts = [], out = [], end = k.out + 1, [first, b1] = span(k.part), src = strands.filter((s) => s.p === k.p),
				q0 = k.part[0].q, S0 = holds.has(q0) ? strands[holds.get(q0)] : src[0], r0 = slim(k, 0);
			for (let v = 0; v < KL; v++) {
				if (v < KT) {
					const y = up - 15 + (15 * v) / KT, a = onTrunk(S0.i, y), b = onLimb(i, 0);
					pts.push([...add3(a.P, add3(b.P, onTrunk(S0.i, up).P, -1), ease(v / KT)), r0 * lerp(0.35, 1, v / KT), first, b1]);
					out.push([...a.O, 0.6]);
				} else {
					const s = (end * (v - KT)) / (KL - KT - 1), o = onLimb(i, s), rest = k.part.filter((x) => x.s > s - 4);
					pts.push([...o.P, slim(k, s), ...(rest.length ? span(rest) : [b1, b1])]);
					out.push([...o.O, o.tight]);
				}
			}
			lines.push({ id: "l" + d.day + k.p + k.j, p: k.p, d, pts, out, w: b1, from: "t" + S0.p + S0.j });
		});
		const ways = new Map(), taken = [];
		forks.all.forEach((b, bi) => {
			const o = on(b.s), ba = bi * GOLD + h * 3, e = turned(o.N, o.B, ba), sun = sunAt(b.hour, side), g = unit(add3(add3(add3([0, 0, 0], e, 1), o.T, 0.5), sun, 0.5)),
				U = unit(cross3(g, Math.abs(g[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), V = cross3(g, U);
			const big = 0.6 + 0.4 * sign,
				ends = b.l.map(({ q }, k) => {
					const r = hash(q.id + "b"), size = sizeOf(q) * sign;
					return roomFor(taken, size, (i) => {
						const a = (k + i) * GOLD + h * 9, R = big * (k ? 5.8 * sqrt(k) + 1.1 * i : 0.9 * i) * lerp(0.85, 1.2, r),
							A = (11 + 1.5 * size) * lerp(0.85, 1.2, r) + big * (3.1 * k + 1.3 * i),
							x = add3(add3([0, 0, 0], U, R * cos(a)), V, R * sin(a)), way = add3(x, g, A),
							at = add3(add3(o.P, way), sun, 0.006 * A * A),
							dir = unit(add3(add3(unit(way), unit(x), k ? 0.5 : 0), sun, 0.35));
						return { at, dir, neck: 2.5 + size, top: add3(at, dir, size) };
					});
				});
			twigOf(o.P, unit(add3(o.T, g, 0.5)), ends, wild, curl, d.day + bi).forEach((w, k) =>
				ways.set(b.l[k].q.id, { ...w, k, P: o.P, g }),
			);
		});
		const nl = d.list.length - done.length;
		[...d.list, ...push].forEach((q, j) => {
			const isPush = q.k === "push" && !q.live, s = isPush ? q.s : at[j], r1 = hash(q.id), r2 = hash(q.id + "b"), kk = cordOf(q, s),
				o = on(s), base = cords.length ? onLimb(kk, s).P : o.P, ba = isPush ? r1 * TAU : j * GOLD + h * 3, way = ways.get(q.id),
				size = sizeOf(q) * sign, e = turned(o.N, o.B, ba);
			let go, L1, T0;
			if (q.live) {
				const m = j - done.length, u = nl > 1 ? (m + 0.5) / nl : 0, sp = (nl > 4 ? 1.25 : 1.02) * sqrt(u), aa = m * GOLD;
				go = unit(add3(add3(add3([0, 0, 0], o.T, cos(sp)), o.N, sin(sp) * cos(aa)), o.B, sin(sp) * sin(aa)));
				L1 = 14 + 4.2 * sqrt(nl) + (2 + 1.1 * nl) * frac(m * (PHI - 1));
				T0 = o.T;
			} else {
				go = unit(add3(add3(e, o.T, 0.3), [0, 1, 0], 0.35));
				L1 = (isPush ? 6 : 9 + 2.1 * size) * lerp(0.82, 1.25, r2);
				T0 = unit(add3(o.T, e, 0.4));
			}
			const pts = [], out = [], w = when(q), fatS = q.live ? 0.34 : isPush ? 0.3 : 0.42 + 0.05 * size;
			let p = base, T = T0, O = unit(add3(e, T, -dot3(e, T)));
			const bend = unit(cross3(go, [0.2, 1, 0.1]));
			if (way) {
				const line = even(way.line, KS), r0 = thick * 2.1 * fatS, side1 = way.k ? 1.5 * r0 * sqrt(way.k) : 0;
				O = unit(add3(O, way.g, -dot3(O, way.g)));
				line.forEach(({ P, l }, v) => {
					const u = l / way.len, a = line[max(0, v - 1)].P, b = line[min(KS - 1, v + 1)].P;
					T = v === KS - 1 ? way.line.at(-1).T : unit(add3(b, a, -1));
					O = unit(add3(O, T, -dot3(O, T)));
					const Z = cross3(T, O), t = way.k * GOLD + 0.05 * twist * l, D = turned(O, Z, t),
						R = side1 * ease((way.split + 5 - l) / 7);
					pts.push([
						...add3(add3(P, D, R), add3(base, way.P, -1), 1 - ease(l / 7)),
						r0 * (lerp(1.15, 0.72, ease(u * 1.4)) + 0.9 * ease((l - way.len + 2.2) / 2.2)), w, w,
					]);
					out.push([...O, 0]);
				});
			} else
				for (let v = 0; v < KS; v++) {
					const u = v / (KS - 1);
					pts.push([...p, thick * 2.1 * fatS * (lerp(1.15, 0.72, ease(u * 1.4)) + 0.9 * ease((u - 0.86) / 0.14)), w, w]);
					out.push([...O, 0]);
					T = unit(mix3(T, go, 0.2));
					T = unit(add3(T, bend, 0.24 * wild * wave(u * 2.4, r1)));
					if (curl) {
						const f = TAU * (2.2 * u + r1);
						T = unit(add3(add3(T, bend, 0.55 * curl * cos(f)), cross3(go, bend), 0.55 * curl * sin(f)));
					}
					p = add3(p, T, L1 / (KS - 1));
					O = unit(add3(O, T, -dot3(O, T)));
				}
			const tip = pts.at(-1),
				row = {
					q, d, di, p: q.p, size, dir: T, end: add3([tip[0], tip[1], tip[2]], T, size * reach(q)), foot: base, s,
					ll: cords[kk] && "l" + d.day + cords[kk].p + cords[kk].j,
					tl: (() => {
						const k = holds.get(q) ?? -1, i = k < 0 ? strands.findIndex((o) => o.p === q.p) : k;
						return i < 0 ? "" : "t" + strands[i].p + strands[i].j;
					})(),
					up,
				};
			row.size = size / sign;
			rows.push(row);
			stems.push({ id: q.id, p: q.p, d, pts, out, row });
			if (way && r2 < 0.42 + 0.58 * curl) {
				const pts = [], out = [];
				let P = base, X = unit(add3(o.T, e, 0.9)), Z = unit(cross3(X, r1 < 0.5 ? o.N : o.B));
				const Lc = (9 + 7 * r1) * (1 + 2.6 * curl);
				for (let v = 0; v < KS; v++) {
					const u = v / (KS - 1);
					pts.push([...P, thick * 0.5 * (1 - 0.75 * u), w, w]);
					out.push([...Z, 0]);
					const a = ((0.09 + 0.62 * u ** 1.6) * (1 + 1.5 * curl) * 22) / KS, Y = cross3(Z, X);
					X = unit(turned(X, Y, a));
					P = add3(P, X, (Lc / KS) * (1.5 - 1.15 * u));
				}
				stems.push({ id: "c" + q.id, p: q.p, d, pts, out, row });
			}
		});
	});
	rows.sort((a, b) => (a.q.k === "push" && !a.q.live ? 1 : 0) - (b.q.k === "push" && !b.q.live ? 1 : 0));
	return { rows, lines, stems, limbs, roots, C, top: low + rise, total, face };
}

export { TAU, PHI, GOLD, clamp, lerp, ease, frac, times, add3, mix3, dot3, cross3, unit, hash, burstsOf, shapeOf };
