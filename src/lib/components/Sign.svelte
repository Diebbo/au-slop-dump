<script lang="ts">
	import { KINDS, type Kind } from '#lib/kinds.ts';
	import Icon from './Icon.svelte';
	let { kind, size = 40 }: { kind: Kind; size?: number } = $props();
</script>

<span
	class="sign"
	style:background="var(--{kind})"
	style:width="{size}px"
	style:height="{size}px"
	title={KINDS[kind]}
>
	<Icon name={kind} size={size * 0.65} />
</span>

<style>
	.sign {
		display: grid;
		place-items: center;
		flex: none;
		color: var(--on-sign);
		border-radius: var(--radius);
	}
</style>
