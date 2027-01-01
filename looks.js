// A whole look: flower types and how they grow, the eight colors and the tree's sliders. It is kept as one short line of text, its word.
import { SIDES, clamp } from "./draw";
import { EVENTS, EXTRA, FORMS, PLAINLY } from "./marks";
const { PI, abs, cbrt, hypot, min, random, round } = Math;

// A word names a kind of event, a type and a slider only by its place in these three lists. A new one goes at the end, and none
// is ever moved or taken out: every look that was saved would change. marks.js has the types in another order.
const KINDS = ["pr", "local", "answer", "task", "push", "choice", "drop"];
const TYPES = [
	"simpleStar", "simpleGlobe", "simpleCage", "simpleBurst", "star", "globe", "frames", "lantern", "forks", "plumes", "shell", "pyramid",
	"tower", "none",
];
// bloom has no slider here. It holds its place, because looks saved by a version of the panel that has one may be brought over.
export const SLIDERS = {
	sign: [0.2, 5, 0.05], wild: [0, 3, 0.05], thick: [0.1, 5, 0.05], twist: [0, 10, 0.05], wood: [0, 3, 0.05], shade: [0, 6, 0.1],
	flow: [0, 6, 0.1], glow: [0, 4, 0.05], stars: [0, 3, 0.05], back: [0, 3, 0.05], pace: [0, 5, 0.05], growS: [0, 12, 1],
	heightPx: [200, 900, 10], turn: [0, 10, 0.1], bloom: [0.5, 3, 0.05], budS: [0, 12, 1],
};
const NAMES = Object.keys(SLIDERS);
// The times the replay (growS) and a new bud or bloom (budS) can take, in seconds. Their order is part of a word too.
export const SLOW = [2, 5, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400];
export const isTime = (k) => k === "growS" || k === "budS";
export const SIZES = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.4, 1.7, 2];
const FLAGS = ["sprouts", "thorns", "leaves", "stamens", "heart"];

export const nearest = (list, v) => list.reduce((best, x, i) => (abs(x - v) < abs(list[best] - v) ? i : best), 0);
const quarter = (v) => clamp(round(v * 4), 0, 8),
	stepOf = (k, v) => (isTime(k) ? nearest(SLOW, v) : round((v - SLIDERS[k][0]) / SLIDERS[k][2])),
	valueAt = (k, i) => {
		const [least, most, by] = SLIDERS[k];
		return isTime(k) ? SLOW[min(i, SLOW.length - 1)] : +clamp(least + by * i, least, most).toFixed(2);
	};

export const wordOf = ({ types, tunes, inks, tree }) =>
	"a" +
	KINDS.map((id) => {
		const g = tunes[id];
		return [
			TYPES.indexOf(types[id]).toString(36), nearest(SIZES, g.size), quarter(g.turns), quarter(g.tokens), quarter(g.waiting),
			SIDES.indexOf(g.sides) + 1, FLAGS.reduce((sum, f, i) => sum + (g[f] ? 1 << i : 0), 0).toString(36),
		].join("");
	}).join("") +
	"." +
	inks.map((c) => c.slice(1)).join("") +
	"." +
	NAMES.filter((k) => tree[k] !== undefined).map((k) => stepOf(k, tree[k]).toString(36).padStart(2, "0")).join("");

export function lookOf(word) {
	const m = /^a([0-9a-z]{49})\.([0-9a-f]{48})\.((?:[0-9a-z]{2}){10,16})$/.exec(String(word));
	if (!m) return null;
	const types = {}, tunes = {};
	KINDS.forEach((id, i) => {
		const [t, size, turns, tokens, waiting, sides, on] = m[1].slice(7 * i, 7 * i + 7), form = TYPES[parseInt(t, 36)] || "lantern",
			flags = parseInt(on, 36);
		types[id] = form === "none" && !EXTRA.has(id) ? EVENTS.find((f) => f.id === id).before : form;
		tunes[id] = {
			size: SIZES[+size] || 1, turns: clamp(+turns / 4 || 0, 0, 2), tokens: clamp(+tokens / 4 || 0, 0, 2),
			waiting: clamp(+waiting / 4 || 0, 0, 2), sides: SIDES[+sides - 1] || 0,
			...Object.fromEntries(FLAGS.map((f, j) => [f, !!(flags & (1 << j))])),
		};
	});
	return {
		types, tunes, inks: m[2].match(/.{6}/g).map((c) => "#" + c),
		tree: Object.fromEntries(
			NAMES.slice(0, m[3].length / 2).map((k, i) => [k, valueAt(k, parseInt(m[3].slice(2 * i, 2 * i + 2), 36))]),
		),
	};
}

export const SETS = [
	{ name: "Neon", inks: "19e3ff ff2eb4 ffe03d a05cff 2dff8a ff3324 3d7bff ff9124" },
	{ name: "Ice and rose", inks: "ff6fa5 8fe9ff fff3c4 5a6cff 2fd6a0 ff3040 1f9bff c98cff" },
	{ name: "Ember", inks: "ff8a1a ff2e5d ffe04a b03cff ffc0a8 b80f28 ff6ae0 7466ff" },
	{ name: "Reef", inks: "12d6c5 ff6a55 ffe28a 3f7dff 7cf06b ff3d8b 1fa2ff c58bff" },
	{ name: "Meadow", inks: "ff5fb0 6cf04a ffd84a 7a6cff 19d9a0 ff6a2e 3fb8ff e9ffb0" },
	{ name: "Dusk", inks: "b18cff ff8a5c ffcf70 5a6bff ff5c9a 58d0e8 8a3cff ffe9d2" },
	{ name: "Candy", inks: "ff6ad5 5ce1ff fff07a a77bff 7dffb0 ff5a5a 4f8dff ffb35c" },
	{ name: "Gold and steel", inks: "ffc53d 8fbcff ff6a2e f0f2f8 3f6dff b0702c 3fd8c0 ff3d6a" },
].map(({ name, inks }) => ({ name, inks: inks.split(" ").map((c) => "#" + c) }));
const inksOf = (name) => SETS.find((s) => s.name === name).inks;
export const FIRST = SETS[0].inks;
export const asInks = (v) =>
	Array.isArray(v) && v.length === 8 && v.every((c) => typeof c === "string" && /^#[0-9a-f]{6}$/.test(c)) ? [...v] : null;

const preset = (name, types, tunes, inks, tree) => {
	const { all, ...own } = tunes;
	return {
		name, types: Object.fromEntries(KINDS.map((id, i) => [id, types[i]])),
		tunes: Object.fromEntries(KINDS.map((id) => [id, { ...PLAINLY, ...all, ...own[id] }])), inks: inksOf(inks),
		tree: {
			sign: 0.85, wild: 1, thick: 0.65, twist: 2, wood: 0.3, shade: 1.5, flow: 1.6, glow: 0.1, stars: 1, back: 1, pace: 1.1, ...tree,
		},
	};
};
export const PRESETS = [
	preset("Tree of today", KINDS.map((id) => EVENTS.find((f) => f.id === id).before), {}, "Neon", { sign: 1.05, wild: 1.6 }),
	preset(
		"Crystal garden", ["pyramid", "simpleGlobe", "simpleCage", "lantern", "forks", "plumes", "shell"], {}, "Neon",
		{ sign: 1.05, wild: 1.6 },
	),
	preset(
		"Peacock", ["plumes", "star", "frames", "forks", "simpleBurst", "globe", "shell"],
		{ pr: { size: 1.2, tokens: 1.25 }, task: { sides: 5 } }, "Reef", { wild: 1.4, twist: 2.5, glow: 0.15 },
	),
	preset(
		"City of towers", ["tower", "pyramid", "frames", "globe", "simpleStar", "star", "shell"],
		{ pr: { turns: 0.75, tokens: 1.25 }, local: { sides: 4 }, task: { sides: 4, tokens: 1.25 } }, "Gold and steel",
		{ wild: 0.35, twist: 1, thick: 0.8, wood: 0.45, stars: 1.5 },
	),
	preset(
		"Night of lanterns", ["lantern", "simpleGlobe", "simpleCage", "frames", "simpleBurst", "plumes", "shell"],
		{ pr: { size: 1.2, tokens: 0.5 }, task: { tokens: 1.5, waiting: 1.5 } }, "Ember", { wild: 1.8, twist: 3, glow: 0.35, back: 0.6 },
	),
	preset(
		"Frost", ["star", "simpleStar", "frames", "tower", "forks", "pyramid", "shell"],
		{ pr: { sides: 6 }, task: { sides: 6, tokens: 0.5 }, push: { sides: 6 } }, "Ice and rose",
		{ wild: 0.7, twist: 1.5, thick: 0.5, wood: 0.5, stars: 2, back: 0.7 },
	),
	preset(
		"Fireworks", ["forks", "star", "plumes", "globe", "simpleBurst", "lantern", "shell"],
		{ pr: { tokens: 1.5, sides: 5 }, local: { tokens: 1.75 }, task: { sides: 8 } }, "Candy",
		{ wild: 1.2, thick: 0.45, flow: 2.4, glow: 0.3, back: 0.5 },
	),
	preset(
		"Winding vines", ["frames", "pyramid", "tower", "plumes", "simpleBurst", "lantern", "shell"],
		{ all: { waiting: 2 }, task: { size: 1.2, tokens: 1.25 } }, "Meadow", { wild: 2.6, twist: 4, thick: 0.6, glow: 0.2 },
	),
].map((p) => ({ name: p.name, word: wordOf(p) }));

export const OPENING =
	"ab54440v154440v254440v754440v854440v954440va54440v.63b37433e3f041aefebfb0fee843ddfcb8aedd8d00e0d11a.0h0w0b14060f0g020k0k0m070h0q";
export const OPENING_COLOR = 1;

export const MANY = 200, LONGEST = 28;
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
export const isOwn = (o) => Array.isArray(o) && typeof o[0] === "string" && typeof o[1] === "string" && !!lookOf(o[1]);
export function nameFor(typed) {
	const name = typed.replace(/\s+/g, " ").trim().slice(0, LONGEST).trim();
	return PRESETS.some((p) => same(p.name, name)) ? name + ", mine" : name;
}
export const saved = (list, name) => list.find((o) => Array.isArray(o) && same(String(o[0]), name));
export function withOwn(list, name, word) {
	const old = saved(list, name);
	if (!word) return list.filter((o) => o !== old);
	return old ? list.map((o) => (o === old ? [name, word] : o)) : [...list, [name, word]];
}

// Colors as the eye sees them (Oklab): lightness 0 to 1, strength 0 to STRONG, hue in turns.
export const STRONG = 0.32;
const curved = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055),
	straight = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
function labOf(hex) {
	const [r, g, b] = [1, 3, 5].map((i) => straight(parseInt(hex.slice(i, i + 2), 16) / 255)),
		l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
		s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	return [
		0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
		0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
	];
}
export function inkOf(light, strength, hue) {
	for (let c = strength; ; c -= 0.01) {
		const a = c * Math.cos(2 * PI * hue), b = c * Math.sin(2 * PI * hue), l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3,
			s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3,
			rgb = [
				4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
				-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
			];
		if (c > 0 && !rgb.every((v) => v > -0.003 && v < 1.003)) continue;
		return ("#" + rgb.map((v) => round(255 * curved(clamp(v, 0, 1))).toString(16).padStart(2, "0")).join(""));
	}
}
export function mixOf(hex) {
	const [light, a, b] = labOf(hex);
	return { light, strength: hypot(a, b), hue: (Math.atan2(b, a) / (2 * PI) + 1) % 1 };
}
export function apart(inks) {
	const all = inks.map(labOf);
	let least = Infinity;
	for (let i = 0; i < all.length; i++)
		for (let j = i + 1; j < all.length; j++)
			least = min(least, hypot(...all[i].map((v, k) => v - all[j][k])));
	return least;
}

const one = (list) => list[Math.floor(random() * list.length)];
export function anyFlowers() {
	const pool = Object.keys(FORMS).map((f) => [random() + (FORMS[f].simple ? 0.35 : 0), f]).sort((a, b) => a[0] - b[0]).map(([, f]) => f),
		strength = () => one([0.5, 0.75, 1, 1, 1.25, 1.5, 2]);
	return {
		types: Object.fromEntries(KINDS.map((id, i) => [id, pool[i]])),
		tunes: Object.fromEntries(
			KINDS.map((id) => [
				id,
				{
					size: one([0.7, 0.8, 0.9, 1, 1, 1.2, 1.4]), turns: strength(), tokens: strength(), waiting: one([0, 0.5, 1, 1, 1.5, 2]),
					sides: random() < 0.5 ? 0 : one(SIDES), ...Object.fromEntries(FLAGS.map((f) => [f, random() < 0.65])),
				},
			]),
		),
	};
}
export function anyInks() {
	let best = null, most = 0;
	for (let i = 0; i < 60 && most <= 0.14; i++) {
		const from = random(), way = one([0.618, 0.382, 0.125, 0.236]), soft = random() < 0.3 ? 0.6 : 1,
			inks = Array.from({ length: 8 }, (_, k) =>
				inkOf(0.66 + 0.24 * random(), (0.12 + 0.17 * random()) * soft, from + k * way + 0.05 * (random() - 0.5)),
			),
			far = apart(inks);
		if (far > most) [best, most] = [inks, far];
	}
	return best;
}
// Chance leaves Bud grow time alone: it is not how the tree looks.
const READABLE = {
	sign: [0.6, 1.3], wild: [0, 2.6], thick: [0.4, 1.1], twist: [0.5, 4.5], wood: [0.15, 0.8], shade: [0.6, 2.6], flow: [0.6, 2.8],
	glow: [0, 0.5], stars: [0.2, 2], back: [0.2, 1.8], pace: [0, 4.5], growS: [2, 7], heightPx: [320, 700], turn: [0.5, 5],
};
export const anyTree = () =>
	Object.fromEntries(
		Object.entries(READABLE).map(([k, [a, b]]) => {
			const v = a + (b - a) * random();
			return [k, k === "growS" ? SLOW[round(v)] : valueAt(k, stepOf(k, v))];
		}),
	);
