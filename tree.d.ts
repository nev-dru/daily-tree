import type { SqlAnswer, SqlParam, PanelTaskBoard, StoreValue } from "@infinitary/contracts";

/** The look the sliders set, by slider, with `v`, the version of its shape. */
export type Look = Record<string, number>;
/** marks.js reads it and leaves out what it does not know. */
export type Flowers = {
	v: number;
	types: Record<string, string>;
	tunes: Record<string, Record<string, number | boolean>>;
};
/** [name, look]. looks.js reads the look, and what it cannot read stays as it is. */
export type Preset = [string, string];
type Stop = () => void;
/** Another window changed it. first: it was kept from before and could only be read now. */
type Told<T = StoreValue | undefined> = (listener: (changed: T, first?: boolean) => void) => Stop;

export type TreeHost = {
	look: Look | null;
	span: number | null;
	onLook: Told<{ look?: Look | null; span?: number | null }>;
	save: (look: Look, span: number) => void;
	flowers: StoreValue | undefined;
	onFlowers: Told;
	saveFlowers: (flowers: Flowers) => void;
	inks: StoreValue | undefined;
	onInks: Told;
	saveInks: (inks: string[]) => void;
	presets: StoreValue | undefined;
	onPresets: Told;
	savePresets: (presets: Preset[]) => void;
	read: (sql: string, params: SqlParam[], listener: (answer: SqlAnswer) => void) => Stop;
	board: (listener: (board: PanelTaskBoard) => void) => Stop;
	task: (taskId: string) => Promise<boolean>;
	record: (taskId: string) => Promise<boolean>;
	card: (cardId: string) => Promise<boolean>;
	/** What the folded header says. */
	summary: (parts: { text: string; strong?: boolean }[] | null) => void;
};

/** What the panel starts with the first time it has presets, from what was kept before. */
export function opening(kept: { look: Look | null; flowers: StoreValue | undefined; presets: StoreValue | undefined }): {
	look: Look;
	flowers: Flowers;
	inks: string[];
	presets: Preset[];
};
export function plant(root: HTMLElement, host: TreeHost): { end: Stop };
