/**
 * Mask designs for the face mesh.
 *
 * 'metal' is the original Experiment 001 look, set by the control panel's material
 * sliders. Every other mask is painted onto the canonical face UV layout
 * (FaceUVs.ts) and rendered on the same 3D mesh with the same lights, so it
 * bends with the face like a molded mask. The eyes are covered by glowing eyes in
 * a shape that suits the mask (eyeGlowTexture), and the mouth is cut out with a
 * molded rim so the child's smile shows.
 *
 * To add a mask, write one more entry in MASKS with a paint function.
 * Paint in a 1024 × 1024 face area: forehead near the top, chin near the bottom, cheeks
 * at the left and right edges. The texture has TEXTURE_PAD more pixels on every side
 * (negative coordinates and beyond 1024): with coversHead, the mesh continues over the
 * forehead to the crown (headExtension.ts) and shows that margin, so paint the base color
 * and fur across it, as base() and fur() do.
 */
import * as THREE from 'three';
import type { AccessoryKind } from './accessories';
import { TEXTURE_PAD, TEXTURE_SIZE } from './headExtension';
import { FACE_MESH_UVS } from './utils/FaceUVs';

type Pt = { x: number; y: number };

/** slit: Iron Man · round: big cute eyes · almond: cat eyes · smile: happy closed eyes */
export type EyeShape = 'slit' | 'round' | 'almond' | 'smile';

export interface MaskPreset {
	id: string;
	label: string;
	/** Ears or hat worn with this mask when the panel's 귀/모자 is set to 자동. */
	accessory: AccessoryKind;
	/** Colors for the ears/hat of a painted mask. The metal mask uses its own material. */
	palette?: { main: string; inner: string; trim: string };
	/** The mask continues over the forehead to the crown, so no hair shows above it. */
	coversHead?: boolean;
	/** Glowing eyes: shape and color (the panel can override the color). */
	eyes: { shape: EyeShape; color: string };
	/** Color of the molded rim around the mouth opening (painted masks). */
	mouthRim?: string;
	paint?: (ctx: CanvasRenderingContext2D) => void;
}

const SIZE = 1024;
const TAU = Math.PI * 2;

/** Where a landmark sits on the texture, in pixels. */
const uv = (i: number): Pt => ({
	x: FACE_MESH_UVS[i * 2] * SIZE,
	y: FACE_MESH_UVS[i * 2 + 1] * SIZE
});

const LM = {
	noseTip: 1,
	underNose: 2,
	upperLip: 13,
	cheekL: 50,
	cheekR: 280,
	browL: 105,
	browR: 334
};
export const EYE_L = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
export const EYE_R = [
	263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466
];
const LIPS = [
	61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146
];

// ---------- paint helpers ----------

function center(ids: number[]): Pt {
	const pts = ids.map(uv);
	return {
		x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
		y: pts.reduce((s, p) => s + p.y, 0) / pts.length
	};
}

/** A landmark outline, grown around its center. */
function outline(ctx: CanvasRenderingContext2D, ids: number[], grow: number) {
	const c = center(ids);
	ctx.beginPath();
	for (const p of ids.map(uv)) ctx.lineTo(c.x + (p.x - c.x) * grow, c.y + (p.y - c.y) * grow);
	ctx.closePath();
}

/** Base color, filling the margin too (see the note at the top). */
function base(ctx: CanvasRenderingContext2D, inner: string, outer: string) {
	const g = ctx.createRadialGradient(512, 520, 80, 512, 520, 700);
	g.addColorStop(0, inner);
	g.addColorStop(1, outer);
	ctx.fillStyle = g;
	ctx.fillRect(-TEXTURE_PAD, -TEXTURE_PAD, TEXTURE_SIZE, TEXTURE_SIZE);
}

function ellipse(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	rx: number,
	ry: number,
	color: string,
	rot = 0
) {
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
	ctx.fill();
}

function glow(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	r: number,
	rgb: string,
	alpha: number
) {
	const g = ctx.createRadialGradient(x, y, 0, x, y, r);
	g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
	g.addColorStop(1, `rgba(${rgb}, 0)`);
	ctx.fillStyle = g;
	ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function blush(ctx: CanvasRenderingContext2D, alpha = 0.4, rgb = '255, 110, 140') {
	for (const i of [LM.cheekL, LM.cheekR]) glow(ctx, uv(i).x, uv(i).y, 100, rgb, alpha);
}

/** Short random strokes that read as fur under the lights. */
function fur(ctx: CanvasRenderingContext2D, dark: string, light: string, count = 2600) {
	ctx.lineCap = 'round';
	ctx.lineWidth = 3;
	let seed = 7;
	const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	// The same density over the margin as over the face.
	const total = Math.round(count * (TEXTURE_SIZE / SIZE) ** 2);
	for (let i = 0; i < total; i++) {
		const x = rand() * TEXTURE_SIZE - TEXTURE_PAD;
		const y = rand() * TEXTURE_SIZE - TEXTURE_PAD;
		const a = Math.atan2(y - 560, x - 512) + (rand() - 0.5) * 0.6; // fur grows outward
		const len = 8 + rand() * 12;
		ctx.strokeStyle = rand() < 0.5 ? dark : light;
		ctx.beginPath();
		ctx.moveTo(x, y);
		ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
		ctx.stroke();
	}
}

/** Rounded animal nose with a highlight. */
function nose(ctx: CanvasRenderingContext2D, color: string, rx: number, ry: number) {
	const n = uv(LM.noseTip);
	ellipse(ctx, n.x, n.y + 8, rx, ry, color);
	ellipse(ctx, n.x - rx * 0.35, n.y + 8 - ry * 0.4, rx * 0.25, ry * 0.18, 'rgba(255,255,255,0.55)');
}

/** Line from the nose down to the upper lip. */
function philtrum(ctx: CanvasRenderingContext2D, color: string) {
	const a = uv(LM.underNose);
	const b = uv(LM.upperLip);
	ctx.strokeStyle = color;
	ctx.lineWidth = 8;
	ctx.lineCap = 'round';
	ctx.beginPath();
	ctx.moveTo(a.x, a.y);
	ctx.lineTo(b.x, b.y - 14);
	ctx.stroke();
}

function whiskers(ctx: CanvasRenderingContext2D, color: string) {
	const n = uv(LM.noseTip);
	ctx.strokeStyle = color;
	ctx.lineWidth = 5;
	ctx.lineCap = 'round';
	for (const s of [-1, 1]) {
		for (const dy of [-10, 40, 90]) {
			ctx.beginPath();
			ctx.moveTo(n.x + s * 90, n.y + 75);
			ctx.quadraticCurveTo(n.x + s * 200, n.y + 55 + dy * 0.5, n.x + s * 330, n.y + dy);
			ctx.stroke();
		}
	}
}

/** Tapered stripe from a (thick end) to b (point). */
function stripe(ctx: CanvasRenderingContext2D, a: Pt, b: Pt, width: number, color: string) {
	const ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
	const dx = (Math.cos(ang) * width) / 2;
	const dy = (Math.sin(ang) * width) / 2;
	const mx = (a.x + b.x) / 2;
	const my = (a.y + b.y) / 2;
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.moveTo(a.x + dx, a.y + dy);
	ctx.quadraticCurveTo(mx + dx * 0.6, my + dy * 0.6, b.x, b.y);
	ctx.quadraticCurveTo(mx - dx * 0.6, my - dy * 0.6, a.x - dx, a.y - dy);
	ctx.closePath();
	ctx.fill();
}

// ---------- masks ----------

export const MASKS: MaskPreset[] = [
	{
		id: 'metal',
		label: '메탈 (원본)',
		accessory: 'pointy',
		eyes: { shape: 'slit', color: '#6fdcff' }
	},
	{
		id: 'bear',
		label: '곰돌이',
		accessory: 'round',
		palette: { main: '#9a6538', inner: '#efd5b2', trim: '#efd5b2' },
		coversHead: true,
		eyes: { shape: 'round', color: '#ffc864' },
		mouthRim: '#4a2a15',
		paint(ctx) {
			base(ctx, '#b47d4b', '#84502b');
			fur(ctx, 'rgba(70, 35, 10, 0.16)', 'rgba(255, 225, 185, 0.12)');
			for (const ids of [EYE_L, EYE_R]) {
				outline(ctx, ids, 1.9);
				ctx.fillStyle = 'rgba(80, 45, 20, 0.45)';
				ctx.fill();
			}
			const n = uv(LM.noseTip);
			glow(ctx, n.x, n.y + 95, 210, '240, 212, 175', 1);
			ellipse(ctx, n.x, n.y + 95, 175, 140, '#efd5b2');
			blush(ctx, 0.35);
			philtrum(ctx, '#4a2a15');
			nose(ctx, '#3b2214', 72, 50);
		}
	},
	{
		id: 'panda',
		label: '판다',
		accessory: 'round',
		palette: { main: '#1f1f1f', inner: '#3a3a3a', trim: '#ffffff' },
		coversHead: true,
		eyes: { shape: 'round', color: '#7fe0ff' },
		mouthRim: '#1f1f1f',
		paint(ctx) {
			base(ctx, '#fbfaf6', '#e3ded4');
			const l = center(EYE_L);
			const r = center(EYE_R);
			ellipse(ctx, l.x - 12, l.y + 22, 125, 88, '#1f1f1f', -0.45);
			ellipse(ctx, r.x + 12, r.y + 22, 125, 88, '#1f1f1f', 0.45);
			blush(ctx, 0.45);
			philtrum(ctx, '#2a2a2a');
			nose(ctx, '#1f1f1f', 66, 44);
		}
	},
	{
		id: 'tiger',
		label: '호랑이',
		accessory: 'round',
		palette: { main: '#ef8a2b', inner: '#fff6ea', trim: '#1b1b1b' },
		coversHead: true,
		eyes: { shape: 'almond', color: '#c8ff5a' },
		mouthRim: '#1b1b1b',
		paint(ctx) {
			base(ctx, '#f99a35', '#df6a17');
			fur(ctx, 'rgba(150, 60, 0, 0.12)', 'rgba(255, 210, 150, 0.12)', 1800);
			const n = uv(LM.noseTip);
			// White muzzle, cheeks and eyebrow spots
			ellipse(ctx, n.x, n.y + 150, 330, 230, '#fff6ea');
			ellipse(ctx, uv(LM.browL).x, uv(LM.browL).y + 10, 75, 42, '#fff6ea');
			ellipse(ctx, uv(LM.browR).x, uv(LM.browR).y + 10, 75, 42, '#fff6ea');
			const black = '#1b1b1b';
			// Forehead stripes
			stripe(ctx, { x: 512, y: 105 }, { x: 512, y: 250 }, 46, black);
			stripe(ctx, { x: 430, y: 115 }, { x: 465, y: 215 }, 34, black);
			stripe(ctx, { x: 594, y: 115 }, { x: 559, y: 215 }, 34, black);
			// Cheek stripes coming in from the sides
			for (const y of [300, 420, 540, 660]) {
				stripe(ctx, { x: -120, y }, { x: 175 - Math.abs(y - 450) * 0.25, y: y + 25 }, 40, black);
				stripe(
					ctx,
					{ x: SIZE + 120, y },
					{ x: SIZE - 175 + Math.abs(y - 450) * 0.25, y: y + 25 },
					40,
					black
				);
			}
			ctx.fillStyle = black;
			for (const s of [-1, 1]) {
				for (const [dx, dy] of [
					[70, 80],
					[105, 100],
					[75, 120],
					[110, 135]
				]) {
					ctx.beginPath();
					ctx.arc(n.x + s * dx, n.y + dy, 8, 0, TAU);
					ctx.fill();
				}
			}
			philtrum(ctx, black);
			nose(ctx, '#e47a6e', 64, 44);
		}
	},
	{
		id: 'bunny',
		label: '토끼',
		accessory: 'long',
		palette: { main: '#fffafa', inner: '#ffb3c6', trim: '#ffffff' },
		coversHead: true,
		eyes: { shape: 'round', color: '#ff8fc0' },
		mouthRim: '#e07a98',
		paint(ctx) {
			base(ctx, '#fffbfb', '#f1e2e6');
			blush(ctx, 0.55);
			whiskers(ctx, 'rgba(120, 100, 110, 0.85)');
			philtrum(ctx, '#e88aa3');
			nose(ctx, '#ff8fab', 46, 32);
		}
	},
	{
		id: 'lion',
		label: '사자',
		accessory: 'mane',
		palette: { main: '#d98a2b', inner: '#a8561a', trim: '#fde8c2' },
		coversHead: true,
		eyes: { shape: 'almond', color: '#ffd23f' },
		mouthRim: '#5b3420',
		paint(ctx) {
			base(ctx, '#f5bb4f', '#c4691b');
			// Mane streaks around the edge
			ctx.lineCap = 'round';
			for (let i = 0; i < 160; i++) {
				const a = (i / 160) * TAU;
				const r0 = 380 + (i % 3) * 25;
				ctx.strokeStyle = i % 2 ? 'rgba(170, 85, 20, 0.5)' : 'rgba(250, 200, 90, 0.45)';
				ctx.lineWidth = 12;
				ctx.beginPath();
				ctx.moveTo(512 + Math.cos(a) * r0, 540 + Math.sin(a) * r0 * 1.1);
				ctx.lineTo(512 + Math.cos(a) * 760, 540 + Math.sin(a) * 760);
				ctx.stroke();
			}
			const n = uv(LM.noseTip);
			ellipse(ctx, n.x - 70, n.y + 95, 110, 85, '#fde8c2');
			ellipse(ctx, n.x + 70, n.y + 95, 110, 85, '#fde8c2');
			ellipse(ctx, n.x, n.y + 230, 95, 70, '#fde8c2');
			ctx.fillStyle = '#5b3420';
			for (const s of [-1, 1]) {
				for (const [dx, dy] of [
					[60, 95],
					[95, 110],
					[65, 130]
				]) {
					ctx.beginPath();
					ctx.arc(n.x + s * dx, n.y + dy, 7, 0, TAU);
					ctx.fill();
				}
			}
			philtrum(ctx, '#5b3420');
			ctx.fillStyle = ctx.strokeStyle = '#5b3420';
			ctx.lineWidth = 26;
			ctx.lineJoin = 'round';
			ctx.beginPath();
			ctx.moveTo(n.x - 55, n.y - 15);
			ctx.lineTo(n.x + 55, n.y - 15);
			ctx.lineTo(n.x, n.y + 45);
			ctx.closePath();
			ctx.fill();
			ctx.stroke();
		}
	},
	{
		id: 'puppy',
		label: '강아지',
		accessory: 'floppy',
		palette: { main: '#7a4a26', inner: '#5e361a', trim: '#fbf0e0' },
		coversHead: true,
		eyes: { shape: 'round', color: '#7cf0d0' },
		mouthRim: '#5e361a',
		paint(ctx) {
			base(ctx, '#e6b77f', '#c98d55');
			fur(ctx, 'rgba(110, 60, 20, 0.12)', 'rgba(255, 235, 200, 0.14)');
			// A brown patch over one eye
			const r = center(EYE_R);
			ctx.fillStyle = '#8a5530';
			ctx.beginPath();
			ctx.moveTo(r.x - 70, r.y - 110);
			ctx.bezierCurveTo(r.x + 80, r.y - 160, r.x + 190, r.y - 40, r.x + 150, r.y + 60);
			ctx.bezierCurveTo(r.x + 110, r.y + 140, r.x - 40, r.y + 130, r.x - 90, r.y + 40);
			ctx.bezierCurveTo(r.x - 120, r.y - 20, r.x - 110, r.y - 80, r.x - 70, r.y - 110);
			ctx.fill();
			// Cream muzzle and eyebrow spots
			const n = uv(LM.noseTip);
			glow(ctx, n.x, n.y + 100, 230, '251, 240, 224', 1);
			ellipse(ctx, n.x, n.y + 100, 195, 150, '#fbf0e0');
			for (const b of [uv(LM.browL), uv(LM.browR)]) ellipse(ctx, b.x, b.y - 5, 40, 28, '#fbf0e0');
			ctx.fillStyle = '#7a4a26';
			for (const s of [-1, 1]) {
				for (const [dx, dy] of [
					[65, 90],
					[100, 108],
					[70, 128]
				]) {
					ctx.beginPath();
					ctx.arc(n.x + s * dx, n.y + dy, 7, 0, TAU);
					ctx.fill();
				}
			}
			blush(ctx, 0.35);
			philtrum(ctx, '#3b2a22');
			nose(ctx, '#2b1d16', 80, 54);
		}
	},
	{
		id: 'cat',
		label: '고양이',
		accessory: 'pointy',
		palette: { main: '#8f8882', inner: '#ffb3c6', trim: '#ffffff' },
		coversHead: true,
		eyes: { shape: 'almond', color: '#9dff7a' },
		mouthRim: '#6d655f',
		paint(ctx) {
			base(ctx, '#d3ccc5', '#a29a93');
			fur(ctx, 'rgba(80, 72, 66, 0.12)', 'rgba(255, 255, 255, 0.14)', 2200);
			const grey = '#6d655f';
			// Tabby stripes on the forehead and cheeks
			stripe(ctx, { x: 512, y: 100 }, { x: 512, y: 235 }, 30, grey);
			stripe(ctx, { x: 450, y: 110 }, { x: 475, y: 220 }, 24, grey);
			stripe(ctx, { x: 574, y: 110 }, { x: 549, y: 220 }, 24, grey);
			for (const y of [360, 470, 580]) {
				stripe(ctx, { x: -120, y }, { x: 150, y: y + 20 }, 28, grey);
				stripe(ctx, { x: SIZE + 120, y }, { x: SIZE - 150, y: y + 20 }, 28, grey);
			}
			// White muzzle puffs and chin
			const n = uv(LM.noseTip);
			ellipse(ctx, n.x - 68, n.y + 90, 105, 80, '#fbf8f4');
			ellipse(ctx, n.x + 68, n.y + 90, 105, 80, '#fbf8f4');
			ellipse(ctx, n.x, n.y + 235, 110, 80, '#fbf8f4');
			blush(ctx, 0.45);
			whiskers(ctx, 'rgba(255, 255, 255, 0.95)');
			philtrum(ctx, grey);
			// Small pink triangle nose
			ctx.fillStyle = ctx.strokeStyle = '#ff9db0';
			ctx.lineWidth = 20;
			ctx.lineJoin = 'round';
			ctx.beginPath();
			ctx.moveTo(n.x - 40, n.y - 8);
			ctx.lineTo(n.x + 40, n.y - 8);
			ctx.lineTo(n.x, n.y + 36);
			ctx.closePath();
			ctx.fill();
			ctx.stroke();
			ellipse(ctx, n.x - 12, n.y + 2, 12, 7, 'rgba(255,255,255,0.6)');
		}
	},
	{
		id: 'santa',
		label: '산타',
		accessory: 'santa',
		palette: { main: '#d42a2a', inner: '#ffffff', trim: '#ffffff' },
		eyes: { shape: 'smile', color: '#fff1a8' },
		mouthRim: '#c8323a',
		paint(ctx) {
			base(ctx, '#f7cfb0', '#e9ad8a');
			blush(ctx, 0.6, '235, 70, 80');
			const white = '#ffffff';
			// Fur brim along the top of the forehead
			ctx.fillStyle = white;
			ctx.fillRect(0, 0, SIZE, 115);
			for (let x = 0; x <= SIZE; x += 50) ellipse(ctx, x, 125, 32, 28, white);
			// Bushy eyebrows
			for (const b of [uv(LM.browL), uv(LM.browR)]) {
				for (let k = -2; k <= 2; k++)
					ellipse(ctx, b.x + k * 38, b.y + Math.abs(k) * 8, 34, 26, white);
			}
			// Beard from the cheeks down, with a fluffy top edge
			const n = uv(LM.underNose);
			ctx.beginPath();
			ctx.moveTo(0, 580);
			ctx.quadraticCurveTo(250, n.y + 50, n.x, n.y + 25);
			ctx.quadraticCurveTo(774, n.y + 50, SIZE, 580);
			ctx.lineTo(SIZE, SIZE);
			ctx.lineTo(0, SIZE);
			ctx.fill();
			for (let x = 40; x < SIZE; x += 70) {
				const t = (x - 512) / 512;
				ellipse(ctx, x, n.y + 35 - 45 * t * t, 45, 40, white);
			}
			// Soft curls
			ctx.strokeStyle = 'rgba(190, 200, 215, 0.55)';
			ctx.lineWidth = 5;
			for (let i = 0; i < 70; i++) {
				const x = 80 + ((i * 137) % 860);
				const y = 700 + ((i * 89) % 280);
				ctx.beginPath();
				ctx.arc(x, y, 18, 0.2, Math.PI - 0.2);
				ctx.stroke();
			}
			// Mustache and red nose
			ellipse(ctx, n.x - 95, n.y + 55, 125, 50, '#f7f7f7', 0.3);
			ellipse(ctx, n.x + 95, n.y + 55, 125, 50, '#f7f7f7', -0.3);
			nose(ctx, '#e0525a', 58, 46);
		}
	}
];

/** Masks the 'mix' option hands out, one per child. */
export const THEMED_MASKS = MASKS.filter((m) => m.paint);

const textures = new Map<string, THREE.CanvasTexture>();

/** A texture canvas with the margin around the face area; (0, 0) is the face area's corner. */
function faceCanvas() {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = TEXTURE_SIZE;
	const ctx = canvas.getContext('2d')!;
	ctx.translate(TEXTURE_PAD, TEXTURE_PAD);
	return ctx;
}

/** The painted texture for a mask (made once, shared by every child wearing it). */
export function maskTexture(id: string): THREE.Texture | null {
	const preset = MASKS.find((m) => m.id === id);
	if (!preset?.paint) return null;
	let texture = textures.get(id);
	if (!texture) {
		const ctx = faceCanvas();
		const canvas = ctx.canvas;
		preset.paint(ctx);
		// A soft dark visor behind each eye so the glowing slits stand out on any color.
		for (const ids of [EYE_L, EYE_R]) {
			const c = center(ids);
			glow(ctx, c.x, c.y, 120, '15, 25, 40', 0.6);
		}
		// Molded rim around the mouth, then cut the mouth open so the child's smile shows.
		if (preset.mouthRim) {
			ctx.shadowBlur = 10;
			ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
			outline(ctx, LIPS, 1.3);
			ctx.fillStyle = preset.mouthRim;
			ctx.fill();
			ctx.shadowBlur = 0;
		}
		ctx.globalCompositeOperation = 'destination-out';
		outline(ctx, LIPS, 1.05);
		ctx.fill();
		texture = new THREE.CanvasTexture(canvas);
		texture.flipY = false; // FACE_MESH_UVS are already flipped for this
		texture.colorSpace = THREE.SRGBColorSpace;
		texture.anisotropy = 8;
		textures.set(id, texture);
	}
	return texture;
}

// ---------- glowing eyes ----------

const eyeGlows = new Map<EyeShape, THREE.CanvasTexture>();

/**
 * Emissive map: white where the eyes glow, black elsewhere. The material's emissive
 * color tints it. Drawn around each eye's corners, so it sits on the eyelids and
 * narrows naturally when the child blinks.
 */
export function eyeGlowTexture(shape: EyeShape): THREE.Texture {
	const cached = eyeGlows.get(shape);
	if (cached) return cached;
	const ctx = faceCanvas();
	const canvas = ctx.canvas;
	ctx.fillStyle = '#000';
	ctx.fillRect(-TEXTURE_PAD, -TEXTURE_PAD, TEXTURE_SIZE, TEXTURE_SIZE);

	for (const [outerId, innerId] of [
		[33, 133],
		[263, 362]
	]) {
		const o = uv(outerId);
		const i = uv(innerId);
		const dx = i.x - o.x;
		const dy = i.y - o.y;
		const len = Math.hypot(dx, dy);
		const ux = dy / len; // "up" on the texture, perpendicular to the eye line
		const uy = -dx / len;
		/** Point at t along the eye (0 = outer corner, 1 = inner corner), raised by `up` eye-lengths. */
		const at = (t: number, up: number): [number, number] => [
			o.x + dx * t + ux * up * len,
			o.y + dy * t + uy * up * len
		];

		const shapePath = () => {
			ctx.beginPath();
			if (shape === 'slit') {
				// Narrow and raised at the outer corner, wider and lower toward the nose.
				for (const [x, y] of [at(-0.15, 0.12), at(1.08, 0.04), at(1.04, -0.16), at(-0.1, -0.01)]) {
					ctx.lineTo(x, y);
				}
				ctx.closePath();
			} else if (shape === 'round') {
				const [x, y] = at(0.5, 0);
				ctx.arc(x, y, len * 0.34, 0, TAU);
			} else if (shape === 'almond') {
				// Cat eye: pointed at both ends, tilted up toward the outer corner.
				ctx.moveTo(...at(-0.12, 0.1));
				ctx.quadraticCurveTo(...at(0.45, 0.42), ...at(1.05, -0.02));
				ctx.quadraticCurveTo(...at(0.5, -0.32), ...at(-0.12, 0.1));
			} else {
				// Happy closed eye: a thick upward arc.
				ctx.moveTo(...at(-0.05, -0.08));
				ctx.quadraticCurveTo(...at(0.5, 0.45), ...at(1.0, -0.08));
			}
		};
		const draw = (blur: number, color: string) => {
			ctx.shadowBlur = blur;
			ctx.shadowColor = color;
			shapePath();
			if (shape === 'smile') {
				ctx.strokeStyle = color;
				ctx.lineWidth = len * 0.16;
				ctx.lineCap = 'round';
				ctx.stroke();
			} else {
				ctx.fillStyle = color;
				ctx.fill();
			}
		};
		draw(50, 'rgba(255, 255, 255, 0.3)'); // soft halo on the mask around the eye
		draw(16, 'rgba(255, 255, 255, 0.6)');
		draw(0, '#ffffff');
		if (shape === 'round' || shape === 'almond') {
			// Catch-light: a brighter spot near the top, so the eye looks alive.
			const [x, y] = at(0.38, 0.1);
			ctx.shadowBlur = 0;
			ctx.fillStyle = '#ffffff';
			ctx.beginPath();
			ctx.arc(x, y, len * 0.07, 0, TAU);
			ctx.fill();
		}
	}

	const texture = new THREE.CanvasTexture(canvas);
	texture.flipY = false;
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.anisotropy = 8;
	eyeGlows.set(shape, texture);
	return texture;
}

let flare: THREE.CanvasTexture | null = null;

/** Soft glow sprite in front of each eye. */
export function flareTexture(): THREE.Texture {
	if (flare) return flare;
	const size = 256;
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = size;
	const ctx = canvas.getContext('2d')!;
	const c = size / 2;
	const glow = ctx.createRadialGradient(c, c, 0, c, c, c * 0.5);
	glow.addColorStop(0, 'rgba(255,255,255,1)');
	glow.addColorStop(0.25, 'rgba(255,255,255,0.5)');
	glow.addColorStop(1, 'rgba(255,255,255,0)');
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, size, size);
	flare = new THREE.CanvasTexture(canvas);
	flare.colorSpace = THREE.SRGBColorSpace;
	return flare;
}
