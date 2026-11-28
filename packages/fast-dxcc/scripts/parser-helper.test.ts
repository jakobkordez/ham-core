import { describe, expect, test } from 'vitest';
import { buildTrie, parseCtyOverrides } from './parser-helper';
import { TrieNode } from '../src/lib/trie';

describe('parseCtyOverrides', () => {
	test('longitude is flipped to positive east', () => {
		const overrides = parseCtyOverrides('(5)[8]<42.5/71.5>~5~');
		expect(overrides.lat).toBe(42.5);
		expect(overrides.long).toBe(-71.5);
		expect(overrides.cqz).toBe(5);
		expect(overrides.ituz).toBe(8);
		// Kept in CTY format, like the entity timez
		expect(overrides.timez).toBe(5);
	});

	test('no coordinates', () => {
		expect(parseCtyOverrides('(5)').long).toBe(undefined);
	});

	test('survives encoding the trie', () => {
		const root = buildTrie([['K1<42.5/71.5>', 1]]);
		const decoded = TrieNode.decodeFromString(root.encodeToString());
		expect(decoded.findDxcc('K1ABC').dxccOverrides.long).toBe(-71.5);
	});
});
