<script lang="ts">
	import { page } from '$app/state';
	import { to } from '#lib/site.ts';
</script>

<svelte:head><title>{page.status} | AU Slop Dump</title></svelte:head>

<h1>{page.status === 404 ? 'Nothing here' : 'That did not work'}</h1>
<p class="msg">{page.error?.message}</p>
<a class="btn" href={to('/')}>Go to all courses</a>

<style>
	.msg {
		margin: 0.7rem 0 1.4rem;
	}
</style>
