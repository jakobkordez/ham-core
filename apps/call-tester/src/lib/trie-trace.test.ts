import { describe, expect, it } from 'vitest';
import { dxccEntities, dxccTree } from '@ham-core/fast-dxcc';
import { describeNode, getEdges, getTrieStats, traceTrie } from './trie-trace';

const callsigns = [
	'',
	'S',
	'S5',
	'S52KJ',
	'VP2EAA',
	'KH6BB',
	'W1AW',
	'4U1UN',
	'4U1UNX',
	'SV2RSG/A',
	'KC4AAA',
	'VP8PJ',
	'BS7H',
	'3D2AG',
	'RA9AA',
	'UA0',
	'Q',
	'XX9',
	'1A0KM',
	'K5D',
	'VE7ABC',
	'/'
];

describe('traceTrie', () => {
	it.each(callsigns)('matches findDxcc for %s', (callsign) => {
		const expected = dxccTree.findDxcc(callsign);
		const trace = traceTrie(callsign);
		expect(trace.entityId).toBe(expected.entityId);
		expect(trace.matchLength).toBe(expected.matchLength);
		expect(trace.isExact).toBe(expected.isExact);
	});

	it('matches findDxcc for every primary prefix', () => {
		for (const entity of dxccEntities.values()) {
			for (const callsign of [entity.primaryPrefix ?? '', `${entity.primaryPrefix}1ABC`]) {
				const expected = dxccTree.findDxcc(callsign);
				const trace = traceTrie(callsign);
				expect(trace.entityId, callsign).toBe(expected.entityId);
				expect(trace.matchLength, callsign).toBe(expected.matchLength);
			}
		}
	});

	it('starts at the root and consumes the whole path', () => {
		const trace = traceTrie('VP2EAA');
		expect(trace.steps[0].node).toBe(dxccTree);
		expect(trace.steps[0].position).toBe(0);
		for (let i = 1; i < trace.steps.length; i++) {
			const prev = trace.steps[i - 1];
			expect(prev.edges[prev.taken].node).toBe(trace.steps[i].node);
			expect(trace.steps[i].position).toBe(prev.position + prev.consumed.length);
		}
		expect(trace.steps.at(-1)!.taken).toBe(-1);
	});

	it('follows the end edge for exact matches', () => {
		const trace = traceTrie('4U1UN');
		expect(trace.stop).toBe('exact');
		const last = trace.steps.at(-2)!;
		expect(last.edges[last.taken].kind).toBe('end');
	});

	it('reports the missing character', () => {
		const trace = traceTrie('S52KJ');
		expect(trace.stop).toBe('no-edge');
		expect(trace.missing).toBe(trace.input[trace.steps.at(-1)!.position]);
	});

	it('stops at the end of the input', () => {
		const trace = traceTrie('S');
		expect(trace.stop).toBe('end');
		expect(trace.steps).toHaveLength(2);
	});
});

describe('getEdges', () => {
	it('groups characters leading to the same node', () => {
		for (const edge of getEdges(dxccTree)) {
			for (const key of edge.keys) {
				const child =
					edge.kind === 'shortcut' ? dxccTree.shortcuts.get(key) : dxccTree.children.get(key);
				expect(child).toBe(edge.node);
			}
		}
	});

	it('keeps every edge of a node', () => {
		for (const step of traceTrie('SV2RSG/A').steps) {
			const keys = getEdges(step.node).flatMap((e) => e.keys);
			expect(keys).toHaveLength(step.node.children.size + step.node.shortcuts.size);
		}
	});
});

describe('describeNode', () => {
	it('names the entity of a node', () => {
		const trace = traceTrie('S5');
		expect(describeNode(trace.steps.at(-1)!.node)).toContain('Slovenia');
	});
});

describe('getTrieStats', () => {
	it('counts every node once', () => {
		const stats = getTrieStats();
		expect(stats.nodes).toBe(stats.parents.size);
		expect(stats.parents.get(dxccTree)).toBe(0);
		expect(stats.sharedNodes).toBeGreaterThan(0);
		expect(stats.shortcuts).toBeLessThan(stats.edges);
	});

	it('measures the encoded size', () => {
		expect(getTrieStats().size).toBe(dxccTree.encodeToString().length);
	});
});
