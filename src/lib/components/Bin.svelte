<script lang="ts">
	/** A recycling bin whose lid opens as `open` goes from 0 to 1. */
	let { mark, open = 0, size = 72 }: { mark: 'check' | 'cross'; open?: number; size?: number } =
		$props();
</script>

<svg width={size} height={size * 1.15} viewBox="0 0 80 92" aria-hidden="true">
	<path class="body" d="M12 28h56l-5.500 54a7 7 0 0 1-7 6h-31a7 7 0 0 1-7-6z" />
	<path
		class="mark"
		d={mark === 'check' ? 'M27 58l9.500 9.500L54 49' : 'M29 47l22 22M51 47 29 69'}
	/>
	<g class="lid" style:transform="rotate({-open * 38}deg)">
		<path class="handle" d="M31 13V8a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v5" />
		<rect class="body" x="5" y="13" width="70" height="11" rx="4" />
	</g>
</svg>

<style>
	svg {
		display: block;
		overflow: visible;
		flex: none;
	}
	.body {
		fill: currentColor;
	}
	.mark {
		fill: none;
		stroke: var(--bin-mark, #fff);
		stroke-width: 7;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.handle {
		fill: none;
		stroke: currentColor;
		stroke-width: 5;
	}
	.lid {
		transform-origin: 7px 24px;
		transition: transform 0.15s ease-out;
	}
</style>
