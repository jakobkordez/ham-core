import { dxccEntities, dxccTree, type DxccOverrides, type TrieNode } from '@ham-core/fast-dxcc';
import { formatLatitude, formatLongitude } from './dxcc-format';

export type TrieEdgeKind =
	/** One or more single characters that lead to the same node */
	| 'char'
	/** Radix shortcut that consumes several characters at once */
	| 'shortcut'
	/** End of the callsign, leads to an exact callsign match */
	| 'end';

export interface TrieEdge {
	kind: TrieEdgeKind;
	/** Characters for `char` edges, the whole key for `shortcut` edges, `''` for `end` */
	keys: string[];
	/** Compact label, e.g. `A`, `O–T`, `2KJ` or `$` */
	label: string;
	node: TrieNode;
}

export interface TrieStep {
	node: TrieNode;
	/** Number of characters consumed before reaching this node */
	position: number;
	/** Outgoing edges of the node, sorted */
	edges: TrieEdge[];
	/** Index of the edge the lookup follows from here, `-1` if it stops at this node */
	taken: number;
	/** Characters consumed by the taken edge */
	consumed: string;
}

export type TrieStop =
	/** The whole callsign was consumed */
	| 'end'
	/** The whole callsign was consumed and it is listed as an exact match */
	| 'exact'
	/** The next character has no matching edge */
	| 'no-edge';

export interface TrieTrace {
	input: string;
	steps: TrieStep[];
	stop: TrieStop;
	/** The character that had no edge when `stop` is `no-edge` */
	missing: string | null;
	entityId: number | null;
	/** Number of characters up to the deepest node that stores data, same as `findDxcc` */
	matchLength: number;
	isExact: boolean;
}

const edgeCache = new WeakMap<TrieNode, TrieEdge[]>();

/** Orders `/` and digits before letters, and the end of callsign last */
export function compareKeys(a: string, b: string): number {
	if (a === b) return 0;
	if (a === '') return 1;
	if (b === '') return -1;
	return a < b ? -1 : 1;
}

/** `ABCDE` becomes `A–E`, anything that isn't a run of consecutive characters stays as is */
function charGroupLabel(chars: string[]): string {
	if (chars.length < 3) return chars.join('');
	const consecutive = chars.every(
		(c, i) => i === 0 || c.charCodeAt(0) === chars[i - 1].charCodeAt(0) + 1
	);
	return consecutive ? `${chars[0]}–${chars[chars.length - 1]}` : chars.join('');
}

/** Outgoing edges of a node, characters that lead to the same node are grouped together */
export function getEdges(node: TrieNode): TrieEdge[] {
	const cached = edgeCache.get(node);
	if (cached) return cached;

	const groups = new Map<TrieNode, string[]>();
	const edges: TrieEdge[] = [];
	for (const [key, child] of node.children) {
		if (key === '') {
			edges.push({ kind: 'end', keys: [''], label: '$', node: child });
			continue;
		}
		const group = groups.get(child);
		if (group) group.push(key);
		else groups.set(child, [key]);
	}
	for (const [child, chars] of groups) {
		chars.sort(compareKeys);
		edges.push({ kind: 'char', keys: chars, label: charGroupLabel(chars), node: child });
	}
	for (const [key, child] of node.shortcuts) {
		edges.push({ kind: 'shortcut', keys: [key], label: key, node: child });
	}

	edges.sort((a, b) => compareKeys(a.keys[0], b.keys[0]));
	edgeCache.set(node, edges);
	return edges;
}

/** Whether visiting the node changes the lookup result */
export function storesData(node: TrieNode): boolean {
	return !!node.entity || !!node.overrides.toString();
}

/**
 * Follows the same path through the trie as `TrieNode.findDxcc`, but records every node on
 * the way and the edges it could have taken.
 */
export function traceTrie(input: string, root: TrieNode = dxccTree): TrieTrace {
	const steps: TrieStep[] = [];
	let node = root;
	let position = 0;
	let stop: TrieStop;
	let missing: string | null = null;

	for (;;) {
		const edges = getEdges(node);
		const step: TrieStep = { node, position, edges, taken: -1, consumed: '' };
		steps.push(step);

		if (position === input.length) {
			// Exact callsign matches hang off an empty edge at the end of the callsign
			const taken = edges.findIndex((e) => e.kind === 'end');
			if (taken < 0) {
				stop = 'end';
				break;
			}
			step.taken = taken;
			steps.push({
				node: edges[taken].node,
				position,
				edges: getEdges(edges[taken].node),
				taken: -1,
				consumed: ''
			});
			stop = 'exact';
			break;
		}

		const char = input[position];
		let next = node.children.get(char);
		let consumed = char;
		if (!next) {
			// Shortcuts are checked in insertion order, like `findDxcc` does
			for (const [key, child] of node.shortcuts) {
				if (input.startsWith(key, position)) {
					next = child;
					consumed = key;
					break;
				}
			}
		}
		if (!next) {
			stop = 'no-edge';
			missing = char;
			break;
		}

		step.taken = edges.findIndex((e) => e.node === next && e.keys.includes(consumed));
		step.consumed = consumed;
		position += consumed.length;
		node = next;
	}

	// The deepest node with data wins, and the match ends after the edge leading to it
	let entityId: number | null = null;
	let matchLength = 0;
	for (const step of steps) {
		if (step.node.entity) entityId = step.node.entity;
		if (storesData(step.node)) matchLength = step.position;
	}

	return {
		input,
		steps,
		stop,
		missing,
		entityId,
		matchLength,
		isExact: stop === 'exact'
	};
}

/** Short description of what a node stores, e.g. `Hawaii · CQ 31 · ITU 61` */
export function describeNode(node: TrieNode): string {
	const parts: string[] = [];
	if (node.entity) parts.push(dxccEntities.get(node.entity)?.name ?? `Entity ${node.entity}`);
	parts.push(...describeOverrides(node.overrides));
	return parts.join(' · ');
}

/** Zones, continent, time zone and coordinates a node overrides, e.g. `['CQ 3', 'ITU 2']` */
export function describeOverrides(o: DxccOverrides): string[] {
	const parts: string[] = [];
	if (o.cqz) parts.push(`CQ ${o.cqz}`);
	if (o.ituz) parts.push(`ITU ${o.ituz}`);
	if (o.cont) parts.push(o.cont);
	if (o.timez) parts.push(`UTC${o.timez > 0 ? '−' : '+'}${Math.abs(o.timez)}`);
	if (o.lat && o.long) parts.push(`${formatLatitude(o.lat)} ${formatLongitude(o.long)}`);
	return parts;
}

export interface TrieStats {
	nodes: number;
	edges: number;
	shortcuts: number;
	/** Nodes that are reached from more than one parent after merging */
	sharedNodes: number;
	/** Size of the trie in the custom text format it's shipped in */
	size: number;
	/** Number of parents of every node */
	parents: Map<TrieNode, number>;
}

let stats: TrieStats | null = null;

export function getTrieStats(root: TrieNode = dxccTree): TrieStats {
	if (stats && root === dxccTree) return stats;

	const parents = new Map<TrieNode, number>([[root, 0]]);
	const queue = [root];
	let edges = 0;
	let shortcuts = 0;
	// Nodes are joined with newlines
	let size = -1;
	while (queue.length > 0) {
		const node = queue.pop()!;
		size += node._encodeToString().length + 1;
		edges += node.children.size + node.shortcuts.size;
		shortcuts += node.shortcuts.size;
		for (const child of new Set([...node.children.values(), ...node.shortcuts.values()])) {
			const count = parents.get(child);
			if (count === undefined) queue.push(child);
			parents.set(child, (count ?? 0) + 1);
		}
	}

	const result: TrieStats = {
		nodes: parents.size,
		edges,
		shortcuts,
		sharedNodes: [...parents.values()].filter((n) => n > 1).length,
		size,
		parents
	};
	if (root === dxccTree) stats = result;
	return result;
}
