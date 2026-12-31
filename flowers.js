// The tab Flowers of the menu. It changes what marks.js holds and tells the tree, which draws all the pictures.
import { SIZES, nearest } from "./looks";
import { EVENTS, EXTRA, FORMS, kindOf, picked, tokensOf, tune } from "./marks";
const { floor, max, min, round, sqrt } = Math;

const eventAt = (id) => EVENTS.find((f) => f.id === id), lower = (s) => s.replace(/^./, (c) => c.toLowerCase());
const PULL = [["size", 9, null], ["turns", 8, 0], ["tokens", 8, 1], ["waiting", 8, 3]];
const stepOf = (k, v) => (k === "size" ? nearest(SIZES, v) : round(v * 4)), valueAt = (k, i) => (k === "size" ? SIZES[i] : i / 4);
const TICKS = [
	["sprouts", "Curls: your replies"], ["thorns", "Thorns: failed runs"], ["leaves", "Panes: cards"], ["stamens", "Gold rods: reviews"],
	["heart", "Ring: high priority"],
];
const AGES = [0, 0.25, 0.5, 0.75, 0.9, 0.98], THREE = [0, 0.5, 0.98];
const bulk = (e) => (e.k === "push" ? 2.9 : 2.9 + 3.6 * sqrt(max(0, min(480, e.m || 0)) / 480)),
	beside = (l) => {
		const most = max(...l.map(bulk));
		return l.map((e) => sqrt(bulk(e) / most));
	};
const canvas = '<canvas aria-hidden="true"></canvas>',
	arrow =
		'<svg viewBox="0 0 16 16" width="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';

export function flowersOf(root, tree) {
	const $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
	const menu = $(".dials"), pane = $(".kinds"), list = $(".types");
	let tab = "flowers", shown = false, kind = "", age = -1, word = "", gone = false;

	pane.innerHTML =
		'<div class="go"><button type="button" data-any="flowers">Randomize flowers</button></div>' +
		EVENTS.map(
			(f) =>
				`<div class="ev"><button type="button" class="pick" data-kind="${f.id}" aria-expanded="false">${canvas}<span>${f.short || f.what}</span></button><button type="button" class="drop" data-type="${f.id}" aria-haspopup="dialog" aria-expanded="false"><span></span>${arrow}</button></div>`,
		).join("") +
		`<div class="how" hidden><div class="ages">${AGES.map((_, i) => `<button type="button" data-age="${i}" aria-pressed="false">${canvas}<span></span><span></span></button>`).join("")}</div><div class="where"><p aria-live="polite"></p><button type="button" class="whole" hidden>Whole tree</button></div><div class="pulls">${PULL.map(([k, most]) => `<label class="pull" data-pull="${k}"><span></span><input type="range" min="0" max="${most}" step="1"><output></output></label>`).join("")}<label class="pull sides"><span>Sides</span><select><option value="0">By model</option>${[3, 4, 5, 6, 8].map((n) => `<option value="${n}">Always ${n}</option>`).join("")}</select></label></div><div class="ticks">${TICKS.map(([k, says]) => `<label><input type="checkbox" data-tick="${k}">${says}</label>`).join("")}</div><button type="button" class="forall">Use these settings for all seven</button><p class="plainly">A simple bud grows only in size, by the time the work took.</p></div>`;

	let kinds = null;
	const FIELDS = ["tu", "s", "y", "re", "fa", "rw", "ca", "m"];
	function gather() {
		if (kinds) return kinds;
		kinds = {};
		for (const e of tree.record()) (kinds[kindOf(e)] ||= []).push(e);
		for (const [id, l] of Object.entries(kinds)) {
			const usual = (k) => {
				const n = new Map();
				for (const e of l) if (e[k]) n.set(e[k], (n.get(e[k]) || 0) + 1);
				return ([...n].sort((a, b) => b[1] - a[1])[0] || [])[0];
			};
			kinds[id] = {
				k: l[0].k, sub: l[0].sub, mo: usual("mo"), p: usual("p"),
				urgent: l.filter((e) => e.pr != null && e.pr < 2).length > 0.05 * l.length,
				// a number the record did not keep is left out, and is no zero
				kept: Object.fromEntries(FIELDS.map((k) => [k, l.map((e) => e[k]).filter((v) => v != null).sort((a, b) => a - b)])),
			};
		}
		return kinds;
	}
	function sizeAt(id, q) {
		const l = gather()[id];
		if (!l) {
			const [k, sub] = EXTRA.has(id) ? ["push", id] : id === "answer" ? ["task", id] : [id];
			return { k, sub, pr: 2, tu: round(1 + 20 * q), s: 1e6 + 4e7 * q, m: 5 + 120 * q, example: true };
		}
		const e = { k: l.k, sub: l.sub, mo: l.mo, p: l.p, pr: q > 0.9 && l.urgent ? 1 : 2 };
		for (const [k, v] of Object.entries(l.kept)) {
			if (!v.length) {
				e[k] = null;
				continue;
			}
			const x = q * (v.length - 1), i = floor(x), n = v[i] + (x - i) * ((v[i + 1] ?? v[i]) - v[i]);
			e[k] = k === "s" ? n : round(n);
		}
		e.bare = e.tu == null;
		e.tu = max(1, e.tu || 0);
		return e;
	}
	const first = (e) => ({
			...e, tu: 1, s: e.s == null ? null : min(e.s, 4e5), y: 0, re: 0, fa: 0, rw: 0, ca: 0, pr: 2, m: e.m && min(e.m, 2),
		}),
		stage = (id, i) => (i ? sizeAt(id, AGES[i]) : first(sizeAt(id, 0)));

	let jobs = [], raf = 0;
	function work() {
		raf = 0;
		const t0 = performance.now();
		while (jobs.length && performance.now() - t0 < 9) {
			const { c, w, h, e, o } = jobs.shift();
			if (c.isConnected && c.offsetWidth) tree.portrait(c, w, h, e, o);
		}
		if (jobs.length && !gone) raf = requestAnimationFrame(work);
	}
	function picture(c, w, h, e, o) {
		jobs = jobs.filter((j) => j.c !== c);
		jobs.push({ c, w, h, e, o });
		if (!raf) raf = requestAnimationFrame(work);
	}
	const drawn = new Map(), fresh = (what, key) => drawn.get(what) !== key && !!drawn.set(what, key),
		looks = (id) => [picked[id], tune[id]];
	function faces() {
		for (const b of $$("[data-kind]")) {
			const id = b.dataset.kind, c = b.querySelector("canvas");
			if (picked[id] === "none" || !c.offsetWidth || !fresh(id, JSON.stringify([looks(id), tree.colors()]))) continue;
			picture(c, 24, 24, sizeAt(id, 0.6), { reach: 2.05, stem: false });
		}
	}
	function growing() {
		if (!kind) return;
		const w = floor($(".ages canvas").clientWidth), h = round(w * 0.84);
		if (w < 20 || !fresh("ages", JSON.stringify([kind, looks(kind), w, tree.colors()]))) return;
		const l = AGES.map((_, i) => stage(kind, i)), size = beside(l);
		$$("[data-age]").forEach((b, i) => {
			const e = l[i], [turns, tokens] = b.querySelectorAll("span");
			turns.textContent = e.bare || e.example ? "" : e.tu + (e.tu === 1 ? " turn" : " turns");
			tokens.textContent = e.s == null || e.example ? "" : tokensOf(e.s).replace("under ", "<");
			b.setAttribute(
				"aria-label",
				`See ${[turns, tokens].map((x) => x.textContent).filter(Boolean).join(", ") || `size ${i + 1} of ${AGES.length}`} in the tree`,
			);
			picture(b.querySelector("canvas"), w, h, e, { size: size[i] * tune[kind].size ** 0.6 });
		});
	}
	const draw = () => {
		if (!api.open || !list.hidden) return;
		faces();
		growing();
	};

	function read(again = true) {
		if (again) {
			kinds = null;
			drawn.clear();
		}
		if (picked[kind] === "none") kind = "";
		for (const b of $$("[data-kind]")) {
			const id = b.dataset.kind;
			b.setAttribute("aria-expanded", id === kind);
			b.disabled = picked[id] === "none";
		}
		for (const b of $$("[data-type]")) {
			const id = b.dataset.type, name = picked[id] === "none" ? "Not shown" : FORMS[picked[id]].name;
			b.firstChild.textContent = name;
			b.setAttribute("aria-label", `Flower for ${lower(eventAt(id).what)}: ${name}`);
		}
		const how = $(".how");
		how.hidden = !kind;
		if (kind) {
			const row = $(`[data-kind="${kind}"]`).parentNode, type = FORMS[picked[kind]], g = tune[kind];
			if (row.nextSibling !== how) row.after(how);
			for (const [k, , rule] of PULL) {
				const l = $(`[data-pull="${k}"]`);
				l.hidden = !!type.simple && k !== "size";
				if (l.hidden) continue;
				l.querySelector("span").textContent = rule === null ? "Size" : type.grows[rule];
				l.querySelector("input").value = stepOf(k, g[k]);
				l.querySelector("output").textContent = g[k] ? round(g[k] * 100) + "%" : "off";
			}
			for (const s of [".sides", ".ticks", ".forall"]) $(s).hidden = !!type.simple;
			$(".plainly").hidden = !type.simple;
			$(".sides select").value = g.sides;
			for (const c of $$("[data-tick]")) c.checked = g[c.dataset.tick];
			for (const b of $$("[data-age]")) b.setAttribute("aria-pressed", +b.dataset.age === age);
			$(".where p").textContent =
				word ||
				(gather()[kind]
					? "Press a picture to see that size in the tree."
					: "These pictures are examples, not work from your record.");
			$(".whole").hidden = age < 0;
		}
		requestAnimationFrame(draw);
	}
	// The pictures answer at once. Laying the whole tree out again takes longer, so the tree follows when the slider rests.
	let resting = 0;
	const settle = () => {
		clearTimeout(resting);
		if (!resting) return;
		resting = 0;
		tree.changed(age < 0 ? null : stage(kind, age));
	};
	const named = () => eventAt(kind).short || eventAt(kind).what;
	function turned(k, v, slider) {
		tree.step(named(), slider && kind + k);
		tune[kind][k] = v;
		read(false);
		clearTimeout(resting);
		resting = setTimeout(settle, 160);
	}
	function leave() {
		if (age < 0) return;
		age = -1;
		word = "";
		tree.leave();
	}
	function press(id) {
		settle();
		leave();
		word = "";
		kind = kind === id ? "" : id;
		read(false);
		if (kind)
			pane.scrollTop += $(`[data-kind="${id}"]`).getBoundingClientRect().top - pane.getBoundingClientRect().top - 3;
	}
	function see(i) {
		settle();
		const e = tree.try(kind, stage(kind, i));
		age = e ? i : -1;
		word = e ? `${e.key} shows this size in the tree for now.` : "None of these stand in this view of the tree.";
		read(false);
	}
	for (const b of $$("[data-kind]")) b.onclick = () => press(b.dataset.kind);
	for (const b of $$("[data-type]")) b.onclick = () => (list.hidden ? open(b, b.dataset.type) : shut());
	for (const b of $$("[data-age]")) b.onclick = () => see(+b.dataset.age);
	for (const [k] of PULL) {
		const s = $(`[data-pull="${k}"] input`);
		s.oninput = () => turned(k, valueAt(k, +s.value), true);
		s.onchange = settle;
	}
	for (const c of $$("[data-tick]")) c.onchange = () => turned(c.dataset.tick, c.checked);
	$(".sides select").onchange = (e) => turned("sides", +e.target.value);
	$(".forall").onclick = () => {
		tree.step("Settings for all seven");
		for (const { id } of EVENTS) if (id !== kind) Object.assign(tune[id], tune[kind]);
		read(false);
		resting = 1;
		settle();
	};
	$(".whole").onclick = () => {
		leave();
		read(false);
		$(`[data-kind="${kind}"]`).focus({ preventScroll: true });
	};

	let opener = null;
	const behind = () => [$(".head"), pane];
	function shut() {
		if (!opener) return;
		list.hidden = true;
		list.querySelector(".all").replaceChildren();
		for (const e of behind()) e.inert = false;
		opener.setAttribute("aria-expanded", "false");
		if (shown) opener.focus({ preventScroll: true });
		opener = null;
		read(false);
	}
	function open(from, id) {
		settle();
		leave();
		opener = from;
		from.setAttribute("aria-expanded", "true");
		const title = `Flower for ${lower(eventAt(id).what)}`, all = list.querySelector(".all"), was = eventAt(id).before;
		list.querySelector(".title").textContent = title;
		list.setAttribute("aria-label", title);
		const row = (f, name) =>
			`<button type="button" class="opt" data-form="${f}" aria-pressed="${picked[id] === f}"><span>${name}${f === was ? "<em>as before</em>" : ""}</span>${f === "none" ? "" : `<span class="three">${canvas.repeat(3)}</span>`}</button>`;
		all.innerHTML =
			(EXTRA.has(id) ? row("none", "Not shown") : "") + Object.entries(FORMS).map(([f, { name }]) => row(f, name)).join("");
		list.hidden = false;
		for (const e of behind()) e.inert = true;
		const l = THREE.map((q) => sizeAt(id, q)), size = beside(l);
		for (const b of all.children) {
			const form = b.dataset.form;
			b.querySelectorAll("canvas").forEach((c, i) =>
				picture(c, 48, 48, { ...l[i], form, tune: tune[id] }, { size: size[i] * tune[id].size ** 0.6 }),
			);
			b.onclick = () => {
				for (const o of all.children) o.setAttribute("aria-pressed", o === b);
				if (picked[id] === form) return;
				tree.step(eventAt(id).short || eventAt(id).what);
				picked[id] = form;
				read(false);
				tree.changed();
			};
		}
		const on = all.querySelector('[aria-pressed="true"]') || all.firstChild;
		on.focus({ preventScroll: true });
		all.scrollTop = max(0, on.offsetTop - all.offsetTop - 60);
	}
	$(".shut").onclick = shut;
	list.addEventListener("keydown", (e) => {
		if (e.key === "Escape") {
			e.preventDefault();
			e.stopPropagation();
			shut();
			return;
		}
		const l = [...list.querySelectorAll(".opt")], i = l.indexOf(document.activeElement),
			to = { ArrowDown: i + 1, ArrowUp: i - 1 }[e.key];
		if (to === undefined || i < 0) return;
		e.preventDefault();
		(l[to] || l[i]).focus();
	});

	const at = {};
	function turn(name) {
		shut();
		settle();
		const scroller = () => $(`[data-pane="${tab}"]`);
		at[tab] = scroller().scrollTop;
		if (name !== tab) leave();
		tab = name;
		for (const b of $$("[data-tab]")) {
			const on = b.dataset.tab === name;
			b.setAttribute("aria-selected", on);
			b.tabIndex = on ? 0 : -1;
		}
		menu.dataset.tab = name;
		for (const p of $$("[data-pane]")) p.hidden = p.dataset.pane !== name;
		scroller().scrollTop = at[name] || 0;
		tree.attend();
		read();
		tree.also();
	}
	const tabs = $$("[data-tab]");
	tabs.forEach((b, i) => {
		b.onclick = () => turn(b.dataset.tab);
		b.onkeydown = (e) => {
			const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
			if (to === undefined) return;
			e.preventDefault();
			const next = tabs[(to + tabs.length) % tabs.length];
			next.focus();
			turn(next.dataset.tab);
		};
	});
	const wide = new ResizeObserver(() => draw());
	wide.observe(pane);

	const api = {
		get open() {
			return shown && (tab === "flowers" || tab === "presets");
		},
		show(on) {
			shown = on;
			if (on) return turn(tab);
			settle();
			shut();
			age = -1;
			word = "";
			tree.attend();
		},
		get moving() {
			return !!resting;
		},
		read(lost) {
			read();
			tree.also(lost);
		},
		still() {
			clearTimeout(resting);
			resting = 0;
		},
		picture, sizeAt,
		left() {
			if (age < 0) return;
			age = -1;
			word = "";
			read(false);
		},
		end() {
			gone = true;
			clearTimeout(resting);
			cancelAnimationFrame(raf);
			wide.disconnect();
		},
	};
	return api;
}
