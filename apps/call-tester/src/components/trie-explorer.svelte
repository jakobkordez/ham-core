<!--
	Draws a lookup in the real DXCC trie.

	Every node on the path fans out to all of its outgoing edges, so you can see which
	characters the trie knows at that point and which one the lookup follows. Hovering an
	edge describes where it leads and clicking it walks the trie that way.
-->
<script lang="ts">
	import { draw, fade } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import { dxccEntities } from '@ham-core/fast-dxcc';
	import { CHAR_WIDTH, layoutTrace, type LayoutItemKind } from '$lib/trie-layout';
	import {
		describeNode,
		describeOverrides,
		getTrieStats,
		storesData,
		traceTrie
	} from '$lib/trie-trace';
	import { segmentTextClass } from '$lib/segment-style';

	const examples = ['SV2RSG/A', 'S52KJ', 'VK9XX', 'KH6BB', 'VE7ABC', '4U1UN'];
	/** Delay between rows when a new path animates in */
	const stagger = 200;
	const padding = 16;

	type Tone = 'match' | 'exact' | 'past';
	const toneStroke: Record<Tone, string> = {
		match: 'stroke-cyan-300',
		exact: 'stroke-amber-300',
		past: 'stroke-zinc-500'
	};
	const toneFill: Record<Tone, string> = {
		match: 'fill-cyan-300',
		exact: 'fill-amber-300',
		past: 'fill-zinc-500'
	};
	const toneText: Record<Tone, string> = {
		match: 'fill-cyan-200',
		exact: 'fill-amber-200',
		past: 'fill-zinc-300'
	};

	let callsign = $state(examples[0]);
	let width = $state(720);
	let hovered: { row: number; item: number } | null = $state(null);

	const stats = getTrieStats();
	const numbers = new Intl.NumberFormat('en-US');
	const legend: { kind: LayoutItemKind; label: string }[] = [
		{ kind: 'char', label: 'Character' },
		{ kind: 'shortcut', label: 'Radix shortcut' },
		{ kind: 'end', label: 'End of callsign' }
	];
	const statItems = [
		{ label: 'Nodes', value: stats.nodes },
		{ label: 'Edges', value: stats.edges },
		{ label: 'Radix shortcuts', value: stats.shortcuts },
		{ label: 'Shared nodes', value: stats.sharedNodes }
	];

	let previousPath: number[] = [];
	const view = $derived.by(() => {
		const trace = traceTrie(callsign);
		const layout = layoutTrace(trace, width || 720);
		const path = trace.steps.map((s) => s.node.id);
		// Rows from the first changed node onwards are new and animate in one after another
		let firstNew = 0;
		while (firstNew < path.length && path[firstNew] === previousPath[firstNew]) firstNew++;
		previousPath = path;
		return { trace, layout, path, firstNew };
	});
	const trace = $derived(view.trace);
	const layout = $derived(view.layout);

	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
	const delay = (step: number) => motion * Math.max(0, step - view.firstNew + 1) * stagger;
	const pathKey = (step: number) => view.path.slice(0, step + 1).join('.');

	/** Color of the path up to a step: matched part, exact match or walked past the match */
	function tone(step: number): Tone {
		if (trace.isExact) return 'exact';
		return trace.steps[step].position <= trace.matchLength ? 'match' : 'past';
	}

	const activeEdges = $derived(
		layout.rows
			.filter((row) => row.active >= 0)
			.map((row) => {
				const item = row.items[row.active];
				return {
					key: `${pathKey(row.step + 1)}`,
					step: row.step,
					d: curve(row.x, row.y, item.x, row.childY),
					tone: tone(row.step + 1)
				};
			})
	);

	const pathNodes = $derived(
		layout.nodes.slice(1).map((pos, i) => {
			const step = i + 1;
			const prev = trace.steps[i];
			const node = trace.steps[step].node;
			return {
				key: pathKey(step),
				step,
				...pos,
				kind: prev.edges[prev.taken].kind as LayoutItemKind,
				label: prev.consumed || '$',
				hasData: storesData(node),
				tone: tone(step),
				note: annotate(step)
			};
		})
	);

	const entity = $derived(trace.entityId ? dxccEntities.get(trace.entityId) : undefined);
	const matchClass = $derived(trace.isExact ? segmentTextClass.exact : segmentTextClass.prefix);

	const summary = $derived.by(() => {
		if (!trace.input) {
			return 'Every lookup starts at the root. Type a callsign or click an edge to walk the trie.';
		}
		const parts = [
			{
				exact: 'Listed as an exact callsign',
				'no-edge': `No edge for ${trace.missing}, the lookup stops`,
				end: 'End of the callsign'
			}[trace.stop]
		];
		if (trace.steps.filter((s) => s.node.entity).length > 1) parts.push('the deepest entity wins');
		parts.push(`${trace.steps.length} of ${numbers.format(stats.nodes)} nodes visited`);
		return parts.join(' · ');
	});

	const hoverInfo = $derived.by(() => {
		if (!hovered) return null;
		const row = layout.rows[hovered.row];
		const item = row?.items[hovered.item];
		if (!item) return null;
		const step = trace.steps[row.step];
		if (item.kind === 'missing') {
			return {
				kind: 'No edge for',
				keys: item.label,
				target: null,
				detail: `Node #${step.node.id} doesn't know this character, so the lookup stops here`
			};
		}
		const edge = step.edges[item.edge];
		const parents = stats.parents.get(edge.node) ?? 0;
		const edgeCount = edge.node.children.size + edge.node.shortcuts.size;
		const detail = [
			edgeCount === 0 ? 'Leaf' : `${edgeCount} ${edgeCount === 1 ? 'edge' : 'edges'}`,
			parents > 1 ? `shared by ${numbers.format(parents)} parents` : '1 parent',
			describeNode(edge.node)
		];
		const kind = {
			char: edge.keys.length > 1 ? 'Edges' : 'Edge',
			shortcut: 'Radix shortcut',
			end: 'End of callsign'
		}[edge.kind];
		return {
			kind,
			keys: edge.kind === 'char' ? edge.keys.join(' ') : edge.label,
			target: edge.node.id,
			detail: detail.filter(Boolean).join(' · ')
		};
	});

	function curve(x1: number, y1: number, x2: number, y2: number): string {
		const bend = (y2 - y1) * 0.55;
		return `M${x1},${y1}C${x1},${y1 + bend} ${x2},${y2 - bend} ${x2},${y2}`;
	}

	/** Circle for single characters, diamond for radix shortcuts, square for the end */
	function shape(kind: LayoutItemKind, x: number, y: number, r: number): string {
		if (kind === 'shortcut') {
			const d = r * 1.35;
			return `M${x},${y - d}L${x + d},${y}L${x},${y + d}L${x - d},${y}Z`;
		}
		if (kind === 'end') return `M${x - r},${y - r}h${2 * r}v${2 * r}h${-2 * r}Z`;
		return `M${x - r},${y}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`;
	}

	/** What a node on the path stores, next to it on the side the path doesn't continue to */
	function annotate(step: number) {
		const node = trace.steps[step].node;
		if (!storesData(node)) return null;

		const { x, y } = layout.nodes[step];
		const next = layout.nodes[step + 1];
		const room = (right: boolean) => (right ? layout.width - padding - x - 12 : x - 12 - padding);
		const name = node.entity ? (dxccEntities.get(node.entity)?.name ?? '') : '';
		const extra = describeOverrides(node.overrides).join(' · ');
		const length = name.length + extra.length + (name && extra ? 3 : 0);

		let right = next ? next.x <= x : x < layout.width / 2;
		if (room(right) < length * CHAR_WIDTH && room(!right) > room(right)) right = !right;

		const max = Math.floor(room(right) / CHAR_WIDTH);
		let main = name || extra;
		let rest = name && extra ? ` · ${extra}` : '';
		if (main.length + rest.length > max) rest = '';
		if (main.length > max) main = `${main.slice(0, Math.max(0, max - 1))}…`;

		return { x: right ? x + 12 : x - 12, y: y + 20, anchor: right ? 'start' : 'end', main, rest };
	}

	function sanitize(raw: string): string {
		return raw.toUpperCase().replace(/[^A-Z0-9/]/g, '');
	}

	function onInput(e: Event & { currentTarget: HTMLInputElement }) {
		const el = e.currentTarget;
		const clean = sanitize(el.value);
		if (clean !== el.value) {
			const caret = sanitize(el.value.slice(0, el.selectionEnd ?? el.value.length)).length;
			el.value = clean;
			el.setSelectionRange(caret, caret);
		}
		callsign = clean;
	}

	function itemAt(e: Event): { row: number; item: number } | null {
		const el = (e.target as Element | null)?.closest?.('[data-item]');
		if (!el) return null;
		return { row: Number(el.getAttribute('data-row')), item: Number(el.getAttribute('data-item')) };
	}

	/** Walks the trie along the clicked edge, or back to it if it's already on the path */
	function follow(e: MouseEvent) {
		const hit = itemAt(e);
		if (!hit) return;
		const row = layout.rows[hit.row];
		const item = row.items[hit.item];
		if (item.kind === 'missing') return;
		const step = trace.steps[row.step];
		const keys = hit.item === row.active ? step.consumed : step.edges[item.edge].keys[0];
		callsign = trace.input.slice(0, step.position) + keys;
		hovered = null;
	}
</script>

<div class="overflow-hidden rounded-2xl bg-ink-900 ring-1 ring-inset ring-white/[0.07]">
	<div class="flex flex-col gap-3 border-b border-white/5 p-4 sm:p-5">
		<input
			class="w-full rounded-xl bg-ink-850 px-4 py-2.5 font-mono text-lg font-medium tracking-wider text-zinc-100 outline-none ring-1 ring-inset ring-white/10 transition-shadow placeholder:font-sans placeholder:text-base placeholder:font-normal placeholder:tracking-normal placeholder:text-zinc-500 hover:ring-white/20 focus:ring-2 focus:ring-cyan-300/60"
			type="text"
			value={callsign}
			oninput={onInput}
			aria-label="Callsign to look up in the trie"
			placeholder="Type a callsign"
			maxlength="20"
			autocomplete="off"
			autocapitalize="characters"
			autocorrect="off"
			spellcheck="false"
		/>
		<div class="flex flex-wrap items-center gap-1.5 text-sm">
			<span class="mr-1 text-zinc-500">Try</span>
			{#each examples as example (example)}
				<button
					type="button"
					class="example"
					aria-pressed={callsign === example}
					onclick={() => (callsign = example)}
				>
					{example}
				</button>
			{/each}
		</div>
	</div>

	<div bind:clientWidth={width}>
		<!-- Pointer only, the input above is the accessible way to walk the trie -->
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<svg
			class="block h-auto w-full select-none font-mono text-[11px]"
			width={layout.width}
			height={layout.height}
			viewBox="0 0 {layout.width} {layout.height}"
			aria-hidden="true"
			onpointerover={(e) => (hovered = itemAt(e))}
			onpointerleave={() => (hovered = null)}
			onclick={follow}
		>
			{#snippet pill(x: number, y: number, text: string, border: string, color: string)}
				{@const w = text.length * CHAR_WIDTH + 10}
				{@const cx = Math.min(Math.max(x, w / 2 + 2), layout.width - w / 2 - 2)}
				<rect
					x={cx - w / 2}
					y={y - 9}
					width={w}
					height="18"
					rx="5"
					class="fill-ink-900 {border}"
					stroke-width="1"
				/>
				<text x={cx} y={y + 4} text-anchor="middle" class={color}>{text}</text>
			{/snippet}

			<!-- All edges of every node on the path -->
			{#each layout.rows as row, r (pathKey(row.step))}
				<g in:fade={{ duration: 240 * motion, delay: delay(row.step) }}>
					{#each row.items as item, i (i)}
						{@const isHovered = hovered?.row === r && hovered.item === i}
						{#if item.kind === 'missing'}
							<path
								d={curve(row.x, row.y, item.x, row.childY)}
								class="fill-none stroke-rose-400/50"
								stroke-dasharray="3 3"
							/>
							<circle
								cx={item.x}
								cy={row.childY}
								r="5.5"
								class="fill-ink-900 stroke-rose-400"
								stroke-dasharray="2.5 2"
							/>
							<path
								d="M{item.x - 2},{row.childY - 2}l4,4m0,-4l-4,4"
								class="stroke-rose-300"
								stroke-linecap="round"
							/>
							{@render pill(
								item.x,
								row.childY - 17,
								item.label,
								'stroke-rose-400/60',
								'fill-rose-200'
							)}
							<text
								x={Math.min(Math.max(item.x, padding + 24), layout.width - padding - 24)}
								y={row.childY + 20}
								text-anchor="middle"
								class="halo fill-rose-300/80">no edge</text
							>
						{:else if i !== row.active}
							<path
								d={curve(row.x, row.y, item.x, row.childY)}
								class="fill-none {isHovered ? 'stroke-white/50' : 'stroke-white/[0.09]'}"
							/>
							<path
								d={shape(item.kind, item.x, row.childY, isHovered ? 4 : 2.5)}
								class={isHovered
									? 'fill-white'
									: storesData(trace.steps[row.step].edges[item.edge].node)
										? 'fill-zinc-400'
										: 'fill-zinc-600'}
							/>
							{#if item.showLabel || isHovered}
								<text
									x={item.x}
									y={row.childY - (item.raised ? 25 : 12)}
									text-anchor="middle"
									class="halo {isHovered ? 'fill-white' : 'fill-zinc-500'}">{item.label}</text
								>
							{/if}
						{/if}
					{/each}
				</g>
			{/each}

			<!-- The path the lookup takes -->
			{#each activeEdges as edge (edge.key)}
				{#if edge.tone !== 'past'}
					<path
						d={edge.d}
						class="fill-none {toneStroke[edge.tone]} opacity-20"
						stroke-width="6"
						stroke-linecap="round"
						in:draw={{ duration: 260 * motion, delay: delay(edge.step) }}
					/>
				{/if}
				<path
					d={edge.d}
					class="fill-none {toneStroke[edge.tone]}"
					stroke-width="1.75"
					stroke-dasharray={edge.tone === 'past' ? '4 3' : undefined}
					in:draw={{ duration: 260 * motion, delay: delay(edge.step) }}
				/>
			{/each}

			<circle
				cx={layout.nodes[0].x}
				cy={layout.nodes[0].y}
				r="6"
				class="fill-ink-900 stroke-zinc-300"
				stroke-width="1.5"
			/>
			<text x={layout.nodes[0].x + 12} y={layout.nodes[0].y + 4} class="fill-zinc-500">root</text>

			{#each pathNodes as node (node.key)}
				{@const stroke = toneStroke[node.tone]}
				<g in:fade={{ duration: 200 * motion, delay: delay(node.step - 1) + 160 * motion }}>
					{#if node.hasData}
						<circle cx={node.x} cy={node.y} r="11" class="{toneFill[node.tone]} opacity-15" />
						<path d={shape(node.kind, node.x, node.y, 5)} class={toneFill[node.tone]} />
					{:else}
						<path
							d={shape(node.kind, node.x, node.y, 4.5)}
							class="fill-ink-900 {stroke}"
							stroke-width="1.5"
						/>
					{/if}
					{@render pill(
						node.x,
						node.y - 17,
						node.label,
						`${stroke} [stroke-opacity:0.5]`,
						toneText[node.tone]
					)}
					{#if node.note}
						<text x={node.note.x} y={node.note.y} text-anchor={node.note.anchor} class="halo">
							<tspan class="font-medium {toneText[node.tone]}">{node.note.main}</tspan><tspan
								class="fill-zinc-400">{node.note.rest}</tspan
							>
						</text>
					{/if}
				</g>
			{/each}

			<!-- Hit areas on top of everything, larger than the dots so they are easy to hit -->
			{#each layout.rows as row, r (pathKey(row.step))}
				{#each row.items as item, i (i)}
					{#if item.kind !== 'missing'}
						<rect
							data-row={r}
							data-item={i}
							x={item.x - row.spacing / 2}
							y={row.childY - 34}
							width={row.spacing}
							height="44"
							class="cursor-pointer fill-transparent"
						/>
					{/if}
				{/each}
			{/each}
		</svg>
	</div>

	<div
		class="flex flex-wrap gap-x-4 gap-y-1.5 px-4 pb-3 text-xs text-zinc-500 sm:px-5"
		aria-hidden="true"
	>
		{#each legend as entry (entry.kind)}
			<span class="flex items-center gap-1.5">
				<svg viewBox="0 0 12 12" class="size-3">
					<path d={shape(entry.kind, 6, 6, 3.5)} class="fill-zinc-400" />
				</svg>
				{entry.label}
			</span>
		{/each}
		<span class="flex items-center gap-1.5">
			<svg viewBox="0 0 12 12" class="size-3">
				<circle cx="6" cy="6" r="3.5" class="fill-cyan-300" />
			</svg>
			Stores an entity or zones
		</span>
	</div>

	<div class="min-h-[4.75rem] border-t border-white/5 px-4 py-3 sm:px-5">
		{#if hoverInfo}
			<p class="truncate">
				<span class="text-zinc-400">{hoverInfo.kind}</span>
				<span class="font-mono font-medium text-zinc-100">{hoverInfo.keys}</span>
				{#if hoverInfo.target !== null}
					<span class="text-zinc-500">→ node #{hoverInfo.target}</span>
				{/if}
			</p>
			<p class="mt-0.5 text-sm text-zinc-500">{hoverInfo.detail}</p>
		{:else}
			<p class="flex flex-wrap items-baseline gap-x-2">
				{#if trace.input}
					<span class="font-mono font-medium tracking-wide"
						><span class={matchClass}>{trace.input.slice(0, trace.matchLength)}</span><span
							class="text-zinc-500">{trace.input.slice(trace.matchLength)}</span
						></span
					>
					<span class="text-zinc-600">→</span>
					<span class={entity ? 'text-zinc-100' : 'text-zinc-500'}>
						{entity?.name ?? 'No DXCC entity'}
					</span>
				{:else}
					<span class="text-zinc-300">Root</span>
				{/if}
			</p>
			<p class="mt-0.5 text-sm text-zinc-500">{summary}</p>
		{/if}
	</div>

	<p class="sr-only" aria-live="polite">
		{trace.input ? `${trace.input}: ${entity?.name ?? 'no DXCC entity'}. ${summary}` : ''}
	</p>

	<dl class="grid grid-cols-2 gap-px border-t border-white/5 bg-white/5 sm:grid-cols-4">
		{#each statItems as stat (stat.label)}
			<div class="bg-ink-900 px-4 py-3 sm:px-5">
				<dt class="text-xs text-zinc-500">{stat.label}</dt>
				<dd class="mt-0.5 font-mono text-lg text-zinc-100">{numbers.format(stat.value)}</dd>
			</div>
		{/each}
	</dl>
</div>

<style lang="postcss">
	.example {
		@apply rounded-lg px-2.5 py-1 font-mono text-xs tracking-wide text-zinc-400 ring-1 ring-inset ring-white/10 transition-colors hover:bg-white/5 hover:text-zinc-100;
	}

	.example[aria-pressed='true'] {
		@apply bg-cyan-300/10 text-cyan-200 ring-cyan-300/30;
	}

	/* Outline in the background color keeps text readable where it crosses edges */
	.halo {
		paint-order: stroke;
		stroke: theme(colors.ink.900);
		stroke-width: 4px;
		stroke-linejoin: round;
	}
</style>
