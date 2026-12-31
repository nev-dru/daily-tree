// Which type of flower each kind of event has and how it grows. The shapes are in draw.js, the simple buds in solids.js.
import { DRAW, MARK, SIDES, clamp } from "./draw";
import { maker } from "./solids";
import { bodyOf } from "./space";
const { log2, max, min, round } = Math;

const MOST = { petals: 34, stamens: 16, sprouts: 12, thorns: 24, leaves: 6 };
const some = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

export const EVENTS = [
	{ id: "pr", before: "simpleStar", form: "pyramid", what: "Pull request merged" },
	{ id: "local", before: "simpleGlobe", form: "simpleGlobe", what: "Merged locally" },
	{ id: "answer", before: "simpleCage", form: "simpleCage", what: "Plan or answer delivered", short: "Plan or answer" },
	{ id: "task", before: "simpleCage", form: "lantern", what: "Finished with no merge", short: "Finished, no merge" },
	{ id: "push", before: "simpleBurst", form: "forks", what: "Pull request opened" },
	{ id: "choice", before: "none", form: "plumes", what: "Your choice on a card", short: "Choice on a card" },
	{ id: "drop", before: "none", form: "shell", what: "Dropped or replaced", short: "Dropped, replaced" },
];

export const FORMS = {
	star: { name: "Star crystal", grows: ["Turns add crystals", "Tokens lengthen them", "Model sets their sides", "Waiting bends them"] },
	globe: { name: "City globe", grows: ["Turns add blocks", "Tokens raise towers", "Model sets their sides", "Waiting twists them"] },
	frames: {
		name: "Turning frames",
		grows: ["Turns stack frames", "Tokens widen the stack", "Model sets their corners", "Waiting winds the stack"],
	},
	lantern: { name: "Lantern", grows: ["Turns add ribs", "Tokens open the top", "Model picks its outline", "Waiting twists the ribs"] },
	forks: {
		name: "Forking stars",
		grows: ["Turns add stars", "Tokens spread the forks", "Model sets their points", "Waiting bends the points"],
	},
	plumes: { name: "Eyed plumes", grows: ["Turns add plumes", "Tokens open the fan", "Model shapes the eyes", "Waiting swirls the fan"] },
	shell: {
		name: "Breaking shell",
		grows: ["Turns add plates", "Tokens blow it apart", "Model shapes the plates", "Waiting tumbles them"],
	},
	pyramid: {
		name: "Stacked pyramids",
		grows: ["Turns add pyramids", "Tokens pull them apart", "Model sets their sides", "Waiting turns each level"],
	},
	tower: { name: "Crystal tower", grows: ["Turns add tiers", "Tokens stretch it", "Model sets their sides", "Waiting winds it"] },
	simpleStar: { name: "Simple star", simple: "pr" }, simpleGlobe: { name: "Simple globe", simple: "local" },
	simpleCage: { name: "Simple cage", simple: "task" }, simpleBurst: { name: "Simple burst", simple: "push" },
};

export const PLAINLY = {
	size: 1, turns: 1, tokens: 1, waiting: 1, sides: 0, sprouts: true, thorns: true, leaves: true, stamens: true, heart: true,
};
const RANGE = { size: [0.5, 2], turns: [0, 2], tokens: [0, 2], waiting: [0, 2] };
export const EXTRA = new Set(["choice", "drop"]);

export const picked = Object.fromEntries(EVENTS.map((f) => [f.id, f.form]));
export const tune = Object.fromEntries(EVENTS.map((f) => [f.id, { ...PLAINLY }]));
export function wear(kept) {
	const { types = {}, tunes = {} } = kept && typeof kept === "object" ? kept : {};
	for (const { id, form } of EVENTS) {
		const f = types && types[id], g = (tunes && tunes[id]) || {}, t = { ...PLAINLY };
		picked[id] = (typeof f === "string" && Object.hasOwn(FORMS, f)) || (f === "none" && EXTRA.has(id)) ? f : form;
		for (const [k, v] of Object.entries(PLAINLY))
			if (RANGE[k]) t[k] = Number.isFinite(g[k]) ? clamp(g[k], ...RANGE[k]) : v;
			else if (k === "sides") t[k] = SIDES.includes(g[k]) ? g[k] : v;
			else if (typeof g[k] === "boolean") t[k] = g[k];
		Object.assign(tune[id], t);
	}
}
export const worn = () => ({ v: 1, types: { ...picked }, tunes: Object.fromEntries(EVENTS.map(({ id }) => [id, { ...tune[id] }])) });

export const kindOf = (e) => e.sub || e.k;
const tuned = (e) => e.tune || (e.form ? PLAINLY : tune[kindOf(e)]);
const typeOf = (e) => e.form || picked[kindOf(e)];
export const simpleOf = (e) => (FORMS[typeOf(e)] || {}).simple || "";
export const hides = (id) => EXTRA.has(id) && picked[id] === "none";
const BEFORE = Object.fromEntries(EVENTS.map((f) => [f.id, f.before]));
export const sizeOf = (e) => tuned(e).size;
export const asBefore = (e) => typeOf(e) === BEFORE[kindOf(e)] && !!simpleOf(e) && sizeOf(e) === 1;
export const needs = () => EVENTS.some(({ id }) => picked[id] !== BEFORE[id] && (EXTRA.has(id) || !FORMS[picked[id]].simple));

export const tokensOf = (s) => (s < 5e4 ? "under 0.1" : (s / 1e6).toFixed(s < 1e7 ? 1 : 0).replace(/\.0$/, "")) + "M tokens";
const SAYS = [
	(e) => (e.tu ? some(e.tu, "turn") : ""), (e) => (e.s ? tokensOf(e.s) : ""),
	(e) => e.y >= 1 ? (e.y < 90 ? round(e.y) + " min" : (e.y / 60).toFixed(e.y < 600 ? 1 : 0) + " h") + " waiting on you" : "",
	(e) => (e.re ? some(e.re, "reply", "replies") + " from you" : ""), (e) => (e.fa ? some(e.fa, "failed or stopped run") : ""),
	(e) => (e.rw ? some(e.rw, "round") + " of review" : ""), (e) => (e.ca ? some(e.ca, "card") : ""),
	(e) => (high(e) ? "high priority" : ""),
];
export const inWords = (e) => SAYS.map((f) => f(e)).filter(Boolean);
const high = (e) => e.pr != null && e.pr < 2;
const curlOf = (e) => (e.y >= 5 ? clamp(round((7 * log2(e.y / 5)) / log2(576)), 1, 7) : 0);
const openOf = (e) => clamp(round((12 * log2(max(1, e.s / 3e5))) / log2(333)), 0, 12);

export const MARKS = ["sprouts", "thorns", "leaves"];
const FIELD = { sprouts: "re", thorns: "fa", leaves: "ca" };
export const countOf = (mark, e) => (tuned(e)[mark] ? min(MOST[mark], e[FIELD[mark]] || 0) : 0);

// A shape is made when it is drawn or when its room is measured, and is not kept: the graphics chip has it.
const waiting = new Map(), WAIT = 4e6;
let held = 0;
const bytesOf = (g) => g.v.byteLength + 2 * (g.solid.length + g.glass.length);
const build = (draw) => {
	const m = maker();
	draw(m);
	return m.done();
};
export function forget() {
	waiting.clear();
	held = 0;
}
export const markOf = (name, n) => () => build((m) => MARK[name](m, n));

// One flower's code: form.turns.open.leaf.struts.twist.heart.project.far. Far only leaves out the small parts.
const PLAIN = 8;
const ROUND = [[1, 1, 1, 1], [3, 3, 2, 3], [6, 6, 4, 7], [12, 12, 8, 7], [12, 12, 99, 99]];
const to = (v, by, most) => min(most, round(v / by) * by);
export function flowerOf(e, leaf, far, own = 0, rough = 0) {
	const g = tuned(e), [N, O, S, C] = ROUND[far ? rough : 0], n = g.turns ? clamp(round((e.tu || 1) * g.turns), 1, MOST.petals) : PLAIN,
		o = g.tokens && e.s != null ? clamp(round(openOf(e) * g.tokens), 0, 12) : 7,
		c = g.waiting ? clamp(round(curlOf(e) * g.waiting), 0, 7) : 0;
	return [
		typeOf(e), n < 4 ? n : max(3, to(n, N, MOST.petals)), to(o, O, 12),
		g.sides ? SIDES.indexOf(g.sides) : e.mo && C < 99 ? leaf % SIDES.length : 0,
		g.stamens ? to(min(MOST.stamens, e.rw || 0), S, MOST.stamens) : 0, to(c, C, 7), +(g.heart && high(e)), far ? 0 : own % 6, +far,
	].join(".");
}
function shapeOfCode(code) {
	const [form, ...v] = code.split("."), [n, o, leaf, st, c, h, k, far] = v.map(Number);
	return build((m) => DRAW[form](m, { n, o: o / 12, d: Math.floor(o / 3.9), p: SIDES[leaf], st, c: c / 7, h, k, far }));
}
// What the far shape of each type weighs in bytes, fitted to shapes that were built.
const HEFT = {
	star: [3392, 461, 0, 148, 0], globe: [3381, -32, -694, 330, 1064], frames: [7580, -345, 33, 358, 44], lantern: [5640, 1607, 623, 15, 8],
	forks: [2736, 983, 0, 280, 0], plumes: [3422, 1143, 0, 69, 0], shell: [3400, 764, 0, 149, 0], pyramid: [2817, 1271, 0, 132, 0],
	tower: [3832, -117, 0, 676, 0],
};
function weightOf(code) {
	const [form, ...v] = code.split("."), [n, o, leaf, st, , h] = v.map(Number), [base, a, b, c, d] = HEFT[form], open = o / 12,
		p = SIDES[leaf];
	return base + n * (a + b * open + c * p + d * open * p) + 780 * st + 4200 * h;
}
export function roughFor(list, leafOf, most) {
	for (let rough = 0; ; rough++) {
		const seen = new Set();
		let sum = 0;
		for (const e of list) {
			const code = flowerOf(e, leafOf(e), true, 0, rough);
			if (seen.has(code)) continue;
			seen.add(code);
			sum += weightOf(code);
			if (sum > most) break;
		}
		if (sum <= most || rough === ROUND.length - 1) return rough;
	}
}
export const solidFor = (code) => () => {
	const g = waiting.get(code);
	if (!g) return shapeOfCode(code);
	waiting.delete(code);
	held -= bytesOf(g);
	return g;
};
const rooms = new Map();
export function roomOf(key, make) {
	if (!rooms.has(key)) {
		if (rooms.size > 6000) rooms.clear();
		rooms.set(key, bodyOf(make()));
	}
	return rooms.get(key);
}
export const roomOfCode = (code) =>
	roomOf(code, () => {
		const g = shapeOfCode(code);
		if (held < WAIT) {
			waiting.set(code, g);
			held += bytesOf(g);
		}
		return g;
	});
