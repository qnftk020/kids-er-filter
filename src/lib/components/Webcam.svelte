<script lang="ts">
	import { onMount } from 'svelte';

	let {
		videoElement = $bindable(),
		onCameraReady,
		onError
	} = $props<{
		videoElement: HTMLVideoElement | undefined;
		onCameraReady: () => void;
		onError: (msg: string) => void;
	}>();

	let stream: MediaStream | null = null;
	let ready = false;
	let wakeLock: WakeLockSentinel | null = null;

	async function startCamera() {
		stream?.getTracks().forEach((t) => t.stop());
		stream = await navigator.mediaDevices.getUserMedia({
			audio: false,
			video: {
				facingMode: 'user',
				width: { ideal: 1280 },
				height: { ideal: 720 }
			}
		});
		// iPad Safari ends the camera when the tab or app goes to the background.
		for (const track of stream.getVideoTracks()) {
			track.onended = () => {
				if (!document.hidden) restartCamera();
			};
		}
		if (!videoElement) return;
		videoElement.srcObject = stream;
		// iOS does not always honour autoplay on a camera stream; ask explicitly.
		await videoElement.play().catch(() => {});
	}

	function restartCamera() {
		startCamera().catch((err) => {
			console.error(err);
			onError('Camera permission denied or camera unavailable.');
		});
	}

	/** Keep a tablet's screen from dimming while children use it (Safari 16.4+, Chrome). */
	async function keepAwake() {
		if (!('wakeLock' in navigator) || document.hidden) return;
		try {
			wakeLock = await navigator.wakeLock.request('screen');
		} catch {
			// Not allowed here (battery saver, no user gesture yet): the screen may sleep.
		}
	}

	function handleVisibility() {
		if (document.hidden) return;
		const live = stream?.getVideoTracks().some((t) => t.readyState === 'live');
		if (!live) restartCamera();
		else videoElement?.play().catch(() => {});
		keepAwake(); // the lock is released whenever the page is hidden
	}

	onMount(() => {
		if (videoElement) {
			videoElement.onloadeddata = () => {
				if (ready) return; // later restarts reuse the running face tracker
				ready = true;
				onCameraReady();
			};
		}
		restartCamera();
		keepAwake();
		// Some browsers grant the wake lock only after a tap.
		window.addEventListener('pointerdown', keepAwake, { once: true });
		document.addEventListener('visibilitychange', handleVisibility);

		return () => {
			document.removeEventListener('visibilitychange', handleVisibility);
			window.removeEventListener('pointerdown', keepAwake);
			wakeLock?.release().catch(() => {});
			stream?.getTracks().forEach((t) => t.stop());
		};
	});
</script>

<video
	bind:this={videoElement}
	autoplay
	playsinline
	muted
	class="mirror-x pointer-events-none absolute inset-0 h-full w-full object-cover"
></video>

<style>
	.mirror-x {
		transform: scaleX(-1);
	}
</style>
