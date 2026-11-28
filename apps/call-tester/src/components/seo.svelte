<!--
	Per-page metadata for search engines and link previews.
	Every page renders exactly one of these, so tags are never duplicated.
-->
<script lang="ts">
	import { AUTHOR, OG_IMAGE, SITE_NAME, absoluteUrl, jsonLdScript } from '$lib/seo';

	interface Props {
		title: string;
		description: string;
		/** Site path of the page, with trailing slash, e.g. `/about/` */
		path: string;
		type?: 'website' | 'article';
		/** Optional schema.org structured data */
		jsonLd?: Record<string, unknown>;
	}

	let { title, description, path, type = 'website', jsonLd }: Props = $props();

	const url = $derived(absoluteUrl(path));
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<meta name="author" content="{AUTHOR.name} {AUTHOR.callsign}" />
	<link rel="canonical" href={url} />

	<meta property="og:site_name" content={SITE_NAME} />
	<meta property="og:type" content={type} />
	<meta property="og:url" content={url} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:locale" content="en_US" />
	<meta property="og:image" content={OG_IMAGE.url} />
	<meta property="og:image:type" content="image/png" />
	<meta property="og:image:width" content={String(OG_IMAGE.width)} />
	<meta property="og:image:height" content={String(OG_IMAGE.height)} />
	<meta property="og:image:alt" content={OG_IMAGE.alt} />

	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={OG_IMAGE.url} />
	<meta name="twitter:image:alt" content={OG_IMAGE.alt} />

	{#if jsonLd}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- static data, escaped by jsonLdScript -->
		{@html jsonLdScript(jsonLd)}
	{/if}
</svelte:head>
