import fs from 'fs';
import path from 'path';
import type { DxccStats } from '../src/lib/dxcc-stats';
import { DxccEntity } from '../src/lib/dxcc-util';
import { TrieNode } from '../src/lib/trie';
import { fullBuildTrie, parseCsv, parseDat } from './parser-helper';

/** Country files mark their release with an exact callsign like `=VER20261126` */
const versionPattern = /^=VER(\d{4})(\d{2})(\d{2})\b/;

export const parseCty = async (data: string, type: 'dat' | 'csv') => {
	const entities: DxccEntity[] = [];
	const prefixes: Map<string, number> = new Map();

	const parser = type === 'dat' ? parseDat : parseCsv;
	for (const entity of parser(data)) {
		const { primaryPrefixRaw, name, dxcc, cont, cqz, ituz, lat, long, timez, otherPrefixes } =
			entity;

		const hasStar = primaryPrefixRaw.startsWith('*');
		const primaryPrefix = primaryPrefixRaw.replace('*', '');
		const entityId = entities.length + 1;

		entities.push({
			id: entityId,
			dxcc: dxcc,
			primaryPrefix,
			name,
			cqz: cqz,
			ituz: ituz,
			cont,
			lat: lat,
			long: long,
			timez: timez
		});

		for (const prefix of otherPrefixes) {
			const find = prefixes.get(prefix);
			if (find) {
				// console.error('Duplicate prefix', prefix, hasStar ? 'Overwriting' : 'Skipping');
				if (hasStar) prefixes.set(prefix, entityId);
			} else {
				prefixes.set(prefix, entityId);
			}
		}
	}
	console.log('Parsed', prefixes.size, 'prefixes');

	// Check for invalid callsigns
	const callsignPattern = /^([A-Z\d]+\/)?([A-Z\d]+\d+[A-Z]+)((?:\/[A-Z\d]+)*)$/i;

	const invalid_calls: string[] = [];
	for (const callRaw of prefixes.keys()) {
		if (!callRaw.startsWith('=')) continue;
		const [, call] = callRaw.match(/^=?([A-Z\d/]+)(.*)$/)!;
		if (call.match(/^VER(SION|\d{8})$/)) continue;
		const result = call.match(callsignPattern);
		if (!result) {
			invalid_calls.push(call);
		}
	}
	console.log('Invalid callsigns:', invalid_calls.join(', '));

	const { root, stats: buildStats } = fullBuildTrie([...prefixes.entries()]);

	let version: string | null = null;
	for (const prefix of prefixes.keys()) {
		const match = prefix.match(versionPattern);
		if (match) version = `${match[1]}-${match[2]}-${match[3]}`;
	}
	const stats: DxccStats = { version, ...buildStats };
	console.log('Stats', stats);

	return { entities, root, stats };
};

/** Writes the trie, the entities and the stats to the data directory */
export function writeCtyData(
	outDir: string,
	{ entities, root, stats }: { entities: DxccEntity[]; root: TrieNode; stats: DxccStats }
): void {
	const write = (file: string, data: unknown) =>
		fs.writeFileSync(path.join(outDir, file), JSON.stringify(data, null, '\t') + '\n');

	write('dxcc-tree.json', root.encodeToString());
	write(
		'dxcc-entities.json',
		[...entities].sort((a, b) => a.id - b.id)
	);
	write('dxcc-stats.json', stats);
}
