/**
 * Extends the face mesh past the top of the forehead, over the temples to the crown, so a
 * painted mask covers the whole front of the head as one surface: the same mesh, the same
 * texture and smooth shading across the hairline, with no seam.
 *
 * The face mesh's upper edge (RIM, from one cheek over the forehead to the other) is the
 * first ring. Each further ring moves every rim point a step along a head-shaped
 * ellipsoid toward the crown. The steps are fixed offsets in face units, measured on the
 * canonical face, and are added to the tracked rim points every frame, so the extension
 * stays attached to the real face edge while it follows the head's turn and size.
 *
 * Face units: 1 = face width, origin between the cheeks, y up, z toward the camera.
 */
import { FACE_MESH_UVS } from './utils/FaceUVs';

export const FACE_VERTICES = 468;

/** The face mesh's upper edge: right cheek, over the forehead, to the left cheek. */
export const RIM = [
	234, 127, 162, 21, 54, 103, 67, 109, 10, 338, 297, 332, 284, 251, 389, 356, 454
];

/** RIM on the canonical face (canonical_face_model.obj), in face units; x toward 454. */
export const RIM_CANONICAL = [
	[-0.5, 0.0, 0.0],
	[-0.505, 0.11, 0.028],
	[-0.493, 0.224, 0.094],
	[-0.462, 0.311, 0.165],
	[-0.41, 0.388, 0.252],
	[-0.335, 0.444, 0.332],
	[-0.23, 0.478, 0.402],
	[-0.123, 0.493, 0.438],
	[0.0, 0.495, 0.451],
	[0.123, 0.493, 0.438],
	[0.23, 0.478, 0.402],
	[0.335, 0.444, 0.332],
	[0.41, 0.388, 0.252],
	[0.462, 0.311, 0.165],
	[0.493, 0.224, 0.094],
	[0.505, 0.11, 0.028],
	[0.5, 0.0, 0.0]
];

/** Head shape the extension follows: a little roomier than a bare skull, to cover hair. */
const HEAD_CENTER = [0, 0.15, -0.25];
const HEAD_RADII = [0.66, 0.8, 0.72];

/** Rings beyond the rim; the last one reaches the crown. */
export const RINGS = 7;
export const EXTENSION_VERTICES = RIM.length * RINGS;
export const TOTAL_VERTICES = FACE_VERTICES + EXTENSION_VERTICES;

/** Index of the vertex for rim point j on ring k (ring 0 is the face mesh itself). */
const vertexAt = (k: number, j: number) =>
	k === 0 ? RIM[j] : FACE_VERTICES + (k - 1) * RIM.length + j;

/**
 * Offset of each extension vertex from its rim point, in face units (x toward 454, as
 * in the canonical face). Ring k, rim point j at [((k - 1) * RIM.length + j) * 3].
 */
export const EXTENSION_OFFSETS = new Float32Array(EXTENSION_VERTICES * 3);

for (let j = 0; j < RIM.length; j++) {
	const rim = RIM_CANONICAL[j];
	// The rim point in the ellipsoid's unit-sphere space: a direction and a distance.
	const d = rim.map((v, a) => (v - HEAD_CENTER[a]) / HEAD_RADII[a]);
	const r0 = Math.hypot(d[0], d[1], d[2]);
	const dir = d.map((v) => v / r0);
	const angle = Math.acos(Math.min(1, dir[1])); // from the crown (0, 1, 0)
	for (let k = 1; k <= RINGS; k++) {
		const t = k / RINGS;
		// Turn the direction toward the crown and ease the distance onto the head shape.
		const a = angle * (1 - t);
		const side = Math.hypot(dir[0], dir[2]) || 1;
		const unit = [(dir[0] / side) * Math.sin(a), Math.cos(a), (dir[2] / side) * Math.sin(a)];
		const r = r0 + (1 - r0) * t;
		const o = ((k - 1) * RIM.length + j) * 3;
		for (let axis = 0; axis < 3; axis++) {
			EXTENSION_OFFSETS[o + axis] =
				HEAD_CENTER[axis] + unit[axis] * r * HEAD_RADII[axis] - rim[axis];
		}
	}
}

/** Triangles of the extension, appended after the face mesh's own. */
export const EXTENSION_INDICES: number[] = [];
for (let k = 0; k < RINGS; k++) {
	for (let j = 0; j < RIM.length - 1; j++) {
		const a = vertexAt(k, j);
		const b = vertexAt(k, j + 1);
		const c = vertexAt(k + 1, j);
		const d = vertexAt(k + 1, j + 1);
		EXTENSION_INDICES.push(a, b, c, b, d, c);
	}
}

// ---------- texture layout ----------

/** The face's own texture area, in pixels; mask painting uses these coordinates. */
export const FACE_TEXTURE = 1024;
/** Room on every side of the face area for the extension. */
export const TEXTURE_PAD = 256;
export const TEXTURE_SIZE = FACE_TEXTURE + TEXTURE_PAD * 2;

/**
 * UVs for the whole mesh. The face keeps its canonical layout inside the padded texture;
 * the extension continues outward from the rim into the padding, so painting that
 * covers the padding (base color, fur) flows across the hairline.
 */
export const MESH_UVS = new Float32Array(TOTAL_VERTICES * 2);
{
	const px = (i: number) => [
		FACE_MESH_UVS[i * 2] * FACE_TEXTURE,
		FACE_MESH_UVS[i * 2 + 1] * FACE_TEXTURE
	];
	for (let i = 0; i < FACE_VERTICES; i++) {
		const [x, y] = px(i);
		MESH_UVS[i * 2] = (x + TEXTURE_PAD) / TEXTURE_SIZE;
		MESH_UVS[i * 2 + 1] = (y + TEXTURE_PAD) / TEXTURE_SIZE;
	}
	const [cx, cy] = px(168); // between the eyes
	for (let j = 0; j < RIM.length; j++) {
		const [x, y] = px(RIM[j]);
		const len = Math.hypot(x - cx, y - cy);
		const ux = (x - cx) / len;
		const uy = (y - cy) / len;
		for (let k = 1; k <= RINGS; k++) {
			const step = (k / RINGS) * TEXTURE_PAD * 0.95;
			const v = FACE_VERTICES + (k - 1) * RIM.length + j;
			MESH_UVS[v * 2] = (x + ux * step + TEXTURE_PAD) / TEXTURE_SIZE;
			MESH_UVS[v * 2 + 1] = (y + uy * step + TEXTURE_PAD) / TEXTURE_SIZE;
		}
	}
}
