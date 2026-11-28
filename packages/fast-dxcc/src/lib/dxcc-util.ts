import dxccTreeFile from '../data/dxcc-tree.json';
import dxccEntitiesFile from '../data/dxcc-entities.json';
import { TrieNode } from './trie';

export const dxccTree = TrieNode.decodeFromString(dxccTreeFile);

export interface DxccEntity {
	id: number;
	dxcc?: number;
	primaryPrefix?: string;
	name: string;
	cqz?: number;
	ituz?: number;
	cont?: string;
	long?: number;
	lat?: number;
	/**
	 * Time offset as written in CTY.DAT, where positive is west of Greenwich
	 * (Slovenia is `-1`, the United States `5`).
	 *
	 * @deprecated Use `utcOffset`, which has the usual sign.
	 */
	timez?: number;
	/**
	 * Standard time offset from UTC in hours (Slovenia is `1`, the United States `-5`).
	 * Daylight saving time is not included.
	 */
	utcOffset?: number;
	start?: string;
	end?: string;
}

export interface DxccResult {
	entity: DxccEntity;
	matchLength: number;
	isExact: boolean;
}

export function findDxcc(prefix: string, startingNode: TrieNode = dxccTree): DxccResult | null {
	const rawResult = startingNode.findDxcc(prefix.toUpperCase());
	if (!rawResult || rawResult.entityId === null) return null;

	const entity = dxccEntities.get(rawResult.entityId);
	if (!entity) return null;

	const timez = rawResult.dxccOverrides.timez ?? entity.timez;
	const entityWithOverrides: DxccEntity = {
		...entity,
		cqz: rawResult.dxccOverrides.cqz ?? entity.cqz,
		ituz: rawResult.dxccOverrides.ituz ?? entity.ituz,
		cont: rawResult.dxccOverrides.cont ?? entity.cont,
		lat: rawResult.dxccOverrides.lat ?? entity.lat,
		long: rawResult.dxccOverrides.long ?? entity.long,
		timez,
		utcOffset: toUtcOffset(timez)
	};

	return {
		entity: entityWithOverrides,
		matchLength: rawResult.matchLength,
		isExact: rawResult.isExact
	};
}

/** CTY.DAT offsets are positive west of Greenwich, flip them to the usual UTC offset */
function toUtcOffset(timez: number | undefined): number | undefined {
	if (timez === undefined) return undefined;
	return timez === 0 ? 0 : -timez; // avoid -0
}

export const dxccEntities: Map<number, DxccEntity> = new Map(
	[...dxccEntitiesFile].map((e) => [e.id, { ...e, utcOffset: toUtcOffset(e.timez) }])
);
