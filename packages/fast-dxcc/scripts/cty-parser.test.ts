import { describe, expect, test, vi } from 'vitest';
import { parseCty } from './cty-parser';
import { buildTrie, fullBuildTrie } from './parser-helper';

vi.spyOn(console, 'log').mockImplementation(() => {});

const csv = [
	'S5,Slovenia,499,EU,15,28,46.00,-14.00,-1.0,S5 =S50XX;',
	'K,United States,291,NA,5,8,37.53,91.67,5.0,K W =VER20261126;'
].join('\n');

describe('parseCty', () => {
	test('reads the version of the country file', async () => {
		const { stats } = await parseCty(csv, 'csv');
		expect(stats.version).toBe('2026-11-26');
	});

	test('has no version without a version entry', async () => {
		const { stats } = await parseCty(csv.replace(' =VER20261126', ''), 'csv');
		expect(stats.version).toBe(null);
	});

	test('counts prefixes and exact callsigns', async () => {
		const { stats } = await parseCty(csv, 'csv');
		expect(stats.prefixes).toBe(5);
	});
});

describe('fullBuildTrie', () => {
	test('measures the trie before optimizing it', () => {
		const prefixes: [string, number][] = [
			['K', 1],
			['KH6', 2],
			['=K1ABC', 3]
		];
		const raw = buildTrie(prefixes);
		const { root, stats } = fullBuildTrie(prefixes);

		expect(stats.prefixes).toBe(3);
		expect(stats.rawNodes).toBe(raw.getAllNodes().size);
		expect(stats.rawSize).toBe(raw.encodeToString().length);
		expect(root.getAllNodes().size).toBeLessThanOrEqual(stats.rawNodes);
	});
});
