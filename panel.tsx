import { memo, useEffect, useRef, useState } from "react";
import type { PanelProps, StoreValue } from "@infinitary/contracts";
import styles from "./panel.css";
import { type Look, type TreeHost, opening, plant } from "./tree.js";

const LOOK = "look";
const DAYS = "days";
const FLOWERS = "flowers";
const COLORS = "colors";
const PRESETS = "presets";

const lookOf = (value: StoreValue | undefined): Look | null =>
	value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Look) : null;
const daysOf = (value: StoreValue | undefined): number | null => (typeof value === "number" ? value : null);

type Kept = {
	look: Look | null;
	days: number | null;
	flowers: StoreValue | undefined;
	inks: StoreValue | undefined;
	presets: StoreValue | undefined;
};

const Icon = ({ d }: { d: string }) => (
	<svg viewBox="0 0 16 16" width="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">
		<path d={d} />
	</svg>
);

const pane = (id: string) => ({ role: "tabpanel", id: "pane-" + id, "aria-labelledby": "tab-" + id, "data-pane": id });

const ColorBy = () => (
	<label>
		Color by
		<select className="by" defaultValue="0">
			<option value="0">Project</option>
			<option value="1">Type</option>
			<option value="2">Model</option>
			<option value="3">Time taken</option>
			<option value="4">Tokens used</option>
			<option value="5">Waiting on you</option>
		</select>
	</label>
);

const Ground = memo(function Ground({ onReady }: { onReady: (root: HTMLElement) => () => void }) {
	const root = useRef<HTMLDivElement>(null);
	useEffect(() => (root.current ? onReady(root.current) : undefined), [onReady]);
	return (
		<div className="tree" ref={root}>
			<div className="sky">
				<canvas className="art" tabIndex={0} role="img" aria-label="The days as a tree of light" />
				<canvas className="words" aria-hidden="true" />
				<div className="zoom">
					<button type="button" data-zoom="0.62" aria-label="Zoom in">+</button>
					<button type="button" data-zoom="1.6" aria-label="Zoom out">−</button>
					<button type="button" className="turns" aria-pressed="false" aria-label="Drag to turn" title="Drag to turn">
						<Icon d="M13 8a5 5 0 1 1-1.6-3.7M13 1.8v3H10" />
					</button>
					<button type="button" className="undo" aria-label="Take back the last move" title="Take back the last move">
						<Icon d="M6 3 2.8 6.2 6 9.4M3 6.2h6.4a3.4 3.4 0 0 1 0 6.8H6" />
					</button>
				</div>
			</div>
			<div className="dials" role="group" aria-label="Adjust the look" hidden>
				<div className="head">
					<div role="tablist" aria-label="What to change">
						{["Presets", "Flowers", "Colors", "Tree"].map((name) => {
							const id = name.toLowerCase();
							return <button key={id} type="button" role="tab" id={"tab-" + id} aria-controls={"pane-" + id} data-tab={id}>{name}</button>;
						})}
					</div>
					<button type="button" className="takeback" disabled>
						<Icon d="M6 3 2.8 6.2 6 9.4M3 6.2h6.4a3.4 3.4 0 0 1 0 6.8H6" />
					</button>
					<button type="button" className="done" aria-label="Close the menu" title="Close the menu">
						<Icon d="M4 4l8 8M12 4l-8 8" />
					</button>
				</div>
				<div className="pane" {...pane("presets")}>
					<p className="using" />
					<div className="go">
						<button type="button" data-any="all">Randomize everything</button>
						<button type="button" className="keep" aria-expanded="false">Save as preset</button>
					</div>
					<div className="naming" hidden>
						<input type="text" aria-label="Name of the preset" placeholder="Name" />
						<button type="button" className="kept">Save</button>
						<button type="button" className="never">Cancel</button>
					</div>
					<p className="told" role="status" />
					<div className="shelf" />
				</div>
				<div className="kinds" {...pane("flowers")} />
				<div className="pane" {...pane("colors")}>
					<div className="go">
						<button type="button" data-any="colors">Randomize colors</button>
					</div>
					<div className="inks" role="group" aria-label="The eight colors" />
					<p className="whose" aria-live="polite" />
					<div className="mix pulls" hidden />
					<ColorBy />
					<p className="part">Sets of eight colors</p>
					<div className="sets" />
				</div>
				<div className="rows" {...pane("tree")}>
					<div className="go">
						<button type="button" data-any="tree">Randomize tree</button>
					</div>
					<button type="button" className="reset">Reset</button>
				</div>
				<p className="hint" />
				<div className="types" role="dialog" hidden>
					<div className="head">
						<span className="title" />
						<button type="button" className="shut" aria-label="Back to the events" title="Back to the events">
							<Icon d="M4 4l8 8M12 4l-8 8" />
						</button>
					</div>
					<div className="all" />
				</div>
			</div>
			<p className="none">This device cannot draw the tree. Its days, counts and projects still show.</p>
			<canvas className="days" role="img" aria-label="Finishes on each day" />
			<p className="tally" />
			<div className="nav">
				<button type="button" className="back" aria-label="Earlier">‹</button>
				<button type="button" data-lv="0" aria-pressed="false">Today</button>
				<button type="button" data-lv="1" aria-pressed="false">Week</button>
				<span className="range">
					<input type="number" className="span" step={1} inputMode="numeric" aria-label="How many days the tree holds" />
					<button type="button" data-lv="2" aria-pressed="true">days</button>
				</span>
				<button type="button" className="next" aria-label="Later">›</button>
			</div>
			<div className="grow">
				<button type="button" className="play">Watch it grow</button>
				<input type="range" className="scrub" min={0} max={1} step="any" defaultValue={1} aria-label="How far the tree has grown" />
				<label>
					<input type="checkbox" className="labels" />
					Labels
				</label>
				<button type="button" className="tune" aria-label="Adjust the look" title="Adjust the look" aria-expanded="false">
					<Icon d="M2 4h12M2 8h12M2 12h12M5 2v4M11 6v4M7 10v4" />
				</button>
			</div>
			<div className="shows">
				<ColorBy />
				<label>
					<input type="checkbox" className="chart" defaultChecked />
					Chart
				</label>
			</div>
			<div className="keys" />
			<div className="chips" />
			<div className="say">
				<b />
				<span />
			</div>
			<div className="pop" aria-live="polite" hidden />
		</div>
	);
});

export default function DailyTree(props: PanelProps) {
	const now = useRef(props);
	now.current = props;
	const [failed, setFailed] = useState(false);

	// One tree for as long as the panel stands. It always speaks to the newest props.
	const [grow] = useState(() => (root: HTMLElement) => {
		let end: (() => void) | null = null;
		let left = false;
		const { store, reads } = now.current;
		// What was kept and could not be read. Until it is, the tree stands on what it starts with and nothing is saved over it.
		const unread = new Set<string>();
		const waiting = new Map<string, StoreValue>();
		const timers = new Set<ReturnType<typeof setTimeout>>();
		const tell: Record<string, (value: StoreValue) => void> = {};
		const save = (key: string, value: StoreValue) => {
			if (unread.has(key)) waiting.set(key, value);
			else void store.set(key, value);
		};
		const after = (ms: number, work: () => void) => {
			const timer = setTimeout(() => {
				timers.delete(timer);
				if (!left) work();
			}, ms);
			timers.add(timer);
		};
		const again = (key: string, ms: number) =>
			after(ms, () =>
				store.get(key).then(
					(value) => {
						if (left) return;
						if (!tell[key]) return again(key, ms);
						unread.delete(key);
						const next = waiting.get(key);
						waiting.delete(key);
						if (value !== undefined && value !== null) tell[key]?.(value);
						else if (next !== undefined) void store.set(key, next);
					},
					() => again(key, Math.min(30000, 2 * ms)),
				),
			);
		const one = async (key: string) => {
			try {
				return await store.get(key);
			} catch {
				unread.add(key);
				again(key, 500);
				return undefined;
			}
		};
		const kept = async () => {
			const [look, days, flowers, inks, presets] = await Promise.all([LOOK, DAYS, FLOWERS, COLORS, PRESETS].map(one));
			const all: Kept = { look: lookOf(look), days: daysOf(days), flowers, inks, presets };
			if (inks || unread.size) return all;
			// No colors yet: the first time with presets. The colors are saved last, so what is cut short is done again.
			const start = opening(all);
			void (async () => {
				await store.set(PRESETS, start.presets);
				await store.set(FLOWERS, start.flowers);
				await store.set(LOOK, start.look);
				await store.set(COLORS, start.inks);
			})().catch(() => {});
			return { ...all, ...start };
		};
		const changed = (key: string, listener: (value: StoreValue | undefined) => void) => {
			if (!unread.has(key))
				store.get(key).then((v) => left || listener(v), () => {});
		};
		const told = (key: string) => (listener: (value: StoreValue | undefined, first?: boolean) => void) => {
			tell[key] = (v) => listener(v, true);
			return store.subscribe((other) => {
				if (other === key) changed(key, listener);
			});
		};
		const host = ({ look, days, flowers, inks, presets }: Kept): TreeHost => ({
			look, flowers, inks, presets, span: days,
			onLook: (listener) => {
				tell[LOOK] = (v) => listener({ look: lookOf(v) }, true);
				tell[DAYS] = (v) => listener({ span: daysOf(v) }, true);
				return store.subscribe((key) => {
					// Only what changed is told: the two are saved one after the other, and the second still has its old value.
					if (key === LOOK) changed(LOOK, (v) => listener({ look: lookOf(v) }));
					if (key === DAYS) changed(DAYS, (v) => listener({ span: daysOf(v) }));
				});
			},
			save: (next, span) => {
				save(LOOK, next);
				save(DAYS, span);
			},
			onFlowers: told(FLOWERS), saveFlowers: (next) => save(FLOWERS, next), onInks: told(COLORS),
			saveInks: (next) => save(COLORS, next), onPresets: told(PRESETS), savePresets: (next) => save(PRESETS, next),
			read: (sql, params, listener) => reads.subscribe("sql", { sql, params }, listener),
			board: (listener) => reads.subscribe("tasks.board", { closed: false }, listener), task: (id) => now.current.point.openTask(id),
			record: (id) => now.current.point.openRecord(id), card: (id) => now.current.point.showCard(id),
			summary: (parts) => now.current.rail?.summarize(parts),
		});
		const start = (all: Kept) => {
			if (left) return;
			try {
				end = plant(root, host(all)).end;
			} catch (caught) {
				console.error(caught);
				setFailed(true);
			}
		};
		void kept().then(start);
		return () => {
			left = true;
			for (const timer of timers) clearTimeout(timer);
			end?.();
		};
	});

	return (
		<>
			<style>{styles}</style>
			{failed ? <p className="tree-failed">The tree could not start. Reload the panel to try again.</p> : null}
			<Ground onReady={grow} />
		</>
	);
}
