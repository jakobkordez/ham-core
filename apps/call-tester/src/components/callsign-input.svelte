<!--
	Text input with syntax highlighting.

	The real <input> sits on top with transparent text (so caret, selection, IME and
	autofill behave natively) and a mirror element underneath renders the colored
	segments. Both share the same box, font and alignment, and the mirror follows the
	input's horizontal scroll, so the highlighted text always lines up with the caret.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import type { CallsignSegment } from '$lib/callsign';
	import { segmentTextClass } from '$lib/segment-style';

	interface Props {
		value: string;
		segments: CallsignSegment[];
		label?: string;
		placeholder?: string;
		autofocus?: boolean;
		maxlength?: number;
	}

	let {
		value = $bindable(''),
		segments,
		label = 'Callsign',
		placeholder = 'Enter a callsign',
		autofocus = false,
		maxlength = 32
	}: Props = $props();

	let input: HTMLInputElement | undefined = $state();
	/** What is literally typed; differs from `value` only during an IME composition */
	let text = $state(value);
	let scrollLeft = $state(0);

	const display = $derived(text.toUpperCase());
	const highlighted = $derived(segments.map((s) => s.text).join('') === display);

	function sanitize(raw: string): string {
		return raw.toUpperCase().replace(/[^A-Z0-9/]/g, '');
	}

	/** Uppercase the input and drop unsupported characters, keeping the caret in place */
	function commit(el: HTMLInputElement) {
		const raw = el.value;
		const clean = sanitize(raw);
		if (clean !== raw) {
			const caret = sanitize(raw.slice(0, el.selectionEnd ?? raw.length)).length;
			el.value = clean;
			el.setSelectionRange(caret, caret);
		}
		text = clean;
		value = clean;
		syncScroll();
	}

	function syncScroll() {
		requestAnimationFrame(() => {
			if (input) scrollLeft = input.scrollLeft;
		});
	}

	function clear() {
		if (!input) return;
		input.value = '';
		commit(input);
		input.focus();
	}

	// Value changed from outside (example buttons, URL)
	$effect(() => {
		if (input && value !== sanitize(input.value)) {
			input.value = value;
			text = value;
			syncScroll();
		}
	});

	onMount(() => {
		if (!input) return;
		input.value = value;
		if (autofocus) {
			input.focus({ preventScroll: true });
			input.setSelectionRange(value.length, value.length);
		}
	});
</script>

<div class="field group" style:--len={Math.max(display.length, 8)}>
	<div class="text mirror" aria-hidden="true">
		<!-- prettier-ignore -->
		<span class="line" style:transform="translateX({-scrollLeft}px)">{#if highlighted}{#each segments as segment, i (i)}<span class={segmentTextClass[segment.kind]}>{segment.text}</span>{/each}{:else}{display}{/if}</span>
	</div>

	<input
		bind:this={input}
		class="text input"
		type="text"
		aria-label={label}
		{maxlength}
		autocomplete="off"
		autocapitalize="characters"
		autocorrect="off"
		spellcheck="false"
		enterkeyhint="search"
		oninput={(e) => {
			if ((e as Event as InputEvent).isComposing) {
				// Don't touch the input while the keyboard is composing, just mirror it
				text = e.currentTarget.value;
				value = sanitize(text);
				syncScroll();
			} else {
				commit(e.currentTarget);
			}
		}}
		oncompositionend={(e) => commit(e.currentTarget)}
		onkeydown={(e) => {
			if (e.key === 'Escape' && text) {
				e.preventDefault();
				clear();
			}
			syncScroll();
		}}
		onkeyup={syncScroll}
		onpointerup={syncScroll}
		onselect={syncScroll}
		onscroll={syncScroll}
	/>

	{#if !display}
		<span class="placeholder">{placeholder}</span>
	{:else}
		<button type="button" class="clear" onclick={clear} aria-label="Clear" title="Clear (Esc)">
			<svg
				viewBox="0 0 24 24"
				class="size-5"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				aria-hidden="true"
			>
				<path d="M6 6l12 12M18 6L6 18" />
			</svg>
		</button>
	{/if}
</div>

<style lang="postcss">
	.field {
		--pad: 3.25rem;
		--height: 5rem;
		--drop: 0 24px 48px -16px rgb(0 0 0 / 0.6);
		container-type: inline-size;
		height: var(--height);
		@apply relative grid overflow-hidden rounded-2xl bg-ink-850/80 backdrop-blur transition-shadow;
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.1),
			var(--drop);
	}

	@media (min-width: theme(screens.sm)) {
		.field {
			--height: 6rem;
		}
	}

	.field:hover {
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.18),
			var(--drop);
	}

	.field:focus-within {
		box-shadow:
			inset 0 0 0 2px rgb(103 232 249 / 0.6),
			0 0 0 6px rgb(103 232 249 / 0.08),
			var(--drop);
	}

	/* Shared by the input and the mirror; anything that affects glyph placement goes here */
	.text {
		grid-area: 1 / 1;
		width: 100%;
		height: var(--height);
		min-width: 0;
		margin: 0;
		border: 0;
		padding: 0 var(--pad);
		font-family: theme(fontFamily.mono);
		font-weight: 500;
		letter-spacing: 0.05em;
		/* Line box fills the whole field so the input and mirror put the baseline in the same spot */
		line-height: var(--height);
		text-align: center;
		white-space: pre;
		/* Shrink long callsigns so they fit (monospace glyph ≈ 0.6em + letter spacing) */
		font-size: clamp(1.25rem, (100cqw - 2 * var(--pad)) / (var(--len) * 0.66), 3rem);
	}

	.mirror {
		display: flex;
		align-items: center;
		overflow: hidden;
		pointer-events: none;
	}

	/* Centered while it fits, start-aligned (like the input) once it overflows */
	.line {
		flex: none;
		min-width: 100%;
	}

	.input {
		@apply bg-transparent text-transparent caret-cyan-300 outline-none;
	}

	.input::selection {
		color: transparent;
		background: rgb(103 232 249 / 0.25);
	}

	.placeholder {
		@apply pointer-events-none absolute inset-0 flex items-center justify-center text-lg text-zinc-500 sm:text-xl;
	}

	.clear {
		@apply absolute right-3 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-zinc-500 transition-colors hover:bg-white/10 hover:text-zinc-200 sm:right-4;
	}
</style>
