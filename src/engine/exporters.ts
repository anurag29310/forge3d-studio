import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';

export type ExportFormat = 'glb' | 'obj' | 'stl';

export interface ExportPayload {
  filename: string;
  mimeType: string;
  base64: string;
  isBinary: boolean;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return btoa(binary);
}

function stringToBase64(text: string): string {
  return btoa(unescape(encodeURIComponent(text)));
}

export async function exportObject3D(
  object: THREE.Object3D,
  baseName: string,
  format: ExportFormat
): Promise<ExportPayload> {
  const safeName =
    baseName
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'forge3d-model';

  if (format === 'obj') {
    const exporter = new OBJExporter();
    const objText = exporter.parse(object);
    return {
      filename: `${safeName}.obj`,
      mimeType: 'model/obj',
      base64: stringToBase64(objText),
      isBinary: false,
    };
  }

  if (format === 'stl') {
    const exporter = new STLExporter();
    const result = exporter.parse(object, { binary: true }) as DataView;
    const ab = result.buffer.slice(result.byteOffset, result.byteOffset + result.byteLength) as ArrayBuffer;
    return {
      filename: `${safeName}.stl`,
      mimeType: 'model/stl',
      base64: arrayBufferToBase64(ab),
      isBinary: true,
    };
  }

  // Default: Binary GLB (glTF 2.0) with embedded textures & materials
  const gltfExporter = new GLTFExporter();
  const glbBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    gltfExporter.parse(
      object,
      (res) => {
        if (res instanceof ArrayBuffer) {
          resolve(res);
        } else {
          const json = JSON.stringify(res);
          const enc = new TextEncoder().encode(json);
          resolve(enc.buffer as ArrayBuffer);
        }
      },
      (err) => reject(err),
      { binary: true }
    );
  });

  return {
    filename: `${safeName}.glb`,
    mimeType: 'model/gltf-binary',
    base64: arrayBufferToBase64(glbBuffer),
    isBinary: true,
  };
}
