import * as THREE from 'three';
import { MAX_FACES } from '$lib/runes/faceLandmarker.svelte';

/**
 * Two point lights per child, in front of the glowing eyes, so the glow lights up the
 * mask around them. Made once at a fixed count: adding lights when a child appears
 * would make every material recompile and stutter.
 */
export const eyeLights = Array.from(
	{ length: MAX_FACES * 2 },
	() => new THREE.PointLight('#8fe6ff', 0, 0, 2)
);
