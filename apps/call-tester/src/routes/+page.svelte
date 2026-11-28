<script lang="ts">
	import CallsignChecker from '../components/callsign-checker.svelte';
</script>

<section class="mb-10 text-center">
	<h1 class="text-balance text-4xl font-semibold tracking-tight text-zinc-50 sm:text-5xl">
		Decode any callsign
	</h1>
	<p class="mx-auto mt-3 max-w-md text-pretty text-zinc-400">
		Find the country, DXCC entity, CQ &amp; ITU zones and local time of any amateur radio callsign.
	</p>
</section>

<CallsignChecker />
