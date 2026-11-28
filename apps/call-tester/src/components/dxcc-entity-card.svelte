<script lang="ts">
	import type { DxccEntity } from '@ham-core/fast-dxcc';
	import type { SegmentKind } from '$lib/callsign';
	import {
		continentName,
		formatLatitude,
		formatLongitude,
		formatTimeAtOffset,
		formatUtcOffset
	} from '$lib/dxcc-format';
	import { segmentBadgeClass, segmentDotClass } from '$lib/segment-style';

	interface Props {
		label: string;
		kind: SegmentKind;
		prefix: string;
		entity: DxccEntity;
		/** Current timestamp, used for the local time */
		now: number;
	}

	let { label, kind, prefix, entity, now }: Props = $props();

	const utcOffset = $derived(entity.utcOffset);
	const hasCoordinates = $derived(entity.lat !== undefined && entity.long !== undefined);
	const mapUrl = $derived(
		hasCoordinates
			? `https://www.openstreetmap.org/?mlat=${entity.lat}&mlon=${entity.long}#map=5/${entity.lat}/${entity.long}`
			: undefined
	);
</script>

<article class="overflow-hidden rounded-2xl bg-ink-900/80 ring-1 ring-inset ring-white/[0.07]">
	<header class="flex items-start justify-between gap-4 px-5 pb-4 pt-5 sm:px-6">
		<div class="min-w-0">
			<p class="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
				<span class="size-1.5 rounded-full {segmentDotClass[kind]}"></span>
				{label}
			</p>
			<h2 class="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">
				<span
					class="rounded-lg px-2 py-0.5 font-mono text-lg font-medium tracking-wide ring-1 ring-inset {segmentBadgeClass[
						kind
					]}"
				>
					{prefix}
				</span>
				<span class="text-xl font-semibold text-zinc-50 sm:text-2xl">{entity.name}</span>
			</h2>
		</div>

		{#if entity.dxcc !== undefined}
			<div class="shrink-0 text-right" title="DXCC entity number">
				<div class="text-[11px] font-medium uppercase tracking-wider text-zinc-500">DXCC</div>
				<div class="font-mono text-lg text-zinc-300">{entity.dxcc}</div>
			</div>
		{/if}
	</header>

	<dl class="stats">
		<div>
			<dt>CQ zone</dt>
			<dd>{entity.cqz ?? '—'}</dd>
		</div>
		<div>
			<dt>ITU zone</dt>
			<dd>{entity.ituz ?? '—'}</dd>
		</div>
		<div>
			<dt>Continent</dt>
			<dd>{continentName(entity.cont) ?? '—'}</dd>
		</div>
		<div>
			<dt>Local time</dt>
			{#if utcOffset !== undefined}
				<dd title="Standard time, daylight saving time is not included">
					{formatTimeAtOffset(utcOffset, now)}
					<span class="sub">{formatUtcOffset(utcOffset)}</span>
				</dd>
			{:else}
				<dd>—</dd>
			{/if}
		</div>
		<div class="col-span-2">
			<dt>Coordinates</dt>
			{#if hasCoordinates}
				<dd>
					{formatLatitude(entity.lat!)}&ensp;{formatLongitude(entity.long!)}
					<a
						href={mapUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="sub items-center gap-1 rounded transition-colors hover:text-zinc-200"
					>
						View on map
						<svg
							viewBox="0 0 16 16"
							class="size-3"
							fill="none"
							stroke="currentColor"
							stroke-width="1.75"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<path d="M6 3H3v10h10v-3M9 2h5v5M14 2 7 9" />
						</svg>
					</a>
				</dd>
			{:else}
				<dd>—</dd>
			{/if}
		</div>
	</dl>
</article>

<style lang="postcss">
	.stats {
		@apply grid grid-cols-2 gap-px border-t border-white/[0.06] bg-white/[0.06] sm:grid-cols-3;
	}

	.stats > div {
		@apply bg-ink-900 px-5 py-3.5 sm:px-6;
	}

	dt {
		@apply text-xs text-zinc-500;
	}

	dd {
		@apply mt-1 text-lg font-medium tabular-nums text-zinc-100;
	}

	.sub {
		@apply mt-0.5 flex w-fit text-xs font-normal text-zinc-500;
	}
</style>
