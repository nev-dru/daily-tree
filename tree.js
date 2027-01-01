import { TAU, add3, burstsOf, clamp, cross3, dot3, ease, frac, hash, lerp, mix3, shapeOf, times, unit } from "./shape";
import { FLOOR, LIVE, REACH, SPARK, solidOf } from "./solids";
import { Plant, lens } from "./gl";
import { flowersOf } from "./flowers";
import { FIRST as NEON, OPENING, OPENING_COLOR, SLIDERS, SLOW, asInks, isTime, lookOf as readWord, saved, withOwn, wordOf } from "./looks";
import {
	EVENTS,
	EXTRA,
	FORMS,
	MARKS,
	asBefore,
	countOf,
	flowerOf,
	forget,
	hides,
	inWords,
	kindOf,
	markOf,
	needs,
	picked,
	roomOf as spaceOf,
	roomOfCode,
	roughFor,
	simpleOf,
	sizeOf,
	solidFor,
	tune as tuneOf,
	wear,
	worn,
} from "./marks";
import { esc, presetsOf } from "./presets";
import { recordOf } from "./record";
import { roomOf } from "./room";
import { roomy, sized } from "./space";
const { abs, ceil, exp, floor, hypot, max, min, round, sin, sqrt } = Math, stamp = () => performance.now();

// At 180 days a frame still takes about 12 ms on a fast laptop; at 365 single blooms can no longer be told apart.
const MOST_DAYS = 180;
const START = {
	heightPx: 360, sign: 0.85, wild: 1, pace: 1.1, wood: 0.3, shade: 1.5, flow: 1.6, glow: 0.1, stars: 1, back: 1, budS: 30, growS: 120,
	turn: 2, bloom: 1, twist: 2, thick: 0.65, labels: 0, color: 0, chart: 1,
};
const DIALS = [
	["budS", "Bud grow time", 0, SLOW.length - 1, 1, "How long a new bud or bloom takes to grow after a change."],
	["growS", "Replay time", 0, SLOW.length - 1, 1, "How long Watch it grow takes to replay the tree."],
	["heightPx", "Height", 200, 900, 10, "How tall the picture is."],
	["sign", "Bloom size", 0.2, 5, 0.05, "How large every bloom is. Longer work still has the larger one."],
	[
		"pace", "Rhythm", 0, 5, 0.05,
		"How far breaks stretch a branch. A long break or a late start leaves a long bare stretch before the next blooms. At 0 breaks leave no gap.",
	],
	[
		"wild", "Wildness", 0, 3, 0.05,
		"Low is straight. Up to 100% branches wander, and past it they curl. At the end every branch is a vine.",
	],
	["wood", "Branch light", 0, 3, 0.05, "How bright the trunk and branches are beside the blooms."],
	["shade", "Shadows", 0, 6, 0.1, "How dark it gets inside the crown and behind other branches."],
	["flow", "Moving light", 0, 6, 0.1, "How bright the light is that climbs to active work."],
	["glow", "Bloom glow", 0, 4, 0.05, "How much light spreads round each bloom."],
	["stars", "Stars", 0, 3, 0.05, "How bright the stars behind the tree are. At 0 there are none."],
	["back", "Backlight", 0, 3, 0.05, "How bright the light behind the tree is. At 0 it is dark."],
	["twist", "Twist", 0, 10, 0.05, "How tightly the strands of a branch wind round each other."],
	["thick", "Thickness", 0.1, 5, 0.05, "How thick the strands are."],
	["turn", "Turning", 0, 10, 0.1, "How fast the tree turns by itself."],
];
const clampSpan = (n) => round(clamp(Number(n) || 30, 2, MOST_DAYS));
const lookOf = (v) => {
	const out = { ...START };
	for (const [k, , least, most] of [...DIALS, ["labels", "", 0, 1], ["color", "", 0, 5], ["chart", "", 0, 1]])
		if (v && Number.isFinite(v[k])) out[k] = isTime(k) ? v[k] : clamp(v[k], least, most);
	// Kept from when one slider set both times.
	if (v && !Number.isFinite(v.budS) && Number.isFinite(v.growS)) out.budS = v.growS;
	return out;
};

const sliders = (look) => Object.fromEntries(Object.keys(SLIDERS).map((k) => [k, look[k]]));
// The look kept from before, if it is another one, is not lost: it becomes a preset.
export function opening({ look, flowers, presets }) {
	const name = "My tree before", list = Array.isArray(presets) ? presets : [], old = lookOf(look);
	wear(flowers);
	const was = wordOf({ types: picked, tunes: tuneOf, inks: NEON, tree: sliders(old) }), next = readWord(OPENING);
	wear(next);
	return {
		look: { v: 9, ...old, ...next.tree, color: OPENING_COLOR }, flowers: worn(), inks: next.inks,
		presets: (look || flowers) && !was.startsWith(OPENING) && !saved(list, name) ? withOwn(list, name, was) : list,
	};
}

// Grows the tree in root and answers how to take it down. tree.d.ts says what host lends it.
export function plant(root, host) {
	const $ = (s) => root.querySelector(s), $$ = (s, at = root) => [...at.querySelectorAll(s)], quit = new AbortController(),
		{ signal } = quit;
	const DAY = 86400000, clock = (t) => new Date(t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
	const KINDS = ["pr", "local", "task", "push"],
		SIGN = {
			pr: ["PRs merged", "a pull request merged", "Or a merge request on GitLab"],
			local: ["Merged locally", "merged locally", "Straight to the project, with no pull request"],
			task: ["Done, no merge", "done, nothing to merge", "Such as an answer, a plan, a review or a panel"],
			push: ["Pushed", "a branch pushed", "To GitHub or GitLab, as a pull request opened"],
		};
	const placeOf = (x) => /gitlab/i.test(x) ? "GitLab" : /github/i.test(x) ? "GitHub" : (/ to (.+)$/.exec(x) || [])[1] || "its host";
	const NAMES = new Map(), nameOf = (p) => NAMES.get(p) || p;
	// Colors go out in the order projects first finished something and never move. Past eight, a project is silver.
	const INKS = asInks(host.inks) || [...NEON], SILVER = "#cfcbe8", SLOT = new Map();
	const slotOf = (p) => {
			if (!SLOT.has(p)) SLOT.set(p, SLOT.size);
			return SLOT.get(p);
		},
		inkOf = (p) => INKS[slotOf(p)] || SILVER;
	const TYPE_SLOT = { pr: 0, local: 2, task: 1, push: 3 }, typeInk = (k) => INKS[TYPE_SLOT[k]] || SILVER, byType = () => look.color === 1,
		BANDS = [[10, "Under 10 min", 0], [30, "10 to 30 min", 6], [60, "30 to 60 min", 3], [120, "1 to 2 hours", 1], [1e9, "Over 2 hours", 7]],
		SPENDS = [[5e6, "Under 5M tokens", 0], [1e7, "5M to 10M", 6], [2e7, "10M to 20M", 3], [4e7, "20M to 40M", 1], [1e15, "Over 40M", 7]],
		WAITED = [[1, "Never waited", 4], [10, "Under 10 min", 0], [60, "10 to 60 min", 6], [480, "1 to 8 hours", 3], [1e9, "Over 8 hours", 1]],
		SCALES = { 3: ["m", BANDS], 4: ["s", SPENDS], 5: ["y", WAITED] }, MODELS = new Map(),
		modelSlot = (m) => (MODELS.has(m) || MODELS.set(m, MODELS.size), MODELS.get(m)),
		modelName = (m) => (m ? m.replace(/^claude-/, "").replace(/-(\d+)-(\d+).*$/, " $1.$2").replace(/^./, (c) => c.toUpperCase()) : "Not kept"),
		subject = (e) => ({ ev: e, p: e.p, k: e.k }),
		groupOf = (q) => {
			const e = q.ev || q;
			if (look.color === 0) return q.p;
			if (look.color === 1) return q.live || e.extra ? "" : q.k;
			if (look.color === 2) return e.mo || "";
			if (q.live || q.k === "push") return "";
			const [field, steps] = SCALES[look.color];
			return e[field] == null ? "" : String(steps.findIndex(([to]) => e[field] < to));
		},
		groupInk = (id) => (look.color === 0 ? inkOf(id) : id === "" ? SILVER : look.color === 1 ? typeInk(id) : look.color === 2 ? INKS[modelSlot(id)] || SILVER : INKS[SCALES[look.color][1][id][2]]),
		groupName = (id) => (id === "" ? "Not kept" : look.color === 2 ? modelName(id) : SCALES[look.color][1][id][1]),
		fact = (e) =>
			look.color === 2 ? (e.mo ? modelName(e.mo) : "model not kept")
			: look.color === 4 ? (e.s == null ? "tokens not kept" : (e.s / 1e6).toFixed(e.s < 1e7 ? 1 : 0) + "M tokens")
			: e.y == null ? "wait not kept" : e.y < 1 ? "never waited on you" : "waited " + (e.y < 60 ? round(e.y) + " min" : (e.y / 60).toFixed(e.y < 600 ? 1 : 0) + " h") + " on you",
		grouped = () => look.color > 1,
		fits = (o, q) => (o.g != null ? groupOf(q) === o.g : o.p ? q.p === o.p : q.k === o.k && !(q.ev && q.ev.extra)),
		tipInk = (q) => groupInk(groupOf(q)),
		wireInk = (t) => (t.row ? tipInk(t.row.q) : look.color === 0 ? inkOf(t.p) : groupInk(leads.get(t.d ? t.p + "/" + t.d.day : t.p) ?? ""));
	let leads = new Map();
	function lead() {
		const n = new Map();
		for (const { q, p, d } of S.rows)
			if (!q.live && !q.ev.extra)
				for (const id of [p, p + "/" + d.day]) {
					if (!n.has(id)) n.set(id, {});
					n.get(id)[groupOf(q)] = (n.get(id)[groupOf(q)] || 0) + 1;
				}
		leads = new Map([...n].map(([id, c]) => [id, (look.color === 1 ? KINDS : Object.keys(c)).reduce((a, k) => ((c[k] || 0) > (c[a] || 0) ? k : a))]));
	}
	const light = (hex) => [1, 3, 5].map((i) => 1.25 * (parseInt(hex.slice(i, i + 2), 16) / 255) ** 1.65 + 0.004);
	$(".keys").innerHTML = KINDS.map(
		(k) => `<button type="button" class="key" data-k="${k}"><canvas aria-hidden="true"></canvas><b></b><span></span></button>`,
	).join("");
	$(".rows .go").insertAdjacentHTML(
		"afterend",
		DIALS.map(
			([k, name, least, most, by, says]) =>
				`<label class="sl" data-says="${esc(says)}">${name}<input type="range" data-look="${k}" min="${least}" max="${most}" step="${by}" aria-description="${esc(says)}"><output></output></label>`,
		).join(""),
	);
	const HINT = "Point at a slider to read what it does.",
		hint = (b) => {
			const low = b && b.querySelector('[data-look="heightPx"]') && tall() < look.heightPx;
			$(".hint").textContent = b
				? b.dataset.says + (low ? ` It is drawn ${tall()} px high while this menu needs the room.` : "")
				: HINT;
		};
	$(".hint").textContent = HINT;
	for (const on of ["pointerover", "focusin", "input"])
		$(".dials").addEventListener(on, (e) => {
			const b = e.target.closest(".sl");
			if (b) hint(b);
		});
	$(".dials").addEventListener("pointerleave", () => hint($(".sl:has(:focus-visible)")));
	const num = (d) => Date.parse(d + "T00:00:00Z") / DAY, str = (n) => new Date(n * DAY).toISOString().slice(0, 10),
		said = (d, how) => new Date(num(d) * DAY).toLocaleDateString(undefined, { timeZone: "UTC", ...how });
	const dayOf = (t) => {
			const d = new Date(t);
			return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
		},
		startOf = (n) => {
			const [y, m, d] = str(n).split("-").map(Number);
			return new Date(y, m - 1, d).getTime();
		},
		short = (d) => said(d, { month: "short", day: "numeric" }),
		long = (d) => said(d, { weekday: "short", month: "short", day: "numeric" });
	wear(host.flowers);
	const FAR = 11e6, NEAR = 7e6;
	let sidesRead = false, trying = null, rough = 0, garden = null, shop = null;
	const SIDED = new Map(),
		leafOf = (e) => {
			if (!e.mo) return 0;
			if (!SIDED.has(e.mo)) {
				SIDED.set(e.mo, SIDED.size);
				if (sidesRead) later(50, attend);
				sidesRead = false;
			}
			return SIDED.get(e.mo);
		},
		evOf = (q) => (trying && trying.id === q.id ? trying.e : q.ev), geometric = (q) => !q.live && !simpleOf(evOf(q)),
		budOf = (q) => (q.live ? q.k : simpleOf(evOf(q)) || "task"), farCode = (q) => flowerOf(evOf(q), leafOf(evOf(q)), true, 0, rough);
	let REC = [];
	const MORE = new Map(), more = () => [...MORE.values()].filter((e) => !hides(e.sub));
	let today = dayOf(Date.now());
	const order = (list) => list.sort((a, b) => a.at - b.at);
	let W = 276;
	const D = min(3, max(2, window.devicePixelRatio || 1));
	const look = lookOf(host.look);
	let most = 1e9;
	const tall = () => min(look.heightPx, most);
	const state = {
			level: 2, date: today, span: clampSpan(host.span), hover: null, spot: null, only: null, held: null, free: false, moved: false,
			wide: false, // drawn out by hand past the days of its view: the picture then shows the whole tree
			turns: false,
		},
		reachOf = () => max(7, state.span);
	let days = [], events = [], S = null, things = [], cam = null, fly = null, last = 0, raf = 0, landed = false, visible = true,
		touched = -1e9, inside = false, spun = 0;
	let grow = { a: 0, b: 0, u: 1, run: 0 };
	const bud = (b) => ({ live: true, id: "bud" + b.key, m: 40, ...b }), stateOf = (b) => (b.you ? 2 : b.work ? 1 : b.wait ? 3 : 4);
	// known: the record has answered. Until then every number is a dash, never a zero.
	let buds = [], known = false, trouble = "";
	const under = () => buds.filter((b) => !b.gone),
		stand = (b) =>
			b.you
				? "waiting on you" + (b.work ? ", still working" : "")
				: b.work ? "working now" : b.wait ? "waiting on checks or a run" : "started, quiet now";
	const nowSay = () => {
		const l = under();
		return (
			[
				[l.filter((b) => b.you).length, "waiting on you"], [l.filter((b) => b.work && !b.you).length, "working"],
				[l.filter((b) => b.wait && !b.work && !b.you).length, "on checks"],
			]
				.filter(([n]) => n)
				.map(([n, w]) => n + " " + w)
				.join(", ") || "Nothing active"
		);
	};
	const openMs = () => look.budS * 1000;
	const still = () => parseFloat(getComputedStyle(root).getPropertyValue("--dur-slow")) === 0;
	const FIRST = new Map();
	let before = 0;
	function mark() {
		const had = new Set();
		let n = before;
		for (const e of REC) {
			e.mile = "";
			if (e.k === "push") continue;
			n++;
			if (FIRST.get(e.p) === e.at && !had.has(e.p)) e.mile = nameOf(e.p) + "'s first finish";
			else if (n % 100 === 0) e.mile = "Finish number " + n;
			had.add(e.p);
		}
	}
	let leave = null;
	function gather() {
		const end = num(today), from = end - reachOf() + 1;
		mark();
		if (leave && (leave.i !== from - 1 || leave.done)) leave = null;
		events = order([...REC, ...more()].filter((e) => num(e.day) >= from - (leave ? 1 : 0) && num(e.day) <= end));
		const by = new Map();
		let was = null;
		for (const e of events) {
			if (!by.has(e.day)) by.set(e.day, []);
			by.get(e.day).push(e);
		}
		if (!by.has(today)) by.set(today, []);
		days = [...by].map(([day, list]) => {
			const i = num(day), gap = was === null ? 0 : i - was - 1;
			was = i;
			return {
				i, day, gap, out: i < from, last: i === end, live: i === end ? under() : [],
				tips: list.map((e) => ({
					ev: e, p: e.p, k: e.k, at: e.at, m: e.m, id: day + e.key + (e.extra ? e.sub : e.k) + (e.k === "push" ? e.at : ""),
					was: "bud" + e.key,
				})),
			};
		});
		events = events.filter((e) => num(e.day) >= from);
		events.forEach((e, n) => (e.i = n));
		shape();
	}
	let morph = { t0: -1e9, ms: 1 }, cur = new Map(), sets = {}, thing = null, lineOf = new Map();
	const gliding = (now) => ease((now - morph.t0) / morph.ms), STATE = (q) => (q.live ? stateOf(q) : 0);
	function shape() {
		const now = stamp(), g = gliding(now), old = cur, before = new Map(things.map((t) => [t.q.id, t]));
		let moved = false;
		cur = new Map();
		lineOf = new Map();
		const as = trying && days.flatMap((d) => d.tips).find((q) => q.id === trying.id), m = as && as.m;
		if (as) as.m = trying.m;
		S = shapeOf(days, { ...look, loose: look.thick, reach: (q) => (q.live ? 1 : REACH[budOf(q)]) });
		if (as) as.m = m;
		seatFlowers();
		laid = stamp() - now;
		lead();
		const sky = skyOf(S.rows);
		sets = { lines: { list: S.lines }, stems: { list: S.stems } };
		KP = 14 + (S.lines.length ? 2 * S.lines[0].pts.length : 0) + (S.stems.length ? S.stems[0].pts.length : 0);
		for (const set of Object.values(sets)) {
			const n = set.list.length, K = (set.K = n ? set.list[0].pts.length : 2), A = (set.A = new Float32Array(max(1, n) * K * 4)),
				B = (set.B = new Float32Array(max(1, n) * K * 4)), O = (set.O = new Float32Array(max(1, n) * K * 12));
			set.tint = new Float32Array(max(1, n) * 8);
			set.list.forEach((t, i) => {
				const at = i * K * 4, own = [];
				let l = 0;
				for (let j = 0; j < K; j++) {
					const p = t.pts[j], o = t.pts[j - 1], out = t.out[j], [open, lit] = sky(p), b = at + 4 * j, c = 3 * at + 4 * j;
					if (o) l += sqrt((p[0] - o[0]) ** 2 + (p[1] - o[1]) ** 2 + (p[2] - o[2]) ** 2);
					own.push(l);
					for (let m = 0; m < 4; m++) {
						B[b + m] = p[m];
						O[c + m] = out[m];
					}
					O[c + 4 * K] = p[4];
					O[c + 4 * K + 1] = p[5];
					O[c + 4 * K + 2] = l;
					O[c + 8 * K] = open;
					O[c + 8 * K + 1] = lit;
				}
				for (let j = 0; j < K; j++) O[3 * at + 4 * K + 4 * j + 3] = l;
				t.own = own;
				t.len = l;
				t.i = i;
				if (set === sets.lines) lineOf.set(t.id, t);
				const b = B.subarray(at, at + 4 * K), o = old.get(t.id) || (t.row && old.get(t.row.q.was));
				if (o && o.b.length === b.length) {
					for (let j = 0; j < 4 * K; j++) A[at + j] = lerp(o.a[j], o.b[j], g);
					moved = true;
				} else A.set(b, at);
				cur.set(t.id, { a: A.subarray(at, at + 4 * K), b });
				t.h = 1;
				const w = old.get("h" + t.id);
				if (w) t.h = w.h;
				cur.set("h" + t.id, t);
			});
		}
		const n = S.rows.length, stemOf = new Map(S.stems.map((s) => [s.row, s]));
		thing = new Float32Array((n + 1) * 24);
		S.rows.forEach((t, i) => {
			const w = before.get(t.q.id) || before.get(t.q.was), seed = hash(t.q.id), b = [...t.end, t.size, ...t.dir, sky(t.end)[0]],
				a = w && old.size ? w.a.map((v, j) => lerp(v, w.b[j], g)) : b;
			if (a !== b) moved = true;
			t.a = a;
			t.b = b;
			t.i = i;
			t.h = w ? w.h : 1;
			t.k = w ? w.k : null;
			if (w) Object.assign(t, { full: w.full, whole: w.whole, pic: w.pic });
			t.v = -1;
			t.slot = slotOf(t.p);
			t.shown = 0;
			thing.set(
				[...a.slice(0, 4), ...b.slice(0, 4), ...a.slice(4), ...b.slice(4), ...light(tipInk(t.q)), 1, 0, STATE(t.q), seed, 0],
				24 * i,
			);
			// What ends a task takes the place of its bud, and grows like any other. A branch it pushed or a choice on its card is there at once, beside the bud.
			if (w && w.q.live && !t.q.live && !(t.q.ev.born && (t.q.k !== "push" || t.q.ev.sub === "drop"))) {
				t.q.ev.born = 0;
				t.flash = now;
			} else t.flash = w && w.q.live === t.q.live ? w.flash : 0;
			const ll = lineOf.get(t.ll), tl = lineOf.get(ll && ll.from), sl = stemOf.get(t);
			t.way = sl ? [[sl, 0, sl.len]] : [];
			if (sl && tl && ll) {
				t.tl = tl.id;
				t.way.unshift([tl, 0, nearOn(tl, ll.pts[0])], [ll, 0, nearOn(ll, sl.pts[0])]);
			}
			t.path = null;
			t.far = t.way.reduce((a, [, x, y]) => a + y - x, 0);
			if (t.q.live) thing[24 * i + 22] = frac(t.far / PER);
		});
		things = S.rows;
		rayed = null;
		for (const set of Object.values(sets))
			set.list.forEach((t, i) => {
				set.tint.set([...light(wireInk(t)), 1, 1, 0, 0, -1], 8 * i);
			});
		{
			const y = min(0, ...S.roots.flatMap((r) => r.ways.map((w) => w(1)[1])));
			thing.set([0, y - 1.5, 0, 1, 0, y - 1.5, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0.5, 0.6, 1, 1, 1, 0, 0, 0], 24 * n);
		}
		morph = { t0: moved && !still() && cam ? now : -1e9, ms: 1400 };
		up();
		{
			const y = things.map((t) => t.end[1]);
			S.low = min(0, ...y);
			S.high = max(S.top, ...y);
		}
		S.wide = max(60, ...things.map((t) => hypot(t.end[0], t.end[2])));
		{
			const r = things.map((t) => hypot(t.end[0], t.end[2])).sort((a, b) => a - b);
			S.deep = max(20, r[floor(r.length * 0.8)] || 60);
		}
		target = null;
	}
	let laid = 0, laying = 0, bent = null;
	function seatFlowers() {
		const list = S.rows.filter((t) => geometric(t.q));
		rough = list.length ? roughFor(list.map((t) => evOf(t.q)), leafOf, FAR) : 0;
		if (S.rows.some((t) => !t.q.live && !asBefore(evOf(t.q)))) {
			sized(S, (q) => (q.live ? 1 : sizeOf(evOf(q))));
			roomy(S, {
				sign: look.sign, fixed: (q) => q.live || asBefore(evOf(q)),
				counts: (q) => (geometric(q) ? Object.fromEntries(MARKS.map((k) => [k, countOf(k, evOf(q))])) : {}),
				body: (q) => {
					if (q.live) return spaceOf("live", () => LIVE);
					const plain = simpleOf(evOf(q));
					return plain ? spaceOf(plain, () => solidOf(plain, 0, true)) : roomOfCode(farCode(q));
				},
			});
		}
		for (const t of S.rows) {
			const e = evOf(t.q);
			t.bud = t.q.live ? "" : simpleOf(e);
			if (t.q.live || t.bud) continue;
			t.farAs = farCode(t.q);
			t.nearAs = flowerOf(e, leafOf(e), false, slotOf(t.p));
			t.grows = Object.fromEntries(MARKS.map((k) => [k, countOf(k, e)]));
		}
		bent = list.length ? bendsOf(list) : null;
	}
	const curveOf = (P, i, f) => {
		const at = (j) => P[max(0, min(P.length - 1, j))], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
		return [0, 1, 2, 3].map((z) =>
			z > 2
				? lerp(b[z], c[z], f)
				: b[z] +
					f *
						(0.5 * (c[z] - a[z]) +
							f * (a[z] - 2.5 * b[z] + 2 * c[z] - 0.5 * d[z] + f * (1.5 * (b[z] - c[z]) + 0.5 * (d[z] - a[z])))),
		);
	};
	function bendsOf(list) {
		const out = new Float32Array(128 * (S.rows.length + 1)),
			stem = new Map(S.stems.filter((s) => s.row && s.id === s.row.q.id).map((s) => [s.row, s.pts])),
			nth = new Map(S.rows.map((t, i) => [t, i]));
		for (const t of list) {
			const P = stem.get(t), i = nth.get(t);
			if (!P || !MARKS.some((k) => t.grows[k])) continue;
			const line = [[0, P.at(-1)]];
			let l = 0;
			for (let j = P.length - 2; j >= 0; j--)
				for (let k = 7; k >= 0; k--) {
					const p = curveOf(P, j, k / 8), q = line.at(-1)[1];
					l += hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
					line.push([l, p]);
				}
			const step = min(3.1 * t.size * look.sign * (t.marks || 1), 0.97 * l) / 13,
				at = (d) => {
					let j = 1;
					while (j < line.length - 1 && line[j][0] < d) j++;
					const [a, p] = line[j - 1], [b, q] = line[j];
					return p.map((v, z) => lerp(v, q[z], (d - a) / (b - a || 1)));
				},
				T = unit(t.dir), end = P.at(-1), O = t.end,
				put = (j, p) => out.set([p[0] - O[0], p[1] - O[1], p[2] - O[2], p[3]], 128 * i + 4 * j);
			put(0, [...add3(end, T, step), end[3]]);
			let X = unit(cross3(T, abs(T[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), back = T;
			for (let j = 0; j <= 14; j++) {
				const d = j * step;
				put(j + 1, d > l ? [...add3(at(l), back, l - d), at(l)[3]] : at(d));
				const a = at(max(0, d - 0.05 * step)), b = at(min(l, d + 0.05 * step)), way = add3(a, b, -1);
				if (hypot(...way) > 1e-6) back = unit(way);
				X = unit(add3(X, back, -dot3(X, back)));
				out.set([...X, 0], 128 * i + 4 * (j + 17));
			}
			out.set([...X, t.marks || 1], 128 * i + 4 * 16);
		}
		return out;
	}
	function recolor() {
		if (!thing) return;
		lead();
		things.forEach((t, i) => thing.set(light(tipInk(t.q)), 24 * i + 16));
		for (const set of Object.values(sets)) set.list.forEach((t, i) => set.tint.set(light(wireInk(t)), 8 * i));
		if (!W3) return;
		for (const [k, set] of Object.entries(sets)) W3.tint(k, set.tint);
		W3.things(thing, things.length);
	}
	const PER = 150, RAYS = 48;
	let KP = 124;
	function skyOf(rows) {
		let far = 160, tall = 300;
		for (const r of rows) {
			far = max(far, abs(r.end[0]), abs(r.end[2]));
			tall = max(tall, r.end[1]);
		}
		const c = 8, n = 2 * ceil(far / c) + 8, h = ceil(tall / c) + 10, g = new Float32Array(n * n * h), e = new Float32Array(n * n * h), inside = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < n && k < n && j < h;
		for (const r of rows) {
			if (r.q.live) continue;
			const X = r.end[0] / c + n / 2, Y = floor(r.end[1] / c) + 6, Z = r.end[2] / c + n / 2, m = 0.5 + r.size / 8;
			for (let q = 0; q < 16; q++) {
				const j = Y - q, R = 0.8 + 0.42 * q;
				if (j < 0 || j >= h) continue;
				for (let i = ceil(X - R); i <= X + R; i++)
					for (let k = ceil(Z - R); k <= Z + R; k++)
						if (inside(i, j, k))
							g[(j * n + k) * n + i] += m * 0.88 ** q * max(0, 1 - sqrt((i - X) ** 2 + (k - Z) ** 2) / (R + 0.4));
			}
			const V = r.end[1] / c + 6.5;
			for (let i = floor(X) - 1; i <= X + 2; i++)
				for (let j = floor(V) - 1; j <= V + 2; j++)
					for (let k = floor(Z) - 1; k <= Z + 2; k++)
						if (inside(i, j, k))
							e[(j * n + k) * n + i] += m * max(0, 1 - hypot(i - X, j - V, k - Z) / 2) ** 2;
		}
		return (p) => {
			const X = p[0] / c + n / 2, Y = p[1] / c + 6.5, Z = p[2] / c + n / 2, i = floor(X), j = floor(Y), k = floor(Z), a = X - i, b = Y - j, d = Z - k;
			let s = 0, l = 0;
			for (let v = 0; v < 8; v++) {
				const u = v & 1, q = (v >> 1) & 1, r = v >> 2;
				if (!inside(i + u, j + q, k + r)) continue;
				const f = (u ? a : 1 - a) * (q ? b : 1 - b) * (r ? d : 1 - d), o = ((j + q) * n + k + r) * n + i + u;
				s += f * g[o];
				l += f * e[o];
			}
			return [exp(-0.22 * s), 1 - exp(-0.9 * l)];
		};
	}
	const nearOn = (l, p) => {
		let best = 0, least = 1e18;
		const all = l.pts;
		for (let k = 0; k < all.length - 1; k++) {
			const a = all[k], b = all[k + 1], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2],
				u = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y + (p[2] - a[2]) * z) / (x * x + y * y + z * z || 1)),
				dx = a[0] + x * u - p[0], dy = a[1] + y * u - p[1], dz = a[2] + z * u - p[2], e = dx * dx + dy * dy + dz * dz;
			if (e < least) {
				least = e;
				best = lerp(l.own[k], l.own[k + 1], u);
			}
		}
		return best;
	};
	const ENDS = (t) => (t.q.ev && t.q.ev.born ? 0.86 : 0.65), TAIL = 120;
	function ride(t) {
		if (!t.way.length) return -1;
		const v = t.v, s = t.way.at(-1)[2], d = t.far - s, e = ENDS(t);
		if (v <= 0 || v >= 1) return -1;
		if (v >= e) return t.far + (TAIL * (v - e)) / (1 - e);
		return !t.q.ev.born ? v < 0.35 ? (d * v) / 0.35 : d + (s * (v - 0.35)) / 0.3 : v < 0.6 ? (d * v) / 0.6 : d + (s * (v - 0.6)) / 0.26;
	}
	function pathOf(t) {
		if (t.path) return t.path;
		const A = new Float32Array(4 * KP), B = new Float32Array(4 * KP), O = new Float32Array(4 * KP);
		let n = 0, gone = 0;
		const put = (l, k, u, d) => {
			if (n >= KP) return;
			const c = cur.get(l.id), m = min(k + 1, l.pts.length - 1);
			for (let j = 0; j < 4; j++) {
				A[4 * n + j] = lerp(c.a[4 * k + j], c.a[4 * m + j], u);
				B[4 * n + j] = lerp(c.b[4 * k + j], c.b[4 * m + j], u);
				if (j < 3) O[4 * n + j] = l.out[k][j] * (1 + l.out[k][3]);
			}
			O[4 * n + 3] = d;
			n++;
		};
		t.way.forEach(([l, a, b], i) => {
			const o = l.own;
			if (!i) put(l, 0, 0, 0);
			for (let k = 0; k < o.length; k++) if (o[k] > a + 0.3 && o[k] < b - 0.3) put(l, k, 0, gone + o[k] - a);
			let k = 0;
			while (k < o.length - 2 && o[k + 1] < b) k++;
			put(l, k, clamp((b - o[k]) / (o[k + 1] - o[k] || 1)), gone + b - a);
			gone += b - a;
		});
		for (let i = n; i < KP; i++) for (const X of [A, B, O]) X.copyWithin(4 * i, 4 * (n - 1), 4 * n);
		return (t.path = { A, B, O });
	}
	let rayed = null, rays = [];
	function lights() {
		rays = [];
		for (const t of things) {
			if (rays.length >= RAYS) break;
			if (!t.way.length) continue;
			if (t.q.live) {
				if (stateOf(t.q) === 1 && t.shown > 0) rays.push([t, -1]);
			} else if (t.v > 0 && t.v < 1) {
				const d = ride(t);
				if (d >= 0) rays.push([t, d]);
			}
		}
		const key = rays.map(([t]) => t.q.id).join("|");
		if (key !== rayed) {
			rayed = key;
			const all = ["A", "B", "O"].map((k) => {
				const X = new Float32Array(4 * KP * rays.length);
				rays.forEach(([t], i) => X.set(pathOf(t)[k], 4 * KP * i));
				return X;
			});
			W3.rows("ray", ...all, rays.length, KP);
		}
		if (rays.length)
			W3.tint("ray", new Float32Array(rays.flatMap(([t, d]) => [...light(tipInk(t.q)), t.h, 1, 1, d < 0 ? 1 : 0, d])));
		return 1;
	}
	let W3 = null;
	const art = $(".art"),
		up = () => {
			if (!W3 || !thing) return;
			for (const [k, s] of Object.entries(sets)) {
				W3.rows(k, s.A, s.B, s.O, s.list.length, s.K);
				W3.tint(k, s.tint);
			}
			W3.things(thing, things.length);
			if (bent) W3.bends(bent, things.length + 1);
		};
	const setOf = (level = state.level) => {
		const at = num(state.date);
		return days.filter((d) => !d.out && (level === 2 || (level === 1 ? d.i <= at && d.i > at - 7 : d.i === at)));
	};
	// the days a replay and every count cover: those the picture shows
	const covers = () => (state.wide ? 2 : state.level);
	const eventsOf = (level = covers()) => {
		const s = new Set(setOf(level).map((d) => d.day));
		return events.filter((e) => s.has(e.day));
	};
	const tail = () => max(1.2, min(12, (grow.b - grow.a) * 0.05));
	function opened(b, now) {
		const v = still() ? 1 : clamp((now - b.start) / openMs());
		if (v >= 1) b.start = 0;
		return v;
	}
	function grown(e, now) {
		let v = 1;
		if (grow.u < 1 && e.i >= grow.a && e.i < grow.b) {
			const s = tail();
			v = clamp((grow.u * (grow.b - grow.a - 1 + s) - (e.i - grow.a)) / s);
		}
		if (e.born) {
			const t = still() ? 1 : (now - e.born) / openMs();
			if (t >= 1) {
				e.born = 0;
				landed = true;
			} else v = min(v, clamp(t));
		}
		return v;
	}
	let moved = true, tallyOf = null;
	const DIM = 0.38,
		picking = () =>
			state.hover
				? (t) => t.q === state.hover || (state.hover.live && t.q.id === state.hover.id)
				: state.spot
					? (t) => t.d.day === state.spot
					: state.only || state.held
						? (t) => {
								const o = state.only || state.held;
								return fits(o, t.q);
							}
						: null;
	function light1(now, dt) {
		const set = new Set(setOf()), pick = picking(), k = still() ? 1 : 1 - exp(-dt / 110);
		let busy = false, sent = false;
		moved = false;
		const glide = (t, aim) => {
			if (abs(aim - t.h) > 0.004) {
				t.h += (aim - t.h) * k;
				busy = true;
			} else t.h = aim;
		};
		things.forEach((t, i) => {
			const mine = set.has(t.d) || state.free, near = set.has(t.d) ? 1 : state.free ? 0.55 : 0.17,
				small = mine || (pick && pick(t)) ? 1 : 0.6, aim = pick ? (pick(t) ? 1.3 : near * DIM) : near;
			let v = t.q.live ? (grow.u < 1 ? 0 : t.q.start ? opened(t.q, now) : 1) : grown(t.q.ev, now);
			if (t.d.out && leave) v = min(v, 1 - clamp((now - leave.t0) / 1500));
			// A bud, or a finish that grows for minutes, needs no more pictures than active work.
			if (v > 0 && v < 1 && !t.q.live && !(t.q.ev.born && look.budS > 60)) busy = true;
			glide(t, aim);
			if (t.k == null) t.k = small;
			if (abs(small - t.k) > 0.004) {
				t.k += (small - t.k) * k;
				busy = true;
			} else t.k = small;
			const e = t.q.live ? 1 : ENDS(t);
			if (v >= e && t.v >= 0 && t.v < e && !still()) t.flash = now;
			const f = t.flash && v >= e ? exp(-(now - t.flash) / 420) : 0;
			if (f > 0.01) busy = true;
			else t.flash = 0;
			let g = v;
			if (t.q.ev && t.q.ev.born && t.way.length > 1) g = clamp((v - 0.6) / 0.4);
			t.stem = clamp(g / 0.65);
			const open = t.k * ease((g - 0.5) / 0.5);
			if (v !== t.v || t.s1 !== t.h || f || t.f || open !== t.shown) {
				sent = true;
				if (t.v !== v) moved = true;
				t.v = v;
				t.s1 = t.h;
				t.f = f;
				t.shown = open;
				thing[24 * i + 19] = t.h;
				thing[24 * i + 20] = open;
				thing[24 * i + 23] = f;
			}
		});
		const o = state.only || state.held, q = state.hover, row = q && things.find((t) => t.q === q || (q.live && t.q.id === q.id)),
			had = state.spot && new Set(things.filter((t) => t.d.day === state.spot).map((t) => t.p)),
			busyP = new Set(things.filter((t) => set.has(t.d)).map((t) => t.p));
		for (const [name, s] of Object.entries(sets)) {
			let any = false;
			s.list.forEach((t, i) => {
				let near, aim;
				if (t.row) {
					near = t.row.h;
					aim = near;
					t.h = near;
				} else {
					near = t.d
						? set.has(t.d) ? 1 : state.free ? 0.55 : 0.2
						: state.level === 2 || state.free ? 1 : busyP.has(t.p) ? 0.6 : 0.25;
					aim = !pick
						? near
						: row
							? t.id === row.tl || t.id === row.ll ? 1.1 : near * DIM
							: state.spot
								? t.d ? t.d.day === state.spot ? 1.2 : near * DIM : had.has(t.p) ? 0.8 : near * DIM
								: o.p ? t.p === o.p ? 1.25 : near * DIM : near * 0.6;
					glide(t, aim);
				}
				const v = t.row ? t.row.stem : t.d && t.d.out && leave ? 1 - clamp((now - leave.t0) / 1500) : 1,
					h = t.h + (t.row ? 0.8 * t.row.f : 0), a = 8 * i;
				if (s.tint[a + 3] !== h || s.tint[a + 4] !== v) {
					any = true;
					s.tint[a + 3] = h;
					s.tint[a + 4] = v;
				}
			});
			if (any) W3.tint(name, s.tint);
		}
		if (sent) W3.things(thing, things.length);
		return busy;
	}
	let owed = false, pic = 0;
	// From how many dots a simple bud and a crystal flower have their full shape, and how many ms one shape takes to become the other.
	const LINE = [13, 34], BLEND = 320;
	function blooms(L, g, lit, dt, calm) {
		// The middle is on the trunk, at a height that stays when a hand takes hold of the tree.
		const by = new Map(), close = [], parts = [], deep = (p) => dot3(add3(L.eye, p, -1), L.z), flat = hypot(L.z[0], L.z[2]),
			mid = [0, (cam.core || cam.at)[1], 0], hub = deep(mid);
		let n = 0;
		pic++;
		owed = false;
		const put = (t, key, make) => {
			if (!by.has(key)) by.set(key, { make, l: [] });
			by.get(key).l.push(t.i);
			n++;
		};
		for (const t of things) {
			if (t.shown <= 0) continue;
			const p = [0, 1, 2].map((j) => lerp(t.a[j], t.b[j], g)), [x, y, z] = L.px(p), r = (t.size * look.sign * L.f * L.h) / 2 / z;
			t.px = r;
			if (z <= 0 || x < -r - 9 || x > L.w + r + 9 || y < -r - 9 || y > L.h + r + 9) continue;
			if (t.q.live) {
				put(t, "cell", () => LIVE);
				continue;
			}
			// A turn moves a flower nearer and further, so its size now must not choose its shape. It gets the full one when it would be large enough at the nearest place of a turn round the trunk, and keeps it until no turn and no tilt could bring it near that size.
			const line = LINE[+!t.bud], most = r * L.dots * z;
			if (most >= line * (deep([0, p[1], 0]) - flat * hypot(p[0], p[2]))) t.full = true;
			else if (most < 0.76 * line * (hub - hypot(...add3(p, mid, -1)))) t.full = false;
			if (t.bud) {
				const key = t.bud + "/" + t.slot + "/";
				show(t, t.full, key + 0, () => solidOf(t.bud, t.slot, false), key + 1, () => solidOf(t.bud, t.slot, true));
			} else if (t.full || (t.whole > 0 && t.pic === pic - 1)) close.push(t);
			else flower(t, false);
		}
		// One shape never takes the other's place in one picture: the new one comes as a veil over the old one, and once both are there the old one goes the same way.
		function show(t, on, near, makeNear, far, makeFar) {
			const to = +!!on, step = dt / BLEND;
			t.whole = calm || t.pic !== pic - 1 ? to : t.whole + max(-step, min(step, to - t.whole));
			t.pic = pic;
			const k = t.whole;
			if (k >= 0.5) put(t, near, makeNear);
			else put(t, far, makeFar);
			if (k <= 0 || k >= 1) return;
			parts.push(k < 0.5 ? [near, makeNear, t.i, (2 * k) ** 2] : [far, makeFar, t.i, (2 - 2 * k) ** 2]);
			owed = true;
		}
		function flower(t, on) {
			show(t, on, t.nearAs, solidFor(t.nearAs), t.farAs, solidFor(t.farAs));
		}
		let room = NEAR, fresh = 0;
		for (const t of close.sort((a, b) => b.px - a.px)) {
			const code = t.nearAs, size = W3.sizeOf(code);
			if (!size && fresh >= 3 && !by.has(code)) {
				owed = true;
				t.whole = 0;
				flower(t, false);
			} else {
				const fits = room > 0;
				if (fits && !by.has(code)) {
					room -= size || 3e5;
					if (!size) fresh++;
				}
				flower(t, t.full && fits);
			}
		}
		const list = new Float32Array(n), batches = [];
		let at = 0;
		for (const [key, { make, l }] of by) {
			list.set(l, at);
			batches.push([key, make, at, l.length]);
			at += l.length;
		}
		const more = [],
			add = (key, make, l, veil) => {
				if (l.length) {
					batches.push([key, make, list.length + more.length, l.length, veil]);
					more.push(...l);
				}
			};
		if (bent)
			for (const k of MARKS) {
				const same = new Map();
				for (const t of things) {
					const c = t.grows && t.shown > 0 && t.px * L.dots > 3 ? t.grows[k] : 0;
					if (c) same.has(c) ? same.get(c).push(t.i) : same.set(c, [t.i]);
				}
				for (const [c, l] of same) add(k + c, markOf(k, c), l);
			}
		for (const [key, make, i, veil] of parts) add(key, make, [i], veil);
		add("floor", () => FLOOR, [things.length]);
		if (lit)
			add("spark", () => SPARK, things.filter((t) => t.f > 0.02 || (t.q.live && t.shown > 0 && stateOf(t.q) === 1)).map((t) => t.i));
		const all = new Float32Array(list.length + more.length);
		all.set(list);
		all.set(more, list.length);
		return { list: all, batches };
	}
	let target = null;
	const PAD = () => (look.labels ? [30, 16, 30, 20] : [12, 12, 12, 12]);
	function frameOf(pts, yaw, pitch, pad, from) {
		const w = W, h = tall();
		let at = from || pts.reduce((a, p) => add3(a, p, 1 / pts.length), [0, 0, 0]), far = 400;
		for (let i = 0; i < 9; i++) {
			const L = lens({ at, yaw, pitch, far }, w, h);
			let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
			for (const p of pts) {
				const [x, y] = L.px(p);
				a = min(a, x);
				b = max(b, x);
				c = min(c, y);
				d = max(d, y);
			}
			const s = max((b - a) / (w - pad[0] - pad[2]), (d - c) / (h - pad[1] - pad[3]), 0.02);
			at = add3(
				add3(at, L.x, ((a + b) / 2 - (pad[0] + w - pad[2]) / 2) / L.unit), L.y, -((c + d) / 2 - (pad[1] + h - pad[3]) / 2) / L.unit,
			);
			far = max(48, far * lerp(1, s, 0.92));
		}
		return { at, far };
	}
	let whole = 0;
	function wholeFrame() {
		const pts = [];
		for (const [p, b] of [
			...things.map((t) => [t.end, 1.1 * t.size * look.sign]),
			...S.roots.flatMap((r) => r.ways.map((w) => [w(1), 0])),
		]) {
			const r = hypot(p[0], p[2]) + b;
			for (const y of [p[1] - b, p[1] + b]) pts.push([r, y, 0], [-r, y, 0], [0, y, r], [0, y, -r]);
		}
		const f = frameOf(pts.length ? pts : [[0, 0, 0], [0, 150, 0]], 0, 0.1, PAD());
		whole = f.far;
		return f;
	}
	let stay = null;
	const heartOf = (t) => add3(t.end, unit(t.dir), -0.45 * t.size);
	const farFrom = (t) => max(9, 12.9 * t.size * look.sign);
	function sideFor(t) {
		const at = heartOf(t), h = tall(), far = farFrom(t), pitch = 0.12, out = Math.atan2(t.end[0], t.end[2]);
		let best = null;
		for (let i = 0; i < 14; i++) {
			const yaw = near1(out + 0.35 + (i * TAU) / 14, cam.yaw), L = lens({ at, yaw, pitch, far }, W, h),
				inWay = ([x, y, z]) => z > 0 && z < far - 0.6 * t.size && abs(x - W / 2) < 0.3 * h && abs(y - h / 2) < 0.36 * h;
			let over = 1.5 * abs(sin((yaw - out) / 2));
			for (const l of [...S.lines, ...S.stems])
				for (let j = 0; j < l.pts.length; j += 2) {
					const p = l.pts[j];
					if (l.row !== t && inWay(L.px(p))) over += 1;
					if (hypot(p[0] - L.eye[0], p[1] - L.eye[1], p[2] - L.eye[2]) < (p[3] || 1) + 7) over += 60;
				}
			for (const o of things) {
				if (o === t) continue;
				const [x, y, z] = L.px(o.end), r = z > 0.3 ? (1.6 * o.size * look.sign * L.f * L.h) / 2 / z : 0;
				if (
					z > 0.3 && z < far + 0.4 * t.size && abs(x - W / 2) < 0.24 * h + r && abs(y - h / 2) < 0.28 * h + r
				)
					over += 4 * o.size + (r * r) / 900;
			}
			if (!best || over < best.over) best = { over, yaw, pitch, far };
		}
		return best;
	}
	function visit(t, side = sideFor(t)) {
		if (!stay) remember("visit");
		stay = { id: t.q.id, yaw: side.yaw, pitch: side.pitch, far: side.far };
		state.free = state.moved = state.wide = false;
		state.hover = state.spot = state.only = null;
		grip = target = null;
		spun = 0;
		loose();
		fly = still() ? null : { from: cam, t0: stamp(), ms: 1300 };
		touched = stamp();
		range();
		refresh();
	}
	function leaveFlower() {
		stay = null;
		if (!trying) return;
		trying = null;
		if (known) shape();
		if (garden) garden.left();
	}
	const near1 = (y, to) => y + TAU * round((to - y) / TAU);
	// what the view of some days has to hold: their branches and their flowers
	function partsOf(set) {
		const pts = [];
		for (const d of set) {
			const l = S.limbs.find((l) => l.d === d);
			if (!l) continue;
			for (const v of [0, 0.5, 1]) pts.push(l.on(l.len * v).P);
			if (state.level === 0) pts.push(add3(l.on(0).P, [0, 1, 0], -16));
		}
		for (const t of things)
			if (set.includes(t.d)) {
				const b = 1.1 * t.size * look.sign;
				for (const o of [[b, 0, 0], [-b, 0, 0], [0, b, 0], [0, -b, 0], [0, 0, b], [0, 0, -b]])
					pts.push(add3(t.end, o));
			}
		return pts;
	}
	// framed round the trunk, so that all of it stays in the picture while the tree turns all the way round
	function roundTrunk(pts) {
		const all = pts.flatMap(([x, y, z]) => {
			const r = hypot(x, z);
			return [[r, y, 0], [-r, y, 0], [0, y, r], [0, y, -r]];
		});
		return frameOf(all, 0, 0.1, PAD());
	}
	function goal() {
		if (target) return target;
		const it = stay && things.find((t) => t.q.id === stay.id);
		if (it) return (target = { at: heartOf(it), yaw: stay.yaw, pitch: stay.pitch, far: stay.far });
		const now = cam ? cam.yaw : S.face, set = setOf(), pad = PAD();
		if (state.level === 2) {
			const f = wholeFrame();
			return (target = { at: [0, f.at[1], 0], yaw: now, pitch: 0.1, far: f.far });
		}
		const pts = partsOf(set);
		if (!pts.length) return (target = { at: [0, 100, 0], yaw: now, pitch: 0.1, far: 400 });
		let best = null;
		for (let i = 0; i < 16; i++) {
			const yaw = near1((i * TAU) / 16, now), f = frameOf(pts, yaw, 0.1, pad.map((v) => v + 8)),
				L = lens({ ...f, yaw, pitch: 0.1 }, W, tall());
			let over = 0;
			for (const t of things) {
				if (set.includes(t.d)) continue;
				const [x, y, z] = L.px(t.end);
				if (z > 0 && z < f.far + 12 && abs(x - W / 2) < W * 0.32 && y > 0 && y < tall() * 0.85)
					over += t.size;
			}
			const cost = f.far * (1 + 0.04 * abs(yaw - now)) * (1 + 0.012 * over);
			if (!best || cost < best.cost) best = { yaw, cost };
		}
		const f = roundTrunk(pts);
		return (target = { at: [0, f.at[1], 0], yaw: best.yaw, pitch: 0.1, far: f.far });
	}
	const between = (a, b, t) => ({
		at: mix3(a.at, b.at, t), yaw: lerp(a.yaw, b.yaw, t), pitch: lerp(a.pitch, b.pitch, t), far: a.far * (b.far / a.far) ** t,
		core: mix3(a.core || a.at, b.core || b.at, t),
	});
	const view = () => lens(cam, W, tall());
	function aura(L, w, h) {
		const top = [...S.roots].sort((a, b) => b.n - a.n)[0], c = top ? light(wireInk({ p: top.p })) : [0.2, 0.2, 0.5],
			d = add3([0, S.top * 0.62, 0], L.eye, -1), z = max(20, -dot3(d, L.z)), x = w / 2 + (dot3(d, L.x) * L.f * h) / 2 / z,
			y = h / 2 - (dot3(d, L.y) * L.f * h) / 2 / z;
		return { aura: c.map((v, i) => 0.05 * v + [0.03, 0.026, 0.085][i]), heart: [x / w, 1 - y / h, (0.62 * S.top * L.scale) / h] };
	}
	function draw(now, dt, g, calm, dots = D, cv = cam, w = W, h = tall()) {
		const L = Object.assign(lens(cv, w, h), { dots }), s = tail(), secs = calm ? 0.6 : (now / 1000) % 3600, flow = calm ? 0 : look.flow;
		W3.draw({
			L, ...blooms(L, g, flow > 0 && lights(), dt, calm), flow, shade: look.shade, dots, ...aura(L, w, h), morph: g,
			near: max(30, L.mid - S.deep), deep: max(L.mid + S.deep, max(30, L.mid - S.deep) + 1.3 * S.deep), now: secs,
			time: grow.u < 1 ? grow.a + grow.u * (grow.b - grow.a - 1 + s) : 1e9, until: grow.b, glow: look.glow, stars: look.stars,
			back: look.back, mist: 0.95, thin: 0.42 * dots, fine: 0.4 * dots, sub: L.scale > 1.3 ? 3 : 2, view: [cv.yaw, cv.pitch, 0],
			sign: look.sign, fat: 1, lamp: 0, wood: look.wood, spin: calm || !look.turn ? 0.5 : 0.5 + (now / 1000) * 0.22,
		});
	}
	// Nothing is drawn when nothing moves; with only slow light or slow turning, about 30 frames a second.
	let gone = false;
	const wake = () => {
		if (!raf && !gone) {
			last = max(last, stamp() - 40);
			raf = requestAnimationFrame(frame);
		}
	};
	function frame(now) {
		raf = 0;
		if (gone || !S) return;
		if (!W3) {
			if (flat) skyline();
			return;
		}
		const calm = still(), h = tall();
		let dt = min(60, now - last), slow = false;
		if (frame.slow && dt < 30 && !drag) {
			raf = requestAnimationFrame(frame);
			return;
		}
		last = now;
		if (art.width !== W * D || art.height !== h * D) {
			art.width = W * D;
			art.height = h * D;
			art.style.aspectRatio = W + "/" + h;
			target = null;
		}
		let busy = false;
		if (grow.run) {
			grow.u = min(1, grow.u + dt / (look.growS * 1000));
			busy = true;
			if (grow.u >= 1) {
				stop();
				range();
				counted = "";
				tell();
			}
		}
		if (leave && now - leave.t0 > 1500) {
			leave.done = 1;
			gather();
		}
		const g = gliding(now);
		if (g < 1) busy = true;
		const to = goal();
		if (calm && !byHand()) {
			cam = { ...to, yaw: cam && state.level === 2 && !stay ? cam.yaw : to.yaw };
			fly = null;
		} else if (!cam) cam = { ...to };
		else if (fly) {
			const t = clamp((now - fly.t0) / fly.ms);
			cam = between(fly.from, { ...to, yaw: near1(to.yaw, fly.from.yaw) }, ease(t));
			if (t >= 1) fly = null;
			busy = true;
		} else if (!byHand() && !drag) {
			const k = 1 - exp(-dt / 260), off = abs(Math.log(cam.far / to.far)) + hypot(...add3(cam.at, to.at, -1)) / to.far;
			if (off > 0.002) {
				cam = { ...between(cam, to, k), yaw: cam.yaw, pitch: cam.pitch };
				busy = true;
			}
		}
		if (abs(spun) > 0.00002 && !drag && !byHand()) {
			cam = turned(spun * dt, 0, trunk());
			spun *= exp(-dt / 320);
			busy = true;
		}
		const live = under().length > 0 || grow.run || events.some((e) => e.born), idle = now - touched < 20000;
		if (!stay && !calm && look.turn && !drag && !fly && !(inside && !coarse) && !state.held && (live || idle)) {
			cam = turned(0.00005 * look.turn * dt, 0, trunk());
			slow = true;
		}
		if (!calm && live) slow = true;
		if (light1(now, dt)) busy = true;
		const L = view();
		draw(now, dt, g, calm);
		if (owed) busy = true;
		forget();
		if (skyline(dt)) busy = true;
		if (words(L, g, dt)) busy = true;
		if (landed) {
			landed = false;
			counted = "";
			tell();
		} else if (grow.run) tell();
		frame.slow = !busy;
		if ((busy || slow) && visible && !document.hidden) raf = requestAnimationFrame(frame);
	}
	const FONT = () => getComputedStyle(root).getPropertyValue("--font-ui") || "sans-serif", seenTags = new Map(), widths = new Map();
	let tags = [];
	const wideOf = (x, t) => {
		const k = x.font + t;
		if (!widths.has(k)) {
			if (widths.size > 900) widths.clear();
			widths.set(k, x.measureText(t).width);
		}
		return widths.get(k);
	};
	const sideOf = (b, X, Y, w) => {
		const n = [0, 0];
		for (const [x, y, r] of onArt)
			if (abs(y - Y) < r + 7)
				for (const k of [0, 1]) {
					const a = k ? X + 9 : X - 9 - w;
					if (x + r > a && x - r < a + w) n[k]++;
				}
		if (X + 9 + w > W - 3) n[1] += 99;
		if (X - 9 - w < 3) n[0] += 99;
		if (b.right == null || n[+!b.right] < n[+b.right] - 1) b.right = n[1] <= n[0];
		return b.right;
	};
	let onArt = [];
	const spotNow = (t, g) => [0, 1, 2].map((j) => lerp(t.a[j], t.b[j], g));
	const lit = () => (state.hover || state.spot ? null : state.only || state.held),
		tally = () => {
			const o = lit(), n = new Map();
			for (const t of things)
				if (t.v > 0.5 && !t.q.live && (o && o.k ? t.q.k === o.k && !t.q.ev.extra : t.q.k !== "push") && (!o || o.k || fits(o, t.q))) {
					n.set(t.q.p, (n.get(t.q.p) || 0) + 1);
					n.set(t.d, (n.get(t.d) || 0) + 1);
				}
			return n;
		};
	let tallyKey = null, tallyHas = null;
	const tallied = () => {
		const o = lit(), k = things.length + "/" + (o ? o.p + "/" + o.k + "/" + o.g + "/" + look.color : "");
		if (!tallyHas || tallyOf !== things || tallyKey !== k || moved) {
			const ends = new Map();
			for (const t of things) if (t.q.k !== "push" && t.v > 0.5) ends.set(t.d, t);
			tallyHas = { all: tally(), ends };
			tallyKey = k;
			tallyOf = things;
		}
		return tallyHas;
	};
	function words(L, g, dt) {
		const c = $(".words"), h = tall();
		if (c.width !== W * D || c.height !== h * D) {
			c.width = W * D;
			c.height = h * D;
		}
		const x = c.getContext("2d");
		x.setTransform(D, 0, 0, D, 0, 0);
		x.clearRect(0, 0, W, h);
		tags = [];
		if (!look.labels) {
			seenTags.clear();
			return false;
		}
		{
			const b = $("[data-zoom]").parentElement, y = b.offsetTop, h = b.offsetHeight;
			tags.push({ x: W - 34, y: y + h / 2, w: 34, h: h / 2 + 8, text: "", id: "zoom" });
		}
		const want = [], set = setOf(), big = max(...S.limbs.map((l) => l.n)), pick = picking(), o = lit(), { all, ends } = tallied();
		if (state.level === 2) {
			for (const r of [...S.roots].sort((a, b) => b.n - a.n).slice(0, 6)) {
				const n = all.get(r.p) || 0, on = o && n > 0;
				if (!o || on)
					want.push({
						id: "r" + r.p, text: nameOf(r.p), n, ink: look.color ? null : inkOf(r.p), p: r.end, root: r, down: 1, on,
						rank: 1000 + r.n,
					});
			}
			for (const l of S.limbs) {
				if (l.d.out) continue;
				const end = ends.get(l.d);
				const n = all.get(l.d) || 0, on = l.d.day === state.spot || (o && n > 0);
				if (end && (!o || on))
					want.push({
						id: "d" + l.d.day, text: l.d.day === today ? "Today" : short(l.d.day), n, p: spotNow(end, g), r: end.px, on,
						rank: l.d.day === state.spot ? 1e5 : o ? 100 * n : l.d.last ? 900 : l.n === big ? 800 : l.n,
					});
			}
		} else if (state.level === 1)
			for (const d of set) {
				const end = ends.get(d);
				if (end)
					want.push({
						id: "d" + d.day,
						text:
							d.day === today ? "Today" : said(d.day, { weekday: "short", day: "numeric" }).replace(/^(\d+) (\w+)$/, "$2 $1"),
						n: all.get(d) || 0, p: spotNow(end, g), r: end.px, on: o || d.day === state.spot,
						rank: d.i + (d.day === state.spot ? 1e5 : 0),
					});
			}
		else {
			onArt = things.filter((t) => set.includes(t.d)).map((t) => {
					const p = L.px(spotNow(t, g));
					return [p[0], p[1], t.px || 3];
				});
			const l = S.limbs.find((l) => set.includes(l.d));
			if (l && grow.u >= 1)
				for (const b of l.bursts)
					if (b.l.length > 2)
						want.push({
							id: "b" + l.d.day + b.s, text: `${b.l.length} from ${clock(b.from)}`, burst: b, p: l.on(b.s).P, r: 5,
							rank: 5000 + b.l.length,
						});
			for (const t of things)
				if (set.includes(t.d) && t.v > 0.5 && (t.q.live || (t.q.k !== "push" && t.q.m >= 60)))
					want.push({
						id: "t" + t.q.id,
						text: t.q.live ? { 1: "Working", 2: "Waiting on you", 3: "On checks", 4: "Quiet" }[stateOf(t.q)] : took(t.q.m),
						ink: t.q.live && t.q.you ? "#ffb04a" : tipInk(t.q), p: spotNow(t, g), r: t.px,
						rank: t.q.live ? 1e4 + (t.q.you ? 9 : 0) : t.q.m,
					});
		}
		x.font = `500 ${state.level === 2 ? 10 : 10.5}px ${FONT()}`;
		x.textBaseline = "middle";
		x.lineJoin = "round";
		let busy = false;
		const k = still() ? 1 : 1 - exp(-dt / 140);
		for (const t of want.sort((a, b) => b.rank - a.rank)) {
			const fit = (p) => {
				const [X, Y, z] = L.px(p), n = t.n == null ? "" : " " + t.n, w0 = wideOf(x, t.text),
					w = w0 + (n ? wideOf(x, n) : 0) + (t.ink ? 9 : 0), right = t.burst ? sideOf(t.burst, X, Y, w) : X >= W / 2,
					back = (z - L.mid) / S.wide;
				let a = t.down
						? X - w * (0.5 + 0.42 * clamp((W / 2 - X) / 26, -1, 1))
						: right ? X + 4 + (t.r || 2) : X - 4 - (t.r || 2) - w,
					b = t.down ? Y + 9 : Y - 3;
				a = max(3, min(W - 3 - w, a));
				const over = b < 7 || b > h - 6 || X < -8 || X > W + 8;
				const hit = tags.some((o) => a < o.x + o.w + 5 && o.x < a + w + 5 && abs(o.y - b) < (o.h || 12)),
					aim = over || hit || (back > 0.3 && state.level === 2 && !(t.on && !t.down)) ? 0 : 1;
				return { n, w0, w, a, b, aim };
			};
			let f = fit(t.p);
			if (t.root) {
				const r = t.root, all = (r.ends = r.ends || r.ways.map((way) => way(1)));
				if (r.at != null) f = fit(all[r.at]);
				if (r.at == null || !f.aim) {
					const i = all.map((p, i) => [-abs(L.px(p)[0] - W / 2), i]).sort((a, b) => a[0] - b[0]).map((o) => o[1])
						.find((i) => fit(all[i]).aim);
					if (i != null) {
						if (r.at != null && !still()) seenTags.set(t.id, 0);
						r.at = i;
						f = fit(all[i]);
					}
				}
			}
			let { n, w0, w, a, b, aim } = f;
			const s = seenTags.get(t.id) ?? (still() || !dt ? aim : 0), v = abs(aim - s) < 0.02 ? aim : s + (aim - s) * k;
			seenTags.set(t.id, v);
			if (v !== aim) busy = true;
			if (aim) tags.push({ x: a, y: b, w, text: t.text + n, id: t.id });
			if (v < 0.03) continue;
			x.globalAlpha = v * (pick && !t.on && state.level ? 0.45 : 1);
			x.strokeStyle = "rgba(4,4,10,0.85)";
			x.lineWidth = 3.5;
			if (t.ink) {
				x.fillStyle = t.ink;
				x.beginPath();
				x.arc(a + 3, b, 2.6, 0, TAU);
				x.fill();
				a += 9;
			}
			x.strokeText(t.text + n, a, b);
			x.fillStyle = "#c9cde8";
			x.fillText(t.text, a, b);
			if (n) {
				x.fillStyle = "#ffffff";
				x.fillText(n, a + w0, b);
			}
		}
		tags = tags.filter((t) => t.text);
		x.globalAlpha = 1;
		return busy;
	}
	const HI = 46,
		columns = () => {
			const e = events.find((e) => !e.extra);
			return e ? min(reachOf(), max(min(30, reachOf()), num(today) - num(e.day) + 1)) : min(30, reachOf());
		};
	let rowKey = "";
	function skyline() {
		const c = $(".days"), x = c.getContext("2d"), list = events.filter((e) => !e.extra), now = stamp(), end = num(today),
			many = columns(), from = end - many + 1, set = new Set(setOf().map((d) => d.i)),
			at = state.spot || (state.hover && !state.hover.live && state.hover.ev.day), o = state.only || state.held, by = new Map(),
			full = new Map();
		for (const e of list) {
			if (e.k === "push" && !(o && o.k === "push")) continue;
			const i = num(e.day);
			full.set(i, (full.get(i) || 0) + (e.k === "push" ? 0 : 1));
			if (grown(e, now) < 0.5 || (o && !fits(o, subject(e)))) continue;
			if (!by.has(i)) by.set(i, new Map());
			const id = groupOf(subject(e));
			by.get(i).set(id, (by.get(i).get(id) || 0) + 1);
		}
		const most = max(8, ...full.values()), u = usual(),
			key = JSON.stringify([
				W, known, trouble, [...by].map(([i, m]) => [i, ...m]), most, u, at, from, state.level, state.date, state.free, state.wide, o,
				look.color, INKS.join(),
			]);
		if (key === rowKey) return false;
		rowKey = key;
		c.width = W * D;
		c.height = HI * D;
		x.setTransform(D, 0, 0, D, 0, 0);
		const w = W / many, b = max(1, w - (w > 6 ? 2 : w > 3 ? 1 : 0.4)), low = HI - 3, k = (low - 13) / most,
			rank = byType() ? KINDS : grouped() ? groupsIn(done(events)).map(([g]) => g) : perProject(done(events)).map(([p]) => p),
			said = [];
		for (let i = from; i <= end; i++) {
			const X = (i - from) * w + (w - b) / 2, m = by.get(i), day = str(i),
				on = at ? day === at : state.level === 2 || state.free || set.has(i);
			let y = low, n = 0;
			x.globalAlpha = on ? 1 : 0.4;
			x.fillStyle = "#3a3f5c";
			x.fillRect(X, low + 1, b, 1);
			if (!m) {
				if (i === end) said.push([X + b / 2, low, 0, day]);
				continue;
			}
			for (const p of rank) {
				const v = m.get(p);
				if (!v) continue;
				x.fillStyle = groupInk(p);
				const h = v * k;
				x.fillRect(X, y - h, b, max(0.75, h - (h > 3 ? 0.75 : 0)));
				y -= h;
				n += v;
			}
			said.push([X + b / 2, y, n, day]);
		}
		x.globalAlpha = 1;
		if (u && !o) {
			const y = round(low - u * k) + 0.5;
			x.strokeStyle = "rgba(201,205,232,0.6)";
			x.lineWidth = 1;
			x.setLineDash([2, 3]);
			x.beginPath();
			x.moveTo(0, y);
			x.lineTo(W, y);
			x.stroke();
			x.setLineDash([]);
		}
		const top = said.reduce((a, t) => (t[2] > (a ? a[2] : 0) ? t : a), null),
			names = at
				? said.filter((t) => t[3] === at)
				: state.level === 0 && !state.free
					? said.filter((t) => t[3] === state.date)
					: [top, said.find((t) => t[3] === today)].filter(Boolean);
		x.font = `500 10px ${FONT()}`;
		x.textAlign = "center";
		x.textBaseline = "alphabetic";
		for (const [X, y0, n] of new Set(names)) {
			const t = String(n), h = x.measureText(t).width / 2 + 1, a = max(h, min(W - h, X)),
				y = min(y0, ...said.filter((s) => abs(s[0] - a) < h + b / 2).map((s) => s[1]));
			x.strokeStyle = "#05050c";
			x.lineWidth = 3;
			x.strokeText(t, a, y - 3);
			x.fillStyle = "#ffffff";
			x.fillText(t, a, y - 3);
		}
		const day = at || (state.level === 0 && !state.free ? state.date : ""), all = day ? list.filter((e) => e.day === day) : shown(),
			n = o
				? all.filter((e) => fits(o, subject(e)) && (o.k || e.k !== "push")).length
				: day ? (said.find((t) => t[3] === day) || [0, 0, 0])[2] : done(all).length,
			vs = day && !o ? against(n) : "";
		$(".tally").innerHTML = !known
			? `<b>–</b> ${esc(trouble || "Reading the record")}`
			: o
				? `<b>${o.k ? n + " " + SIGN[o.k][0].replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()) : n + " finished"}</b>${o.p ? " in " + esc(nameOf(o.p)) : o.g != null ? ", " + esc(groupName(o.g)) : ""}, ${day ? (day === today ? "today" : short(day)) : o.k === "push" ? "not counted as finishes" : part(n, done(all).length) + " of all"}`
				: day
					? `<b>${n} finished</b> ${day === today ? "today so far" : short(day)}${n && vs ? ", " + vs : ""}`
					: `<b>${n} finished</b> ${covers() < 2 ? heading() : young() ? "since " + short(str(starts)) + ", the record's first day" : heading().replace(/^Last/, "in the last") + (u ? `, ${u} on a usual day` : "")}`;
		c.setAttribute("aria-label", `Finishes on each of the last ${many} days. ${$(".tally").textContent}`);
		return false;
	}
	const dayAt = (e) => {
		const c = $(".days"), b = c.getBoundingClientRect(), many = columns(),
			i = num(today) - many + 1 + floor(clamp((e.clientX - b.left) / b.width, 0, 0.9999) * many),
			d = days.find((d) => d.i === i && !d.out && (d.tips.length || d.last));
		return d && d.day;
	};
	$(".days").onpointermove = (e) => {
		if (e.pointerType === "mouse" && !rushing()) point(dayAt(e) ? { day: dayAt(e) } : null);
	};
	$(".days").onpointerleave = (e) => {
		if (e.pointerType === "mouse") point(null);
	};
	$(".days").onclick = (e) => {
		const d = dayAt(e);
		if (d && !rushing()) {
			point(null);
			show(0, d);
		}
	};
	const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`, done = (list) => list.filter((e) => e.k !== "push"),
		took = (m) => m < 1 ? "under 1 min" : m < 60 ? m + " min" : `${floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`,
		hours = (list) => {
			const m = time(list);
			return m < 90 ? took(m) : round(m / 60) + " h";
		};
	const sum = (list) => `${done(list).length} finished, ${list.length - done(list).length} pushed`;
	const shown = (level) => {
		const now = stamp();
		return eventsOf(level).filter((e) => !e.extra && grown(e, now) > 0.35);
	};
	const countsBy = (list, by, order = (a, b) => b[1] - a[1]) => {
		const n = new Map();
		for (const e of list) {
			const k = by(e);
			n.set(k, (n.get(k) || 0) + 1);
		}
		return [...n].sort(order);
	};
	const cut = (box, over) => {
		for (let more = 0; over() && box.children.length > 1; ) {
			if (more) box.lastChild.remove();
			box.lastChild.remove();
			more++;
			box.insertAdjacentHTML("beforeend", `<span>+${more} more</span>`);
		}
	};
	const perProject = (list) => countsBy(list, (e) => e.p), busiest = (list) => countsBy(done(list), (e) => e.day)[0];
	const groupsIn = (list) =>
		countsBy(list, (e) => groupOf(subject(e)), (a, b) => (look.color === 2 ? b[1] - a[1] : (a[0] === "" ? 99 : +a[0]) - (b[0] === "" ? 99 : +b[0])));
	const usual = () => {
		const l = days.filter((d) => !d.out && d.day !== today).map((d) => done(d.tips).length).filter(Boolean).sort((a, b) => a - b);
		return l.length ? l[floor(l.length / 2)] : 0;
	};
	const against = (n) => {
		const u = usual();
		if (!u) return "";
		const r = n / u;
		return r >= 1.75
			? `${round(r * 2) / 2}`.replace(/^2$/, "twice") + (r >= 2.25 || r < 1.75 ? " times" : "") + " a usual day"
			: r > 1.2 ? "above a usual day" : r >= 0.8 ? "a usual day" : "below a usual day";
	};
	const inBursts = (list) => {
		const n = burstsOf(done(list)).filter((b) => b.l.length > 2).length;
		return n ? `, with ${plural(n, "burst", "bursts")} of work` : "";
	};
	const young = () => starts != null && starts > num(today) - state.span + 1;
	const eventsOn = (day) => events.filter((e) => e.day === day);
	const heading = () => {
		const level = covers(), set = setOf(level);
		return level === 0
			? (state.date === today ? "Today, " : "") + long(state.date)
			: level === 1 && set.length
				? `${short(set[0].day)} to ${short(set.at(-1).day)}`
				: `Last ${plural(state.span, "day", "days")}`;
	};
	let counted = "";
	function counts() {
		const list = shown(), have = perProject(done(list)), sets2 = grouped() ? groupsIn(done(list)) : null,
			key = JSON.stringify([
				known, list.length, have, have.map(([p]) => nameOf(p)), state.level, state.date, state.span, state.free, state.wide, today,
				grow.run > 0, grow.u < 1, look.color, INKS.join(),
			]);
		if (key === counted) return;
		counted = key;
		for (const k of KINDS) {
			const b = $(`.key[data-k="${k}"]`);
			b.querySelector("b").textContent = known ? list.filter((e) => e.k === k).length : "–";
			b.querySelector("span").textContent = SIGN[k][0];
		}
		const box = $(".chips");
		box.innerHTML = sets2
			? sets2.map(([g, n]) => `<button type="button" class="chip" data-g="${esc(g)}">${dot(groupInk(g))}${esc(groupName(g))} <b>${n}</b></button>`).join("")
			: have.map(([p, n]) => `<button type="button" class="chip" data-p="${esc(p)}">${tint(p)} <b>${n}</b></button>`).join("");
		cut(box, () => box.scrollHeight > box.clientHeight + 2);
		pressed();
		host.summary(
			known
				? [
						{ text: `${done(eventsOn(today)).length} finished today`, strong: true },
						{ text: `${under().filter((b) => b.work).length} working` },
					]
				: null,
		);
		const at = num(state.date), some = days.filter((d) => !d.out && (d.tips.length || d.last));
		for (const b of $$("[data-lv]"))
			b.setAttribute("aria-pressed", +b.dataset.lv === state.level && !state.free && (state.level > 0 || state.date === today));
		$(".back").disabled = state.level === 2 || !some.some((d) => d.i < (state.level ? at - 6 : at));
		$(".next").disabled = state.level === 2 || !some.some((d) => d.i > at);
		art.setAttribute(
			"aria-label",
			`${heading()} as a glowing plant: ${sum(list)}. ${have.slice(0, 3).map(([p, n]) => `${nameOf(p)} ${n}`).join(", ")}. Each root is a project, each branch a day, the oldest lowest. Arrow keys move ${state.level ? "from day to day, Enter zooms in" : "from finish to finish"}. Plus and minus zoom, Option with an arrow moves the tree, Shift with an arrow turns it.`,
		);
	}
	const TITLES = new Map(), asked = new Map(), titleOf = (e) => TITLES.get(e.id) || "";
	function titled(day) {
		const n = eventsOn(day).length;
		if (!n || asked.get(day) === n) return;
		asked.set(day, n);
		const i = num(day);
		record.titles(startOf(i), startOf(i + 1), more().length > 0).then(
			(rows) => {
				for (const r of rows) TITLES.set(r.i, r.t);
				if (!gone) refresh();
			},
			() => asked.delete(day),
		);
	}
	function tell() {
		counts();
		say();
		pop();
		$(".scrub").value = grow.u;
	}
	function say() {
		const list = shown(), level = covers(), e = list.at(-1);
		let top, low;
		if (!level) titled(state.date);
		if (grow.u < 1) {
			top = e ? titleOf(e) || eventName(e) : "The first finish comes next";
			low = e ? `${long(e.day)}, ${clock(e.at)}, ${nameOf(e.p)}\n${sum(list)}` : "";
		} else if (!known) {
			top = trouble || "Reading the record";
			low = "";
		} else if (!list.length && !level && state.date !== today) {
			const n = (sub) => more().filter((e) => e.day === state.date && e.sub === sub).length;
			top = "Nothing finished that day";
			low = [n("choice") && plural(n("choice"), "choice on a card", "choices on cards"), n("drop") && `${n("drop")} dropped or replaced`].filter(Boolean).join(", ");
		} else if (!list.length) {
			top = "Nothing finished yet";
			low = nowSay();
		} else if (level) {
			const n = new Set(done(list).map((e) => e.day)).size, b = busiest(list);
			top = `${done(list).length} finished in ${plural(n, "day", "days")}`;
			low = `${b ? `Busiest ${long(b[0])} with ${b[1]}` : "Only pushes so far"}\nA usual day has ${usual()}, today ${done(events.filter((e) => e.day === today)).length} so far\n${nowSay()}`;
		} else {
			top = sum(list);
			low = `${clock(list[0].at)} to ${clock(e.at)}, ${hours(list)} of crew work\n${state.date === today ? nowSay() : (against(done(list).length)[0] || "").toUpperCase() + against(done(list).length).slice(1) + inBursts(list)}`;
		}
		if ($(".say b").textContent !== top) $(".say b").textContent = top;
		if ($(".say span").textContent !== low) $(".say span").textContent = low;
	}
	const time = (list) => list.reduce((a, e) => a + (e.m || 0), 0),
		part = (a, b) => {
			const v = (100 * a) / max(1, b);
			return v > 0 && v < 1 ? "&lt;1%" : round(v) + "%";
		};
	const eventName = (e) => EVENTS.find((f) => f.id === kindOf(e)).what,
		flowerName = (k) =>
			[...new Set((k === "task" ? ["task", "answer"] : [k]).map((id) => FORMS[picked[id]].name))]
				.map((n, i) => (i ? n.toLowerCase() : n))
				.join(" or ");
	const ofKind = (list) =>
		[["pr", "PRs merged"], ["local", "merged locally"], ["task", "no merge"]].map(([k, w]) => [list.filter((e) => e.k === k).length, w])
			.filter(([n]) => n)
			.map(([n, w]) => n + " " + (n === 1 ? w.replace("PRs", "PR") : w))
			.join(", ");
	const dot = (ink) => `<i style="background:${ink}"></i>`,
		tint = (p, n = "") => `${look.color ? "" : dot(inkOf(p))}${esc(nameOf(p))}${n ? " " + n : ""}`,
		shares = (l) => `<p>${perProject(l).map(([p, v]) => `<span>${tint(p, v)}</span>`).join("")}</p>`;
	let told = "";
	const rushing = () => grow.run && look.growS <= 60;
	function pop() {
		const box = $(".pop"), q = state.hover, day = state.spot, o = state.only || state.held, row = (s) => (s ? `<span>${s}</span>` : ""),
			name = (t, n) => `<b class="n${n}">${esc(t)}</b>`, head = (a, b) => `<div><b>${a}</b><span>${b}</span></div>`;
		let html = "", mark = null;
		const bare = !$(".say").offsetHeight;
		if (!known || rushing() || !(q || day || (bare ? state.only : o)) || (q && q.live && !buds.includes(q))) {
			box.hidden = true;
			return;
		}
		if (q && q.live)
			html =
				name(q.title, 2) + row(`${tint(q.p)} ${esc(q.key)}, ${stand(q)}`) +
				row(told || (q.since ? "Started " + (dayOf(q.since) === today ? "" : short(dayOf(q.since)) + ", ") + clock(q.since) : ""));
		else if (q) {
			const e = q.ev, title = titleOf(e),
				full = attending() ? esc([e.mo ? modelName(e.mo) : "", ...inWords({ ...e, y: e.sub === "choice" ? 0 : e.y })].filter(Boolean).join(", ")) : "";
			titled(e.day);
			mark = [evOf(q), tipInk(q), slotOf(q.p)];
			const where =
				e.sub === "choice"
					? took(e.y || 0) + " after the card asked"
					: e.sub === "drop"
						? ""
					: e.k === "push"
					? `to ${esc(e.host || "its host")}${e.n ? " as " + esc(e.n) : ""}`
					: e.m != null ? took(e.m) + " of work" : "";
			html =
				name(title || e.key, e.mile || told || full ? 1 : 2) +
				`<u><canvas></canvas>${eventName(e)}, ${tint(e.p)}${title ? " " + esc(e.key) : ""}</u>` +
				row(`${long(e.day)}, ${clock(e.at)}${where ? ", " + where : ""}${look.color > 1 && look.color !== 3 && !full ? ", " + esc(fact(e)) : ""}`) +
				(full ? `<span class="full">${full}</span>` : "") +
				row(told || (e.mile ? "Milestone: " + esc(e.mile) : ""));
		} else if (day) {
			const list = events.filter((e) => e.day === day && !e.extra), n = done(list).length,
				name = (day === today ? "Today, " : "") + long(day), vs = day === today ? nowSay() : against(n);
			html = list.length
				? head(name, sum(list)) + row(ofKind(list)) +
					row(
						`${day === today && under().length ? vs : hours(list) + " of crew work" + (vs && day !== today ? ", " + vs : "")}`,
					) +
					shares(done(list))
				: head(name, "") + row(day === today ? nowSay() : "Nothing finished");
		} else if (o.g != null) {
			const l = done(shown()).filter((e) => fits(o, subject(e)));
			html = `<div><b>${dot(groupInk(o.g))}${esc(groupName(o.g))}</b><span>${sum(l).split(",")[0]}</span></div>` + row(`${part(l.length, done(shown()).length)} of finishes, ${hours(l)} of crew work`) + row(ofKind(l)) + shares(l);
		} else if (o.k) {
			const l = shown().filter((e) => e.k === o.k);
			html = name(`${flowerName(o.k)}: ${SIGN[o.k][1]}`, 1) + row(SIGN[o.k][2]) + shares(l);
		} else {
			const all = shown(), l = all.filter((e) => e.p === o.p), b = busiest(l), n = done(l).length;
			html =
				`<div><b>${tint(o.p)}</b><span>${sum(l)}</span></div>` +
				row(`${part(n, done(all).length)} of finishes, ${hours(l)} or ${part(time(l), time(all))} of crew work`) +
				row(ofKind(l)) +
				row(b && covers() ? `Busiest ${long(b[0])} with ${b[1]}` : "");
		}
		box.innerHTML = html;
		box.hidden = false;
		if (mark) emblem(box.querySelector("canvas"), 20, ...mark);
		const top = tuned() ? $(".dials").offsetTop : bare ? $(".tally").offsetTop + $(".tally").offsetHeight + 4 : $(".say").offsetTop;
		box.style.top = max(foot($(".sky")), min(top, root.clientHeight - box.offsetHeight)) + "px";
		const p = box.querySelector("p");
		if (p) cut(p, () => p.scrollWidth > p.clientWidth + 1);
	}
	const foot = (e) => e.offsetTop + e.offsetHeight;
	const refresh = () => {
		counted = "";
		tell();
		// a window out of sight draws no frames, and the row and its words still have to be right
		if (S) skyline();
		wake();
	};
	let landedOnce = 0;
	function show(level, date = state.date) {
		if (cam && landedOnce && (byHand() || level !== state.level || date !== state.date)) remember("view");
		landedOnce = 1;
		leaveFlower();
		state.level = level;
		state.date = date;
		state.hover = state.spot = state.only = null;
		state.free = state.moved = state.wide = false;
		grip = null;
		loose();
		told = "";
		target = null;
		spun = 0;
		if (cam && !still()) fly = { from: cam, t0: stamp(), ms: 1300 };
		range(); // an unfinished replay goes on with the days that are shown now
		refresh();
	}
	function range() {
		const list = eventsOf();
		grow.a = list.length ? list[0].i : 0;
		grow.b = list.length ? list.at(-1).i + 1 : 0;
	}
	function stop() {
		grow.run = 0;
		$(".play").textContent = grow.u < 1 ? "Go on" : "Watch it grow";
	}
	function play() {
		if (grow.run) {
			stop();
			return refresh();
		}
		if (grow.u >= 1) {
			grow.u = 0;
			range();
		}
		if (still()) {
			grow.u = 1;
			return refresh();
		}
		state.hover = state.spot = state.held = null;
		grow.run = 1;
		$(".play").textContent = "Pause";
		refresh();
	}
	function step(by) {
		const at = num(state.date), some = days.filter((d) => !d.out && (d.tips.length || d.last)),
			next = state.level
				? some.filter((d) => (by < 0 ? d.i <= at - 7 : d.i > at)).at(by < 0 ? -1 : min(6, some.filter((d) => d.i > at).length - 1))
				: some.filter((d) => (by < 0 ? d.i < at : d.i > at)).at(by < 0 ? -1 : 0);
		if (next) show(state.level, next.day);
	}
	const byHand = () => state.free || state.moved, loose = () => art.classList.toggle("loose", byHand());
	// Taking hold of the part under the pointer changes no pixel, so a gesture always starts from the picture as it stands.
	let grip = null, handAt = [0, 0];
	const place = (L, z, px, py) =>
		add3(add3(add3(L.eye, L.z, -z), L.x, ((px - W / 2) * z) / (L.f * L.h * 0.5)), L.y, ((L.h / 2 - py) * z) / (L.f * L.h * 0.5));
	function partAt(L, px, py, reach = 40) {
		let best = null, least = 1e9;
		const see = (p, r) => {
			const [x, y, z] = L.px(p);
			if (z < L.n * 2) return;
			const off = max(0, hypot(x - px, y - py) - r), cost = off + (z - L.mid) * 0.06;
			if (off < reach && cost < least) {
				least = cost;
				best = p;
			}
		};
		for (const t of things) if (t.v > 0.5) see(t.end, min(60, t.px || 0));
		for (const set of Object.values(sets)) {
			const by = max(1, ceil((set.list.length * set.K) / 9000));
			set.list.forEach((t, i) => {
				for (let j = i % by; j < t.pts.length; j += by) see(t.pts[j], 2);
			});
		}
		return best;
	}
	function take(px = W / 2, py = tall() / 2) {
		if (!cam) return;
		const L = view(), g = grip && L.px(grip),
			same = g && g[2] > 2 * L.n && min(hypot(px - g[0], py - g[1]) - 4, hypot(px - handAt[0], py - handAt[1])) < 12,
			part = same ? grip : partAt(L, px, py), z = part ? L.px(part)[2] : max(34, L.mid);
		cam = { ...cam, core: cam.core || cam.at, at: add3(L.eye, L.z, -z), far: z };
		grip = part || place(L, z, px, py);
		handAt = [px, py];
		fly = null;
	}
	// drawn out past the frame that Today or Week has by itself, or past that of the whole tree. A hand that only trembles is not
	const beyond = () => {
		const pts = partsOf(setOf());
		return view().mid > 1.03 * min(whole || wholeFrame().far, pts.length ? roundTrunk(pts).far : Infinity);
	};
	// A limit only stops a zoom, it never pushes the tree.
	function zoomBy(f, px = W / 2, py = tall() / 2) {
		if (!cam) return;
		const L = view(), most = (whole || wholeFrame().far) * 1.25,
			far = f < 1 ? max(cam.far * f, min(cam.far, 34)) : min(cam.far * f, cam.far + max(0, most - L.mid)), k = 1 - far / cam.far, dx = (px - W / 2) / L.unit, dy = (tall() / 2 - py) / L.unit;
		cam = { ...cam, at: add3(add3(cam.at, L.x, dx * k), L.y, dy * k), far, core: cam.core || cam.at };
		fly = null;
		if (!state.free) {
			state.free = true;
			loose();
			counted = "";
			counts();
		}
		if (f > 1 && covers() < 2 && beyond()) {
			state.wide = true;
			range();
			refresh();
		}
		touched = stamp();
		wake();
	}
	const away = (c) => {
		const L = lens(c, W, tall()), h = tall(), m = 30;
		let d = 1e9;
		const see = (p) => {
			const [x, y, z] = L.px(p);
			if (z > 2 * L.n) d = min(d, hypot(max(0, m - x, x - W + m), max(0, m - y, y - h + m)));
			return d === 0;
		};
		for (const t of things) if (t.v > 0.5 && see(t.end)) return 0;
		for (const l of S.limbs) if (see(l.on(l.len * 0.5).P)) return 0;
		for (let k = 0; k < 9; k++) if (see(S.C((S.top * k) / 8))) return 0;
		return d;
	};
	function moveBy(dx, dy) {
		if (!cam) return;
		const L = view(), way = add3([0, (S.low + S.high) / 2, 0], L.eye, -1), room = max(40, L.mid) / L.f / 2,
			slip = (v, by, most) => (by > 0 ? min(v + by, max(v, most)) : max(v + by, min(v, -most))) - v;
		const sx = slip(dot3(way, L.x), dx / L.unit, S.wide + (room * W) / L.h),
			sy = slip(dot3(way, L.y), -dy / L.unit, ((S.high - S.low) / 2) * Math.cos(cam.pitch) + S.wide * abs(sin(cam.pitch)) + room);
		let out = away(cam);
		cam = { ...cam, core: cam.core || cam.at };
		for (const [on, by] of [[L.x, -sx], [L.y, -sy]])
			if (by)
				for (const part of [1, 0.5, 0.25, 0.1]) {
					const next = { ...cam, at: add3(cam.at, on, by * part) }, d = away(next);
					if (d <= out) {
						cam = next;
						out = d;
						break;
					}
				}
		fly = null;
		if (!state.moved) {
			state.moved = true;
			loose();
		}
		touched = stamp();
		wake();
	}
	const trunk = () => [0, cam.at[1], 0];
	function pivot() {
		const L = view();
		for (let i = 0; i <= 24; i++) {
			const [x, y, z] = L.px([0, (S.top * i) / 24, 0]);
			if (z > 0 && x > 0 && x < W && y > 0 && y < tall()) return trunk();
		}
		return grip || cam.at;
	}
	function turned(a, b, P) {
		const L = view(), d = add3(P, L.eye, -1), yaw = cam.yaw + a, pitch = max(-0.35, min(1.35, cam.pitch + b)),
			N = lens({ ...cam, yaw, pitch }, W, tall()),
			eye = add3(add3(add3(P, N.x, -dot3(d, L.x)), N.y, -dot3(d, L.y)), N.z, -dot3(d, L.z));
		return { ...cam, yaw, pitch, at: add3(eye, N.z, -cam.far) };
	}
	function turnBy(a, b, P = pivot()) {
		if (!cam) return;
		cam = turned(a, b, P);
		fly = null;
		touched = stamp();
		wake();
	}
	const views = [];
	let markAt = -1e9, noted = "";
	function remember(of, again = 0) {
		const now = stamp(), same = again && of === noted && now - markAt < again;
		markAt = now;
		noted = of;
		if (!cam || same) return;
		const was = fly && target ? { ...target } : cam;
		views.push({ cam: was, level: state.level, date: state.date, free: state.free, moved: state.moved, wide: state.wide });
		if (views.length > 40) views.shift();
		$(".undo").disabled = false;
	}
	function undo() {
		const v = views.pop();
		$(".undo").disabled = !views.length;
		noted = "";
		if (!v) return;
		leaveFlower();
		Object.assign(state, { level: v.level, date: v.date, free: v.free, moved: v.moved, wide: v.wide, hover: null, spot: null, only: null });
		loose();
		told = "";
		spun = 0;
		drag = grip = null;
		target = v.cam;
		if (still()) {
			cam = v.cam;
			fly = null;
		} else fly = { from: cam, t0: stamp(), ms: 420 };
		range(); // an unfinished replay goes on with the days that are shown now
		refresh();
	}
	const record = recordOf(host.read), KIND_OF = { merged: "pr", landed: "local", push: "push" }, stops = new Set(), timers = new Set();
	let loaded = Infinity, starts = null, stopLive = null, liveFrom = 0, first = true, seen = "";
	const later = (ms, f) => {
		const t = setTimeout(() => {
			timers.delete(t);
			if (!gone) f();
		}, ms);
		timers.add(t);
		return t;
	};
	const eventOf = (r) => ({
		id: r.i, day: dayOf(r.a), key: r.k, p: r.p, k: KIND_OF[r.r] || "task", at: r.a, m: r.m, mo: r.mo, s: r.s, y: r.y,
		...(r.r === "answered" ? { sub: "answer" } : {}), ...(r.x ? { host: placeOf(r.x), n: (/^PR (\D?\d+)/.exec(r.x) || [])[1] } : {}),
	});
	const NUMBERS = new Map(), numberKey = (e) => e.id + (e.k === "push" ? "push" : "done") + e.at,
		attending = () => needs() || !!(garden && garden.open);
	let numbersFrom = null, numbersTo = null, askAgain = false, numbersAt = 0, stopNumbers = null, seenNumbers = "", asking = null;
	const dress = (e) => {
		const n = NUMBERS.get(numberKey(e));
		if (!n) return e;
		const { tu, fa, rw, ca, re, pr, s } = n;
		return Object.assign(e, { tu, fa, rw, ca, re, pr }, e.k === "push" ? { s } : {});
	};
	function takeNumbers(rows, from = Infinity) {
		const kept = new Set(rows.map((r) => r.i + r.r + r.a));
		for (const [k, e] of MORE) if (e.at >= from && !kept.has(k)) MORE.delete(k);
		for (const r of rows)
			if (EXTRA.has(r.r)) {
				const { i: id, k: key, p, a: at, mo, s, y, tu, fa, rw, ca, re, pr } = r;
				const was = MORE.get(id + r.r + at), born = !was && seenNumbers && isNew(at) ? stamp() : 0;
				MORE.set(id + r.r + at, Object.assign(was || { born }, { id, day: dayOf(at), key, p, k: "push", sub: r.r, extra: true, at, m: null, mo, s, y, tu, fa, rw, ca, re, pr }));
			} else NUMBERS.set(r.i + r.r + r.a, r);
		REC.forEach(dress);
	}
	const plan = () =>
		[...REC, ...more()].filter((e) => !simpleOf(e)).map((e) => flowerOf(e, leafOf(e), true) + MARKS.map((k) => countOf(k, e)) + e.at)
			.join() + more().map((e) => e.key + e.at);
	function takeRecent(rows, at) {
		if (gone || at !== numbersAt) return;
		const now = JSON.stringify([at, rows]);
		if (now === seenNumbers) return;
		const was = known && plan();
		takeNumbers(rows, at);
		seenNumbers = now;
		redo(was);
		if (garden) garden.read();
	}
	function redo(was) {
		if (!known) return;
		if (plan() !== was) {
			regather();
			if (grow.u >= 1) range();
		}
		refresh();
	}
	function listenNumbers() {
		const at = startOf(num(today) - 1);
		if (stopNumbers && at === numbersAt) return Promise.resolve();
		if (stopNumbers) stopNumbers();
		numbersAt = at;
		return new Promise((resolve) => {
			later(5000, resolve);
			stopNumbers = record.liveNumbers(
				at,
				(rows) => {
					takeRecent(rows, at);
					resolve();
				},
				() => {
					if (gone || at !== numbersAt) return resolve();
					if (stopNumbers) stopNumbers();
					stopNumbers = null;
					record.numbers(at, Date.now() + 3600000).then((rows) => takeRecent(rows, at)).catch(() => {}).then(resolve);
					later(300000, attend);
				},
			);
		});
	}
	function rest() {
		if (stopNumbers) stopNumbers();
		stopNumbers = null;
		numbersAt = 0;
		seenNumbers = "";
	}
	async function readSides() {
		let rows;
		try {
			rows = await record.models();
		} catch {
			later(30000, attend);
			return;
		}
		if (gone) return;
		const was = known && plan(), met = [...SIDED.keys()], told = rows.map((r) => r.m);
		SIDED.clear();
		for (const m of new Set([...told, ...met])) SIDED.set(m, SIDED.size);
		sidesRead = true;
		if (met.length && was !== false && plan() !== was) {
			redo(was);
			if (garden) garden.read();
		}
	}
	async function pastNumbers() {
		const last = num(today) - 1, from = num(today) - reachOf(), was = known && plan();
		let any = false;
		if (numbersTo === null) numbersFrom = numbersTo = last;
		try {
			while (!gone && (numbersTo < last || from < numbersFrom)) {
				const late = numbersTo < last, a = late ? numbersTo : max(from, numbersFrom - 7),
					b = late ? min(last, numbersTo + 7) : numbersFrom, rows = await record.numbers(startOf(a), startOf(b));
				if (gone) return;
				if (late) numbersTo = b;
				else numbersFrom = a;
				takeNumbers(rows);
				any = true;
			}
		} finally {
			if (any && !gone) redo(was);
		}
	}
	// Without the numbers the flowers stand all the same, only plainer, and the record is asked again.
	function attend() {
		if (gone || loaded === Infinity) return Promise.resolve();
		if (asking) {
			askAgain = true;
			return asking;
		}
		if (!attending()) {
			rest();
			return Promise.resolve();
		}
		return (asking = (async () => {
			try {
				do {
					askAgain = false;
					if (!sidesRead) await readSides();
					if (gone) return;
					await pastNumbers();
					if (gone) return;
					if (attending()) await listenNumbers();
					else rest();
				} while (askAgain && !gone);
				if (garden && !gone) garden.read();
			} catch {
				later(30000, attend);
			} finally {
				asking = null;
			}
		})());
	}
	async function load() {
		await loadDays();
		await Promise.race([attend(), new Promise((r) => later(1500, r))]);
	}
	async function loadDays() {
		const from = num(today) - reachOf();
		if (from >= loaded) return;
		const upTo = loaded === Infinity ? num(today) - 1 : loaded;
		const [firsts, rows] = [await record.firsts(startOf(from)), await record.past(startOf(from), startOf(upTo))];
		if (gone || from >= loaded) return;
		if (loaded !== Infinity && loaded !== upTo) return loadDays();
		for (const r of firsts) {
			slotOf(r.p);
			if (r.f != null) FIRST.set(r.p, r.f);
		}
		before = firsts.reduce((a, r) => a + r.n, 0);
		starts = firsts.length ? num(dayOf(firsts[0].a)) : null;
		loaded = from;
		REC = order([...rows.map(eventOf).map(dress), ...REC]);
	}
	const isNew = (at) => !still() && visible && !document.hidden && Date.now() - at < 600000;
	function regather() {
		const on = state.hover && state.hover.id;
		state.hover = null;
		gather();
		if (on) for (const d of days) for (const q of [...d.tips, ...d.live]) if (q.id === on) state.hover = q;
	}
	function listen() {
		if (numbersAt) attend();
		if (stopLive) stopLive();
		const at = (liveFrom = startOf(num(today) - 1));
		stopLive = record.live(
			at,
			(rows) => {
				if (gone || at !== liveFrom) return;
				const now = JSON.stringify([at, rows]);
				if (now === seen) return;
				seen = now;
				trouble = "";
				const had = new Map(REC.map((e) => [e.key + e.k + e.at, e.born]));
				REC = order([...REC.filter((e) => e.at < at), ...rows.map(eventOf).map(dress)]);
				for (const e of REC) {
					slotOf(e.p);
					if (e.k !== "push" && !FIRST.has(e.p)) FIRST.set(e.p, e.at);
					if (starts == null) starts = num(e.day);
					// The record answers with new rows: a finish that still grows goes on.
					if (had.get(e.key + e.k + e.at)) e.born = had.get(e.key + e.k + e.at);
					if (
						!first && !had.has(e.key + e.k + e.at) && isNew(e.at)
					)
						e.born = stamp();
				}
				if (first) {
					cam = null;
					cur = new Map();
				}
				first = false;
				known = true;
				regather();
				if (grow.u >= 1) range();
				refresh();
			},
			lost,
		);
	}
	function lost() {
		if (gone) return;
		trouble = "The record did not answer. Trying again";
		refresh();
		later(30000, begin);
	}
	async function begin() {
		try {
			for (const r of await record.projects()) NAMES.set(r.k, r.n);
			await load();
			if (!gone) listen();
		} catch {
			lost();
		}
	}
	let boarded = false;
	stops.add(
		host.board((v) => {
			const byId = new Map(v.projects.map((p) => [p.id, p]));
			for (const p of v.projects) NAMES.set(p.key, p.name);
			const next = v.tasks.filter((t) => t.kind === "work" && t.status === "active").map((t) => ({
						key: t.key, task: t.id, card: t.waitingCardId, p: (byId.get(t.projectId) || {}).key || t.key.replace(/-\d+$/, ""),
						title: t.title, mo: t.model, since: t.startedAt, work: t.activity === "running" || t.activity === "starting",
						you: !!(t.waitingCardId || t.captainWait), wait: (t.waits || []).some((w) => /checks|run|job/.test(w.kind)),
					})),
				was = under().map((b) => b.key);
			for (const b of buds) {
				const t = next.find((t) => t.key === b.key);
				if (t) Object.assign(b, t);
				else b.gone = true;
			}
			buds = under();
			for (const t of next) {
				if (buds.some((b) => b.key === t.key)) continue;
				const b = bud(t);
				buds.push(b);
				if (boarded && known && grow.u >= 1 && isNew(Date.now())) b.start = stamp();
			}
			boarded = true;
			if (state.hover && state.hover.live && !buds.includes(state.hover)) state.hover = null;
			const now = under().map((b) => b.key);
			// The board often lets go of a task a moment before its finish reaches the record. Its bud waits for it, so the bloom grows there.
			if (known && now.some((k) => !was.includes(k))) gather();
			else {
				restand();
				if (known && now.length < was.length) later(1500, () => things.some((t) => t.q.gone) && (gather(), refresh()));
			}
			refresh();
		}),
	);
	function restand() {
		let any = false;
		for (const t of things)
			if (t.q.live && thing[24 * t.i + 21] !== stateOf(t.q)) {
				thing[24 * t.i + 21] = stateOf(t.q);
				any = true;
			}
		if (any && W3) W3.things(thing, things.length);
	}
	$(".play").onclick = play;
	$(".back").onclick = () => step(-1);
	$(".next").onclick = () => step(1);
	for (const b of $$("[data-lv]"))
		b.onclick = () => {
			grow.u = 1;
			stop();
			show(+b.dataset.lv, today);
		};
	function reload() {
		load().then(() => {
			if (gone || !known) return;
			gather();
			show(2, today);
		}, lost);
	}
	function setSpan(n) {
		const span = clampSpan(n);
		if (span !== state.span) {
			state.span = span;
			stage();
		}
		dials();
		grow.u = 1;
		stop();
		reload();
	}
	$(".span").min = 2;
	$(".span").max = MOST_DAYS;
	$(".span").onchange = (e) => setSpan(e.target.value);
	$(".span").onkeydown = (e) => {
		if (e.key === "Enter") setSpan(e.target.value);
	};
	$(".span").onfocus = (e) => e.target.select();
	$(".undo").onclick = undo;
	for (const b of $$("[data-zoom]"))
		b.onclick = () => {
			remember("button");
			if (fly && target) cam = target;
			const f = +b.dataset.zoom, from = cam;
			take();
			zoomBy(f);
			if (!still()) {
				const end = cam;
				cam = from;
				target = end;
				fly = { from, t0: stamp(), ms: 300 };
			}
		};
	$(".turns").onclick = () => {
		state.turns = !state.turns;
		$(".turns").setAttribute("aria-pressed", state.turns);
	};
	root.addEventListener(
		"focusin",
		(e) => {
			if (!e.target.closest(".art,.key,.chip")) point(null);
		},
		{ signal },
	);
	$(".scrub").oninput = (e) => {
		grow.run = 0;
		if (grow.u >= 1) range();
		grow.u = +e.target.value;
		stop();
		refresh();
	};
	let turning = 0;
	const after = (ms, f) => (still() || document.hidden || !visible ? f() : later(ms, f));
	function midnight() {
		if (turning || !known || dayOf(Date.now()) === today) return;
		const next = dayOf(Date.now()), one = num(next) === num(today) + 1, back = !state.level && state.date === today && !byHand(),
			hand = byHand();
		grow.u = 1;
		stop();
		turning = 1;
		state.held = null;
		if (!hand) show(2);
		after(hand ? 0 : 1300, () => {
			const old = num(today) - reachOf() + 1;
			today = next;
			state.date = today;
			if (one && !still()) leave = { i: old, t0: stamp() + 1500 };
			gather();
			listen();
			refresh();
			after(3000, () => {
				leave = null;
				gather();
				refresh();
				after(1500, () => {
					turning = 0;
					if (back) show(0, today);
				});
			});
		});
	}
	const GROWS = (v) => (v < 60 ? v + " s" : v < 3600 ? v / 60 + " min" : v === 3600 ? "1 hour" : v / 3600 + " hours");
	function dials() {
		for (const s of $$("[data-look]")) {
			const k = s.dataset.look;
			s.value = isTime(k) ? SLOW.findLastIndex((v) => v <= look[k]) : look[k];
			s.parentNode.querySelector("output").textContent =
				isTime(k)
					? GROWS(look[k])
					: k === "heightPx" ? look[k] + " px" : k === "turn" && !look[k] ? "off" : round(look[k] * 100) + "%";
		}
		$(".span").value = state.span;
	}
	const tuned = () => root.classList.contains("tuned"), GAP = 8, MENU = 380, FULL = 809, LOW = 120;
	let wish = 0;
	const room = roomOf(root, () => {
		const was = tall();
		seat();
		if (tall() !== was && days.length) refresh();
	});
	function seat() {
		if (!root.clientHeight || flat) return;
		const foot = (e) => e.getBoundingClientRect().bottom,
			rows = [...root.children].filter((e) => e.offsetHeight && !e.matches(".sky, .pop")), was = tall();
		if (tuned()) {
			wish = max(FULL, look.heightPx + GAP + MENU);
			const high = room.phone() ? room.hand() : room.within(wish),
				menu = min(MENU, max(round(high * 0.47), min(230, round(high * 0.52))));
			most = max(LOW, high - menu - GAP);
			$(".dials").style.height = menu + "px";
		} else {
			const under = ceil(max(0, ...rows.map(foot)) - foot($(".sky")) - 0.05);
			wish = look.heightPx + under;
			most = max(LOW, room.within(wish) - under);
		}
		if (tall() === was) return;
		target = null;
		touched = stamp();
	}
	let shaped = "", owing = false, colored = START.color;
	const form = () => [look.wild, look.pace, look.twist, look.thick, look.sign].join();
	function restyle() {
		dials();
		$(".labels").checked = !!look.labels;
		root.classList.toggle("plain", !look.labels);
		for (const s of $$(".by")) s.value = look.color;
		root.classList.toggle("types", byType());
		root.classList.toggle("grouped", grouped());
		$(".chart").checked = !!look.chart;
		root.classList.toggle("bare", !look.chart);
		if (look.color !== colored) {
			colored = look.color;
			recolor();
			signs();
		}
		const key = form();
		if (key !== shaped) {
			shaped = key;
			clearTimeout(laying);
			owing = !!days.length && laid > 60;
			if (days.length && laid > 60)
				laying = later(140, () => {
					owing = false;
					shape();
					target = null;
					refresh();
				});
			else if (days.length) shape();
		}
		seat();
		target = null;
		refresh();
		if (shop) shop.read();
	}
	let saving = 0;
	function stage() {
		clearTimeout(saving);
		saving = setTimeout(() => {
			saving = 0;
			host.save({ v: 9, ...look }, state.span);
		}, 300);
	}
	for (const s of $$("[data-look]"))
		s.oninput = () => {
			const k = s.dataset.look;
			shop.step(DIALS.find((d) => d[0] === k)[1], k);
			look[k] = isTime(k) ? SLOW[s.value] : +s.value;
			touched = stamp();
			restyle();
			stage();
		};
	$(".labels").onchange = (e) => {
		look.labels = +e.target.checked;
		restyle();
		stage();
	};
	$(".chart").onchange = (e) => {
		look.chart = +e.target.checked;
		restyle();
		stage();
	};
	for (const s of $$(".by"))
		s.onchange = () => {
			look.color = +s.value;
			restyle();
			stage();
		};
	function tune(on) {
		root.classList.toggle("tuned", on);
		$(".dials").hidden = !on;
		$(".tune").setAttribute("aria-expanded", on);
		seat();
		garden.show(on);
		if (!on) signs();
		if (!on && stay) show(state.level);
		else refresh();
		if (on) $('[role="tab"][aria-selected="true"]').focus({ preventScroll: true });
		else $(".tune").focus({ preventScroll: true });
	}
	$(".tune").onclick = () => tune(true);
	$(".done").onclick = () => tune(false);
	$(".dials").addEventListener("keydown", (e) => {
		if (e.key !== "Escape") return;
		e.preventDefault();
		tune(false);
	});
	$(".reset").onclick = () => {
		const { labels, color, chart } = look;
		shop.step("Reset", "", { shows: { labels, color, chart } });
		Object.assign(look, START);
		restyle();
		stage();
	};
	function nearest(px, py, wide = 0) {
		if (!cam) return null;
		const L = view(), g = gliding(stamp()), set = setOf(), all = state.level === 2 || state.free;
		let tip = null, day = null, base = null, least = (L.scale > 1.6 ? 6 : 2.5) + wide, close = 7 + wide, low = 6 + wide;
		for (const t of things) {
			if (t.v < 0.5 || t.d.out || !(all || set.includes(t.d))) continue;
			const [x, y, z] = L.px(spotNow(t, g)), far = hypot(x - px, y - py) - min(16, 0.8 * (t.px || 0)) + (z > L.mid ? 0.8 : 0);
			if (z > 0 && far < least) {
				least = far;
				tip = t.q;
			}
		}
		if (state.level || state.free)
			for (const l of S.limbs) {
				if (l.d.out || !(all || set.includes(l.d)) || !l.n) continue;
				let was = null;
				for (let v = 6; v <= l.len + 2; v += max(3, l.len / 14)) {
					const p = L.px(l.on(v).P);
					if (p[2] <= 0) {
						was = null;
						continue;
					}
					if (was) {
						const dx = p[0] - was[0], dy = p[1] - was[1],
							u = clamp(((px - was[0]) * dx + (py - was[1]) * dy) / (dx * dx + dy * dy || 1)),
							far = hypot(was[0] + dx * u - px, was[1] + dy * u - py) + (p[2] > L.mid ? 1.2 : 0);
						if (far < close) {
							close = far;
							day = l.d.day;
						}
					}
					was = p;
				}
			}
		if (all)
			for (const r of S.roots)
				for (const way of r.ways)
					for (let v = 0.25; v <= 1; v += 0.08) {
						const [x, y, z] = L.px(way(v)), far = hypot(x - px, y - py);
						if (z > 0 && far < low) {
							low = far;
							base = r.p;
						}
					}
		if (tip && day && state.level === 2 && !state.free && least > 1 && close < least) tip = null;
		return tip ? { tip } : day ? { day } : base ? { base } : null;
	}
	const go = (day) => day === today || days.some((d) => d.day === day && d.tips.length);
	const point = (hit) => {
		const h = (hit && hit.tip) || null, s = (hit && hit.day) || null, b = (hit && hit.base) || null;
		if (h !== state.hover || s !== state.spot || b !== ((state.only && state.only.p) || null)) {
			state.hover = h;
			state.spot = s;
			state.only = b ? { p: b } : null;
			told = "";
			art.style.cursor = hit ? "pointer" : "grab";
			pop();
			wake();
			return true;
		}
		return false;
	};
	const enter = () => {
		const q = state.hover, s = state.spot, b = state.only, rest = byHand();
		if (s && rest) {
			if (go(s)) {
				told = look.chart || flat ? "Click its column below to open this day" : "Press days, then click this branch to open it";
				pop();
			}
		} else if (s) {
			if (go(s) && !(state.level === 0 && !state.free && s === state.date)) show(0, s);
		} else if (q) open(q);
		else if (b) {
			state.held = same(state.held, b) ? null : b;
			pressed();
			pop();
			wake();
		}
	};
	const open = (q) => {
		const back = q.live ? (q.card ? host.card(q.card) : host.task(q.task)) : host.record(q.ev.id);
		Promise.resolve(back).then((ok) => {
			if (ok === false && !gone) {
				told = "The app could not open it";
				pop();
			}
		});
	};
	// A plain scroll still scrolls the page, and so does a finger moving up or down until the tree is zoomed or moved.
	let drag = null, coarse = false, wheeled = -1e9;
	const downs = new Map(),
		at2 = (e) => {
			const b = art.getBoundingClientRect(), k = W / b.width;
			return [(e.clientX - b.left) * k, (e.clientY - b.top) * k];
		};
	const pair = () => {
		const [a, b] = [...downs.values()];
		return { d: hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
	};
	art.onpointerdown = (e) => {
		coarse = e.pointerType !== "mouse";
		const p = at2(e);
		downs.set(e.pointerId, p);
		touched = stamp();
		spun = 0;
		if (downs.size === 2) {
			const n = pair();
			remember("hand");
			take(n.x, n.y);
			drag = { two: n, moved: true };
		} else if (downs.size === 1) drag = { x: p[0], y: p[1], moved: false, t: e.timeStamp };
	};
	art.onpointermove = (e) => {
		const p = at2(e);
		if (!drag) {
			if (e.pointerType === "mouse") {
				inside = true;
				coarse = false;
				if (!fly && !rushing()) point(nearest(...p));
			}
			return;
		}
		if (!downs.has(e.pointerId)) return;
		downs.set(e.pointerId, p);
		handAt = p;
		if (drag.two && downs.size === 2) {
			const n = pair();
			zoomBy(drag.two.d / max(8, n.d), n.x, n.y);
			moveBy(n.x - drag.two.x, n.y - drag.two.y);
			drag.two = n;
			return;
		}
		if (drag.two) return;
		const dx = p[0] - drag.x, dy = p[1] - drag.y;
		if (!drag.moved && hypot(dx, dy) < 4) return;
		if (!drag.moved) {
			drag.moved = true;
			remember("hand");
			take(drag.x, drag.y);
			drag.on = pivot();
			try {
				art.setPointerCapture(e.pointerId);
			} catch {}
			state.hover = state.spot = state.only = null;
			pop();
			art.style.cursor = "grabbing";
		}
		if (e.shiftKey === state.turns) {
			spun = 0;
			drag.t = e.timeStamp;
			drag.x = p[0];
			drag.y = p[1];
			return moveBy(dx, dy);
		}
		const ms = max(8, e.timeStamp - drag.t);
		spun = clamp((-dx * 0.0115) / ms, -0.004, 0.004);
		drag.t = e.timeStamp;
		drag.x = p[0];
		drag.y = p[1];
		turnBy(-dx * 0.0115, dy * 0.007, drag.on);
	};
	const lift = (e) => {
		const was = drag, one = downs.size === 1;
		downs.delete(e.pointerId);
		if (!was) return;
		if (!downs.size) drag = null;
		art.style.cursor = "grab";
		if (e.type === "pointercancel") {
			spun = 0;
			return;
		}
		if (was.moved) {
			if (still() || e.timeStamp - was.t > 80) spun = 0;
			return wake();
		}
		if (!one || rushing()) return;
		const fresh = point(nearest(...at2(e), coarse ? 8 : 0));
		if (!coarse || !fresh) enter();
	};
	art.onpointerup = lift;
	art.onpointercancel = lift;
	art.onpointerleave = (e) => {
		if (e.pointerType === "mouse") {
			inside = false;
			if (!drag) point(null);
			wake();
		}
	};
	art.addEventListener(
		"wheel",
		(e) => {
			if (!e.ctrlKey && !e.metaKey) return;
			e.preventDefault();
			const now = stamp();
			if (now - wheeled > 250) {
				remember("wheel");
				take(...at2(e));
			}
			wheeled = now;
			zoomBy(exp(max(-60, min(60, e.deltaY)) * 0.009), ...at2(e));
		},
		{ passive: false },
	);
	art.onkeydown = (e) => {
		const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
		if (by && (e.altKey || e.shiftKey)) {
			remember(e.altKey ? "alt" : "shift", 700);
			take();
		}
		if ((e.metaKey || e.ctrlKey) && e.key === "z") undo();
		else if (by && e.altKey) moveBy(/Left|Right/.test(e.key) ? by * -24 : 0, /Up|Down/.test(e.key) ? by * -24 : 0);
		else if (by && e.shiftKey) turnBy(/Left|Right/.test(e.key) ? by * 0.2 : 0, /Up|Down/.test(e.key) ? by * 0.1 : 0);
		else if (by) {
			const list = state.level
				? setOf().filter((d) => d.tips.length).map((d) => d.day)
				: things.filter((t) => setOf().includes(t.d)).map((t) => t.q);
			if (!list.length) return;
			const now = list.indexOf(state.level ? state.spot : state.hover),
				v = list[(now < 0 ? (by > 0 ? 0 : list.length - 1) : now + by + list.length) % list.length];
			point(state.level ? { day: v } : { tip: v });
		} else if (e.key === "Enter") enter();
		else if (e.key === "Escape") {
			state.held = null;
			pressed();
			show(2);
		} else if (e.key === "-" || e.key === "+" || e.key === "=") {
			remember("key", 700);
			take();
			zoomBy(e.key === "-" ? 1.3 : 0.77);
		} else return;
		e.preventDefault();
	};
	const only = (on) => {
		if (rushing()) return;
		state.only = on;
		pop();
		wake();
	};
	for (const [on, off] of [["pointerover", "pointerout"], ["focusin", "focusout"]]) {
		root.addEventListener(
			on,
			(e) => {
				const b = e.target.closest(".key,.chip");
				if (b) only({ k: b.dataset.k, p: b.dataset.p, g: b.dataset.g });
			},
			{ signal },
		);
		root.addEventListener(
			off,
			(e) => {
				if (e.target.closest(".key,.chip")) only(null);
			},
			{ signal },
		);
	}
	const same = (a, b) => !!a && !!b && a.p === b.p && a.k === b.k && a.g === b.g,
		pressed = () => {
			for (const b of $$(".key,.chip"))
				b.setAttribute("aria-pressed", same(state.held, { k: b.dataset.k, p: b.dataset.p, g: b.dataset.g }));
		};
	root.addEventListener(
		"click",
		(e) => {
			const b = e.target.closest(".key,.chip");
			if (!b || rushing()) return;
			const o = { k: b.dataset.k, p: b.dataset.p, g: b.dataset.g };
			state.held = same(state.held, o) ? null : o;
			if (!state.held) state.only = null;
			pressed();
			pop();
			wake();
		},
		{ signal },
	);
	let press = null;
	const prints = new Map(),
		pressed3 = () => {
			try {
				if (!press) {
					const c = document.createElement("canvas");
					press = Plant(c, 3e6);
					c.addEventListener(
						"webglcontextlost",
						() => {
							press = null;
							prints.clear();
							later(400, () => {
								if (gone) return;
								signs();
								garden.read();
							});
						},
						{ once: true },
					);
				}
			} catch {
				press = null;
			}
			return press;
		};
	function emblem(c, w, e, ink, slot = 1) {
		const d = round(w * D), kind = simpleOf(e), key = [kind || flowerOf(e, leafOf(e), true), ink, slot, d].join();
		c.width = c.height = d;
		if (!prints.has(key)) {
			if (!pressed3()) return;
			const i = document.createElement("canvas");
			if (kind) {
				const cv = press.g.canvas;
				cv.width = cv.height = d;
				const p = [0, 0, 0, 1, 0, 0, 0, 1, 0.15, 0.6, 0.78, 0, 0.15, 0.6, 0.78, 0, ...light(ink), 1, 1, 0, 0.1, 0];
				press.things(new Float32Array(p), 1);
				press.draw({
					L: lens({ at: [0, 0, 0], yaw: 0, pitch: 0.2, far: 4.7 }, d, d), list: new Float32Array(1),
					batches: [[kind + "/" + slot + "/" + +(d < 44), () => solidOf(kind, slot, d < 44), 0, 1]], near: 0, deep: 99, mist: 0,
					glow: 0, fine: 0.5, spin: 0.4, clear: 1,
				});
				i.width = i.height = d;
				i.getContext("2d").drawImage(cv, 0, 0);
			} else portrait(i, w, w, e, { ink, reach: 2.15, stem: false });
			if (prints.size > 200) prints.clear();
			prints.set(key, i);
		}
		c.getContext("2d").drawImage(prints.get(key), 0, 0);
	}
	function signs() {
		for (const b of $$(".key"))
			emblem(b.querySelector("canvas"), 23, { k: b.dataset.k, tu: 9, s: 2e7 }, byType() ? typeInk(b.dataset.k) : SILVER, 1);
	}
	// A picture never hands out a project's or a model's color: those go in the order of the record.
	const inkFor = (e) => (look.color === 0 && !SLOT.has(e.p)) || (look.color === 2 && !MODELS.has(e.mo)) ? SILVER : tipInk(subject(e)),
		STALK = markOf("stalk", 1);
	function portrait(c, w, h, e, { size = 1, reach = 2.35, ink = inkFor(e), stem = true } = {}) {
		const dw = round(w * D), dh = round(h * D);
		c.width = dw;
		c.height = dh;
		if (!dw || !pressed3()) return;
		const cv = press.g.canvas;
		if (cv.width !== dw || cv.height !== dh) {
			cv.width = dw;
			cv.height = dh;
		}
		const half = reach / min(1, w / h), far = max(2.4, half * lens({ at: [0, 0, 0], yaw: 0, pitch: 0, far: 10 }, dw, dh).f),
			small = ((dh / 2) * size) / half < 30, plain = simpleOf(e), own = SLOT.get(e.p) || 0,
			code = plain ? "" : flowerOf(e, leafOf(e), small, own),
			body = plain ? spaceOf(plain, () => solidOf(plain, 0, true)) : roomOfCode(flowerOf(e, leafOf(e), true)),
			top = max(...body.map(([y, r]) => y + 0.8 * r)), at = [0, (-size * (top - 1.05)) / 2, 0, size], step = (3.1 * size) / 13,
			way = new Float32Array(128);
		press.things(new Float32Array([...at, ...at, 0, 1, 0, 0, 0, 1, 0, 0, ...light(ink), 1, 1, 0, 0.1, 0]), 1);
		for (let j = 0; j < 16; j++) way.set([0, -0.96 * size + step - j * step, 0, 0.06 * size], 4 * j);
		for (let j = 16; j < 32; j++) way.set([1, 0, 0, 1], 4 * j);
		press.bends(way, 1);
		const all = [
			plain ? [plain + "/" + own + "/" + +small, () => solidOf(plain, own, small)] : [code, solidFor(code)],
			...(stem ? [["stalk", STALK]] : []),
			...(plain || !stem ? [] : MARKS).map((m) => [m, countOf(m, e)]).filter(([, n]) => n).map(([m, n]) => [m + n, markOf(m, n)]),
		];
		press.draw({
			L: lens({ at: [0, 0, 0], yaw: 0.5, pitch: 0.16, far }, dw, dh), list: new Float32Array(all.length),
			batches: all.map(([key, make], i) => [key, make, i, 1]), near: 0, deep: 99, mist: 0, glow: 0, fine: 0.5, spin: 0.4, clear: 1,
		});
		c.getContext("2d").drawImage(cv, 0, 0);
	}
	let keeping = 0, left = [...EXTRA].filter(hides).join();
	function replant() {
		const now = [...EXTRA].filter(hides).join();
		attend();
		if (known) now === left ? shape() : gather();
		if (known && now !== left && grow.u >= 1) range();
		left = now;
		signs();
		touched = stamp();
		refresh();
	}
	function keepFlowers() {
		clearTimeout(keeping);
		keeping = setTimeout(() => {
			keeping = 0;
			host.saveFlowers(worn());
		}, 300);
	}
	let inking = 0;
	function dye(inks) {
		if (inks.join() === INKS.join()) return;
		INKS.splice(0, 8, ...inks);
		recolor();
		if (!tuned()) signs();
		touched = stamp();
		refresh();
	}
	function keepInks() {
		clearTimeout(inking);
		inking = setTimeout(() => {
			inking = 0;
			host.saveInks([...INKS]);
		}, 300);
	}
	const ownersOf = (i) =>
		look.color === 0
			? [...SLOT].filter(([, s]) => s === i).map(([p]) => nameOf(p))
			: look.color === 1
				? KINDS.filter((k) => TYPE_SLOT[k] === i).map((k) => SIGN[k][0])
				: look.color === 2
					? [...MODELS].filter(([, s]) => s === i).map(([m]) => modelName(m))
					: SCALES[look.color][1].filter((b) => b[2] === i).map((b) => b[1]);
	function put({ types, tunes, inks, tree, shows }) {
		if (inks) {
			dye(inks);
			keepInks();
		}
		if (types || tree || shows) {
			garden.still();
			if (stay || trying) show(state.level);
			Object.assign(look, tree, shows);
			const was = JSON.stringify(worn());
			if (types) {
				wear({ types, tunes });
				keepFlowers();
			}
			const moved = form() !== shaped || JSON.stringify(worn()) !== was || owing;
			clearTimeout(laying);
			owing = false;
			shaped = form();
			restyle();
			if (moved) replant();
			if (tree || shows) stage();
		}
		garden.read();
	}
	const pretend = (of, { tu, s, y, re, fa, rw, ca, pr, m }) => ({
		e: { ...of, tu, s, y, re, fa, rw, ca, pr },
		m: of.k === "push" ? of.m : m,
	});
	const standing = (id) => things.filter((t) => !t.q.live && !t.d.out && t.v > 0.5 && kindOf(t.q.ev) === id && setOf().includes(t.d));
	garden = flowersOf(root, {
			record: () => [...REC, ...MORE.values()], attend, portrait, modelName,
			colors: () => look.color + "/" + SLOT.size + "/" + MODELS.size,
			changed(e) {
				if (trying && e) Object.assign(trying, pretend(trying.e, e));
				replant();
				const t = stay && things.find((t) => t.q.id === stay.id);
				if (t) stay.far = farFrom(t);
				keepFlowers();
				shop.read();
			},
			step: (...what) => shop.step(...what), also: (lost) => shop && shop.read(lost),
			try(id, e) {
				if (!cam || !W3) return null;
				const was = trying && things.find((t) => t.q.id === trying.id && kindOf(t.q.ev) === id);
				let t = was;
				if (!t) {
					const some = standing(id).sort((a, b) => hypot(b.end[0], b.end[2]) - hypot(a.end[0], a.end[2])).slice(0, 3);
					if (!some.length) return null;
					t = some.map((t) => [t, sideFor(t).over]).sort((a, b) => a[1] - b[1])[0][0];
				}
				trying = { id: t.q.id, ...pretend(t.q.ev, e) };
				shape();
				visit(things.find((o) => o.q.id === t.q.id));
				return t.q.ev;
			},
			whole: () => show(state.level),
			leave: () => {
				if (stay || trying) show(state.level);
			},
			trying: () => (trying ? trying.e : null),
		});
	shop = presetsOf(root, garden, {
		kept: host.presets, keep: host.savePresets, look: () => ({ types: picked, tunes: tuneOf, inks: INKS, tree: sliders(look) }), put,
		owners: ownersOf,
	});
	stops.add(
		host.onPresets((v, first) => shop.take(v, first)),
		host.onInks((v, first) => {
			if (first) {
				clearTimeout(inking);
				inking = 0;
			} else if (inking) return;
			dye(asInks(v) || NEON);
			garden.read();
		}),
		// first: what was kept from before is only read now, so it goes over anything newer here, which has not been saved
		host.onFlowers((v, first) => {
			if (first) {
				clearTimeout(keeping);
				keeping = 0;
			} else if (keeping || garden.moving) return;
			const was = JSON.stringify(worn());
			wear(v);
			if (JSON.stringify(worn()) === was) return;
			replant();
			garden.read();
		}),
	);
	let flat = false;
	const boot = () => {
		try {
			W3 = Plant(art);
		} catch (e) {
			console.error(e);
			W3 = null;
		}
		return !!W3;
	};
	art.addEventListener(
		"webglcontextlost",
		(e) => {
			e.preventDefault();
			W3 = null;
		},
		{ signal },
	);
	art.addEventListener(
		"webglcontextrestored",
		() => {
			if (gone || !boot()) return;
			rayed = null;
			press = null;
			prints.clear();
			up();
			for (const t of things) t.v = -1;
			signs();
			garden.read(true);
			wake();
		},
		{ signal },
	);
	flat = !boot();
	root.classList.toggle("flat", flat);
	const inSight = new Set(),
		eye = new IntersectionObserver((l) => {
			for (const e of l) inSight[e.isIntersecting ? "add" : "delete"](e.target);
			visible = inSight.size > 0;
			wake();
		});
	for (const s of [".sky", ".days"]) eye.observe($(s));
	const wide = new ResizeObserver(() => {
		const w = round(clamp($(".sky").parentElement.clientWidth, 220, 900)), h = tall();
		seat();
		if (w === W && h === tall()) return;
		W = w;
		target = null;
		counted = "";
		if (days.length) refresh();
	});
	wide.observe(root);
	// The rail can get lower, which cuts the panel off, or higher, which nothing tells: the hand that comes to the panel is the time to look.
	let inView = 1;
	const edge = new IntersectionObserver(
		(l) => {
			const now = l[l.length - 1].intersectionRatio, less = now < 0.999 && now < inView, back = inView === 0 && now > 0;
			inView = now;
			if ((less && now > 0 && tall() > LOW) || back) room.again(wish, true);
		},
		{ threshold: times(101, (i) => i / 100) },
	);
	edge.observe(root);
	root.addEventListener("pointerenter", () => room.again(wish, tuned()), { signal });
	document.addEventListener(
		"visibilitychange",
		() => {
			midnight();
			wake();
		},
		{ signal },
	);
	let zone = new Date().getTimezoneOffset();
	const watchDay = () => {
		const z = new Date().getTimezoneOffset();
		if (z !== zone) {
			zone = z;
			if (known) {
				for (const e of [...REC, ...MORE.values()]) e.day = dayOf(e.at);
				gather();
				refresh();
			}
		}
		midnight();
		later(min(1800000, startOf(num(dayOf(Date.now())) + 1) - Date.now() + 400), watchDay);
	};
	stops.add(
		host.onLook(({ look: v, span }, first) => {
			if (first) {
				clearTimeout(saving);
				saving = 0;
			} else if (saving) return;
			if (v !== undefined && JSON.stringify(lookOf(v)) !== JSON.stringify(lookOf(look))) {
				Object.assign(look, lookOf(v));
				restyle();
			}
			if (span !== undefined && clampSpan(span) !== state.span) {
				state.span = clampSpan(span);
				reload();
			}
		}),
	);
	signs();
	garden.read();
	gather();
	range();
	restyle();
	begin();
	watchDay();
	return {
		end() {
			gone = true;
			if (saving) {
				clearTimeout(saving);
				host.save({ v: 9, ...look }, state.span);
			}
			if (keeping || garden.moving) {
				clearTimeout(keeping);
				host.saveFlowers(worn());
			}
			if (inking) {
				clearTimeout(inking);
				host.saveInks([...INKS]);
			}
			if (stopNumbers) stopNumbers();
			garden.end();
			quit.abort();
			cancelAnimationFrame(raf);
			for (const t of timers) clearTimeout(t);
			for (const f of stops) f();
			if (stopLive) stopLive();
			eye.disconnect();
			wide.disconnect();
			edge.disconnect();
			room.end();
			if (W3) W3.end();
			if (press) press.end();
		},
	};
}
