export function buildNativeThreeHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; overflow: hidden; background: #070A12; touch-action: none; }
    #viewport { width: 100%; height: 100%; display: block; touch-action: none; }
    #loader {
      position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
      color: #94A3B8; font-family: -apple-system, sans-serif; font-size: 13px; pointer-events: none;
      opacity: 0; transition: opacity 0.2s;
    }
    #loader.visible { opacity: 1; }
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "https://unpkg.com/three@0.170.0/build/three.module.js",
        "three/addons/": "https://unpkg.com/three@0.170.0/examples/jsm/"
      }
    }
  </script>
</head>
<body>
  <canvas id="viewport"></canvas>
  <div id="loader">Reconstructing 3D Mesh...</div>
  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
    import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
    import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
    import { STLExporter } from 'three/addons/exporters/STLExporter.js';

    const postRN = (payload) => {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    };

    const canvas = document.getElementById('viewport');
    const loaderEl = document.getElementById('loader');

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090d18);

    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.05, 100);
    const defaultZ = (window.innerWidth / window.innerHeight) < 0.85 ? 4.15 : 3.2;
    camera.position.set(0, 0.65, defaultZ);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 0.8;
    controls.maxDistance = 12;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.6;

    const gridHelper = new THREE.GridHelper(6, 20, 0x334155, 0x1e293b);
    gridHelper.position.y = -1.08;
    scene.add(gridHelper);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
    keyLight.position.set(3, 5, 4);
    const fillLight = new THREE.DirectionalLight(0x6366f1, 0.8);
    fillLight.position.set(-4, 2, -2);
    const rimLight = new THREE.DirectionalLight(0x22d3ee, 0.75);
    rimLight.position.set(0, -3, -4);
    scene.add(ambientLight, keyLight, fillLight, rimLight);

    let currentRoot = null;
    let pointsOverlay = null;
    let originalMaterials = new WeakMap();
    let currentShading = 'textured';
    let currentModelName = 'forge3d-model';

    function setLighting(preset) {
      if (preset === 'sunset') {
        scene.background = new THREE.Color(0x160c18);
        keyLight.color.setHex(0xfb923c);
        fillLight.color.setHex(0xe11d48);
        rimLight.color.setHex(0xfacc15);
      } else if (preset === 'cyber') {
        scene.background = new THREE.Color(0x050814);
        keyLight.color.setHex(0x22d3ee);
        fillLight.color.setHex(0xc026d3);
        rimLight.color.setHex(0x6366f1);
      } else if (preset === 'daylight') {
        scene.background = new THREE.Color(0x111927);
        keyLight.color.setHex(0xffffff);
        fillLight.color.setHex(0x93c5fd);
        rimLight.color.setHex(0xe2e8f0);
      } else {
        scene.background = new THREE.Color(0x090d18);
        keyLight.color.setHex(0xffffff);
        fillLight.color.setHex(0x6366f1);
        rimLight.color.setHex(0x22d3ee);
      }
    }

    function applyShading(mode) {
      currentShading = mode;
      if (!currentRoot) return;
      if (pointsOverlay) {
        scene.remove(pointsOverlay);
        pointsOverlay = null;
      }

      if (mode === 'points') {
        currentRoot.visible = false;
        const ptsGroup = new THREE.Group();
        ptsGroup.scale.copy(currentRoot.scale);
        ptsGroup.position.copy(currentRoot.position);
        currentRoot.traverse((c) => {
          if (c.isMesh) {
            const pMat = new THREE.PointsMaterial({
              size: 0.03,
              vertexColors: !!c.geometry.getAttribute('color'),
              color: c.geometry.getAttribute('color') ? 0xffffff : 0x38bdf8
            });
            const pts = new THREE.Points(c.geometry, pMat);
            pts.position.copy(c.position);
            pts.rotation.copy(c.rotation);
            pts.scale.copy(c.scale);
            ptsGroup.add(pts);
          }
        });
        pointsOverlay = ptsGroup;
        scene.add(pointsOverlay);
        return;
      }

      currentRoot.visible = true;
      currentRoot.traverse((c) => {
        if (!c.isMesh) return;
        if (!originalMaterials.has(c)) originalMaterials.set(c, c.material);
        const orig = originalMaterials.get(c);
        if (mode === 'clay') {
          c.material = new THREE.MeshStandardMaterial({ color: 0xd8dee9, roughness: 0.55, metalness: 0.06 });
        } else if (mode === 'wireframe') {
          c.material = new THREE.MeshStandardMaterial({ color: 0x38bdf8, wireframe: true, roughness: 0.3 });
        } else if (mode === 'normals') {
          c.material = new THREE.MeshNormalMaterial();
        } else {
          c.material = orig;
        }
      });
    }

    function clearModel() {
      if (pointsOverlay) {
        scene.remove(pointsOverlay);
        pointsOverlay = null;
      }
      if (currentRoot) {
        scene.remove(currentRoot);
        currentRoot = null;
      }
    }

    async function buildPhotoMesh(imageUri, mode, quality, depthStrength, isolateSubject) {
      const res = mode === 'voxel' ? 40 : (quality === 'ultra' ? 148 : quality === 'high' ? 116 : 86);
      const img = await new Promise((resolve, reject) => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = imageUri;
      });

      const aspect = img.width / (img.height || 1);
      const w = aspect >= 1 ? res : Math.max(24, Math.round(res * aspect));
      const h = aspect >= 1 ? Math.max(24, Math.round(res / aspect)) : res;

      const texC = document.createElement('canvas');
      texC.width = 512; texC.height = Math.max(64, Math.round(512 / aspect));
      texC.getContext('2d').drawImage(img, 0, 0, texC.width, texC.height);
      const texture = new THREE.CanvasTexture(texC);
      texture.colorSpace = THREE.SRGBColorSpace;

      const gc = document.createElement('canvas');
      gc.width = w; gc.height = h;
      const ctx = gc.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      const rgba = ctx.getImageData(0, 0, w, h).data;

      const total = w * h;
      const mask = new Uint8Array(total).fill(1);
      if (isolateSubject) {
        let br = 0, bg = 0, bb = 0, bc = 0;
        for (let x = 0; x < w; x++) {
          for (const y of [0, h - 1]) {
            const k = (y * w + x) * 4;
            br += rgba[k]; bg += rgba[k+1]; bb += rgba[k+2]; bc++;
          }
        }
        br /= bc; bg /= bc; bb /= bc;
        const visited = new Uint8Array(total);
        const q = new Int32Array(total);
        let head = 0, tail = 0;
        const distBg = (i) => {
          const k = i * 4;
          const dr = rgba[k] - br, dg = rgba[k+1] - bg, db = rgba[k+2] - bb;
          return Math.sqrt(dr*dr*0.35 + dg*dg*0.45 + db*db*0.2);
        };
        const seed = (x, y) => {
          const i = y * w + x;
          if (!visited[i] && distBg(i) < 36) { visited[i] = 1; mask[i] = 0; q[tail++] = i; }
        };
        for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
        for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
        while (head < tail) {
          const cur = q[head++];
          const cx = cur % w, cy = (cur / w) | 0;
          for (const [dx, dy] of [[-1,0],[1,0],[0,-1],[0,1]]) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            const ni = ny * w + nx;
            if (!visited[ni] && distBg(ni) < 32) { visited[ni] = 1; mask[ni] = 0; q[tail++] = ni; }
          }
        }
        let fg = 0;
        for (let i = 0; i < total; i++) fg += mask[i];
        if (fg < total * 0.04 || fg > total * 0.96) mask.fill(1);
      }

      const dist = new Float32Array(total);
      for (let i = 0; i < total; i++) dist[i] = mask[i] ? 1e5 : 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (!dist[i]) continue;
          if (x > 0) dist[i] = Math.min(dist[i], dist[i-1] + 1);
          if (y > 0) dist[i] = Math.min(dist[i], dist[i-w] + 1);
        }
      }
      let maxD = 1;
      for (let y = h - 1; y >= 0; y--) {
        for (let x = w - 1; x >= 0; x--) {
          const i = y * w + x;
          if (!dist[i]) continue;
          if (x < w - 1) dist[i] = Math.min(dist[i], dist[i+1] + 1);
          if (y < h - 1) dist[i] = Math.min(dist[i], dist[i+w] + 1);
          if (dist[i] < 1e5 && dist[i] > maxD) maxD = dist[i];
        }
      }

      const rCap = Math.max(3, Math.min(maxD, Math.min(w, h) * 0.28));
      const depth = new Float32Array(total);
      for (let i = 0; i < total; i++) {
        if (!mask[i]) continue;
        const nd = Math.min(1, dist[i] / rCap);
        const dome = Math.sqrt(Math.max(0, 1 - Math.pow(1 - nd, 2)));
        const lum = (0.299 * rgba[i*4] + 0.587 * rgba[i*4+1] + 0.114 * rgba[i*4+2]) / 255;
        depth[i] = dome * 0.78 + lum * 0.22 * Math.min(1, dist[i] / 2.5);
      }

      const maxDim = Math.max(w, h);
      const sx = (w / maxDim) * 2.0, sy = (h / maxDim) * 2.0;
      const zAmp = 0.52 * depthStrength;
      const positions = [], uvs = [], colors = [], indices = [];
      const fMap = new Int32Array(total).fill(-1);
      const bMap = new Int32Array(total).fill(-1);
      let vc = 0;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          const u = x / (w - 1), v = 1 - y / (h - 1);
          const px = (u - 0.5) * sx, py = (v - 0.5) * sy;
          const dz = mask[i] ? depth[i] * zAmp : 0;
          const r = rgba[i*4]/255, g = rgba[i*4+1]/255, b = rgba[i*4+2]/255;
          fMap[i] = vc++; positions.push(px, py, dz); uvs.push(u, v); colors.push(r, g, b);
          bMap[i] = vc++; positions.push(px, py, mode === 'relief' ? -0.12 : -dz * 0.85); uvs.push(u, v); colors.push(r*0.9, g*0.9, b*0.92);
        }
      }

      const active = (cx, cy) => {
        if (cx < 0 || cx >= w - 1 || cy < 0 || cy >= h - 1) return false;
        if (mode === 'relief') return true;
        return (mask[cy*w+cx] + mask[cy*w+cx+1] + mask[(cy+1)*w+cx] + mask[(cy+1)*w+cx+1]) >= 2;
      };

      for (let y = 0; y < h - 1; y++) {
        for (let x = 0; x < w - 1; x++) {
          if (!active(x, y)) continue;
          const iTL = y*w+x, iTR = iTL+1, iBL = (y+1)*w+x, iBR = iBL+1;
          indices.push(fMap[iTL], fMap[iBL], fMap[iTR], fMap[iTR], fMap[iBL], fMap[iBR]);
          indices.push(bMap[iTL], bMap[iTR], bMap[iBL], bMap[iTR], bMap[iBR], bMap[iBL]);
          if (!active(x, y-1)) indices.push(fMap[iTL], fMap[iTR], bMap[iTR], fMap[iTL], bMap[iTR], bMap[iTL]);
          if (!active(x, y+1)) indices.push(fMap[iBR], fMap[iBL], bMap[iBL], fMap[iBR], bMap[iBL], bMap[iBR]);
          if (!active(x-1, y)) indices.push(fMap[iBL], fMap[iTL], bMap[iTL], fMap[iBL], bMap[iTL], bMap[iBL]);
          if (!active(x+1, y)) indices.push(fMap[iTR], fMap[iBR], bMap[iBR], fMap[iTR], bMap[iBR], bMap[iTR]);
        }
      }

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geom.setIndex(indices);
      geom.computeVertexNormals();
      geom.center();

      const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.42, metalness: 0.08 }));
      const group = new THREE.Group();
      group.add(mesh);
      return { object: group, vertices: positions.length / 3, triangles: indices.length / 3 };
    }

    function buildTextMesh(prompt) {
      const p = (prompt || 'Sculpture').toLowerCase();
      const group = new THREE.Group();
      let color = 0x6366f1;
      if (p.includes('red')) color = 0xef4444;
      else if (p.includes('gold') || p.includes('crown')) color = 0xf59e0b;
      else if (p.includes('green') || p.includes('emerald')) color = 0x10b981;
      else if (p.includes('cyan') || p.includes('neon')) color = 0x22d3ee;

      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.5 });
      const geom = new THREE.IcosahedronGeometry(0.85, 4);
      const pos = geom.getAttribute('position');
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const d = v.clone().normalize();
        const r = 0.8 + 0.16 * Math.sin(4 * Math.atan2(d.z, d.x)) * Math.cos(3 * Math.acos(d.y));
        pos.setXYZ(i, d.x * r, d.y * r, d.z * r);
      }
      geom.computeVertexNormals();
      group.add(new THREE.Mesh(geom, mat));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.04, 16, 64), new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.2, metalness: 0.8 }));
      ring.rotation.x = 1.1;
      group.add(ring);
      return { object: group, vertices: pos.count + 1024, triangles: pos.count / 3 + 2048 };
    }

    window.handleRNCommand = async (cmd) => {
      try {
        if (cmd.type === 'loadModel') {
          loaderEl.classList.add('visible');
          const t0 = performance.now();
          clearModel();
          const m = cmd.model;
          currentModelName = m.name || 'forge3d-model';
          let res;
          if (m.glbUrl) {
            const gltf = await new Promise((resolve, reject) => {
              new GLTFLoader().load(m.glbUrl, resolve, undefined, reject);
            });
            const box = new THREE.Box3().setFromObject(gltf.scene);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const s = 1.9 / Math.max(size.x, size.y, size.z, 0.001);
            gltf.scene.position.sub(center.multiplyScalar(s));
            gltf.scene.scale.setScalar(s);
            let verts = 0, tris = 0;
            gltf.scene.traverse((c) => {
              if (c.isMesh && c.geometry.getAttribute('position')) {
                verts += c.geometry.getAttribute('position').count;
                tris += c.geometry.index ? c.geometry.index.count / 3 : c.geometry.getAttribute('position').count / 3;
              }
            });
            res = { object: gltf.scene, vertices: Math.round(verts), triangles: Math.round(tris) };
          } else if (m.sourceType === 'text' && !m.imageDataUri) {
            res = buildTextMesh(m.prompt);
          } else if (m.imageDataUri) {
            res = await buildPhotoMesh(m.imageDataUri, m.reconstructionMode, m.quality, m.depthStrength, m.isolateSubject);
          }
          if (res) {
            currentRoot = res.object;
            scene.add(currentRoot);
            applyShading(currentShading);
            postRN({ type: 'stats', vertices: res.vertices, triangles: res.triangles, generationMs: Math.round(performance.now() - t0) });
          }
          loaderEl.classList.remove('visible');
        } else if (cmd.type === 'updateScene') {
          if (typeof cmd.autoRotate === 'boolean') controls.autoRotate = cmd.autoRotate;
          if (typeof cmd.showGrid === 'boolean') gridHelper.visible = cmd.showGrid;
          if (cmd.lighting) setLighting(cmd.lighting);
          if (cmd.shading) applyShading(cmd.shading);
          if (cmd.materialConfig && currentRoot) {
            const mc = cmd.materialConfig;
            currentRoot.scale.set(mc.scale, mc.scale, mc.scale * mc.extrusionMultiplier);
            currentRoot.traverse((c) => {
              if (c.isMesh && c.material && 'roughness' in c.material) {
                c.material.roughness = mc.roughness;
                c.material.metalness = mc.metalness;
              }
            });
          }
        } else if (cmd.type === 'resetCamera') {
          const z = (window.innerWidth / window.innerHeight) < 0.85 ? 4.15 : 3.2;
          camera.position.set(0, 0.65, z);
          controls.target.set(0, 0, 0);
          controls.update();
        } else if (cmd.type === 'snapshot') {
          renderer.render(scene, camera);
          const dataUrl = renderer.domElement.toDataURL('image/png');
          postRN({ type: 'snapshotResult', dataUrl });
        } else if (cmd.type === 'export') {
          if (!currentRoot) throw new Error('No 3D model loaded');
          const safe = currentModelName.toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || 'forge3d-model';
          const abToB64 = (ab) => {
            const bytes = new Uint8Array(ab);
            let bin = '';
            for (let i = 0; i < bytes.length; i += 0x8000) {
              bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x8000)));
            }
            return btoa(bin);
          };
          if (cmd.format === 'obj') {
            const txt = new OBJExporter().parse(currentRoot);
            postRN({ type: 'exportResult', payload: { filename: safe + '.obj', mimeType: 'model/obj', base64: btoa(unescape(encodeURIComponent(txt))), isBinary: false } });
          } else if (cmd.format === 'stl') {
            const dv = new STLExporter().parse(currentRoot, { binary: true });
            const ab = dv.buffer.slice(dv.byteOffset, dv.byteOffset + dv.byteLength);
            postRN({ type: 'exportResult', payload: { filename: safe + '.stl', mimeType: 'model/stl', base64: abToB64(ab), isBinary: true } });
          } else {
            new GLTFExporter().parse(currentRoot, (res) => {
              postRN({ type: 'exportResult', payload: { filename: safe + '.glb', mimeType: 'model/gltf-binary', base64: abToB64(res), isBinary: true } });
            }, (e) => postRN({ type: 'error', message: String(e) }), { binary: true });
          }
        }
      } catch (err) {
        loaderEl.classList.remove('visible');
        postRN({ type: 'error', message: err?.message || String(err) });
      }
    };

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    function animate() {
      requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }
    animate();
    postRN({ type: 'ready' });
  </script>
</body>
</html>`;
}
