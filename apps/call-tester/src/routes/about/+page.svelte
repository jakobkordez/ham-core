<script lang="ts">
	import { dxccStats } from '@ham-core/fast-dxcc';
	import { getTrieStats } from '$lib/trie-trace';
	import Mail from './mail.svelte';
	import TrieExplorer from '../../components/trie-explorer.svelte';
	import Seo from '../../components/seo.svelte';
	import { SITE_NAME } from '$lib/seo';

	const trie = getTrieStats();
	const numbers = new Intl.NumberFormat('en-US');
	const megabytes = (size: number) => `${(size / 1e6).toFixed(2)}MB`;
	const percentLess = (now: number, before: number) => Math.round((1 - now / before) * 100);

	const version = dxccStats.version
		? new Date(`${dxccStats.version}T00:00:00Z`).toLocaleDateString('en-GB', {
				day: 'numeric',
				month: 'long',
				year: 'numeric',
				timeZone: 'UTC'
			})
		: null;
</script>

<Seo
	title="About {SITE_NAME} – How the prefix trie works"
	description="How {SITE_NAME} looks up DXCC entities: a prefix trie built from AD1C's BIG CTY country files, compressed into a radix tree and merged into a compact lookup structure you can explore."
	path="/about/"
	type="article"
/>

<article
	class="prose prose-zinc prose-invert mx-auto max-w-none prose-headings:font-semibold prose-headings:tracking-tight prose-h1:text-4xl prose-p:text-zinc-300 prose-a:font-normal prose-a:text-cyan-300 prose-a:decoration-cyan-300/30 prose-a:underline-offset-4 hover:prose-a:decoration-cyan-300"
>
	<h1>About <i>Callsign Checker</i></h1>

	<p>
		Callsign Checker uses a <a href="https://en.wikipedia.org/wiki/Trie">prefix trie</a>
		to quickly find the country / DXCC entity, CQ and ITU zones, continent, latitude and longitude and
		timezone offset for a given callsign.
	</p>

	<h2><i>Building</i> the Trie</h2>

	<p>
		The <i>trie</i> is built from the <a href="https://www.country-files.com/">Country Files</a> by AD1C.
		These files are regularly updated to contain the latest information about callsign prefixes and exceptions.
		Parsing the files and building the trie is done beforehand and the resulting trie is then saved in
		a custom text format.
	</p>

	<p>
		Each prefix and callsign exception is added to the trie, with the corresponding DXCC entity and
		other information. Once the initial trie is built, it goes through a series of optimizations to
		reduce the size and remove redundant data.
	</p>

	<h3>Trie <i>optimizations</i></h3>

	<p>
		The first step is to traverse the trie and remove any fields and nodes, that when traversed, do
		not change the result of the lookup. The next step is to look for any nodes that have only one
		outbound edge and contain no additional information. These nodes get compressed to form a so
		called <a href="https://en.wikipedia.org/wiki/Radix_tree">Radix tree</a>. Compressing the trie
		is not that useful when parsing only prefixes, as these are usually very short, but when parsing
		exceptions, the trie gets significantly smaller with this optimization.
	</p>

	<p>
		Once the trie is compressed, we can continue with the next step. Analyzing the trie, we can see
		that there are many nodes that match when comparing them by their outbound edges. These nodes
		can be merged into a single node, the only change being the inbound edges. We do this in
		multiple passes, until no more nodes can be merged. Multiple passes are needed, as merging one
		node can cause another node to be mergeable. This step is the most important one, as it reduces
		the trie size most significantly.
	</p>

	<p>
		After all the optimizations are done, the node ids are reassigned to be in a continuous range.
		This is done to reduce the size of the trie in the final format. The trie is then saved in a
		custom text format. The format is optimized for size and speed of parsing.
	</p>

	<h3>Resulting trie</h3>

	<p>
		This site uses the latest
		<a href="https://www.country-files.com/category/big-cty/">BIG CTY</a>
		file{#if version}&nbsp;({version}){/if}, which has {numbers.format(dxccStats.prefixes)} prefixes
		and exceptions. Building the raw trie from it makes {numbers.format(dxccStats.rawNodes)} nodes, which
		take {megabytes(dxccStats.rawSize)} in the custom format. With all the optimizations applied, the
		trie is reduced to <strong>{numbers.format(trie.nodes)} nodes</strong>
		({percentLess(trie.nodes, dxccStats.rawNodes)}% fewer) and
		<strong>{megabytes(trie.size)}</strong> ({percentLess(trie.size, dxccStats.rawSize)}% smaller).
		Its {numbers.format(trie.edges)} edges include {numbers.format(trie.shortcuts)} radix shortcuts,
		and
		{numbers.format(trie.sharedNodes)} nodes are shared by more than one parent after merging.
	</p>

	<h2><i>Traversing</i> the Trie</h2>

	<p>
		The beauty of using tries is that the lookup time is <i>O(n)</i>, where <i>n</i> is the length of
		the callsign. This means that the lookup time is constant, no matter how many prefixes or exceptions
		are in the trie.
	</p>

	<p>
		Type a callsign below to watch a lookup walk the actual trie this site uses. Every node on the
		way fans out to all of its edges, and the lookup follows the one matching the next character
		until there is none left. The deepest node that stores an entity or zones wins. Hover an edge to
		see where it leads, or click it to walk that way.
	</p>

	<div class="not-prose my-8">
		<TrieExplorer />
	</div>

	<h2>Questions?</h2>

	<p>
		If you have any questions or suggestions, feel free to contact me at <Mail />.
	</p>
</article>
