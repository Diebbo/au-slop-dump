<script lang="ts" module>
	const STROKES = {
		notes: 'M6 3h9l4 4v14H6zM9 10h7M9 14h7M9 18h4',
		solution: 'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4',
		explanation: 'M12 3a6 6 0 0 0-3.500 10.900V17h7v-3.100A6 6 0 0 0 12 3zM9.500 21h5',
		cheatsheet: 'M4 5h16v14H4zM4 10h16M10 10v9M15 10v9',
		exam: 'M9 4h6v3H9zM9 5H5v16h14V5h-4M8.500 14l2.500 2.500 4.500-5',
		other: 'M6 12h.01M12 12h.01M18 12h.01',
		folder: 'M3 6h6l2 2.500h10V19H3z',
		file: 'M6 3h9l4 4v14H6zM14 3v5h5',
		link: 'M10 14 20 4M14 4h6v6M18 14v6H4V6h6',
		download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
		check: 'M5 12.500l4.500 4.500L19 7.500',
		cross: 'M6 6l12 12M18 6 6 18',
		undo: 'M9 6 4 11l5 5M4 11h10a6 6 0 0 1 0 9h-3',
		bin: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14'
	};
	export type IconName = keyof typeof STROKES | 'github';
</script>

<script lang="ts">
	let { name, size = 24 }: { name: IconName; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
	{#if name === 'github'}
		<path
			fill="currentColor"
			d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.800 8.205 11.385.6.113.82-.258.82-.577 0-.285-.010-1.040-.015-2.040-3.338.724-4.042-1.610-4.042-1.610C4.422 18.070 3.633 17.700 3.633 17.700c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.070 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.760-1.605-2.665-.300-5.466-1.332-5.466-5.930 0-1.310.465-2.380 1.235-3.220-.135-.303-.540-1.523.105-3.176 0 0 1.005-.322 3.300 1.230.960-.267 1.980-.399 3-.405 1.020.006 2.040.138 3 .405 2.280-1.552 3.285-1.230 3.285-1.230.645 1.653.240 2.873.120 3.176.765.840 1.230 1.910 1.230 3.220 0 4.610-2.805 5.625-5.475 5.920.420.360.810 1.096.810 2.220 0 1.606-.015 2.896-.015 3.286 0 .315.210.690.825.570C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
		/>
	{:else}
		<path
			fill="none"
			stroke="currentColor"
			stroke-width={name === 'other' ? 3.500 : 2}
			stroke-linecap="round"
			stroke-linejoin="round"
			d={STROKES[name]}
		/>
	{/if}
</svg>

<style>
	svg {
		display: block;
		flex: none;
	}
</style>
