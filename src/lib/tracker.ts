import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

/** Landmark used as each face's position for matching (nose tip). */
const NOSE = 1;
const FORGET_AFTER_MS = 1000; // keep a face's mask while it is briefly hidden
const MATCH_DISTANCE = 0.15; // max nose movement between frames (fraction of the image)

/** One face followed across frames, with smoothed landmarks. */
export interface Track {
	id: number;
	points: Float32Array; // normalized x, y, z per landmark
	lastSeen: number;
	visible: boolean;
}

/**
 * MediaPipe returns faces in no fixed order, so each new frame's faces are matched
 * to last frame's by nose position. This keeps every child's mask stable and
 * smooths the jitter in their landmarks.
 */
export class FaceTracker {
	tracks: Track[] = [];
	private nextId = 0;

	update(faces: NormalizedLandmark[][], now: number) {
		for (const t of this.tracks) t.visible = false;

		// Pair faces with tracks, closest pairs first.
		const pairs: { face: number; track: Track; d: number }[] = [];
		faces.forEach((lm, face) => {
			for (const track of this.tracks) {
				const d = Math.hypot(
					lm[NOSE].x - track.points[NOSE * 3],
					lm[NOSE].y - track.points[NOSE * 3 + 1]
				);
				if (d < MATCH_DISTANCE) pairs.push({ face, track, d });
			}
		});
		pairs.sort((a, b) => a.d - b.d);

		const matched = new Set<number>();
		for (const { face, track, d } of pairs) {
			if (matched.has(face) || track.visible) continue;
			matched.add(face);
			// Follow fast movement closely, damp small jitter.
			smooth(track.points, faces[face], Math.min(1, 0.4 + d * 10));
			track.visible = true;
			track.lastSeen = now;
		}

		faces.forEach((lm, face) => {
			if (matched.has(face)) return;
			const id = this.nextId++;
			const points = new Float32Array(lm.length * 3);
			smooth(points, lm, 1);
			this.tracks.push({ id, points, lastSeen: now, visible: true });
		});

		this.tracks = this.tracks.filter((t) => now - t.lastSeen < FORGET_AFTER_MS);
	}
}

function smooth(points: Float32Array, lm: NormalizedLandmark[], alpha: number) {
	const n = Math.min(lm.length, points.length / 3);
	for (let i = 0; i < n; i++) {
		points[i * 3] += (lm[i].x - points[i * 3]) * alpha;
		points[i * 3 + 1] += (lm[i].y - points[i * 3 + 1]) * alpha;
		points[i * 3 + 2] += (lm[i].z - points[i * 3 + 2]) * alpha;
	}
}
