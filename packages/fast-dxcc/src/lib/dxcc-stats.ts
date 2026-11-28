import dxccStatsFile from '../data/dxcc-stats.json';

/**
 * Numbers about the country file the trie is built from and the trie before it's optimized.
 * They are recorded when the data is updated, as they can't be worked out from the
 * optimized trie.
 */
export interface DxccStats {
	/** Release date of the country file, e.g. `2026-11-26`, `null` if the file has none */
	version: string | null;
	/** Prefixes and exact callsigns in the country file */
	prefixes: number;
	/** Nodes in the trie before any optimizations */
	rawNodes: number;
	/** Size of the trie before any optimizations, in characters of the custom text format */
	rawSize: number;
}

export const dxccStats: DxccStats = dxccStatsFile;
