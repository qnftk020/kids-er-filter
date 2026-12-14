/**
 * Ears and hats that sit on the head, made as smooth molded shapes so they match the
 * mask. They use the mask's own materials (main / inner / trim), so a metal mask gets
 * metal ears and a painted mask gets ears in its colors.
 *
 * Sizes are in face units: 1 = face width, origin between the cheeks, y up,
 * z toward the camera. The forehead top is at about (0, 0.5, 0.45).
 *
 * Parts in the main and inner materials are drawn only outside the face mask on screen
 * (FaceMask sets a stencil test on them), so ears, manes and hoods tuck behind the
 * face's edge. The trim material has no such test: the Santa hat's brim sits in front.
 */
import * as THREE from 'three';

export type AccessoryKind = 'none' | 'round' | 'long' | 'pointy' | 'floppy' | 'mane' | 'santa';

export interface AccessoryMaterials {
	main: THREE.Material;
	inner: THREE.Material;
	trim: THREE.Material;
}

export interface Accessory {
	group: THREE.Group;
	update?(time: number): void;
	dispose(): void;
}

const TAU = Math.PI * 2;

/** A flat shape thickened with rounded edges, like a molded plastic part. */
function molded(shape: THREE.Shape, depth: number, bevel: number) {
	return new THREE.ExtrudeGeometry(shape, {
		depth,
		bevelEnabled: true,
		bevelThickness: bevel,
		bevelSize: bevel,
		bevelSegments: 8,
		curveSegments: 40
	}).translate(0, 0, -depth / 2);
}

function oval(rx: number, ry: number) {
	const s = new THREE.Shape();
	s.absellipse(0, 0, rx, ry, 0, TAU, false, 0);
	return s;
}

function pointedEar(w: number, h: number) {
	const s = new THREE.Shape();
	s.moveTo(-w / 2, 0);
	s.quadraticCurveTo(-w * 0.25, h * 0.75, 0, h);
	s.quadraticCurveTo(w * 0.25, h * 0.75, w / 2, 0);
	s.quadraticCurveTo(0, -h * 0.1, -w / 2, 0);
	return s;
}

/** A left/right pair; `build` makes one ear for side s (-1 = screen left, 1 = screen right). */
function pair(build: (s: number) => THREE.Object3D) {
	const group = new THREE.Group();
	const ears = [-1, 1].map((s) => {
		const ear = build(s);
		group.add(ear);
		return { ear, s };
	});
	return { group, ears };
}

export function buildAccessory(kind: AccessoryKind, m: AccessoryMaterials): Accessory | null {
	let group: THREE.Group;
	let update: Accessory['update'];

	switch (kind) {
		case 'round': {
			({ group } = pair((s) => {
				const ear = new THREE.Group();
				ear.position.set(s * 0.4, 0.6, -0.06);
				ear.rotation.z = -s * 0.25;
				const inner = new THREE.Mesh(molded(oval(0.095, 0.09), 0.02, 0.015), m.inner);
				inner.position.z = 0.055;
				ear.add(new THREE.Mesh(molded(oval(0.16, 0.15), 0.05, 0.03), m.main), inner);
				return ear;
			}));
			break;
		}
		case 'long': {
			const p = pair((s) => {
				const ear = new THREE.Group();
				ear.position.set(s * 0.16, 0.56, -0.1);
				const outer = new THREE.Mesh(molded(oval(0.085, 0.3), 0.04, 0.025), m.main);
				outer.position.y = 0.28;
				const inner = new THREE.Mesh(molded(oval(0.045, 0.22), 0.015, 0.012), m.inner);
				inner.position.set(0, 0.28, 0.045);
				ear.add(outer, inner);
				return ear;
			});
			group = p.group;
			update = (time) => {
				for (const { ear, s } of p.ears)
					ear.rotation.z = -s * (0.15 + Math.sin(time * 4 + s) * 0.07);
			};
			break;
		}
		case 'pointy': {
			({ group } = pair((s) => {
				const ear = new THREE.Group();
				ear.position.set(s * 0.32, 0.55, -0.04);
				ear.rotation.z = -s * 0.3;
				const inner = new THREE.Mesh(molded(pointedEar(0.19, 0.21), 0.015, 0.012), m.inner);
				inner.position.set(0, 0.035, 0.05);
				ear.add(new THREE.Mesh(molded(pointedEar(0.34, 0.36), 0.05, 0.025), m.main), inner);
				return ear;
			}));
			break;
		}
		case 'floppy': {
			// Puppy ears: hang from the top of the head down past the temples and swing a little.
			const p = pair((s) => {
				const ear = new THREE.Group();
				ear.position.set(s * 0.44, 0.52, -0.2);
				const flap = new THREE.Mesh(molded(oval(0.14, 0.3), 0.04, 0.03), m.main);
				flap.position.set(s * 0.1, -0.26, 0);
				flap.rotation.y = s * 0.35; // turned a little toward the camera
				ear.add(flap);
				return ear;
			});
			group = p.group;
			update = (time) => {
				for (const { ear, s } of p.ears)
					ear.rotation.z = s * (0.22 + Math.sin(time * 3 + s) * 0.05);
			};
			break;
		}
		case 'mane': {
			// Lion: two rings of pointed tufts fanning out from behind the face, plus small round ears.
			group = new THREE.Group();
			const tufts: THREE.Object3D[] = [];
			for (const [count, r, len, wide, z, mat, turn] of [
				[20, 0.5, 0.36, 0.3, -0.2, m.inner, 0],
				[20, 0.46, 0.28, 0.26, -0.1, m.main, 0.5]
			] as const) {
				for (let i = 0; i < count; i++) {
					const a = ((i + turn) / count) * TAU;
					const tuft = new THREE.Group();
					// Around the face outline: an ellipse longer toward the chin.
					tuft.position.set(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.3 - 0.06, z);
					tuft.rotation.z = a - Math.PI / 2;
					const lobe = new THREE.Mesh(molded(pointedEar(wide, len), 0.05, 0.03), mat);
					lobe.rotation.x = -0.3; // tips lean back
					tuft.add(lobe);
					group.add(tuft);
					tufts.push(tuft);
				}
			}
			for (const s of [-1, 1]) {
				const ear = new THREE.Group();
				ear.position.set(s * 0.36, 0.62, -0.15);
				const inner = new THREE.Mesh(molded(oval(0.06, 0.055), 0.015, 0.012), m.inner);
				inner.position.z = 0.045;
				ear.add(new THREE.Mesh(molded(oval(0.11, 0.1), 0.05, 0.03), m.main), inner);
				group.add(ear);
			}
			update = (time) => {
				tufts.forEach((t, i) => (t.scale.y = 1 + Math.sin(time * 2 + i * 0.7) * 0.04));
			};
			break;
		}
		case 'santa': {
			// Sits on the head: the fur brim rings the top of the forehead, tipped down at the front.
			group = new THREE.Group();
			group.position.set(0, 0.5, -0.1);
			group.rotation.x = 0.18;
			const brim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.1, 32, 96), m.trim);
			brim.rotation.x = Math.PI / 2;
			brim.scale.set(1, 1.15, 1); // the head is deeper than it is wide
			const profile = [
				[0.48, 0],
				[0.45, 0.15],
				[0.37, 0.35],
				[0.25, 0.55],
				[0.13, 0.74],
				[0.03, 0.9]
			].map(([x, y]) => new THREE.Vector2(x, y));
			const cone = new THREE.Mesh(new THREE.LatheGeometry(profile, 96), m.main);
			cone.rotation.set(-0.25, 0, -0.35);
			const pom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 24), m.trim);
			pom.position.y = 0.9;
			cone.add(pom);
			group.add(cone, brim);
			break;
		}
		default:
			return null;
	}

	return {
		group,
		update,
		dispose() {
			group.removeFromParent();
			group.traverse((o) => {
				if (o instanceof THREE.Mesh) o.geometry.dispose();
			});
		}
	};
}

/**
 * Hood over the top and sides of the head, in the mask's color, so no hair or forehead
 * shows between the mask's top edge and the ears. It is a little larger than the
 * invisible skull and is drawn only outside the face mask (see FaceMask's stencil), so
 * it fills in around the mask without ever covering it.
 */
export function buildCap(material: THREE.Material) {
	const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32, 0, TAU, 0, 1.45), material);
	cap.scale.set(0.56, 0.68, 0.62);
	cap.position.set(0, 0.12, -0.15);
	return cap;
}

/** How much higher ears sit when a cap is worn, so they come out of its top. */
export const CAP_LIFT = 0.07;
