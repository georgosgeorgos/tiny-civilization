import * as THREE from "three";

/**
 * Build a low-poly merchant vessel oriented along +Z (bow forward) with a
 * glowing bow lantern for night sailing and a pulsing white-water V-wake.
 */
export function makeTradeBoat(onNightLight?: (mesh: THREE.Mesh) => void): THREE.Group {
  const boat = new THREE.Group();
  const hullMaterial = new THREE.MeshStandardMaterial({ color: 0x6f4631, roughness: 0.82, flatShading: true });
  const trimMaterial = new THREE.MeshStandardMaterial({ color: 0x9b6b43, roughness: 0.78, flatShading: true });
  const sailMaterial = new THREE.MeshStandardMaterial({ color: 0xf6e6c2, roughness: 0.76, flatShading: true, side: THREE.DoubleSide });
  const cargoMaterial = new THREE.MeshStandardMaterial({ color: 0xbe8646, roughness: 0.9, flatShading: true });
  const lanternMaterial = new THREE.MeshStandardMaterial({ color: 0xffebb0, emissive: 0xffa838, emissiveIntensity: 0.35, roughness: 0.3 });
  const wakeMaterial = new THREE.MeshBasicMaterial({ color: 0xdaf4f7, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.66), hullMaterial);
  hull.position.y = 0.05;
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 4), hullMaterial);
  prow.rotation.x = Math.PI / 2;
  prow.rotation.z = Math.PI / 4;
  prow.position.set(0, 0.07, 0.43);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.2), trimMaterial);
  cabin.position.set(0, 0.15, -0.2);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.56, 6), hullMaterial);
  mast.position.set(0, 0.34, 0.05);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.32), sailMaterial);
  sail.position.set(0, 0.4, 0.08);
  const pennant = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 3), new THREE.MeshStandardMaterial({ color: 0x58c9a8, roughness: 0.7 }));
  pennant.rotation.x = -Math.PI / 2;
  pennant.position.set(0, 0.63, -0.02);
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.14), cargoMaterial);
  cargo.position.set(0, 0.16, 0.22);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), lanternMaterial);
  lantern.position.set(0, 0.21, 0.48);
  onNightLight?.(lantern);

  const wakeGroup = new THREE.Group();
  const wakeGeo = new THREE.PlaneGeometry(0.1, 0.95);
  const wakeLeft = new THREE.Mesh(wakeGeo, wakeMaterial);
  wakeLeft.rotation.x = -Math.PI / 2;
  wakeLeft.rotation.z = -0.26;
  wakeLeft.position.set(-0.18, 0.015, -0.78);
  const wakeRight = new THREE.Mesh(wakeGeo, wakeMaterial);
  wakeRight.rotation.x = -Math.PI / 2;
  wakeRight.rotation.z = 0.26;
  wakeRight.position.set(0.18, 0.015, -0.78);
  wakeGroup.add(wakeLeft, wakeRight);

  boat.add(hull, prow, cabin, mast, sail, pennant, cargo, lantern, wakeGroup);
  boat.userData.cargo = cargo;
  boat.userData.wake = wakeGroup;
  boat.userData.lantern = lantern;
  boat.castShadow = true;
  return boat;
}

export function animateTradeBoat(
  boat: THREE.Group,
  from: THREE.Vector3,
  to: THREE.Vector3,
  progress: number,
  direction: 1 | -1,
  time: number,
  storm: boolean,
): void {
  const position = from.clone().lerp(to, progress);
  position.y = Math.max(0.12, position.y - 0.26) + Math.sin(time * 3.2 + progress * 8) * 0.025;
  boat.position.copy(position);
  boat.rotation.y = Math.atan2(to.x - from.x, to.z - from.z) + (direction < 0 ? Math.PI : 0);
  boat.rotation.z = Math.sin(time * 2.4 + progress * 10) * (storm ? 0.16 : 0.055);
  boat.rotation.x = Math.cos(time * 1.9 + progress * 8) * 0.035;
  const wake = boat.userData.wake as THREE.Group | undefined;
  if (wake) {
    const stretch = 0.85 + Math.sin(time * 4 + progress * 14) * 0.18;
    wake.scale.set(1, 1, stretch);
  }
  const cargo = boat.userData.cargo as THREE.Mesh | undefined;
  if (cargo) cargo.rotation.y = time * 1.8;
}
