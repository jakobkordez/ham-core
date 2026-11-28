<script lang="ts">
	import '../app.css';
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import Umami from '../components/umami.svelte';

	let { children }: { children: Snippet } = $props();

	const isAbout = $derived(page.url.pathname.startsWith('/about'));
</script>

<svelte:head>
	<title>Callsign Checker</title>
	<meta name="description" content="Check what country / DXCC entity a callsign belongs to" />
	<meta name="keywords" content="callsign, ham radio, amateur radio, dxcc, country" />
	<meta name="author" content="Jakob Kordež S52KJ" />
	<meta property="og:url" content="https://cc.jkob.cc/" />
	<meta property="og:type" content="website" />
	<meta property="og:title" content="Callsign Checker" />
	<meta
		property="og:description"
		content="Check what country / DXCC entity a callsign belongs to"
	/>
</svelte:head>

<div class="relative isolate flex min-h-dvh flex-col overflow-x-clip">
	<div aria-hidden="true" class="backdrop pointer-events-none absolute inset-x-0 top-0 -z-10"></div>

	<header>
		<div class="container-page flex h-16 items-center justify-between">
			<a href="/" class="rounded-md font-semibold text-zinc-100">Callsign Checker</a>

			<nav class="flex items-center gap-1 text-sm">
				<a href="/about/" class="nav-link" aria-current={isAbout ? 'page' : undefined}>About</a>
				<a
					href="https://github.com/jakobkordez/ham-core/tree/main/apps/call-tester"
					class="nav-link"
					aria-label="Source code on GitHub"
					title="Source code on GitHub"
				>
					<svg viewBox="0 0 16 16" class="size-[18px]" fill="currentColor" aria-hidden="true">
						<path
							d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
						/>
					</svg>
				</a>
			</nav>
		</div>
	</header>

	<main class="container-page flex-1 pb-20 pt-10 sm:pt-16">
		{@render children()}
	</main>

	<footer class="border-t border-white/5">
		<div
			class="container-page flex flex-col gap-1.5 py-6 text-sm text-zinc-500 sm:flex-row sm:justify-between"
		>
			<p>Made by <a href="https://jkob.cc/">S52KJ</a></p>
			<p>Prefix data from <a href="https://www.country-files.com/">AD1C Country Files</a></p>
		</div>
	</footer>
</div>

<Umami />

<style lang="postcss">
	:global(.container-page) {
		@apply mx-auto w-full max-w-3xl px-4 sm:px-6;
	}

	/* Faint concentric "signal" rings fading out from the top of the page */
	.backdrop {
		height: 40rem;
		background:
			radial-gradient(36rem 18rem at 50% -4rem, rgb(34 211 238 / 0.1), transparent 70%),
			repeating-radial-gradient(
				circle at 50% -6rem,
				transparent 0 55px,
				rgb(255 255 255 / 0.045) 56px,
				transparent 57px
			);
		mask-image: radial-gradient(ellipse 70% 100% at 50% 0, #000 25%, transparent 75%);
	}

	.nav-link {
		@apply rounded-md px-3 py-2 text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-100;
	}

	.nav-link[aria-current='page'] {
		@apply text-zinc-100;
	}

	footer a {
		@apply text-zinc-300 underline decoration-zinc-600 underline-offset-4 transition-colors hover:text-white hover:decoration-zinc-400;
	}
</style>
