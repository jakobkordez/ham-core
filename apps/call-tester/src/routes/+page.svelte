<script lang="ts">
	import CallsignChecker from '../components/callsign-checker.svelte';
	import Seo from '../components/seo.svelte';
	import { AUTHOR, SITE_NAME, absoluteUrl } from '$lib/seo';

	const description =
		'Free amateur radio callsign lookup. Find the country, DXCC entity, CQ and ITU zones, continent and local time of any ham radio callsign.';

	const jsonLd = {
		'@context': 'https://schema.org',
		'@type': 'WebApplication',
		name: SITE_NAME,
		url: absoluteUrl('/'),
		description,
		applicationCategory: 'UtilitiesApplication',
		operatingSystem: 'Any',
		browserRequirements: 'Requires JavaScript',
		isAccessibleForFree: true,
		offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
		author: {
			'@type': 'Person',
			name: AUTHOR.name,
			alternateName: AUTHOR.callsign,
			url: AUTHOR.url
		}
	};
</script>

<Seo title="{SITE_NAME} – DXCC lookup for any ham radio callsign" {description} path="/" {jsonLd} />

<section class="mb-10 text-center">
	<h1 class="text-balance text-4xl font-semibold tracking-tight text-zinc-50 sm:text-5xl">
		Decode any callsign
	</h1>
	<p class="mx-auto mt-3 max-w-md text-pretty text-zinc-400">
		Find the country, DXCC entity, CQ &amp; ITU zones and local time of any amateur radio callsign.
	</p>
</section>

<CallsignChecker />
