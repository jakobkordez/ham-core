<script lang="ts">
	import { onMount } from 'svelte';
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import { replaceState } from '$app/navigation';
	import {
		decodeCallsign,
		getSecondarySuffixDescription,
		type EntityRole,
		type SegmentKind
	} from '$lib/callsign';
	import { segmentBadgeClass, segmentDotClass, segmentTextClass } from '$lib/segment-style';
	import CallsignInput from './callsign-input.svelte';
	import DxccEntityCard from './dxcc-entity-card.svelte';

	const legendLabels: Partial<Record<SegmentKind, string>> = {
		exact: 'Exact match',
		location: 'Location',
		prefix: 'Prefix',
		modifier: 'Suffix'
	};

	const roleLabels: Record<EntityRole, string> = {
		exact: 'Exact callsign match',
		operating: 'Operating from',
		licensed: 'Licensed in',
		entity: 'DXCC entity',
		partial: 'Prefix match'
	};

	let callsign = $state('');
	let now = $state(Date.now());
	let urlReady = false;

	const result = $derived(decodeCallsign(callsign));
	const legend = $derived(
		[...new Set(result.segments.map((s) => s.kind))].filter((kind) => legendLabels[kind])
	);
	const duration = $derived(prefersReducedMotion.current ? 0 : 180);

	onMount(() => {
		const fromUrl = new URLSearchParams(location.search).get('c');
		if (fromUrl) callsign = fromUrl.toUpperCase().replace(/[^A-Z0-9/]/g, '');
		urlReady = true;

		const timer = setInterval(() => (now = Date.now()), 10_000);
		return () => clearInterval(timer);
	});

	// Keep the callsign in the URL so results can be shared
	$effect(() => {
		const url = callsign ? `?c=${callsign}` : location.pathname;
		if (!urlReady) return;
		try {
			replaceState(url, {});
		} catch {
			// Router not ready yet, the URL already matches the initial state
		}
	});
</script>

{#snippet badge(text: string, kind: SegmentKind)}
	<span
		class="shrink-0 rounded-lg px-2 py-0.5 font-mono text-lg font-medium tracking-wide ring-1 ring-inset {segmentBadgeClass[
			kind
		]}"
	>
		{text}
	</span>
{/snippet}

{#snippet notice(badgeText: string, kind: SegmentKind, title: string, text: string)}
	<div
		class="flex items-center gap-4 rounded-2xl border border-dashed border-white/10 px-5 py-4"
		in:fly={{ y: 8, duration }}
	>
		{@render badge(badgeText, kind)}
		<div>
			<p class="text-zinc-200">{title}</p>
			<p class="text-sm text-zinc-500">{text}</p>
		</div>
	</div>
{/snippet}

<CallsignInput bind:value={callsign} segments={result.segments} autofocus />

<div class="mt-4 flex min-h-8 flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">
	{#each legend as kind (kind)}
		<span class="flex items-center gap-2 text-zinc-400">
			<span class="size-2 rounded-full {segmentDotClass[kind]}"></span>
			{legendLabels[kind]}
		</span>
	{/each}
</div>

<section class="mt-10 flex flex-col gap-4" aria-live="polite">
	{#each result.entities as item (`${item.kind}:${item.prefix}:${item.entity.id}`)}
		<div in:fly={{ y: 8, duration }}>
			<DxccEntityCard
				label={roleLabels[item.role]}
				kind={item.kind}
				prefix={item.prefix}
				entity={item.entity}
				{now}
			/>
		</div>
	{/each}

	{#if callsign && result.entities.length === 0}
		<div
			class="rounded-2xl border border-dashed border-white/10 px-6 py-10 text-center"
			in:fly={{ y: 8, duration }}
		>
			<p class="font-medium text-zinc-200">
				No DXCC entity found for <span class="font-mono {segmentTextClass.plain}">{callsign}</span>
			</p>
			<p class="mt-1 text-sm text-zinc-500">
				The prefix doesn't match any entry in the country files.
			</p>
		</div>
	{/if}

	{#if result.unknownLocation}
		{@render notice(
			result.unknownLocation,
			'location',
			'Unknown location',
			"This prefix doesn't match any DXCC entity."
		)}
	{/if}

	{#if result.noDxcc}
		{@render notice(
			`/${result.noDxcc}`,
			'modifier',
			getSecondarySuffixDescription(result.noDxcc),
			"Maritime and aeronautical mobile stations don't count for any DXCC entity."
		)}
	{/if}

	{#if result.modifiers.length > 0}
		<div class="grid gap-4 sm:grid-cols-2">
			{#each result.modifiers as suffix, i (`${i}:${suffix}`)}
				<div
					class="flex items-center gap-4 rounded-2xl bg-ink-900/80 px-5 py-4 ring-1 ring-inset ring-white/[0.07]"
					in:fly={{ y: 8, duration }}
				>
					{@render badge(`/${suffix}`, 'modifier')}
					<span class="text-zinc-300">{getSecondarySuffixDescription(suffix)}</span>
				</div>
			{/each}
		</div>
	{/if}
</section>
