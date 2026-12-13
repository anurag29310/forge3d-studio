import * as THREE from 'three';
import { MeshQuality, ReconstructionMode } from '@/types/models';

export interface PhotoMeshOptions {
  mode: ReconstructionMode;
  quality: MeshQuality;
  depthStrength: number; // 0.2 .. 2.5
  isolateSubject: boolean;
}

export interface GeneratedSceneResult {
  object: THREE.Object3D;
  vertices: number;
  triangles: number;
}

function getGridResolution(quality: MeshQuality, mode: ReconstructionMode): number {
  if (mode === 'voxel') {
    return quality === 'ultra' ? 56 : quality === 'high' ? 44 : 34;
  }
  switch (quality) {
    case 'ultra':
      return 168;
    case 'high':
      return 128;
    case 'standard':
    default:
      return 92;
  }
}

/**
 * Loads an image URI (base64 data URI or URL) onto an HTML5 2D canvas
 * and extracts RGBA pixel data at the target resolution, plus a Three.js Texture.
 */
export async function extractImagePixelsAndTexture(
  imageUri: string,
  targetRes: number
): Promise<{
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  texture: THREE.CanvasTexture;
}> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const aspect = img.width > 0 && img.height > 0 ? img.width / img.height : 1;
      let width = targetRes;
      let height = targetRes;
      if (aspect > 1) {
        height = Math.max(24, Math.round(targetRes / aspect));
      } else {
        width = Math.max(24, Math.round(targetRes * aspect));
      }

      // High-res texture canvas (up to 512px)
      const texMax = 512;
      const texW = aspect >= 1 ? texMax : Math.max(64, Math.round(texMax * aspect));
      const texH = aspect >= 1 ? Math.max(64, Math.round(texMax / aspect)) : texMax;
      const texCanvas = document.createElement('canvas');
      texCanvas.width = texW;
      texCanvas.height = texH;
      const texCtx = texCanvas.getContext('2d');
      if (!texCtx) {
        reject(new Error('Could not initialize 2D texture canvas'));
        return;
      }
      texCtx.drawImage(img, 0, 0, texW, texH);
      const texture = new THREE.CanvasTexture(texCanvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.needsUpdate = true;

      // Grid sampling canvas
      const gridCanvas = document.createElement('canvas');
      gridCanvas.width = width;
      gridCanvas.height = height;
      const ctx = gridCanvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not initialize 2D sampling canvas'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);

      resolve({
        rgba: imageData.data,
        width,
        height,
        texture,
      });
    };
    img.onerror = () => reject(new Error('Failed to load image for 3D reconstruction'));
    img.src = imageUri;
  });
}

/**
 * Segments foreground object from background using border color clustering +
 * corner-seeded exterior flood fill so interior object highlights stay intact.
 */
function computeForegroundMask(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  isolateSubject: boolean
): Uint8Array {
  const total = width * height;
  const mask = new Uint8Array(total);
  mask.fill(1);

  if (!isolateSubject) {
    return mask;
  }

  // Collect border pixels around all 4 edges
  const borderSamples: [number, number, number][] = [];
  const marginX = Math.max(1, Math.floor(width * 0.05));
  const marginY = Math.max(1, Math.floor(height * 0.05));

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x < marginX || x >= width - marginX || y < marginY || y >= height - marginY) {
        const idx = (y * width + x) * 4;
        if (rgba[idx + 3] < 30) continue;
        borderSamples.push([rgba[idx], rgba[idx + 1], rgba[idx + 2]]);
      }
    }
  }

  // Transparent PNG shortcut: if alpha channel already masks subject
  let transparentCount = 0;
  for (let i = 0; i < total; i++) {
    if (rgba[i * 4 + 3] < 64) transparentCount++;
  }
  if (transparentCount > total * 0.08 && transparentCount < total * 0.96) {
    for (let i = 0; i < total; i++) {
      mask[i] = rgba[i * 4 + 3] >= 64 ? 1 : 0;
    }
    return mask;
  }

  if (borderSamples.length === 0) {
    return mask;
  }

  // Extract 6 representative border color centroids
  const step = Math.max(1, Math.floor(borderSamples.length / 6));
  const centroids: [number, number, number][] = [];
  for (let i = 0; i < borderSamples.length && centroids.length < 6; i += step) {
    centroids.push([...borderSamples[i]]);
  }
  // 4 iterations of k-means refinement on border samples
  for (let iter = 0; iter < 4; iter++) {
    const sums = centroids.map(() => [0, 0, 0, 0]);
    for (const [r, g, b] of borderSamples) {
      let bestK = 0;
      let bestDist = Infinity;
      for (let k = 0; k < centroids.length; k++) {
        const dr = r - centroids[k][0];
        const dg = g - centroids[k][1];
        const db = b - centroids[k][2];
        const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
        if (d < bestDist) {
          bestDist = d;
          bestK = k;
        }
      }
      sums[bestK][0] += r;
      sums[bestK][1] += g;
      sums[bestK][2] += b;
      sums[bestK][3] += 1;
    }
    for (let k = 0; k < centroids.length; k++) {
      if (sums[k][3] > 0) {
        centroids[k][0] = sums[k][0] / sums[k][3];
        centroids[k][1] = sums[k][1] / sums[k][3];
        centroids[k][2] = sums[k][2] / sums[k][3];
      }
    }
  }

  // Compute perceptual distance of every pixel to nearest border centroid
  const bgDist = new Float32Array(total);
  let sumBorderDist = 0;
  let borderCnt = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const idx = i * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      let minD = Infinity;
      for (let k = 0; k < centroids.length; k++) {
        const dr = r - centroids[k][0];
        const dg = g - centroids[k][1];
        const db = b - centroids[k][2];
        const d = Math.sqrt(dr * dr * 0.35 + dg * dg * 0.45 + db * db * 0.2);
        if (d < minD) minD = d;
      }
      bgDist[i] = minD;
      if (x < marginX || x >= width - marginX || y < marginY || y >= height - marginY) {
        sumBorderDist += minD;
        borderCnt++;
      }
    }
  }

  const meanBorderVar = borderCnt > 0 ? sumBorderDist / borderCnt : 12;
  const threshold = Math.max(20, Math.min(58, meanBorderVar * 2.35 + 16));

  // Exterior flood-fill from image edges
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (x: number, y: number) => {
    const i = y * width + x;
    if (!visited[i] && bgDist[i] < threshold * 1.15) {
      visited[i] = 1;
      mask[i] = 0;
      queue[tail++] = i;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % width;
    const cy = Math.floor(curr / width);
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      const ni = ny * width + nx;
      if (visited[ni]) continue;
      if (bgDist[ni] < threshold) {
        visited[ni] = 1;
        mask[ni] = 0;
        queue[tail++] = ni;
      }
    }
  }

  // 1-pass morphological majority cleanup to smooth silhouette edges
  const cleaned = new Uint8Array(mask);
  let fgCount = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      let neighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          neighbors += mask[(y + dy) * width + (x + dx)];
        }
      }
      cleaned[i] = neighbors >= 5 ? 1 : 0;
      fgCount += cleaned[i];
    }
  }

  // Fallback if foreground is too tiny (<4%) or fills entire image (>95%)
  if (fgCount < total * 0.04 || fgCount > total * 0.95) {
    // Use soft rounded vignette oval mask for full-bleed photos
    cleaned.fill(1);
    if (isolateSubject && fgCount < total * 0.04) {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const nx = (x / (width - 1)) * 2 - 1;
          const ny = (y / (height - 1)) * 2 - 1;
          cleaned[y * width + x] = nx * nx + ny * ny <= 0.78 ? 1 : 0;
        }
      }
    }
  }

  return cleaned;
}

/**
 * Computes smooth 3D depth map combining silhouette Chamfer distance inflation
 * (organic rounded volume) + shape-from-shading luminance detail.
 */
function computeDepthField(
  rgba: Uint8ClampedArray,
  mask: Uint8Array,
  width: number,
  height: number,
  mode: ReconstructionMode
): Float32Array {
  const total = width * height;
  const dist = new Float32Array(total);
  const INF = 1e6;

  for (let i = 0; i < total; i++) {
    dist[i] = mask[i] ? INF : 0;
  }

  // Zero out outer border if full-frame relief isn't active
  if (mode === 'volumetric') {
    for (let x = 0; x < width; x++) {
      if (mask[x] && mask[(height - 1) * width + x]) {
        // Keep natural border taper
      }
    }
  }

  // Forward Chamfer pass
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (dist[i] === 0) continue;
      let d = dist[i];
      if (x > 0) d = Math.min(d, dist[i - 1] + 1);
      if (y > 0) d = Math.min(d, dist[i - width] + 1);
      if (x > 0 && y > 0) d = Math.min(d, dist[i - width - 1] + 1.4142);
      if (x < width - 1 && y > 0) d = Math.min(d, dist[i - width + 1] + 1.4142);
      dist[i] = d;
    }
  }

  // Backward Chamfer pass
  let maxDist = 1;
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const i = y * width + x;
      if (dist[i] === 0) continue;
      let d = dist[i];
      if (x < width - 1) d = Math.min(d, dist[i + 1] + 1);
      if (y < height - 1) d = Math.min(d, dist[i + width] + 1);
      if (x < width - 1 && y < height - 1) d = Math.min(d, dist[i + width + 1] + 1.4142);
      if (x > 0 && y < height - 1) d = Math.min(d, dist[i + width - 1] + 1.4142);
      dist[i] = d;
      if (d < INF && d > maxDist) maxDist = d;
    }
  }

  // Luminance extraction for shape-from-shading surface detail
  const lum = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    lum[i] = (0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2]) / 255;
  }

  // Smooth luminance to separate macro shading from fine surface detail
  const smoothLum = boxBlur(lum, width, height, 3);
  const depth = new Float32Array(total);
  const radiusCap = Math.max(3, Math.min(maxDist, Math.min(width, height) * 0.28));

  for (let i = 0; i < total; i++) {
    if (!mask[i]) {
      depth[i] = 0;
      continue;
    }
    const normD = Math.min(1, dist[i] / radiusCap);
    // Ellipsoidal dome profile: smooth rounded 3D inflation
    const dome = Math.sqrt(Math.max(0, 1 - Math.pow(1 - normD, 2)));
    const highFreqDetail = lum[i] - smoothLum[i];
    const shadingCue = 0.55 * lum[i] + 1.35 * highFreqDetail;

    if (mode === 'relief') {
      depth[i] = Math.max(0.04, 0.35 * dome + 0.65 * Math.max(0, Math.min(1, shadingCue)));
    } else {
      // Taper detail smoothly to 0 right at the silhouette edge so front/back weld cleanly
      const edgeTaper = Math.min(1, dist[i] / 2.5);
      depth[i] = Math.max(0, dome * 0.78 + shadingCue * 0.24 * edgeTaper);
    }
  }

  // Smooth depth field for organic curvature
  const blurred = boxBlur(depth, width, height, 2);
  for (let i = 0; i < total; i++) {
    if (!mask[i]) blurred[i] = 0;
  }
  return blurred;
}

function boxBlur(src: Float32Array, width: number, height: number, radius: number): Float32Array {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      for (let k = -radius; k <= radius; k++) {
        const nx = Math.min(width - 1, Math.max(0, x + k));
        sum += src[y * width + nx];
        count++;
      }
      tmp[y * width + x] = sum / count;
    }
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      for (let k = -radius; k <= radius; k++) {
        const ny = Math.min(height - 1, Math.max(0, y + k));
        sum += tmp[ny * width + x];
        count++;
      }
      out[y * width + x] = sum / count;
    }
  }

  return out;
}

/**
 * Main entry point: converts an image URI into a complete Three.js 3D Object
 */
export async function generatePhoto3DObject(
  imageUri: string,
  options: PhotoMeshOptions
): Promise<GeneratedSceneResult> {
  const res = getGridResolution(options.quality, options.mode);
  const { rgba, width, height, texture } = await extractImagePixelsAndTexture(imageUri, res);
  const mask = computeForegroundMask(rgba, width, height, options.isolateSubject);
  const depth = computeDepthField(rgba, mask, width, height, options.mode);

  if (options.mode === 'lathe') {
    return buildLatheMesh(rgba, mask, width, height, texture, options.depthStrength);
  }
  if (options.mode === 'voxel') {
    return buildVoxelMesh(rgba, mask, depth, width, height, options.depthStrength);
  }
  if (options.mode === 'relief') {
    return buildReliefMesh(rgba, mask, depth, width, height, texture, options.depthStrength);
  }
  return buildVolumetric360Mesh(rgba, mask, depth, width, height, texture, options.depthStrength);
}

/**
 * Mode 1: Watertight 360° Volumetric Object (Front + Back Inflated Domes + Stitched Skirt)
 */
function buildVolumetric360Mesh(
  rgba: Uint8ClampedArray,
  mask: Uint8Array,
  depth: Float32Array,
  width: number,
  height: number,
  texture: THREE.CanvasTexture,
  depthStrength: number
): GeneratedSceneResult {
  const maxDim = Math.max(width, height);
  const scaleX = (width / maxDim) * 2.0;
  const scaleY = (height / maxDim) * 2.0;
  const zAmp = 0.52 * depthStrength;

  const frontIdxMap = new Int32Array(width * height).fill(-1);
  const backIdxMap = new Int32Array(width * height).fill(-1);

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  // Determine active vertices (vertices touched by at least one foreground pixel neighborhood)
  const activeVert = new Uint8Array(width * height);
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const c00 = mask[y * width + x];
      const c10 = mask[y * width + (x + 1)];
      const c01 = mask[(y + 1) * width + x];
      const c11 = mask[(y + 1) * width + (x + 1)];
      if (c00 || c10 || c01 || c11) {
        activeVert[y * width + x] = 1;
        activeVert[y * width + (x + 1)] = 1;
        activeVert[(y + 1) * width + x] = 1;
        activeVert[(y + 1) * width + (x + 1)] = 1;
      }
    }
  }

  let vertCounter = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!activeVert[i]) continue;

      const u = x / (width - 1);
      const v = 1 - y / (height - 1);
      const px = (u - 0.5) * scaleX;
      const py = (v - 0.5) * scaleY;
      const dz = mask[i] ? depth[i] * zAmp : 0;

      // Pull silhouette-edge UVs 1px inward toward foreground interior to avoid background halo
      let sampleX = x;
      let sampleY = y;
      if (!mask[i]) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = Math.min(width - 1, Math.max(0, x + dx));
            const ny = Math.min(height - 1, Math.max(0, y + dy));
            if (mask[ny * width + nx]) {
              sampleX = nx;
              sampleY = ny;
              break;
            }
          }
        }
      }
      const texU = sampleX / (width - 1);
      const texV = 1 - sampleY / (height - 1);

      const pIdx = (sampleY * width + sampleX) * 4;
      const r = rgba[pIdx] / 255;
      const g = rgba[pIdx + 1] / 255;
      const b = rgba[pIdx + 2] / 255;

      // Front vertex
      frontIdxMap[i] = vertCounter++;
      positions.push(px, py, dz);
      uvs.push(texU, texV);
      colors.push(r, g, b);

      // Back vertex (slightly softer dome so back is rounded & natural)
      backIdxMap[i] = vertCounter++;
      positions.push(px, py, -dz * 0.85);
      uvs.push(texU, texV);
      colors.push(r * 0.92, g * 0.92, b * 0.94);
    }
  }

  const isCellActive = (cx: number, cy: number): boolean => {
    if (cx < 0 || cx >= width - 1 || cy < 0 || cy >= height - 1) return false;
    const c00 = mask[cy * width + cx];
    const c10 = mask[cy * width + (cx + 1)];
    const c01 = mask[(cy + 1) * width + cx];
    const c11 = mask[(cy + 1) * width + (cx + 1)];
    return c00 + c10 + c01 + c11 >= 2;
  };

  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      if (!isCellActive(x, y)) continue;

      const iTL = y * width + x;
      const iTR = y * width + (x + 1);
      const iBL = (y + 1) * width + x;
      const iBR = (y + 1) * width + (x + 1);

      const fTL = frontIdxMap[iTL];
      const fTR = frontIdxMap[iTR];
      const fBL = frontIdxMap[iBL];
      const fBR = frontIdxMap[iBR];

      // Front faces (+Z CCW)
      indices.push(fTL, fBL, fTR);
      indices.push(fTR, fBL, fBR);

      const bTL = backIdxMap[iTL];
      const bTR = backIdxMap[iTR];
      const bBL = backIdxMap[iBL];
      const bBR = backIdxMap[iBR];

      // Back faces (-Z CCW)
      indices.push(bTL, bTR, bBL);
      indices.push(bTR, bBR, bBL);

      // Watertight boundary skirt stitching where adjacent cell is inactive
      if (!isCellActive(x, y - 1)) {
        // Top boundary edge: TL -> TR
        indices.push(fTL, fTR, bTR);
        indices.push(fTL, bTR, bTL);
      }
      if (!isCellActive(x, y + 1)) {
        // Bottom boundary edge: BR -> BL
        indices.push(fBR, fBL, bBL);
        indices.push(fBR, bBL, bBR);
      }
      if (!isCellActive(x - 1, y)) {
        // Left boundary edge: BL -> TL
        indices.push(fBL, fTL, bTL);
        indices.push(fBL, bTL, bBL);
      }
      if (!isCellActive(x + 1, y)) {
        // Right boundary edge: TR -> BR
        indices.push(fTR, fBR, bBR);
        indices.push(fTR, bBR, bTR);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.center();

  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.42,
    metalness: 0.08,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'PhotoVolumetricMesh';
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const group = new THREE.Group();
  group.name = 'Forge3DModel';
  group.add(mesh);

  return {
    object: group,
    vertices: positions.length / 3,
    triangles: indices.length / 3,
  };
}

/**
 * Mode 2: Solid 3D Bas-Relief Plaque (Watertight & 3D Printable)
 */
function buildReliefMesh(
  rgba: Uint8ClampedArray,
  mask: Uint8Array,
  depth: Float32Array,
  width: number,
  height: number,
  texture: THREE.CanvasTexture,
  depthStrength: number
): GeneratedSceneResult {
  const maxDim = Math.max(width, height);
  const scaleX = (width / maxDim) * 2.0;
  const scaleY = (height / maxDim) * 2.0;
  const baseZ = -0.12;
  const reliefAmp = 0.42 * depthStrength;

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  // Front grid: 0 .. width*height - 1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const u = x / (width - 1);
      const v = 1 - y / (height - 1);
      const px = (u - 0.5) * scaleX;
      const py = (v - 0.5) * scaleY;
      const z = (mask[i] ? depth[i] : 0.03) * reliefAmp;

      const idx = i * 4;
      positions.push(px, py, z);
      uvs.push(u, v);
      colors.push(rgba[idx] / 255, rgba[idx + 1] / 255, rgba[idx + 2] / 255);
    }
  }

  // Back flat base grid: offset = width*height
  const backOffset = width * height;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      const v = 1 - y / (height - 1);
      const px = (u - 0.5) * scaleX;
      const py = (v - 0.5) * scaleY;
      positions.push(px, py, baseZ);
      uvs.push(u, v);
      colors.push(0.18, 0.2, 0.25);
    }
  }

  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const tl = y * width + x;
      const tr = tl + 1;
      const bl = (y + 1) * width + x;
      const br = bl + 1;

      indices.push(tl, bl, tr);
      indices.push(tr, bl, br);

      indices.push(backOffset + tl, backOffset + tr, backOffset + bl);
      indices.push(backOffset + tr, backOffset + br, backOffset + bl);
    }
  }

  // Stitch 4 side walls
  for (let x = 0; x < width - 1; x++) {
    const f0 = x;
    const f1 = x + 1;
    indices.push(f0, f1, backOffset + f1);
    indices.push(f0, backOffset + f1, backOffset + f0);

    const bRow = (height - 1) * width;
    const bf0 = bRow + x + 1;
    const bf1 = bRow + x;
    indices.push(bf0, bf1, backOffset + bf1);
    indices.push(bf0, backOffset + bf1, backOffset + bf0);
  }

  for (let y = 0; y < height - 1; y++) {
    const l0 = (y + 1) * width;
    const l1 = y * width;
    indices.push(l0, l1, backOffset + l1);
    indices.push(l0, backOffset + l1, backOffset + l0);

    const r0 = y * width + (width - 1);
    const r1 = (y + 1) * width + (width - 1);
    indices.push(r0, r1, backOffset + r1);
    indices.push(r0, backOffset + r1, backOffset + r0);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.center();

  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.45,
    metalness: 0.1,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'PhotoReliefMesh';
  const group = new THREE.Group();
  group.name = 'Forge3DModel';
  group.add(mesh);

  return {
    object: group,
    vertices: positions.length / 3,
    triangles: indices.length / 3,
  };
}

/**
 * Mode 3: 360° Symmetrical Rotational Lathe Reconstruction
 */
function buildLatheMesh(
  rgba: Uint8ClampedArray,
  mask: Uint8Array,
  width: number,
  height: number,
  texture: THREE.CanvasTexture,
  depthStrength: number
): GeneratedSceneResult {
  const radialSegs = 64;
  const radii = new Float32Array(height);
  const rowLeftU = new Float32Array(height).fill(0.45);
  const rowRightU = new Float32Array(height).fill(0.55);
  const rowColors: [number, number, number][] = [];

  let minY = height - 1;
  let maxY = 0;

  for (let y = 0; y < height; y++) {
    let left = width;
    let right = -1;
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;

    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (mask[i]) {
        if (x < left) left = x;
        if (x > right) right = x;
        const idx = i * 4;
        rSum += rgba[idx] / 255;
        gSum += rgba[idx + 1] / 255;
        bSum += rgba[idx + 2] / 255;
        count++;
      }
    }

    if (right >= left && count > 0) {
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      radii[y] = ((right - left + 1) / width) * 0.95 * Math.sqrt(depthStrength);
      rowLeftU[y] = left / Math.max(1, width - 1);
      rowRightU[y] = right / Math.max(1, width - 1);
      rowColors.push([rSum / count, gSum / count, bSum / count]);
    } else {
      radii[y] = 0;
      rowColors.push([0.5, 0.5, 0.55]);
    }
  }

  if (maxY <= minY + 3) {
    minY = Math.floor(height * 0.1);
    maxY = Math.floor(height * 0.9);
    for (let y = minY; y <= maxY; y++) {
      const t = (y - minY) / (maxY - minY);
      radii[y] = 0.35 + 0.2 * Math.sin(t * Math.PI);
    }
  }

  // Smooth profile radii
  const smoothR = new Float32Array(height);
  for (let y = minY; y <= maxY; y++) {
    let s = 0;
    let c = 0;
    for (let k = -2; k <= 2; k++) {
      const ny = Math.min(maxY, Math.max(minY, y + k));
      s += radii[ny];
      c++;
    }
    smoothR[y] = Math.max(0.02, s / c);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const rows = maxY - minY + 1;
  const spanY = Math.max(1, maxY - minY);

  for (let ry = 0; ry < rows; ry++) {
    const yImg = minY + ry;
    const v = 1 - ry / (rows - 1);
    const py = (0.5 - (yImg - minY) / spanY) * 1.9;
    const r = smoothR[yImg];
    const [cr, cg, cb] = rowColors[yImg];

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const theta = u * Math.PI * 2;
      const px = Math.cos(theta) * r;
      const pz = Math.sin(theta) * r;

      positions.push(px, py, pz);
      // Sample strictly inside the segmented silhouette [leftU, rightU] so background never bleeds!
      const midU = (rowLeftU[yImg] + rowRightU[yImg]) * 0.5;
      const halfSpanU = Math.max(0.01, (rowRightU[yImg] - rowLeftU[yImg]) * 0.5);
      const texU = midU + halfSpanU * 0.78 * Math.cos(theta);
      const texV = 1 - yImg / (height - 1);
      uvs.push(texU, texV);
      colors.push(cr, cg, cb);
    }
  }

  const stride = radialSegs + 1;
  for (let ry = 0; ry < rows - 1; ry++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = ry * stride + s;
      const b = a + 1;
      const c = (ry + 1) * stride + s;
      const d = c + 1;

      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Top & bottom center caps
  const topCenterIdx = positions.length / 3;
  const topPy = 0.5 * 1.9;
  positions.push(0, topPy, 0);
  uvs.push(0.5, 1 - minY / (height - 1));
  colors.push(...rowColors[minY]);
  for (let s = 0; s < radialSegs; s++) {
    indices.push(topCenterIdx, s + 1, s);
  }

  const botCenterIdx = positions.length / 3;
  const botPy = -0.5 * 1.9;
  positions.push(0, botPy, 0);
  uvs.push(0.5, 1 - maxY / (height - 1));
  colors.push(...rowColors[maxY]);
  const lastRowOffset = (rows - 1) * stride;
  for (let s = 0; s < radialSegs; s++) {
    indices.push(botCenterIdx, lastRowOffset + s, lastRowOffset + s + 1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.center();

  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.35,
    metalness: 0.12,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'PhotoLatheMesh';
  const group = new THREE.Group();
  group.name = 'Forge3DModel';
  group.add(mesh);

  return {
    object: group,
    vertices: positions.length / 3,
    triangles: indices.length / 3,
  };
}

/**
 * Mode 4: Face-Culled 3D Voxelized Sculpture
 */
function buildVoxelMesh(
  rgba: Uint8ClampedArray,
  mask: Uint8Array,
  depth: Float32Array,
  width: number,
  height: number,
  depthStrength: number
): GeneratedSceneResult {
  const maxDim = Math.max(width, height);
  const depthSlices = Math.max(8, Math.round(maxDim * 0.42 * depthStrength));
  const halfZ = Math.floor(depthSlices / 2);
  const voxelSize = 2.0 / maxDim;

  const grid = new Uint8Array(width * height * depthSlices);
  const voxIndex = (x: number, y: number, z: number) => (z * height + y) * width + x;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!mask[i]) continue;
      const halfSpan = Math.max(0, Math.round(depth[i] * halfZ));
      for (let dz = -halfSpan; dz <= halfSpan; dz++) {
        const z = halfZ + dz;
        if (z >= 0 && z < depthSlices) {
          grid[voxIndex(x, y, z)] = 1;
        }
      }
    }
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const isSolid = (x: number, y: number, z: number): boolean => {
    if (x < 0 || x >= width || y < 0 || y >= height || z < 0 || z >= depthSlices) return false;
    return grid[voxIndex(x, y, z)] === 1;
  };

  const faces: {
    dir: [number, number, number];
    corners: [number, number, number][];
  }[] = [
    {
      dir: [0, 0, 1],
      corners: [
        [0, 0, 1],
        [1, 0, 1],
        [1, 1, 1],
        [0, 1, 1],
      ],
    },
    {
      dir: [0, 0, -1],
      corners: [
        [1, 0, 0],
        [0, 0, 0],
        [0, 1, 0],
        [1, 1, 0],
      ],
    },
    {
      dir: [1, 0, 0],
      corners: [
        [1, 0, 1],
        [1, 0, 0],
        [1, 1, 0],
        [1, 1, 1],
      ],
    },
    {
      dir: [-1, 0, 0],
      corners: [
        [0, 0, 0],
        [0, 0, 1],
        [0, 1, 1],
        [0, 1, 0],
      ],
    },
    {
      dir: [0, 1, 0],
      corners: [
        [0, 1, 1],
        [1, 1, 1],
        [1, 1, 0],
        [0, 1, 0],
      ],
    },
    {
      dir: [0, -1, 0],
      corners: [
        [0, 0, 0],
        [1, 0, 0],
        [1, 0, 1],
        [0, 0, 1],
      ],
    },
  ];

  for (let z = 0; z < depthSlices; z++) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!isSolid(x, y, z)) continue;
        const pIdx = (y * width + x) * 4;
        const cr = rgba[pIdx] / 255;
        const cg = rgba[pIdx + 1] / 255;
        const cb = rgba[pIdx + 2] / 255;

        const wx = (x - width / 2) * voxelSize;
        const wy = (height / 2 - 1 - y) * voxelSize;
        const wz = (z - halfZ) * voxelSize;

        for (const face of faces) {
          const [dx, dy, dz] = face.dir;
          // Note wy is inverted from image y: +Y world corresponds to y-1 in image
          const imgNy = y - dy;
          if (isSolid(x + dx, imgNy, z + dz)) continue;

          const baseV = positions.length / 3;
          for (const [cx, cy, cz] of face.corners) {
            positions.push(wx + cx * voxelSize, wy + cy * voxelSize, wz + cz * voxelSize);
            normals.push(dx, dy, dz);
            colors.push(cr, cg, cb);
          }
          indices.push(baseV, baseV + 1, baseV + 2);
          indices.push(baseV, baseV + 2, baseV + 3);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.center();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.48,
    metalness: 0.08,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'PhotoVoxelMesh';
  const group = new THREE.Group();
  group.name = 'Forge3DModel';
  group.add(mesh);

  return {
    object: group,
    vertices: positions.length / 3,
    triangles: indices.length / 3,
  };
}
