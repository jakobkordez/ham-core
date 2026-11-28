import { describe, expect, it } from 'vitest';
import { layoutTrace } from './trie-layout';
import { traceTrie } from './trie-trace';

describe('layoutTrace', () => {
	it.each([343, 720])('keeps everything inside %ipx', (width) => {
		for (const callsign of ['', 'S52KJ', 'VK9XX', 'SV2RSG/A', 'KC4AAA', 'K5D']) {
			const layout = layoutTrace(traceTrie(callsign), width);
			for (const row of layout.rows) {
				for (const item of row.items) {
					expect(item.x).toBeGreaterThan(0);
					expect(item.x).toBeLessThan(width);
				}
				const xs = row.items.map((item) => item.x);
				expect(xs).toEqual([...xs].sort((a, b) => a - b));
			}
			for (const node of layout.nodes) expect(node.y).toBeLessThan(layout.height);
		}
	});

	it('places one node for every step', () => {
		for (const callsign of ['S52KJ', 'VK9XX', 'SV2RSG/A', 'S']) {
			const trace = traceTrie(callsign);
			expect(layoutTrace(trace, 720).nodes).toHaveLength(trace.steps.length);
		}
	});

	it('follows the taken edges', () => {
		const layout = layoutTrace(traceTrie('KH6BB'), 720);
		layout.rows.forEach((row, i) => {
			if (row.active < 0) return;
			expect(layout.nodes[i + 1]).toEqual({ x: row.items[row.active].x, y: row.childY });
		});
	});

	it('adds the missing character in order', () => {
		const layout = layoutTrace(traceTrie('VK9XX'), 720);
		const last = layout.rows.at(-1)!;
		const missing = last.items.filter((item) => item.kind === 'missing');
		expect(missing).toHaveLength(1);
		expect(missing[0].label).toBe('X');
		expect(last.active).toBe(-1);
	});

	it('has no row below an exact match', () => {
		const trace = traceTrie('4U1UN');
		const layout = layoutTrace(trace, 720);
		expect(layout.rows).toHaveLength(trace.steps.length - 1);
	});

	it('staggers labels in crowded rows', () => {
		const narrow = layoutTrace(traceTrie(''), 343).rows[0];
		const wide = layoutTrace(traceTrie(''), 720).rows[0];
		expect(narrow.items.some((item) => item.raised)).toBe(true);
		expect(wide.items.some((item) => item.raised)).toBe(false);
	});
});
