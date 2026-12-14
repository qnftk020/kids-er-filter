<script lang="ts">
	import { Canvas } from '@threlte/core';
	import { T } from '@threlte/core';
	import { WebGLRenderer } from 'three';
	import AdaptiveQuality from '$lib/components/AdaptiveQuality.svelte';
	import FaceMask from '$lib/components/FaceMask.svelte';
	import { THEMED_MASKS } from '$lib/masks';
	import { eyeLights } from '$lib/eyeLights';
	import { maskState } from '$lib/runes/maskState.svelte';
	import type { Track } from '$lib/tracker';

	let { faces, videoElement, cameraReady } = $props<{
		faces: Track[];
		videoElement: HTMLVideoElement | undefined;
		cameraReady: boolean;
	}>();

	/** In 'mix' mode each child keeps their own mask for as long as they stay on screen. */
	const maskFor = (track: Track) =>
		maskState.preset === 'mix' ? THEMED_MASKS[track.id % THEMED_MASKS.length].id : maskState.preset;
</script>

<div class="absolute inset-0 z-10">
	<Canvas
		createRenderer={(canvas) =>
			new WebGLRenderer({ canvas, alpha: true, antialias: true, stencil: true })}
	>
		<AdaptiveQuality />

		<T.PerspectiveCamera makeDefault position={[0, 0, 5]} fov={50} />

		<T.AmbientLight intensity={0.42} color="#ffffff" />

		<T.DirectionalLight position={[4, 2.5, 5]} intensity={1.2} color="#ffffff" />

		<T.DirectionalLight position={[-4, 0, 3]} intensity={1.7} color="#ffffff" />

		<T.DirectionalLight position={[0, 8, 1]} intensity={1.15} color="#ffffff" />

		<!-- Glow from the masks' eyes (positioned by each FaceMask). -->
		{#each eyeLights as light (light.id)}
			<T is={light} />
		{/each}

		{#if cameraReady && videoElement}
			{#each faces as track, slot (track.id)}
				<FaceMask {track} {videoElement} {slot} preset={maskFor(track)} />
			{/each}
		{/if}
	</Canvas>
</div>
