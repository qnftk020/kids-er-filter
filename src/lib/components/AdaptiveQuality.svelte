<script lang="ts">
	/**
	 * Keeps the masks smooth on tablets. Every 2 seconds it measures the frame rate and
	 * moves the render resolution one step: down when frames drop, back up when there
	 * is room. The masks keep their materials and lights; only the pixel count changes,
	 * which is what costs the most on high-density iPad and Android screens.
	 */
	import { useTask, useThrelte } from '@threlte/core';
	import { quality } from '$lib/runes/quality.svelte';

	const { dpr } = useThrelte();

	const WINDOW = 2; // seconds per measurement
	const STEP = 0.25;
	const LOW_FPS = 45; // below this, lower the resolution
	const HIGH_FPS = 57; // above this for UP_AFTER windows, try one step higher
	const UP_AFTER = 3;

	const maxDpr = Math.min(window.devicePixelRatio || 1, 2);
	const minDpr = Math.min(1, maxDpr);
	const RETRY_AFTER = 30; // windows (1 minute) before a too-slow resolution is tried again

	/** The highest resolution worth trying now; lowered after it proved too slow. */
	let ceiling = maxDpr;
	let windowsSinceDrop = 0;
	let current = maxDpr;
	let frames = 0;
	let elapsed = 0;
	let goodWindows = 0;
	let longest = 0;
	let skip = 1; // the first window includes start-up work (model, shaders): ignore it

	const apply = (value: number) => {
		current = value;
		dpr.set(value);
		quality.dpr = value;
	};
	apply(current);

	useTask((delta) => {
		frames++;
		elapsed += delta;
		longest = Math.max(longest, delta);
		if (elapsed < WINDOW) return;
		const fps = frames / elapsed;
		const stalled = longest > 0.25; // a one-off pause, such as compiling a new mask's shader
		frames = 0;
		elapsed = 0;
		longest = 0;
		quality.fps = Math.round(fps);
		if (++windowsSinceDrop >= RETRY_AFTER) ceiling = maxDpr;
		if (skip > 0 || stalled || document.hidden) {
			skip = Math.max(0, skip - 1);
			return;
		}

		if (fps < LOW_FPS && current > minDpr) {
			ceiling = current - STEP;
			windowsSinceDrop = 0;
			apply(Math.max(minDpr, current - STEP));
			goodWindows = 0;
			skip = 1; // let the new size settle
		} else if (fps > HIGH_FPS && current < ceiling) {
			if (++goodWindows >= UP_AFTER) {
				apply(Math.min(ceiling, current + STEP));
				goodWindows = 0;
				skip = 1;
			}
		} else {
			goodWindows = 0;
		}
	});
</script>
