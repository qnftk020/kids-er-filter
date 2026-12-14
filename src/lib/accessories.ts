/**
 * Ears and hats that sit on the head, made as smooth molded shapes so they match the
 * mask. They use the mask's own materials (main / inner / trim), so a metal mask gets
 * metal ears and a painted mask gets ears in its colors.
 *
 * Sizes are in face units: 1 = face width, origin between the cheeks, y up,
 * z toward the camera. The forehead top is at about (0, 0.5, 0.45).
 */
import * as THREE from 'three';

export type AccessoryKind = 'none' | 'round' | 'long' | 'pointy' | 'santa';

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
		case 'santa': {
			group = new THREE.Group();
			group.position.set(0, 0.6, -0.05);
			const brim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.1, 32, 96), m.trim);
			brim.rotation.x = Math.PI / 2;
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
