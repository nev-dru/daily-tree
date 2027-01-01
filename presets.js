// The tabs Presets and Colors of the menu, the buttons that randomize, and the arrow that takes a change back.
import {
	LONGEST,
	MANY,
	PRESETS,
	SETS,
	STRONG,
	anyFlowers,
	anyInks,
	anyTree,
	inkOf,
	isOwn,
	lookOf,
	mixOf,
	nameFor,
	saved,
	withOwn,
	wordOf,
} from "./looks";

const FACES = ["pr", "task", "push", "answer"], STEPS = 60,
	MIX = [["hue", "Hue", 0, 360, 1 / 360], ["strength", "Strength", 0, 100, STRONG / 100], ["light", "Lightness", 35, 100, 1 / 100]],
	CHANCE = {
		flowers: ["Randomize flowers", () => anyFlowers()], colors: ["Randomize colors", () => ({ inks: anyInks() })],
		tree: ["Randomize tree", () => ({ tree: anyTree() })],
		all: ["Randomize everything", () => ({ ...anyFlowers(), inks: anyInks(), tree: anyTree() })],
	};
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const canvas = '<canvas aria-hidden="true"></canvas>',
	cross =
		'<svg viewBox="0 0 16 16" width="12" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';

export function presetsOf(root, garden, tree) {
	const $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
	const word = () => wordOf(tree.look());
	let own = Array.isArray(tree.kept) ? tree.kept : [], ink = -1, mix = null;

	const steps = [];
	let last = "", at = 0, held = false;
	function step(what, slider = "", more = {}) {
		const now = performance.now();
		if (slider && slider === last && (held || now - at < 1200)) {
			held = true;
			at = now;
			return;
		}
		last = slider;
		held = !!slider;
		at = now;
		steps.push({ what, word: word(), ...more });
		if (steps.length > STEPS) steps.shift();
	}
	$(".dials").addEventListener(
		"change",
		() => {
			held = false;
			at = performance.now();
		},
		true,
	);
	const nextBack = () => {
		const now = word();
		return steps.findLast((s) => s.own || s.shows || s.word !== now);
	};
	function back() {
		const s = nextBack();
		if (!s) return;
		steps.length = steps.indexOf(s);
		last = "";
		if (s.own) keep(withOwn(own, ...s.own));
		else tree.put({ ...lookOf(s.word), shows: s.shows });
		read();
		if (!nextBack()) $('[role="tab"][aria-selected="true"]').focus({ preventScroll: true });
	}
	$(".takeback").onclick = back;

	for (const b of $$("[data-any]"))
		b.onclick = () => {
			const [what, make] = CHANCE[b.dataset.any];
			step(what);
			tree.put(make());
		};

	function keep(list) {
		own = list;
		tree.keep(own);
	}
	const mine = () => own.filter(isOwn);
	// A preset is in use for as long as nothing in it was changed. One that says nothing of a slider fits any place of it.
	function using() {
		const now = word();
		return (mine().find(([, w]) => now.startsWith(w))?.[0] ?? (PRESETS.find((p) => now.startsWith(p.word)) || { name: "" }).name);
	}
	const row = (name, w, yours) =>
		`<div class="look"><button type="button" class="opt" data-word="${w}" data-name="${esc(name)}"><span>${esc(name)}</span><span class="three">${canvas.repeat(FACES.length)}</span></button>${yours ? `<button type="button" class="lose" data-lose="${esc(name)}" aria-label="Delete the preset ${esc(name)}" title="Delete">${cross}</button>` : ""}</div>`;
	let listed = "";
	function shelf() {
		const now = JSON.stringify(mine());
		if (now === listed) return;
		listed = now;
		$(".shelf").innerHTML =
			PRESETS.map((p) => row(p.name, p.word)).join("") + `<p class="part">${mine().length ? "Yours" : "Yours: none saved yet"}</p>` +
			mine().map(([name, w]) => row(name, w, true)).join("");
		for (const b of $$("[data-word]"))
			b.onclick = () => {
				step(b.dataset.name);
				tree.put(lookOf(b.dataset.word));
			};
		for (const b of $$("[data-lose]"))
			b.onclick = () => {
				const name = b.dataset.lose, i = $$("[data-lose]").indexOf(b);
				step(`Delete ${name}`, "", { own: [name, saved(own, name)[1]] });
				keep(withOwn(own, name, null));
				said(`${name} is deleted. The arrow at the top brings it back.`);
				read();
				($$("[data-lose]")[Math.min(i, mine().length - 1)] || $(".keep")).focus({ preventScroll: true });
			};
		painted = "";
	}
	let painted = "";
	function paint() {
		if ($(".shelf").offsetWidth === 0) return;
		const events = FACES.map((id) => garden.sizeAt(id, 0.6)), now = JSON.stringify([listed, events]);
		if (now === painted) return;
		painted = now;
		for (const b of $$("[data-word]")) {
			const { types, tunes, inks } = lookOf(b.dataset.word);
			b.querySelectorAll("canvas").forEach((c, i) =>
				garden.picture(
					c, c.clientWidth, c.clientWidth, { ...events[i], form: types[FACES[i]], tune: tunes[FACES[i]] },
					{ size: 1.1, reach: 2.1, stem: false, ink: inks[i] },
				),
			);
		}
	}
	const said = (words) => ($(".told").textContent = words), field = $(".naming input");
	function naming(on) {
		$(".naming").hidden = !on;
		$(".keep").setAttribute("aria-expanded", on);
		said("");
		if (on) {
			field.value = "";
			field.focus();
			field.scrollIntoView({ block: "nearest" });
		} else $(".keep").focus({ preventScroll: true });
	}
	function save() {
		const name = nameFor(field.value);
		if (!name) return field.focus();
		const old = saved(own, name);
		if (!old && mine().length >= MANY) return said(`There is room for ${MANY} presets. Delete one first.`);
		if (old && old[1] !== word()) step(`Save ${name} again`, "", { own: old });
		keep(withOwn(own, name, word()));
		naming(false);
		said(`Saved as ${name}.`);
		read();
	}
	field.maxLength = LONGEST;
	$(".keep").onclick = () => naming($(".naming").hidden);
	$(".never").onclick = () => naming(false);
	$(".kept").onclick = save;
	field.onkeydown = (e) => {
		if (e.key === "Enter") save();
		else if (e.key === "Escape") naming(false);
		else return;
		e.preventDefault();
		e.stopPropagation();
	};

	$(".inks").innerHTML = SETS[0].inks.map((_, i) => `<button type="button" data-ink="${i}" aria-pressed="false"></button>`).join("");
	$(".mix").innerHTML = MIX.map(
		([k, name, least, most]) =>
			`<label class="pull">${name}<input type="range" data-mix="${k}" min="${least}" max="${most}" step="1"><output></output></label>`,
	).join("");
	$(".sets").innerHTML = SETS.map(
		({ name, inks }, i) =>
			`<button type="button" class="opt" data-set="${i}"><span>${name}</span><span class="dots">${inks.map((c) => `<i style="background:${c}"></i>`).join("")}</span></button>`,
	).join("");
	for (const b of $$("[data-ink]"))
		b.onclick = () => {
			ink = ink === +b.dataset.ink ? -1 : +b.dataset.ink;
			mix = null;
			read();
		};
	for (const s of $$("[data-mix]"))
		s.oninput = () => {
			const [, name, , , worth] = MIX.find(([k]) => k === s.dataset.mix), inks = [...tree.look().inks];
			step(`${name} of color ${ink + 1}`, "ink" + ink + name);
			mix[s.dataset.mix] = s.value * worth;
			inks[ink] = mix.hex = inkOf(mix.light, mix.strength, mix.hue);
			tree.put({ inks });
		};
	for (const b of $$("[data-set]"))
		b.onclick = () => {
			const { name, inks } = SETS[b.dataset.set];
			step(name);
			tree.put({ inks });
		};
	const listOf = (names) => names.slice(0, 4).join(", ") + (names.length > 4 ? ` and ${names.length - 4} more` : "");
	function colors() {
		const { inks } = tree.look(), way = $(".by").selectedOptions[0].textContent;
		$$("[data-ink]").forEach((b, i) => {
			const who = tree.owners(i);
			b.style.background = inks[i];
			b.setAttribute("aria-pressed", i === ink);
			b.setAttribute("aria-label", `Color ${i + 1}${who.length ? ": " + listOf(who) : ""}`);
		});
		const who = ink < 0 ? [] : tree.owners(ink);
		$(".whose").textContent =
			ink < 0 ? "Press a color to change it." : who.length ? `${way}: ${listOf(who)}` : `${way}: nothing has this color.`;
		$(".mix").hidden = ink < 0;
		for (const b of $$("[data-set]")) b.setAttribute("aria-pressed", SETS[b.dataset.set].inks.join() === inks.join());
		if (ink < 0) return;
		if (!mix || mix.hex !== inks[ink]) mix = { ...mixOf(inks[ink]), hex: inks[ink] };
		for (const [k, , , , worth] of MIX) {
			const s = $(`[data-mix="${k}"]`), v = Math.round(mix[k] / worth);
			s.value = v;
			s.nextSibling.textContent = v + (k === "hue" ? "°" : "%");
		}
	}

	function read(lost) {
		if (lost) painted = "";
		if ($(".dials").hidden) return;
		const next = nextBack(), name = using();
		$(".takeback").disabled = !next;
		$(".takeback").title = next ? `Take back: ${next.what}` : "Nothing to take back";
		$(".takeback").setAttribute("aria-label", $(".takeback").title);
		$(".using").innerHTML = name ? `Now: <b>${esc(name)}</b>` : "Now: your own mix, not saved";
		shelf();
		for (const b of $$("[data-word]")) b.setAttribute("aria-pressed", b.dataset.name === name);
		colors();
		paint();
	}
	return {
		step, read,
		take(list, first) {
			const kept = Array.isArray(list) ? list : [], late = first ? mine().filter(([name]) => !saved(kept, name)) : [];
			if (late.length) keep([...kept, ...late]);
			else own = kept;
			read();
		},
	};
}
