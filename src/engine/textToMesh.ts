import * as THREE from 'three';
import { MeshQuality } from '@/types/models';
import { GeneratedSceneResult } from './photoToMesh';

interface ParsedStyle {
  primaryColor: number;
  secondaryColor: number;
  accentColor: number;
  metalness: number;
  roughness: number;
  emissiveIntensity: number;
  spiky: boolean;
  twisted: boolean;
}

function hashPrompt(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function parseStyle(prompt: string): ParsedStyle {
  const p = prompt.toLowerCase();
  const seed = hashPrompt(p);

  const colorMap: [string[], number][] = [
    [['red', 'crimson', 'scarlet', 'ruby', 'fire'], 0xef4444],
    [['blue', 'cobalt', 'sapphire', 'ocean', 'azure'], 0x3b82f6],
    [['cyan', 'neon', 'aqua', 'ice', 'electric'], 0x22d3ee],
    [['green', 'emerald', 'jade', 'forest', 'moss'], 0x10b981],
    [['gold', 'golden', 'brass', 'amber', 'royal'], 0xf59e0b],
    [['purple', 'violet', 'amethyst', 'cosmic', 'magic'], 0x8b5cf6],
    [['pink', 'rose', 'magenta', 'coral'], 0xec4899],
    [['orange', 'copper', 'terracotta', 'sunset'], 0xf97316],
    [['white', 'pearl', 'ivory', 'marble', 'ceramic', 'snow'], 0xf1f5f9],
    [['black', 'obsidian', 'dark', 'shadow', 'carbon'], 0x1e293b],
    [['silver', 'chrome', 'steel', 'titanium', 'iron'], 0xcbd5e1],
    [['wood', 'wooden', 'oak', 'walnut', 'brown'], 0x92400e],
  ];

  let primaryColor = 0x6366f1;
  let foundPrimary = false;
  let secondaryColor = 0x1e293b;

  for (const [keywords, hex] of colorMap) {
    if (keywords.some((k) => p.includes(k))) {
      if (!foundPrimary) {
        primaryColor = hex;
        foundPrimary = true;
      } else {
        secondaryColor = hex;
        break;
      }
    }
  }

  if (!foundPrimary) {
    const palette = [0x6366f1, 0x06b6d4, 0xec4899, 0x10b981, 0xf59e0b, 0x8b5cf6, 0x3b82f6];
    primaryColor = palette[seed % palette.length];
    secondaryColor = palette[(seed + 3) % palette.length];
  }

  const isMetal = /metal|gold|silver|chrome|steel|iron|robot|mech|sword|crown|car|rocket|armor/.test(p);
  const isWoodOrMatte = /wood|clay|terracotta|stone|rock|matte|fabric|plush/.test(p);
  const isGlassOrGem = /crystal|gem|diamond|glass|ice|emerald|ruby|sapphire/.test(p);
  const isGlowing = /neon|cyber|glow|laser|plasma|magic|alien|energy/.test(p);

  return {
    primaryColor,
    secondaryColor,
    accentColor: isGlowing ? 0x22d3ee : 0xfbbf24,
    metalness: isMetal ? 0.78 : isGlassOrGem ? 0.25 : 0.12,
    roughness: isWoodOrMatte ? 0.82 : isGlassOrGem ? 0.1 : isMetal ? 0.22 : 0.38,
    emissiveIntensity: isGlowing ? 0.45 : 0,
    spiky: /spik|sharp|thorn|dragon|crystal|star|crown/.test(p),
    twisted: /twist|spiral|vortex|helix|organic|abstract/.test(p),
  };
}

function countStats(root: THREE.Object3D): { vertices: number; triangles: number } {
  let vertices = 0;
  let triangles = 0;
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const geom = (child as THREE.Mesh).geometry;
      const pos = geom.getAttribute('position');
      if (pos) vertices += pos.count;
      if (geom.index) {
        triangles += geom.index.count / 3;
      } else if (pos) {
        triangles += pos.count / 3;
      }
    }
  });
  return { vertices: Math.round(vertices), triangles: Math.round(triangles) };
}

export function generateText3DObject(prompt: string, quality: MeshQuality): GeneratedSceneResult {
  const cleanPrompt = prompt.trim() || 'Futuristic Geometric Sculpture';
  const p = cleanPrompt.toLowerCase();
  const style = parseStyle(cleanPrompt);
  const segMult = quality === 'ultra' ? 2 : quality === 'high' ? 1.5 : 1;
  const seg = (base: number) => Math.max(8, Math.round(base * segMult));

  const mainMat = new THREE.MeshStandardMaterial({
    color: style.primaryColor,
    metalness: style.metalness,
    roughness: style.roughness,
  });

  const secMat = new THREE.MeshStandardMaterial({
    color: style.secondaryColor,
    metalness: Math.min(0.9, style.metalness + 0.15),
    roughness: Math.max(0.15, style.roughness - 0.1),
  });

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.35,
    roughness: 0.55,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: style.accentColor,
    emissive: style.accentColor,
    emissiveIntensity: Math.max(0.25, style.emissiveIntensity),
    metalness: 0.3,
    roughness: 0.2,
  });

  const group = new THREE.Group();
  group.name = 'Forge3DTextModel';

  if (/car|vehicle|sedan|racecar|sports car|truck|suv/.test(p)) {
    // Detailed 3D Sports Car
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 1.05, 4, 2, 4), mainMat);
    chassis.position.y = -0.1;
    group.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.38, 0.88), secMat);
    cabin.position.set(-0.08, 0.28, 0);
    group.add(cabin);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.98), mainMat);
    hood.position.set(0.72, 0.12, 0);
    hood.rotation.z = -0.12;
    group.add(hood);

    const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 1.08), secMat);
    spoilerWing.position.set(-0.98, 0.3, 0);
    group.add(spoilerWing);

    const wheelPositions: [number, number, number][] = [
      [0.68, -0.3, 0.54],
      [0.68, -0.3, -0.54],
      [-0.68, -0.3, 0.54],
      [-0.68, -0.3, -0.54],
    ];
    for (const [wx, wy, wz] of wheelPositions) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.2, seg(24)), darkMat);
      tire.rotation.x = Math.PI / 2;
      tire.position.set(wx, wy, wz);
      group.add(tire);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, seg(16)), accentMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(wx, wy, wz);
      group.add(rim);
    }

    for (const lz of [-0.34, 0.34]) {
      const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.08, seg(12), seg(12)), accentMat);
      headlight.position.set(1.1, -0.04, lz);
      group.add(headlight);
    }
  } else if (/robot|mech|android|droid|cyborg|bot/.test(p)) {
    // Articulated 3D Robot
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.62), mainMat);
    torso.position.y = 0.05;
    group.add(torso);

    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.66, seg(24)), accentMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.15, 0);
    group.add(core);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.54, 0.56), secMat);
    head.position.y = 0.94;
    group.add(head);

    for (const ex of [-0.16, 0.16]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, seg(16), seg(16)), accentMat);
      eye.position.set(ex, 0.96, 0.28);
      group.add(eye);
    }

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.32, seg(12)), darkMat);
    antenna.position.y = 1.35;
    group.add(antenna);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, seg(14), seg(14)), accentMat);
    tip.position.y = 1.52;
    group.add(tip);

    for (const side of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.18, seg(16), seg(16)), secMat);
      shoulder.position.set(side * 0.62, 0.42, 0);
      group.add(shoulder);

      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.72, seg(16)), mainMat);
      arm.position.set(side * 0.66, 0.0, 0);
      group.add(arm);

      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.74, 0.32), darkMat);
      leg.position.set(side * 0.26, -0.82, 0);
      group.add(leg);
    }
  } else if (/mug|cup|coffee|tea|chalice|goblet/.test(p)) {
    // 3D Ceramic Coffee Mug with Curved Handle
    const points = [
      new THREE.Vector2(0.0, -0.75),
      new THREE.Vector2(0.56, -0.75),
      new THREE.Vector2(0.62, -0.5),
      new THREE.Vector2(0.65, 0.68),
      new THREE.Vector2(0.57, 0.72),
      new THREE.Vector2(0.54, -0.62),
      new THREE.Vector2(0.0, -0.62),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(points, seg(48)), mainMat);
    group.add(body);

    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.085, seg(18), seg(36), Math.PI * 1.15),
      mainMat
    );
    handle.rotation.z = -Math.PI / 2 - 0.18;
    handle.position.set(0.58, 0.02, 0);
    group.add(handle);

    const liquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.54, 0.06, seg(36)),
      new THREE.MeshStandardMaterial({ color: 0x3f1d0b, roughness: 0.15, metalness: 0.1 })
    );
    liquid.position.y = 0.46;
    group.add(liquid);
  } else if (/rocket|spaceship|spacecraft|shuttle/.test(p)) {
    // 3D Space Rocket
    const hullPts = [
      new THREE.Vector2(0.0, -0.95),
      new THREE.Vector2(0.38, -0.9),
      new THREE.Vector2(0.46, -0.2),
      new THREE.Vector2(0.42, 0.45),
      new THREE.Vector2(0.24, 0.92),
      new THREE.Vector2(0.0, 1.25),
    ];
    const hull = new THREE.Mesh(new THREE.LatheGeometry(hullPts, seg(40)), mainMat);
    group.add(hull);

    const windowRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, seg(14), seg(28)), secMat);
    windowRing.position.set(0, 0.35, 0.4);
    group.add(windowRing);

    const porthole = new THREE.Mesh(new THREE.SphereGeometry(0.16, seg(18), seg(18)), accentMat);
    porthole.position.set(0, 0.35, 0.35);
    group.add(porthole);

    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.38), secMat);
      fin.position.set(Math.sin(angle) * 0.48, -0.72, Math.cos(angle) * 0.48);
      fin.rotation.y = angle;
      group.add(fin);
    }

    const thruster = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.42, seg(24)), accentMat);
    thruster.rotation.x = Math.PI;
    thruster.position.y = -1.16;
    group.add(thruster);
  } else if (/sword|blade|dagger|katana|weapon/.test(p)) {
    // 3D Medieval / Fantasy Sword
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.75, 4), mainMat);
    blade.scale.z = 0.28;
    blade.position.y = 0.45;
    group.add(blade);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.11, 0.18), secMat);
    guard.position.y = -0.42;
    group.add(guard);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.48, seg(18)), darkMat);
    grip.position.y = -0.7;
    group.add(grip);

    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 1), accentMat);
    pommel.position.y = -0.98;
    group.add(pommel);
  } else if (/crown|tiara|king|queen/.test(p)) {
    // Royal Jeweled Crown
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.72, 0.38, seg(40), 1, true), mainMat);
    band.material = mainMat.clone();
    (band.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    group.add(band);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.73, 0.055, seg(16), seg(40)), secMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.18;
    group.add(rim);

    const spikes = 8;
    for (let i = 0; i < spikes; i++) {
      const a = (i / spikes) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.44, 4), mainMat);
      spike.position.set(Math.cos(a) * 0.76, 0.38, Math.sin(a) * 0.76);
      spike.rotation.y = -a;
      group.add(spike);

      const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), accentMat);
      jewel.position.set(Math.cos(a) * 0.79, 0.0, Math.sin(a) * 0.79);
      group.add(jewel);
    }
  } else if (/tree|plant|forest|bonsai|pine|nature/.test(p)) {
    // Stylized 3D Tree & Island Base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.65, 0.24, seg(24)), secMat);
    base.position.y = -0.88;
    group.add(base);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.95, seg(16)), trunkMat);
    trunk.position.y = -0.35;
    group.add(trunk);

    const foliageMat = new THREE.MeshStandardMaterial({
      color: style.primaryColor === 0x6366f1 ? 0x10b981 : style.primaryColor,
      roughness: 0.65,
    });
    const layers: [number, number, number, number][] = [
      [0, 0.25, 0, 0.62],
      [-0.28, 0.45, 0.18, 0.44],
      [0.3, 0.48, -0.15, 0.42],
      [0.02, 0.72, 0.05, 0.46],
    ];
    for (const [fx, fy, fz, fr] of layers) {
      const canopy = new THREE.Mesh(new THREE.IcosahedronGeometry(fr, 1), foliageMat);
      canopy.position.set(fx, fy, fz);
      group.add(canopy);
    }
  } else if (/house|castle|building|tower|cottage|home/.test(p)) {
    // 3D Architectural House / Castle Keep
    const walls = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.95, 1.15), mainMat);
    walls.position.y = -0.2;
    group.add(walls);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.12, 0.72, 4), secMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.62;
    group.add(roof);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.08), darkMat);
    door.position.set(0, -0.43, 0.58);
    group.add(door);

    for (const wx of [-0.36, 0.36]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.08), accentMat);
      win.position.set(wx, -0.05, 0.58);
      group.add(win);
    }

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.48, 0.2), darkMat);
    chimney.position.set(0.38, 0.68, -0.25);
    group.add(chimney);
  } else if (/chair|sofa|couch|throne|furniture/.test(p)) {
    // 3D Designer Chair
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.14, 1.0), mainMat);
    seat.position.y = -0.12;
    group.add(seat);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.95, 0.14), mainMat);
    backrest.position.set(0, 0.4, -0.43);
    group.add(backrest);

    for (const lx of [-0.42, 0.42]) {
      for (const lz of [-0.4, 0.4]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.72, seg(14)), secMat);
        leg.position.set(lx, -0.52, lz);
        group.add(leg);
      }
    }
  } else if (/crystal|gem|diamond|emerald|ruby|jewel/.test(p)) {
    // Faceted Cluster of 3D Crystals
    const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), mainMat);
    centerGem.scale.set(0.72, 1.45, 0.72);
    group.add(centerGem);

    const shards: [number, number, number, number, number][] = [
      [-0.45, -0.25, 0.2, 0.42, 0.32],
      [0.48, -0.22, -0.15, 0.46, -0.28],
      [0.15, -0.3, 0.45, 0.36, -0.22],
      [-0.2, -0.32, -0.42, 0.38, 0.25],
    ];
    for (const [sx, sy, sz, sr, rot] of shards) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(sr, 0), secMat);
      shard.scale.set(0.6, 1.5, 0.6);
      shard.position.set(sx, sy, sz);
      shard.rotation.z = rot;
      group.add(shard);
    }
  } else {
    // Universal Parametric Harmonic 3D Sculptor — turns ANY prompt into a unique bespoke 3D creation!
    const seed = hashPrompt(cleanPrompt);
    const f1 = 2 + (seed % 5);
    const f2 = 3 + ((seed >> 4) % 5);
    const f3 = 2 + ((seed >> 8) % 4);
    const detail = quality === 'ultra' ? 5 : quality === 'high' ? 4 : 3;

    const coreGeom = new THREE.IcosahedronGeometry(0.78, detail);
    const pos = coreGeom.getAttribute('position');
    const v = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const dir = v.clone().normalize();
      const theta = Math.atan2(dir.z, dir.x);
      const phi = Math.acos(Math.max(-1, Math.min(1, dir.y)));

      let disp =
        0.18 * Math.sin(f1 * theta + (seed % 7)) * Math.sin(f2 * phi) +
        0.11 * Math.cos(f3 * (theta - phi));

      if (style.spiky) {
        disp = Math.pow(Math.abs(disp) * 2.2, 1.4) * 0.35;
      }
      if (style.twisted) {
        const twistAngle = dir.y * 1.6;
        const nx = dir.x * Math.cos(twistAngle) - dir.z * Math.sin(twistAngle);
        const nz = dir.x * Math.sin(twistAngle) + dir.z * Math.cos(twistAngle);
        dir.x = nx;
        dir.z = nz;
      }

      const r = 0.78 + disp;
      pos.setXYZ(i, dir.x * r, dir.y * r, dir.z * r);
    }
    coreGeom.computeVertexNormals();

    const coreMesh = new THREE.Mesh(coreGeom, mainMat);
    group.add(coreMesh);

    // Add complementary orbital rings / satellites seeded by prompt
    const ringCount = 1 + (seed % 2);
    for (let rIdx = 0; rIdx < ringCount; rIdx++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.06 + rIdx * 0.16, 0.035, seg(16), seg(64)),
        rIdx === 0 ? secMat : accentMat
      );
      ring.rotation.x = Math.PI / 3 + rIdx * 0.7;
      ring.rotation.y = (seed % 10) * 0.3 + rIdx * 0.9;
      group.add(ring);
    }

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.72, 0.14, seg(32)),
      darkMat
    );
    pedestal.position.y = -1.06;
    group.add(pedestal);
  }

  // Normalize bounding box to fit nicely inside [-1, 1] viewport
  const box = new THREE.Box3().setFromObject(group);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxAxis = Math.max(size.x, size.y, size.z, 0.001);
  const targetScale = 1.9 / maxAxis;

  group.position.sub(center.multiplyScalar(targetScale));
  group.scale.setScalar(targetScale);

  const stats = countStats(group);
  return {
    object: group,
    vertices: stats.vertices,
    triangles: stats.triangles,
  };
}
