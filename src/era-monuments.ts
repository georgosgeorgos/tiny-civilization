import * as THREE from "three";
import type { EvolutionEra } from "./simulation/evolution.ts";
export { ERA_MONUMENT_TITLES, EVOLUTION_ERAS } from "./era-progress.ts";

/** Build a distinct low-poly 3D landmark sculpture representing the civilization's current era. */
export function makeEraMonument(era: EvolutionEra): THREE.Group {
  const root = new THREE.Group();
  root.userData.era = era;
  root.userData.monument = true;

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc8bfae, roughness: 0.85, flatShading: true });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x5c646d, roughness: 0.82, flatShading: true });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5334, roughness: 0.88, flatShading: true });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6bf65, roughness: 0.35, metalness: 0.65, flatShading: true });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x58c9a8, roughness: 0.35, metalness: 0.25, flatShading: true });

  // Shared subtle stone plinth so the monument sits cleanly on any hex terrain.
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.14, 6), darkStoneMat);
  plinth.position.y = 0.07;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  root.add(plinth);

  if (era === "Camp") {
    // Ring of river stones around a glowing ember hearth + carved wooden totem.
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), stoneMat);
      rock.position.set(Math.cos(a) * 0.28, 0.17, Math.sin(a) * 0.28);
      rock.scale.set(1.1, 0.7, 0.95);
      root.add(rock);
    }
    const emberMat = new THREE.MeshStandardMaterial({ color: 0xff8c42, emissive: 0xff5a1f, emissiveIntensity: 1.4, roughness: 0.5 });
    const ember = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), emberMat);
    ember.position.y = 0.24;
    ember.userData.pulseBeacon = true;
    root.add(ember);

    const totem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.72, 6), woodMat);
    totem.position.set(-0.22, 0.48, -0.14);
    totem.castShadow = true;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.06), woodMat);
    cross.position.set(-0.22, 0.72, -0.14);
    root.add(totem, cross);
    return root;
  }

  if (era === "Agrarian") {
    // Solstice standing stones + central sandstone obelisk with golden harvest finial.
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.12), stoneMat);
      pillar.position.set(Math.cos(a) * 0.34, 0.4, Math.sin(a) * 0.34);
      pillar.castShadow = true;
      root.add(pillar);
    }
    const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 0.96, 4), stoneMat);
    obelisk.position.y = 0.62;
    obelisk.castShadow = true;
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), goldMat);
    finial.position.y = 1.18;
    finial.userData.spinSlow = true;
    root.add(obelisk, finial);
    return root;
  }

  if (era === "Maritime") {
    // Tiered stone harbor lighthouse with glowing rotating lantern beacon.
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.58, 8), stoneMat);
    base.position.y = 0.42;
    base.castShadow = true;
    const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.23, 0.52, 8), accentMat);
    mid.position.y = 0.96;
    mid.castShadow = true;
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.08, 8), darkStoneMat);
    gallery.position.y = 1.24;
    const lanternMat = new THREE.MeshStandardMaterial({ color: 0xfff0b5, emissive: 0xffcc55, emissiveIntensity: 1.9, roughness: 0.2 });
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 8), lanternMat);
    lantern.position.y = 1.38;
    lantern.userData.pulseBeacon = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.24, 8), darkStoneMat);
    cap.position.y = 1.6;
    root.add(base, mid, gallery, lantern, cap);
    return root;
  }

  if (era === "Civic") {
    // Colonnaded marble rotunda with turquoise dome and golden spire.
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.14, 10), stoneMat);
    floor.position.y = 0.21;
    root.add(floor);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.62, 6), stoneMat);
      col.position.set(Math.cos(a) * 0.32, 0.58, Math.sin(a) * 0.32);
      col.castShadow = true;
      root.add(col);
    }
    const cornice = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.09, 10), stoneMat);
    cornice.position.y = 0.93;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), accentMat);
    dome.position.y = 0.96;
    dome.castShadow = true;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 6), goldMat);
    finial.position.y = 1.42;
    const hearthMat = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffaa44, emissiveIntensity: 1.5, roughness: 0.3 });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), hearthMat);
    core.position.y = 0.45;
    core.userData.pulseBeacon = true;
    root.add(cornice, dome, finial, core);
    return root;
  }

  if (era === "Industrial") {
    // Iron foundry arch & clocktower with rotating brass flywheel ring.
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x454e58, roughness: 0.5, metalness: 0.72, flatShading: true });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.18, 0.34), ironMat);
    tower.position.y = 0.73;
    tower.castShadow = true;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.46, 4), darkStoneMat);
    crown.position.y = 1.54;
    crown.rotation.y = Math.PI / 4;
    const furnaceMat = new THREE.MeshStandardMaterial({ color: 0xffa048, emissive: 0xff6a1a, emissiveIntensity: 1.8, roughness: 0.3 });
    const furnace = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.38), furnaceMat);
    furnace.position.y = 0.42;
    furnace.userData.pulseBeacon = true;
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 6, 12), goldMat);
    wheel.position.set(0, 1.08, 0.19);
    wheel.userData.spinFast = true;
    root.add(tower, crown, furnace, wheel);
    return root;
  }

  if (era === "Adaptive") {
    // Terraced emerald-and-glass biosphere spire with orbiting solar petals.
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x9ef0d8, emissive: 0x2a8f74, emissiveIntensity: 0.7, roughness: 0.18, metalness: 0.35, flatShading: true });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x47a86b, roughness: 0.75, flatShading: true });
    for (let tier = 0; tier < 3; tier += 1) {
      const r = 0.42 - tier * 0.1;
      const terrace = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, 0.18, 6), stoneMat);
      terrace.position.y = 0.24 + tier * 0.34;
      terrace.castShadow = true;
      const foliage = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.84, 0.12, 6), leafMat);
      foliage.position.y = 0.36 + tier * 0.34;
      root.add(terrace, foliage);
    }
    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glassMat);
    spire.scale.set(0.75, 2.2, 0.75);
    spire.position.y = 1.48;
    spire.userData.pulseBeacon = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 6, 18), accentMat);
    ring.rotation.x = Math.PI / 2.6;
    ring.position.y = 1.38;
    ring.userData.spinSlow = true;
    root.add(spire, ring);
    return root;
  }

  // Orbital: crystalline mast projecting a rotating twin-halo starlight ring.
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0xc2ecff, emissive: 0x54b8ff, emissiveIntensity: 1.3, roughness: 0.15, metalness: 0.5, flatShading: true });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.24, 1.56, 6), crystalMat);
  mast.position.y = 0.92;
  mast.castShadow = true;
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 1), crystalMat.clone());
  orb.position.y = 1.88;
  orb.userData.pulseBeacon = true;
  const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.028, 8, 24), goldMat);
  outerHalo.position.y = 1.88;
  outerHalo.rotation.x = Math.PI / 2.4;
  outerHalo.userData.spinSlow = true;
  const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.02, 8, 20), accentMat);
  innerHalo.position.y = 1.88;
  innerHalo.rotation.y = Math.PI / 3;
  innerHalo.userData.spinFast = true;
  root.add(mast, orb, outerHalo, innerHalo);
  return root;
}

export function updateEraMonument(
  monument: THREE.Group,
  time: number,
  aura?: { hex: number; intensity: number },
): void {
  monument.traverse((child) => {
    if (child.userData.spinSlow) child.rotation.y = time * 0.45;
    if (child.userData.spinFast) child.rotation.z = time * 1.1;
    if (child.userData.pulseBeacon && child instanceof THREE.Mesh) {
      const mat = child.material as THREE.MeshStandardMaterial;
      if (mat.emissiveIntensity !== undefined) {
        const baseIntensity = aura ? aura.intensity : 1.15;
        mat.emissiveIntensity = baseIntensity + Math.sin(time * 2.8) * 0.28;
      }
      if (aura && mat.emissive && !child.userData.keepEmissiveColor) {
        mat.emissive.setHex(aura.hex);
      }
    }
  });
}

export function disposeEraMonument(monument: THREE.Group): void {
  monument.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const mat = child.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
    }
  });
}

/**
 * Build a permanent 3D relic placed around the Era Monument's perimeter
 * when a historical dilemma decree is enacted, making past choices visible in-world.
 */
export function makeDilemmaRelic(key: string, slotIndex: number): THREE.Group {
  const relic = new THREE.Group();
  relic.userData.dilemmaRelic = key;
  const angle = (slotIndex / 6) * Math.PI * 2 + 0.4;
  const radius = 0.68;
  relic.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);

  if (key === "grove-stewardship" || key === "closed-loop-oath") {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f4b2f, roughness: 0.9, flatShading: true });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3fa364, roughness: 0.78, flatShading: true });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.28, 5), woodMat);
    trunk.position.y = 0.14;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 6), leafMat);
    crown.position.y = 0.38;
    relic.add(trunk, crown);
  } else if (key === "sky-reckoning" || key === "open-telemetry") {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xbcb3a2, roughness: 0.85, flatShading: true });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6bf65, roughness: 0.35, metalness: 0.6, flatShading: true });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.32, 6), stoneMat);
    post.position.y = 0.16;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 12), goldMat);
    ring.position.y = 0.36;
    ring.userData.spinSlow = true;
    relic.add(post, ring);
  } else if (key === "common-granary" || key === "oral-annals") {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xbcb3a2, roughness: 0.85, flatShading: true });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6bf65, roughness: 0.35, metalness: 0.6, flatShading: true });
    const stele = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.1), stoneMat);
    stele.position.y = 0.18;
    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), goldMat);
    cap.position.y = 0.41;
    relic.add(stele, cap);
  } else {
    // Brazier / bonfire / harbor beacon relic
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xbcb3a2, roughness: 0.85, flatShading: true });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xff9438, emissiveIntensity: 1.3, roughness: 0.3 });
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.16, 6), stoneMat);
    bowl.position.y = 0.08;
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), glowMat);
    flame.position.y = 0.21;
    flame.userData.pulseBeacon = true;
    flame.userData.keepEmissiveColor = true;
    relic.add(bowl, flame);
  }
  return relic;
}

/** Subtle floating heraldic diamond crest worn above living Notable Citizens on the 3D island. */
export function makeDynastyBeacon(generation = 1): THREE.Mesh {
  const color = generation > 1 ? 0x7ce0c2 : 0xf2cf74;
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.45,
    flatShading: true,
  });
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), mat);
  crest.scale.set(0.85, 1.35, 0.85);
  crest.position.y = 0.66;
  crest.userData.notableBeacon = true;
  return crest;
}
