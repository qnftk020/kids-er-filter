// Copies the MediaPipe WASM runtime into static/ and downloads the face model once,
// so the app runs from its own server with no CDN calls (works on a closed hospital network).
import { cpSync, existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const MODEL_URL =
	'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

cpSync(`${root}node_modules/@mediapipe/tasks-vision/wasm`, `${root}static/mediapipe/wasm`, {
	recursive: true
});
console.log('MediaPipe WASM copied to static/mediapipe/wasm');

const modelPath = `${root}static/models/face_landmarker.task`;
if (!existsSync(modelPath)) {
	const res = await fetch(MODEL_URL);
	if (!res.ok) throw new Error(`Model download failed: ${res.status}`);
	writeFileSync(modelPath, Buffer.from(await res.arrayBuffer()));
	console.log('Face model downloaded to static/models/face_landmarker.task');
}
