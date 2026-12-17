import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.geo = new THREE.DodecahedronGeometry(0.18, 0);
  }

  burst({ x, y, z, color = 0xfbbf24, count = 10, speed = 4.5, up = 4.2, scale = 1, life = 0.65 }) {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.65,
      flatShading: true,
    });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.position.set(x, y, z);
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      const s = scale * (0.65 + Math.random() * 0.7);
      mesh.scale.setScalar(s);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: up * (0.5 + Math.random() * 0.7),
        vz: Math.sin(angle) * spd,
        life,
        maxLife: life,
        gravity: 12,
        baseScale: s,
      });
    }
  }

  smokePuff(x, y, z, color = 0xe2e8f0) {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.9,
      transparent: true,
      opacity: 0.7,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(this.geo, mat);
    mesh.position.set(x + (Math.random() - 0.5) * 0.3, y, z + (Math.random() - 0.5) * 0.3);
    mesh.scale.setScalar(0.9);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.7,
      vy: 2.1 + Math.random() * 0.8,
      vz: (Math.random() - 0.5) * 0.7,
      life: 1.4,
      maxLife: 1.4,
      gravity: -0.4,
      baseScale: 1.4,
      fade: true,
    });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += 5 * dt;
      p.mesh.rotation.y += 4 * dt;

      const t = p.life / p.maxLife;
      if (p.fade) {
        p.mesh.scale.setScalar(p.baseScale * (1.4 - t * 0.6));
        p.mesh.material.opacity = t * 0.65;
      } else {
        p.mesh.scale.setScalar(p.baseScale * t);
      }
    }
  }
}
