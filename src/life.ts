import * as THREE from "three";
import type { Season } from "./time";

export type Weather = "clear" | "overcast" | "rain" | "storm";

export class LivingWorld {
  readonly group = new THREE.Group();
  private readonly birds: THREE.Group[] = [];
  private readonly boats: THREE.Group[] = [];
  private readonly fish: THREE.Mesh[] = [];
  private readonly rain: THREE.Points;
  private readonly rainVel: Float32Array;
  private readonly fireflies: THREE.Points;
  private readonly fireflySeeds: Float32Array;
  weather: Weather = "clear";

  constructor() {
    const birdGeo = new THREE.ConeGeometry(0.055, 0.14, 3);
    const wingGeo = new THREE.BoxGeometry(0.18, 0.015, 0.06);
    const birdMat = new THREE.MeshStandardMaterial({ color: 0x2b2d34, flatShading: true });
    for (let i = 0; i < 16; i += 1) {
      const bird = new THREE.Group();
      const body = new THREE.Mesh(birdGeo, birdMat);
      body.rotation.x = Math.PI / 2;
      const leftWing = new THREE.Mesh(wingGeo, birdMat);
      leftWing.position.set(-0.08, 0.01, 0);
      const rightWing = new THREE.Mesh(wingGeo, birdMat);
      rightWing.position.set(0.08, 0.01, 0);
      bird.add(body, leftWing, rightWing);
      bird.userData = {
        angle: (i / 16) * Math.PI * 2,
        radius: 8 + (i % 5) * 1.9,
        height: 4.4 + (i % 4) * 0.65,
        speed: 0.32 + (i % 3) * 0.11,
        flapPhase: i * 0.9,
        leftWing,
        rightWing,
      };
      this.group.add(bird);
      this.birds.push(bird);
    }

    const hullMat = new THREE.MeshStandardMaterial({ color: 0x6b4428, roughness: 0.8, flatShading: true });
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xf6f1e4, roughness: 0.7, flatShading: true });
    for (let i = 0; i < 6; i += 1) {
      const boat = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.22), hullMat);
      const sail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 3), sailMat);
      sail.position.y = 0.28;
      boat.add(hull, sail);
      boat.userData = {
        angle: (i / 6) * Math.PI * 2,
        radius: 18 + (i % 3) * 8,
        speed: 0.08 + (i % 2) * 0.04,
      };
      this.group.add(boat);
      this.boats.push(boat);
    }

    const fishMat = new THREE.MeshStandardMaterial({
      color: 0x3aa0c8,
      emissive: 0x123040,
      roughness: 0.4,
      flatShading: true,
    });
    for (let i = 0; i < 10; i += 1) {
      const fish = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 4), fishMat);
      fish.userData = { phase: i * 1.7, radius: 9 + (i % 4) * 2, speed: 0.9 + (i % 3) * 0.2 };
      this.group.add(fish);
      this.fish.push(fish);
    }

    const count = 950;
    const positions = new Float32Array(count * 3);
    this.rainVel = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 18;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
      this.rainVel[i] = 12 + Math.random() * 10;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.rain = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({
        color: 0xb7d4e8,
        size: 0.085,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.group.add(this.rain);

    // Warm twilight fireflies / seasonal motes that drift lazily above the island at dusk & night.
    const moteCount = 90;
    const motePos = new Float32Array(moteCount * 3);
    this.fireflySeeds = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 2 + Math.random() * 18;
      const x = Math.cos(angle) * radius;
      const y = 0.8 + Math.random() * 3.8;
      const z = Math.sin(angle) * radius;
      motePos[i * 3] = x;
      motePos[i * 3 + 1] = y;
      motePos[i * 3 + 2] = z;
      this.fireflySeeds[i * 3] = x;
      this.fireflySeeds[i * 3 + 1] = y;
      this.fireflySeeds[i * 3 + 2] = Math.random() * Math.PI * 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
    this.fireflies = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0xffe49c,
        size: 0.16,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.group.add(this.fireflies);
  }

  update(dt: number, time: number, origin: THREE.Vector3, weather: Weather, season: Season = "Spring", dayLevel = 0.8): void {
    this.weather = weather;
    this.group.position.set(origin.x, 0, origin.z);

    for (const bird of this.birds) {
      bird.userData.angle += dt * bird.userData.speed;
      const a = bird.userData.angle as number;
      const r = bird.userData.radius as number;
      bird.position.set(Math.cos(a) * r, (bird.userData.height as number) + Math.sin(time + a) * 0.25, Math.sin(a) * r);
      bird.rotation.y = -a + Math.PI / 2;
      const flap = Math.sin(time * 9.5 + (bird.userData.flapPhase as number)) * 0.42;
      const leftWing = bird.userData.leftWing as THREE.Mesh | undefined;
      const rightWing = bird.userData.rightWing as THREE.Mesh | undefined;
      if (leftWing) leftWing.rotation.z = flap;
      if (rightWing) rightWing.rotation.z = -flap;
    }

    for (const boat of this.boats) {
      boat.userData.angle += dt * boat.userData.speed * (weather === "storm" ? 1.6 : 1);
      const a = boat.userData.angle as number;
      const r = boat.userData.radius as number;
      boat.position.set(Math.cos(a) * r, 0.08 + Math.sin(time * 2 + a) * 0.04, Math.sin(a) * r);
      boat.rotation.y = -a + Math.PI / 2;
      boat.rotation.z = Math.sin(time * 1.4 + a) * (weather === "storm" ? 0.18 : 0.05);
    }

    for (const fish of this.fish) {
      const a = time * fish.userData.speed + fish.userData.phase;
      const r = fish.userData.radius as number;
      const hop = Math.max(0, Math.sin(a * 2)) * 0.55;
      fish.position.set(Math.cos(a) * r, hop, Math.sin(a) * r);
      fish.rotation.z = hop > 0.05 ? -0.6 : 0.2;
      fish.visible = hop > 0.02;
    }

    const raining = weather === "rain" || weather === "storm";
    const snowing = season === "Winter" && (raining || weather === "overcast");
    const mat = this.rain.material as THREE.PointsMaterial;
    if (snowing) {
      mat.color.setHex(0xeef6ff);
      mat.size = 0.14;
      mat.opacity = weather === "storm" ? 0.72 : 0.52;
    } else {
      mat.color.setHex(0xb7d4e8);
      mat.size = 0.085;
      mat.opacity = raining ? (weather === "storm" ? 0.58 : 0.34) : 0;
    }
    this.rain.visible = raining || snowing;
    if (this.rain.visible) {
      const pos = this.rain.geometry.attributes.position;
      const speedMul = snowing ? 0.18 : weather === "storm" ? 1.55 : 1;
      const windX = weather === "storm" ? 2.6 : snowing ? 0.5 : 0.25;
      for (let i = 0; i < pos.count; i += 1) {
        let x = pos.getX(i) + (snowing ? Math.sin(time * 1.4 + i) * 0.65 : windX) * dt;
        let y = pos.getY(i) - this.rainVel[i]! * dt * speedMul;
        if (y < 0) {
          y = 16 + Math.random() * 4;
          x = (Math.random() - 0.5) * 44;
        }
        pos.setXY(i, x, y);
      }
      pos.needsUpdate = true;
    }

    const twilight = Math.max(0, 1 - dayLevel * 1.65);
    const showMotes = !raining && season !== "Winter" && twilight > 0.08;
    const moteMat = this.fireflies.material as THREE.PointsMaterial;
    moteMat.opacity = showMotes ? twilight * (0.55 + Math.sin(time * 2.2) * 0.2) : 0;
    this.fireflies.visible = showMotes;
    if (showMotes) {
      const pos = this.fireflies.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 1) {
        const bx = this.fireflySeeds[i * 3]!;
        const by = this.fireflySeeds[i * 3 + 1]!;
        const ph = this.fireflySeeds[i * 3 + 2]!;
        pos.setXYZ(
          i,
          bx + Math.sin(time * 0.45 + ph) * 0.9,
          by + Math.sin(time * 0.8 + ph * 1.7) * 0.45,
          pos.getZ(i) + Math.cos(time * 0.35 + ph) * 0.008,
        );
      }
      pos.needsUpdate = true;
    }
  }
}
