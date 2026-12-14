/** What the adaptive quality loop (AdaptiveQuality.svelte) last measured and chose. */
class QualityState {
	/** Frames per second over the last measuring window. */
	fps = $state(0);
	/** Render resolution as a multiple of CSS pixels (the device's own pixel ratio at most). */
	dpr = $state(1);
}

export const quality = new QualityState();
