/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
/// <reference types="@sveltejs/kit" />
/**
 * Offline cache for a tablet in the ER: after the first visit the app, the face model and
 * the MediaPipe runtime load from the device, so reloads are quick and a Wi-Fi drop does
 * not stop the masks. Each deploy gets fresh caches; the old ones are deleted.
 */
import { base, build, files, prerendered, version } from '$service-worker';

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE = `kids-er-${version}`;

// App code, the page itself and the face model, fetched up front.
// The MediaPipe runtime (three ~10 MB variants, only one used per browser) is cached
// the first time the browser asks for it.
const PRECACHE = [
	...build,
	...files.filter(
		(f) => !f.includes('/.') && (f.includes('/models/') || !f.includes('/mediapipe/'))
	)
];
const LAZY = [`${base}/mediapipe/`, `${base}/models/`];
// The page itself is never served from the cache while online, or a new deploy would
// only show up after a second reload.
const PAGES = prerendered;

sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll([...PRECACHE, ...PAGES]))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
			.then(() => sw.clients.claim())
	);
});

sw.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);
	if (url.origin !== sw.location.origin) return;

	const path = url.pathname;
	if (request.mode === 'navigate' || PAGES.includes(path)) {
		// The page: the network first so a new deploy shows up, the cached copy offline.
		event.respondWith(
			fetch(request)
				.then((res) => {
					if (res.status === 200) {
						const copy = res.clone();
						caches.open(CACHE).then((cache) => cache.put(request, copy));
					}
					return res;
				})
				.catch(async () => {
					const cache = await caches.open(CACHE);
					return (
						(await cache.match(request)) ?? (await cache.match(`${base}/`)) ?? Response.error()
					);
				})
		);
	} else if (PRECACHE.includes(path) || LAZY.some((p) => path.startsWith(p))) {
		// Fixed files: the cache first, the network once.
		event.respondWith(
			caches.open(CACHE).then(async (cache) => {
				const hit = await cache.match(request);
				if (hit) return hit;
				const res = await fetch(request);
				if (res.status === 200) cache.put(request, res.clone());
				return res;
			})
		);
	}
});
