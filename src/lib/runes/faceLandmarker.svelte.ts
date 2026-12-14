import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { base } from '$app/paths';
import { FaceTracker, type Track } from '$lib/tracker';

/** How many children can wear a mask at the same time. */
export const MAX_FACES = 4;

// Served from this app (see scripts/setup-assets.mjs), so it also runs on a closed network.
const VISION_BASE_URL = `${base}/mediapipe/wasm`;
const MODEL_URL = `${base}/models/face_landmarker.task`;

export class FaceLandmarkerService {
	modelLoaded = $state(false);
	error = $state<string | null>(null);
	/** Faces on screen. Replaced only when someone arrives or leaves; points update in place. */
	faces = $state.raw<Track[]>([]);

	private faceLandmarker: FaceLandmarker | null = null;
	private tracker = new FaceTracker();
	private requestRef: number = 0;
	private lastVideoTime = -1;

	async init() {
		try {
			const filesetResolver = await FilesetResolver.forVisionTasks(VISION_BASE_URL);
			for (const delegate of ['GPU', 'CPU'] as const) {
				try {
					this.faceLandmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
						baseOptions: { modelAssetPath: MODEL_URL, delegate },
						runningMode: 'VIDEO',
						numFaces: MAX_FACES
					});
					break;
				} catch (err) {
					if (delegate === 'CPU') throw err;
				}
			}
			this.modelLoaded = true;
		} catch (err) {
			console.error(err);
			this.error = 'Failed to load Face Tracking model.';
		}
	}

	startPrediction(videoElement: HTMLVideoElement) {
		const predict = () => {
			// Run the model only when the camera has delivered a new frame.
			if (
				this.faceLandmarker &&
				videoElement.readyState >= 2 &&
				videoElement.currentTime !== this.lastVideoTime
			) {
				this.lastVideoTime = videoElement.currentTime;
				const now = performance.now();
				const results = this.faceLandmarker.detectForVideo(videoElement, now);
				this.tracker.update(results.faceLandmarks, now);

				const ids = this.tracker.tracks.map((t) => t.id).join();
				if (ids !== this.faces.map((t) => t.id).join()) this.faces = [...this.tracker.tracks];
			}
			this.requestRef = requestAnimationFrame(predict);
		};
		predict();
	}

	stopPrediction() {
		if (this.requestRef) cancelAnimationFrame(this.requestRef);
	}

	destroy() {
		this.stopPrediction();
		this.faceLandmarker?.close();
	}
}
