import * as THREE from "three";

const PARTICLE_COUNT = 64;

/**
 * Lightweight celebratory rising sky-lanterns & sparks emitted over the
 * settlement on era advances, milestones, festivals, and celestial wonders.
 */
export class CelebrationSystem {
  readonly group = new THREE.Group();
  private readonly points: THREE.Points;
  private readonly velocities = new Float32Array(PARTICLE_COUNT * 3);
  private readonly seeds = new Float32Array(PARTICLE_COUNT);
  private life = 0;
  private duration = 6.5;

  constructor() {
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    const palette = [
      new THREE.Color(0xffd87a),
      new THREE.Color(0x7ce0c2),
      new THREE.Color(0xffa6c4),
      new THREE.Color(0xfff1c4),
    ];
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const c = palette[i % palette.length]!;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      this.seeds[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.28,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.visible = false;
    this.group.add(this.points);
  }

  trigger(origin: THREE.Vector3, duration = 6.5): void {
    this.duration = duration;
    this.life = duration;
    const pos = this.points.geometry.attributes.position;
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.5 + Math.random() * 5.2;
      pos.setXYZ(
        i,
        origin.x + Math.cos(angle) * radius,
        origin.y + 0.35 + Math.random() * 0.9,
        origin.z + Math.sin(angle) * radius,
      );
      this.velocities[i * 3] = (Math.random() - 0.5) * 0.45;
      this.velocities[i * 3 + 1] = 0.75 + Math.random() * 0.85;
      this.velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.45;
    }
    pos.needsUpdate = true;
    this.points.visible = true;
  }

  update(dt: number, time: number): void {
    if (this.life <= 0) {
      this.points.visible = false;
      return;
    }
    this.life = Math.max(0, this.life - dt);
    const progress = 1 - this.life / this.duration;
    const mat = this.points.material as THREE.PointsMaterial;
    mat.opacity = Math.sin(progress * Math.PI) * 0.92;
    const pos = this.points.geometry.attributes.position;
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const phase = this.seeds[i]!;
      pos.setXYZ(
        i,
        pos.getX(i) + (this.velocities[i * 3]! + Math.sin(time * 1.6 + phase) * 0.28) * dt,
        pos.getY(i) + this.velocities[i * 3 + 1]! * dt,
        pos.getZ(i) + (this.velocities[i * 3 + 2]! + Math.cos(time * 1.4 + phase) * 0.28) * dt,
      );
    }
    pos.needsUpdate = true;
    if (this.life <= 0) this.points.visible = false;
  }
}
