import * as THREE from "three";

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  scale: number;
  age: number;
  life: number;
  gravity: number;
  color: THREE.Color;
}

export interface BurstOptions {
  position: THREE.Vector3 | [number, number, number];
  count?: number;
  colors?: Array<number | string>;
  speed?: number;
  spread?: number;
  upwardBias?: number;
  gravity?: number;
  size?: number;
  life?: number;
}

/**
 * Single-draw-call pooled InstancedMesh 3D particle system.
 * Automatically respects device particle scale caps so mobile stays 60fps.
 */
export class ParticleSystem3D {
  public readonly mesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private maxCount: number;
  private particleScale: number;
  private dummy = new THREE.Object3D();
  private cursor = 0;

  constructor(
    maxCount = 140,
    particleScale = 1,
    shape: "cube" | "sphere" = "cube"
  ) {
    this.maxCount = maxCount;
    this.particleScale = Math.max(0.2, Math.min(1, particleScale));

    const geometry =
      shape === "sphere"
        ? new THREE.IcosahedronGeometry(0.14, 1)
        : new THREE.BoxGeometry(0.18, 0.18, 0.18);

    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.08,
    });

    this.mesh = new THREE.InstancedMesh(geometry, material, maxCount);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    const defaultColor = new THREE.Color(0xffffff);

    for (let i = 0; i < maxCount; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        scale: 1,
        age: 0,
        life: 1,
        gravity: 9.8,
        color: defaultColor.clone(),
      });
      this.mesh.setMatrixAt(i, zeroMatrix);
      this.mesh.setColorAt(i, defaultColor);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  burst(options: BurstOptions): void {
    const rawCount = options.count ?? 16;
    const count = Math.max(3, Math.round(rawCount * this.particleScale));
    const origin = Array.isArray(options.position)
      ? new THREE.Vector3(...options.position)
      : options.position;
    const colors = options.colors ?? [0x526b8a, 0xd4883a, 0x2f7d57, 0xf2c94c];
    const speed = options.speed ?? 4.5;
    const spread = options.spread ?? 1.0;
    const upwardBias = options.upwardBias ?? 2.6;
    const gravity = options.gravity ?? 9.5;
    const size = options.size ?? 1.0;
    const life = options.life ?? 0.72;

    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.maxCount;

      p.active = true;
      p.pos.copy(origin);
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.35) * Math.PI * spread;
      const mag = speed * (0.45 + Math.random() * 0.65);

      p.vel.set(
        Math.cos(theta) * Math.cos(phi) * mag,
        Math.abs(Math.sin(phi)) * mag + upwardBias * (0.6 + Math.random() * 0.6),
        Math.sin(theta) * Math.cos(phi) * mag
      );

      p.rot.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );
      p.rotVel.set(
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 9
      );
      p.scale = size * (0.65 + Math.random() * 0.65);
      p.age = 0;
      p.life = life * (0.75 + Math.random() * 0.45);
      p.gravity = gravity;

      const pickColor = colors[i % colors.length];
      p.color.set(pickColor);
      this.mesh.setColorAt(this.particles.indexOf(p), p.color);
    }

    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  update(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < this.maxCount; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;

      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.x += p.rotVel.x * dt;
      p.rot.y += p.rotVel.y * dt;
      p.rot.z += p.rotVel.z * dt;

      const t = p.age / p.life;
      const s = p.scale * Math.max(0, 1 - t * t);

      this.dummy.position.copy(p.pos);
      this.dummy.rotation.copy(p.rot);
      this.dummy.scale.setScalar(s);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }

    if (anyChanged) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  clear(): void {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxCount; i++) {
      this.particles[i].active = false;
      this.mesh.setMatrixAt(i, zero);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
