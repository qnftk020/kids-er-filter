<script lang="ts">
	import { onDestroy } from 'svelte';
	import { T, useTask, useThrelte } from '@threlte/core';
	import * as THREE from 'three';
	import { maskState } from '$lib/runes/maskState.svelte';
	import { EYE_L, EYE_R, MASKS, eyeGlowTexture, flareTexture, maskTexture } from '$lib/masks';
	import { HEAD_LIFT, buildAccessory, type Accessory, type AccessoryKind } from '$lib/accessories';
	import { eyeLights } from '$lib/eyeLights';
	import type { Track } from '$lib/tracker';
	import {
		EXTENSION_INDICES,
		EXTENSION_OFFSETS,
		FACE_VERTICES,
		MESH_UVS,
		RIM,
		RIM_CANONICAL,
		RINGS,
		TOTAL_VERTICES
	} from '$lib/headExtension';
	import { FACE_MESH_TRIANGULATION } from '../utils/FaceTriangulation';

	let { track, videoElement, preset, slot } = $props<{
		/** One child's face; its points are updated in place every frame. */
		track: Track;
		videoElement: HTMLVideoElement | null;
		/** Mask id from $lib/masks. */
		preset: string;
		/** This child's place on screen, used to pick its pair of eye lights. */
		slot: number;
	}>();

	const { camera, size } = useThrelte();

	let mesh = $state<THREE.Mesh>();
	let geometry = $state<THREE.BufferGeometry>();
	let material = $state<THREE.MeshPhysicalMaterial>();

	// The face mesh, then the extension over the forehead to the crown (headExtension.ts),
	// which is drawn only for masks that cover the head.
	const vertexCount = TOTAL_VERTICES;
	const indices = new Uint16Array([...FACE_MESH_TRIANGULATION, ...EXTENSION_INDICES]);
	const positions = new Float32Array(vertexCount * 3);
	const uvs = MESH_UVS;

	const MATERIAL_SIDE: Record<string, THREE.Side> = {
		front: THREE.FrontSide,
		back: THREE.BackSide,
		double: THREE.DoubleSide
	};

	const mask = $derived(MASKS.find((m) => m.id === preset) ?? MASKS[0]);
	const accessoryKind = $derived(
		(maskState.accessory === 'auto' ? mask.accessory : maskState.accessory) as AccessoryKind
	);

	// ---------- head: follows the face's position, turn and size ----------
	// Face units: 1 = face width, origin between the cheeks, y up, z toward the camera.

	const head = new THREE.Group();

	// Invisible head shape: writes depth only, so ears and hats go behind the head.
	const skull = new THREE.Mesh(
		new THREE.SphereGeometry(1, 32, 24),
		new THREE.MeshBasicMaterial({ colorWrite: false })
	);
	skull.scale.set(0.46, 0.6, 0.55);
	skull.position.set(0, 0.12, -0.15);
	skull.renderOrder = -1;
	head.add(skull);

	const accessoryMaterials = {
		main: new THREE.MeshPhysicalMaterial(),
		inner: new THREE.MeshPhysicalMaterial(),
		trim: new THREE.MeshPhysicalMaterial()
	};
	let accessory: Accessory | null = null;
	// Ears and hats hang from this, so they can sit higher on a mask that covers the head.
	const mount = new THREE.Group();
	head.add(mount);

	const coversHead = $derived(!!mask.coversHead && !!maskTexture(preset));

	$effect(() => {
		mount.position.y = coversHead ? HEAD_LIFT : 0;
		geometry?.setDrawRange(0, coversHead ? indices.length : FACE_MESH_TRIANGULATION.length);
	});

	// Stencil: the face mask marks its pixels with this child's number, and the lion's
	// mane is drawn only where that mark is absent, so it fans out from behind the face.
	$effect(() => {
		const mane = accessoryKind === 'mane';
		for (const role of ['main', 'inner'] as const) {
			const m = accessoryMaterials[role];
			m.stencilWrite = mane; // enables the stencil test; the default ops keep the buffer as is
			m.stencilFunc = mane ? THREE.NotEqualStencilFunc : THREE.AlwaysStencilFunc;
		}
	});

	$effect(() => {
		accessory?.dispose();
		accessory = buildAccessory(accessoryKind, accessoryMaterials);
		if (accessory) mount.add(accessory.group);
	});

	// ---------- glowing eyes ----------

	const flares = [0, 1].map(
		() =>
			new THREE.Sprite(
				new THREE.SpriteMaterial({
					map: flareTexture(),
					blending: THREE.AdditiveBlending,
					depthWrite: false,
					transparent: true,
					toneMapped: false
				})
			)
	);

	const eyeColor = $derived(maskState.eyeColorAuto ? mask.eyes.color : maskState.eyeColor);

	$effect(() => {
		for (const f of flares) f.material.color.set(eyeColor);
		eyeLights[slot * 2]?.color.set(eyeColor);
		eyeLights[slot * 2 + 1]?.color.set(eyeColor);
	});

	function lightsOff() {
		for (const k of [0, 1]) {
			const light = eyeLights[slot * 2 + k];
			if (light) light.intensity = 0;
		}
	}

	onDestroy(() => {
		lightsOff();
		accessory?.dispose();
		skull.geometry.dispose();
		skull.material.dispose();
		for (const m of Object.values(accessoryMaterials)) m.dispose();
		for (const f of flares) f.material.dispose();
	});

	$effect(() => {
		if (!mesh || !material) return;
		const stencilRef = slot + 1; // slot changes when another child leaves
		mesh.renderOrder = -2; // before the skull and everything that tests its stencil mark
		material.stencilWrite = true;
		material.stencilRef = stencilRef;
		material.stencilFunc = THREE.AlwaysStencilFunc;
		material.stencilZPass = THREE.ReplaceStencilOp;
		for (const role of ['main', 'inner'] as const) accessoryMaterials[role].stencilRef = stencilRef;
	});

	$effect(() => {
		if (material) {
			// Painted masks keep a molded-plastic finish; the original metal mask uses the panel's sliders.
			const map = maskTexture(preset);
			const painted = map !== null;

			material.map = map;
			// Painted masks skip the scene's filmic tone mapping, which would turn white into grey.
			material.toneMapped = !painted;
			material.color.set(painted ? '#ffffff' : maskState.color);
			material.opacity = maskState.opacity;
			material.metalness = painted ? 0 : maskState.metalness;
			material.roughness = painted ? 0.5 : maskState.roughness;
			material.clearcoat = painted ? 0.6 : maskState.clearcoat;
			material.clearcoatRoughness = painted ? 0.25 : maskState.clearcoatRoughness;
			material.ior = maskState.ior;
			material.transmission = painted ? 0 : maskState.transmission;
			material.thickness = painted ? 0 : maskState.thickness;
			material.iridescence = painted ? 0 : maskState.iridescence;
			material.iridescenceIOR = maskState.iridescenceIOR;
			material.iridescenceThicknessRange = [
				maskState.iridescenceThicknessMin,
				maskState.iridescenceThicknessMax
			];
			material.wireframe = maskState.wireframe;
			material.flatShading = painted ? false : maskState.flatShading;
			material.side = MATERIAL_SIDE[maskState.side] ?? THREE.DoubleSide;
			material.alphaTest = painted ? 0.5 : 0; // mouth hole
			material.alphaToCoverage = painted; // smooth edge on the mouth hole
			material.transparent = maskState.opacity < 1 || (!painted && maskState.transmission > 0);
			// Glowing eyes in this mask's shape and color; the brightness pulses in useTask.
			material.emissiveMap = eyeGlowTexture(mask.eyes.shape);
			material.emissive.set(eyeColor);
			material.needsUpdate = true;

			// Ears and hats: the metal mask's own finish, or the painted mask's colors.
			for (const [role, m] of Object.entries(accessoryMaterials)) {
				m.color.set(
					painted
						? (mask.palette![role as keyof typeof mask.palette] ?? '#ffffff')
						: maskState.color
				);
				m.toneMapped = material.toneMapped;
				m.metalness = material.metalness;
				m.roughness = material.roughness;
				m.clearcoat = material.clearcoat;
				m.clearcoatRoughness = material.clearcoatRoughness;
				m.iridescence = material.iridescence;
				m.iridescenceIOR = material.iridescenceIOR;
				m.iridescenceThicknessRange = material.iridescenceThicknessRange;
				m.flatShading = material.flatShading;
				m.wireframe = material.wireframe;
				m.opacity = material.opacity;
				m.transparent = maskState.opacity < 1;
				m.needsUpdate = true;
			}
		}
	});

	const v = new THREE.Vector3();
	const left = new THREE.Vector3();
	const right = new THREE.Vector3();
	const up = new THREE.Vector3();
	const axisX = new THREE.Vector3();
	const axisY = new THREE.Vector3();
	const axisZ = new THREE.Vector3();
	const basis = new THREE.Matrix4();
	const eye = new THREE.Vector3();
	const drift = new THREE.Vector3();

	function averageOf(pos: THREE.BufferAttribute, ids: number[], out: THREE.Vector3) {
		out.set(0, 0, 0);
		for (const i of ids) out.add(v.fromBufferAttribute(pos, i));
		return out.divideScalar(ids.length);
	}

	useTask(() => {
		if (!track.visible || !videoElement || !geometry || !mesh || !material) {
			if (mesh) mesh.visible = false;
			head.visible = false;
			for (const f of flares) f.visible = false;
			lightsOff();
			return;
		}

		mesh.visible = true;
		head.visible = true;

		const cam = $camera as THREE.PerspectiveCamera;
		const distance = cam.position.z;
		const vFov = (cam.fov * Math.PI) / 180;

		const height = 2 * Math.tan(vFov / 2) * distance;
		const aspect = $size.width / $size.height;
		const width = height * aspect;

		let scaleX = width;
		let scaleY = height;

		if (videoElement.videoWidth && videoElement.videoHeight) {
			const videoAspect = videoElement.videoWidth / videoElement.videoHeight;
			const screenAspect = aspect;

			if (screenAspect > videoAspect) {
				scaleY = width / videoAspect;
			} else {
				scaleX = height * videoAspect;
			}
		}

		const points = track.points;
		const posAttribute = geometry.attributes.position;

		const maskScale = maskState.scale;
		const depthScale = maskState.depthScale;

		for (let i = 0; i < FACE_VERTICES; i++) {
			const lx = points[i * 3];
			const ly = points[i * 3 + 1];
			const lz = points[i * 3 + 2];

			const z = -lz * scaleX * maskScale * depthScale + maskState.offsetZ;
			// MediaPipe x/y are already projected screen coordinates. Moving each point
			// along its camera ray prevents its z value from shifting it on screen again.
			const depthRatio = (distance - z) / distance;
			const x = ((0.5 - lx) * scaleX * maskScale + maskState.offsetX) * depthRatio;
			const y = (-(ly - 0.5) * scaleY * maskScale + maskState.offsetY) * depthRatio;

			posAttribute.setXYZ(i, x, y, z);
		}

		// Head pose from the mask's own points. The scene is mirrored, so the child's
		// right cheek (234) is on the screen's right.
		const pos = posAttribute as THREE.BufferAttribute;
		left.fromBufferAttribute(pos, 454);
		right.fromBufferAttribute(pos, 234);
		up.fromBufferAttribute(pos, 10).sub(v.fromBufferAttribute(pos, 152));
		const faceSize = left.distanceTo(right);
		axisX.subVectors(right, left).normalize();
		axisZ.crossVectors(axisX, up).normalize();
		axisY.crossVectors(axisZ, axisX);
		head.position.addVectors(left, right).multiplyScalar(0.5);
		head.quaternion.setFromRotationMatrix(basis.makeBasis(axisX, axisY, axisZ));
		head.scale.setScalar(faceSize);

		// Over the forehead to the crown: fixed steps from each tracked rim point, turned
		// with the head. The tracked rim differs a little from the canonical one; that
		// difference fades out ring by ring, so the strips start exactly on the real face
		// edge and all meet in one crown point. Masks that don't cover the head fold it
		// onto the rim, where its zero-area triangles leave the face's normals untouched.
		for (let j = 0; j < RIM.length; j++) {
			const rim = RIM_CANONICAL[j];
			// How far the tracked rim point sits from where the canonical face puts it.
			// Offsets have x toward 454, the screen's left: the opposite of axisX.
			drift
				.fromBufferAttribute(pos, RIM[j])
				.sub(head.position)
				.addScaledVector(axisX, rim[0] * faceSize)
				.addScaledVector(axisY, -rim[1] * faceSize)
				.addScaledVector(axisZ, -rim[2] * faceSize);
			for (let k = 1; k <= RINGS; k++) {
				const e = (k - 1) * RIM.length + j;
				v.fromBufferAttribute(pos, RIM[j]);
				if (coversHead) {
					v.addScaledVector(axisX, -EXTENSION_OFFSETS[e * 3] * faceSize)
						.addScaledVector(axisY, EXTENSION_OFFSETS[e * 3 + 1] * faceSize)
						.addScaledVector(axisZ, EXTENSION_OFFSETS[e * 3 + 2] * faceSize)
						.addScaledVector(drift, -k / RINGS);
				}
				pos.setXYZ(FACE_VERTICES + e, v.x, v.y, v.z);
			}
		}

		posAttribute.needsUpdate = true;
		geometry.computeVertexNormals();
		if (coversHead) {
			// Every strip meets at the crown in its own copy of the same point; give them one
			// normal, the head's up, so the top shades as one smooth surface without a crease.
			const normals = geometry.attributes.normal as THREE.BufferAttribute;
			for (let j = 0; j < RIM.length; j++) {
				normals.setXYZ(FACE_VERTICES + (RINGS - 1) * RIM.length + j, axisY.x, axisY.y, axisY.z);
			}
		}
		geometry.computeBoundingSphere();

		const time = performance.now() / 1000;
		accessory?.update?.(time);

		// Eyes: a slow shimmer on the slits, a flare in front, and light on the mask around them.
		const glow = maskState.eyeGlow * (0.85 + 0.15 * Math.sin(time * 2.4 + track.id));
		material.emissiveIntensity = glow;
		[EYE_L, EYE_R].forEach((ids, k) => {
			averageOf(pos, ids, eye);
			const flare = flares[k];
			flare.visible = glow > 0;
			flare.position.copy(eye).addScaledVector(axisZ, faceSize * 0.08);
			const s = faceSize * Math.min(0.8, 0.2 + glow * 0.12);
			flare.scale.set(s, s, 1);
			flare.material.opacity = Math.min(0.6, glow / 3);
			const light = eyeLights[slot * 2 + k];
			if (light) {
				light.position.copy(eye).addScaledVector(axisZ, faceSize * 0.2);
				light.intensity = glow * 0.015 * faceSize * faceSize;
			}
		});
	});
</script>

<T.Group>
	<T.Mesh bind:ref={mesh}>
		<T.BufferGeometry bind:ref={geometry}>
			<T.BufferAttribute
				args={[positions, 3]}
				attach="attributes.position"
				count={vertexCount}
				itemSize={3}
				usage={THREE.DynamicDrawUsage}
			/>
			<T.BufferAttribute args={[uvs, 2]} attach="attributes.uv" count={vertexCount} itemSize={2} />
			<T.BufferAttribute args={[indices, 1]} attach="index" count={indices.length} itemSize={1} />
		</T.BufferGeometry>

		<T.MeshPhysicalMaterial bind:ref={material} transparent={true} side={THREE.DoubleSide} />
	</T.Mesh>
	<T is={head} />
	<T is={flares[0]} />
	<T is={flares[1]} />
</T.Group>
