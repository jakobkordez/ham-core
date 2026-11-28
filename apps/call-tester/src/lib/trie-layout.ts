import { compareKeys, type TrieEdgeKind, type TrieTrace } from './trie-trace';

/** Width of a character at the 11px monospace font the diagram uses */
export const CHAR_WIDTH = 6.6;
const TOP = 28;
const ROW_HEIGHT = 80;
const BOTTOM = 40;
const PADDING = 16;
const MAX_SPACING = 48;

export type LayoutItemKind = TrieEdgeKind | 'missing';

export interface LayoutItem {
	/** Index of the edge in its step, `-1` for the missing character */
	edge: number;
	kind: LayoutItemKind;
	label: string;
	x: number;
	/** Whether the label has room next to its neighbours */
	showLabel: boolean;
	/** Label moved up a line to make room in crowded rows */
	raised: boolean;
}

export interface LayoutRow {
	/** Index of the step whose edges this row shows */
	step: number;
	/** Position of the step's node, where the edges start */
	x: number;
	y: number;
	/** Height where the edges end */
	childY: number;
	/** Horizontal distance between items */
	spacing: number;
	items: LayoutItem[];
	/** Index of the item the lookup follows, `-1` if it stops here */
	active: number;
}

export interface TrieLayout {
	width: number;
	height: number;
	/** Position of every node on the path, one for each step */
	nodes: { x: number; y: number }[];
	rows: LayoutRow[];
}

/**
 * Lays out the path of a lookup top to bottom. Every node on the path fans out to all of
 * its edges, spread evenly below it, and the next node on the path is the edge it follows.
 * The character that has no edge is added as a placeholder where it would be.
 */
export function layoutTrace(trace: TrieTrace, width: number): TrieLayout {
	const nodes = [{ x: width / 2, y: TOP }];
	const rows: LayoutRow[] = [];

	trace.steps.forEach((step, i) => {
		const { x, y } = nodes[i];
		const items: LayoutItem[] = step.edges.map((edge, e) => ({
			edge: e,
			kind: edge.kind,
			label: edge.label,
			x: 0,
			showLabel: true,
			raised: false
		}));

		const missing = trace.missing;
		if (i === trace.steps.length - 1 && missing !== null) {
			const at = step.edges.findIndex((e) => compareKeys(missing, e.keys[0]) < 0);
			items.splice(at < 0 ? items.length : at, 0, {
				edge: -1,
				kind: 'missing',
				label: missing,
				x: 0,
				showLabel: true,
				raised: false
			});
		}
		if (items.length === 0) return;

		// Wide fans use the whole width, narrow ones stay close to their parent
		const available = width - 2 * PADDING;
		const spacing = Math.min(MAX_SPACING, available / items.length);
		const span = spacing * items.length;
		const start = Math.min(Math.max(x - span / 2, PADDING), width - PADDING - span);
		items.forEach((item, j) => (item.x = start + spacing * (j + 0.5)));

		// When labels don't fit side by side, every other one moves up a line
		const labelWidth = (item: LayoutItem) => item.label.length * CHAR_WIDTH + 4;
		const crowded = items.some((item) => labelWidth(item) > spacing);
		items.forEach((item, j) => {
			item.raised = crowded && j % 2 === 1;
			item.showLabel = labelWidth(item) <= (crowded ? 2 : 1) * spacing;
		});

		const active = step.taken < 0 ? -1 : items.findIndex((item) => item.edge === step.taken);
		const childY = y + ROW_HEIGHT;
		rows.push({ step: i, x, y, childY, spacing, items, active });
		if (active >= 0) nodes.push({ x: items[active].x, y: childY });
	});

	const bottom = Math.max(nodes[nodes.length - 1].y, rows.at(-1)?.childY ?? 0);
	return { width, height: bottom + BOTTOM, nodes, rows };
}
