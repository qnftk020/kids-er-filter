export class MaskState {
	/** A mask id from $lib/masks, or 'mix' to give each child a different themed mask. */
	preset = $state('metal');
	/** 'auto' = the ears or hat that go with the mask, or an AccessoryKind. */
	accessory = $state('auto');
	/** true = each mask's own eye color; false = eyeColor for every mask. */
	eyeColorAuto = $state(true);
	eyeColor = $state('#6fdcff');
	eyeGlow = $state(1.8);

	scale = $state(1.0);
	offsetX = $state(0);
	offsetY = $state(0.0);
	offsetZ = $state(0.0);
	depthScale = $state(1.0);

	color = $state('#000000');
	opacity = $state(1.0);
	metalness = $state(0.0);
	roughness = $state(1.0);
	clearcoat = $state(0.5);
	clearcoatRoughness = $state(0.5);
	ior = $state(1.0);
	transmission = $state(0.0);
	thickness = $state(0.0);
	iridescence = $state(1.0);
	iridescenceIOR = $state(1.0);
	iridescenceThicknessMin = $state(160);
	iridescenceThicknessMax = $state(720);
	wireframe = $state(false);
	flatShading = $state(true);
	side = $state('double');
}

export const maskState = new MaskState();
