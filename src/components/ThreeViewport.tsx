import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { COLORS } from '@/constants/theme';
import { exportObject3D, ExportFormat, ExportPayload } from '@/engine/exporters';
import { generatePhoto3DObject } from '@/engine/photoToMesh';
import { generateText3DObject } from '@/engine/textToMesh';
import { buildNativeThreeHtml } from '@/engine/webviewHtml';
import { LightingPreset, Model3DRecord, ModelStats, RenderShading } from '@/types/models';

export interface ThreeViewportHandle {
  resetCamera: () => void;
  exportModel: (format: ExportFormat) => Promise<ExportPayload>;
  captureSnapshot: () => Promise<string>;
}

interface ThreeViewportProps {
  model: Model3DRecord | null;
  shading: RenderShading;
  lighting: LightingPreset;
  autoRotate: boolean;
  showGrid: boolean;
  onStatsReady?: (stats: ModelStats) => void;
  onError?: (err: string) => void;
}

export const ThreeViewport = forwardRef<ThreeViewportHandle, ThreeViewportProps>((props, ref) => {
  if (Platform.OS === 'web') {
    return <WebThreeViewport {...props} ref={ref} />;
  }
  return <NativeWebViewThreeViewport {...props} ref={ref} />;
});

ThreeViewport.displayName = 'ThreeViewport';

/**
 * Direct Three.js WebGL2 Canvas for Expo Web (Zero external CDN dependencies, instant 60fps)
 */
const WebThreeViewport = forwardRef<ThreeViewportHandle, ThreeViewportProps>(
  ({ model, shading, lighting, autoRotate, showGrid, onStatsReady, onError }, ref) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [busy, setBusy] = useState(false);

    const engineRef = useRef<{
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      renderer: THREE.WebGLRenderer;
      controls: OrbitControls;
      grid: THREE.GridHelper;
      keyLight: THREE.DirectionalLight;
      fillLight: THREE.DirectionalLight;
      rimLight: THREE.DirectionalLight;
      currentRoot: THREE.Object3D | null;
      pointsOverlay: THREE.Object3D | null;
      originalMaterials: WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>;
    } | null>(null);

    const applyShadingToScene = (mode: RenderShading) => {
      const eng = engineRef.current;
      if (!eng || !eng.currentRoot) return;

      if (eng.pointsOverlay) {
        eng.scene.remove(eng.pointsOverlay);
        eng.pointsOverlay = null;
      }

      if (mode === 'points') {
        eng.currentRoot.visible = false;
        const ptsGroup = new THREE.Group();
        ptsGroup.scale.copy(eng.currentRoot.scale);
        ptsGroup.position.copy(eng.currentRoot.position);
        eng.currentRoot.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            const hasVertColor = Boolean(mesh.geometry.getAttribute('color'));
            const pMat = new THREE.PointsMaterial({
              size: 0.028,
              vertexColors: hasVertColor,
              color: hasVertColor ? 0xffffff : 0x38bdf8,
            });
            const pts = new THREE.Points(mesh.geometry, pMat);
            pts.position.copy(mesh.position);
            pts.rotation.copy(mesh.rotation);
            pts.scale.copy(mesh.scale);
            ptsGroup.add(pts);
          }
        });
        eng.pointsOverlay = ptsGroup;
        eng.scene.add(ptsGroup);
        return;
      }

      eng.currentRoot.visible = true;
      eng.currentRoot.traverse((child) => {
        if (!(child as THREE.Mesh).isMesh) return;
        const mesh = child as THREE.Mesh;
        if (!eng.originalMaterials.has(mesh)) {
          eng.originalMaterials.set(mesh, mesh.material);
        }
        const orig = eng.originalMaterials.get(mesh)!;

        if (mode === 'clay') {
          mesh.material = new THREE.MeshStandardMaterial({
            color: 0xd8dee9,
            roughness: 0.52,
            metalness: 0.08,
          });
        } else if (mode === 'wireframe') {
          mesh.material = new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            wireframe: true,
            roughness: 0.3,
          });
        } else if (mode === 'normals') {
          mesh.material = new THREE.MeshNormalMaterial();
        } else {
          mesh.material = orig;
        }
      });
    };

    // Initialize WebGL Scene once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const width = container.clientWidth || 360;
      const height = container.clientHeight || 360;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x090d18);

      const camera = new THREE.PerspectiveCamera(45, width / height, 0.05, 100);
      const initZ = width / height < 0.85 ? 4.15 : 3.2;
      camera.position.set(0, 0.65, initZ);

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;

      container.innerHTML = '';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.outline = 'none';
      container.appendChild(renderer.domElement);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.minDistance = 0.75;
      controls.maxDistance = 12;
      controls.autoRotate = autoRotate;
      controls.autoRotateSpeed = 1.6;

      const grid = new THREE.GridHelper(6, 20, 0x334155, 0x1e293b);
      grid.position.y = -1.08;
      scene.add(grid);

      const ambient = new THREE.AmbientLight(0xffffff, 0.88);
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.95);
      keyLight.position.set(3.2, 5, 4);
      const fillLight = new THREE.DirectionalLight(0x6366f1, 0.82);
      fillLight.position.set(-4, 2, -2);
      const rimLight = new THREE.DirectionalLight(0x22d3ee, 0.75);
      rimLight.position.set(0, -3, -4);
      scene.add(ambient, keyLight, fillLight, rimLight);

      engineRef.current = {
        scene,
        camera,
        renderer,
        controls,
        grid,
        keyLight,
        fillLight,
        rimLight,
        currentRoot: null,
        pointsOverlay: null,
        originalMaterials: new WeakMap(),
      };

      let rafId = 0;
      const animate = () => {
        rafId = requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
      };
      animate();

      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const cw = entry.contentRect.width;
          const ch = entry.contentRect.height;
          if (cw > 0 && ch > 0) {
            camera.aspect = cw / ch;
            camera.updateProjectionMatrix();
            renderer.setSize(cw, ch);
          }
        }
      });
      ro.observe(container);

      return () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        controls.dispose();
        renderer.dispose();
        engineRef.current = null;
      };
    }, []);

    // Build / Load 3D Model when model geometry inputs change
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;

      let cancelled = false;

      const build = async () => {
        if (eng.pointsOverlay) {
          eng.scene.remove(eng.pointsOverlay);
          eng.pointsOverlay = null;
        }
        if (eng.currentRoot) {
          eng.scene.remove(eng.currentRoot);
          eng.currentRoot = null;
        }

        if (!model) return;

        setBusy(true);
        const t0 = performance.now();

        try {
          let generatedObj: THREE.Object3D | null = null;
          let vertices = 0;
          let triangles = 0;

          if (model.glbUrl) {
            const loader = new GLTFLoader();
            const gltf = await loader.loadAsync(model.glbUrl);
            const root = gltf.scene;
            const box = new THREE.Box3().setFromObject(root);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const s = 1.9 / Math.max(size.x, size.y, size.z, 0.001);
            root.position.sub(center.multiplyScalar(s));
            root.scale.setScalar(s);
            root.traverse((c) => {
              if ((c as THREE.Mesh).isMesh) {
                const g = (c as THREE.Mesh).geometry;
                const p = g.getAttribute('position');
                if (p) vertices += p.count;
                triangles += g.index ? g.index.count / 3 : p ? p.count / 3 : 0;
              }
            });
            generatedObj = root;
          } else if (model.sourceType === 'text' && !model.imageDataUri) {
            const res = generateText3DObject(model.prompt || model.name, model.quality);
            generatedObj = res.object;
            vertices = res.vertices;
            triangles = res.triangles;
          } else if (model.imageDataUri) {
            const res = await generatePhoto3DObject(model.imageDataUri, {
              mode: model.reconstructionMode,
              quality: model.quality,
              depthStrength: model.depthStrength,
              isolateSubject: model.isolateSubject,
            });
            generatedObj = res.object;
            vertices = res.vertices;
            triangles = res.triangles;
          }

          if (cancelled || !generatedObj) return;

          eng.currentRoot = generatedObj;
          eng.originalMaterials = new WeakMap();
          const mc = model.materialConfig;
          eng.currentRoot.scale.multiply(
            new THREE.Vector3(mc.scale, mc.scale, mc.scale * mc.extrusionMultiplier)
          );

          eng.scene.add(eng.currentRoot);
          applyShadingToScene(shading);

          const elapsed = Math.max(1, Math.round(performance.now() - t0));
          onStatsReady?.({
            vertices: Math.round(vertices),
            triangles: Math.round(triangles),
            generationMs: elapsed,
          });
        } catch (err: any) {
          if (!cancelled) {
            onError?.(err?.message || 'Failed to construct 3D model');
          }
        } finally {
          if (!cancelled) setBusy(false);
        }
      };

      build();

      return () => {
        cancelled = true;
      };
    }, [
      model?.id,
      model?.glbUrl,
      model?.imageDataUri,
      model?.prompt,
      model?.reconstructionMode,
      model?.quality,
      model?.depthStrength,
      model?.isolateSubject,
    ]);

    // Sync real-time scene controls, lighting, shading & material sliders
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;

      eng.controls.autoRotate = autoRotate;
      eng.grid.visible = showGrid;

      if (lighting === 'sunset') {
        eng.scene.background = new THREE.Color(0x160c18);
        eng.keyLight.color.setHex(0xfb923c);
        eng.fillLight.color.setHex(0xe11d48);
        eng.rimLight.color.setHex(0xfacc15);
      } else if (lighting === 'cyber') {
        eng.scene.background = new THREE.Color(0x050814);
        eng.keyLight.color.setHex(0x22d3ee);
        eng.fillLight.color.setHex(0xc026d3);
        eng.rimLight.color.setHex(0x6366f1);
      } else if (lighting === 'daylight') {
        eng.scene.background = new THREE.Color(0x111927);
        eng.keyLight.color.setHex(0xffffff);
        eng.fillLight.color.setHex(0x93c5fd);
        eng.rimLight.color.setHex(0xe2e8f0);
      } else {
        eng.scene.background = new THREE.Color(0x090d18);
        eng.keyLight.color.setHex(0xffffff);
        eng.fillLight.color.setHex(0x6366f1);
        eng.rimLight.color.setHex(0x22d3ee);
      }

      applyShadingToScene(shading);

      if (eng.currentRoot && model?.materialConfig) {
        const mc = model.materialConfig;
        eng.currentRoot.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            const mat = (c as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat && typeof mat.roughness === 'number' && shading === 'textured') {
              mat.roughness = mc.roughness;
              mat.metalness = mc.metalness;
            }
          }
        });
      }
    }, [autoRotate, showGrid, lighting, shading, model?.materialConfig]);

    useImperativeHandle(ref, () => ({
      resetCamera: () => {
        const eng = engineRef.current;
        if (!eng) return;
        const z = eng.camera.aspect < 0.85 ? 4.15 : 3.2;
        eng.camera.position.set(0, 0.65, z);
        eng.controls.target.set(0, 0, 0);
        eng.controls.update();
      },
      exportModel: async (format: ExportFormat) => {
        const eng = engineRef.current;
        if (!eng || !eng.currentRoot) {
          throw new Error('No active 3D model to export');
        }
        return exportObject3D(eng.currentRoot, model?.name || 'forge3d-model', format);
      },
      captureSnapshot: async () => {
        const eng = engineRef.current;
        if (!eng) throw new Error('Viewport not initialized');
        eng.renderer.render(eng.scene, eng.camera);
        return eng.renderer.domElement.toDataURL('image/png');
      },
    }));

    return (
      <View style={styles.container}>
        <div
          ref={mountRef}
          data-testid="three-webgl-viewport"
          style={{ width: '100%', height: '100%', position: 'relative', touchAction: 'none' }}
        />
        {busy && (
          <View style={styles.busyOverlay}>
            <ActivityIndicator size="large" color={COLORS.accent} />
            <Text style={styles.busyText}>Synthesizing 3D Mesh Geometry...</Text>
          </View>
        )}
      </View>
    );
  }
);

WebThreeViewport.displayName = 'WebThreeViewport';

/**
 * Hardware-accelerated WebGL2 Three.js View for iOS & Android via react-native-webview
 */
const NativeWebViewThreeViewport = forwardRef<ThreeViewportHandle, ThreeViewportProps>(
  ({ model, shading, lighting, autoRotate, showGrid, onStatsReady, onError }, ref) => {
    const webViewRef = useRef<WebView<Record<string, unknown>> | null>(null);
    const [ready, setReady] = useState(false);
    const html = useMemo(() => buildNativeThreeHtml(), []);

    const pendingExportRef = useRef<{
      resolve: (p: ExportPayload) => void;
      reject: (e: Error) => void;
    } | null>(null);

    const pendingSnapRef = useRef<{
      resolve: (uri: string) => void;
      reject: (e: Error) => void;
    } | null>(null);

    const sendCommand = (cmd: Record<string, unknown>) => {
      if (!webViewRef.current) return;
      const serialized = JSON.stringify(cmd);
      webViewRef.current.injectJavaScript(
        `window.handleRNCommand && window.handleRNCommand(${serialized}); true;`
      );
    };

    useEffect(() => {
      if (!ready || !model) return;
      sendCommand({ type: 'loadModel', model });
    }, [
      ready,
      model?.id,
      model?.glbUrl,
      model?.imageDataUri,
      model?.prompt,
      model?.reconstructionMode,
      model?.quality,
      model?.depthStrength,
      model?.isolateSubject,
    ]);

    useEffect(() => {
      if (!ready) return;
      sendCommand({
        type: 'updateScene',
        shading,
        lighting,
        autoRotate,
        showGrid,
        materialConfig: model?.materialConfig,
      });
    }, [ready, shading, lighting, autoRotate, showGrid, model?.materialConfig]);

    useImperativeHandle(ref, () => ({
      resetCamera: () => sendCommand({ type: 'resetCamera' }),
      exportModel: (format: ExportFormat) =>
        new Promise<ExportPayload>((resolve, reject) => {
          pendingExportRef.current = { resolve, reject };
          sendCommand({ type: 'export', format });
        }),
      captureSnapshot: () =>
        new Promise<string>((resolve, reject) => {
          pendingSnapRef.current = { resolve, reject };
          sendCommand({ type: 'snapshot' });
        }),
    }));

    return (
      <View style={styles.container}>
        <WebView<Record<string, unknown>>
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html }}
          style={styles.webview}
          javaScriptEnabled
          domStorageEnabled
          scrollEnabled={false}
          bounces={false}
          onMessage={(event: WebViewMessageEvent) => {
            try {
              const msg = JSON.parse(event.nativeEvent.data);
              if (msg.type === 'ready') {
                setReady(true);
              } else if (msg.type === 'stats') {
                onStatsReady?.({
                  vertices: msg.vertices,
                  triangles: msg.triangles,
                  generationMs: msg.generationMs,
                });
              } else if (msg.type === 'exportResult' && pendingExportRef.current) {
                pendingExportRef.current.resolve(msg.payload);
                pendingExportRef.current = null;
              } else if (msg.type === 'snapshotResult' && pendingSnapRef.current) {
                pendingSnapRef.current.resolve(msg.dataUrl);
                pendingSnapRef.current = null;
              } else if (msg.type === 'error') {
                pendingExportRef.current?.reject(new Error(msg.message));
                pendingExportRef.current = null;
                pendingSnapRef.current?.reject(new Error(msg.message));
                pendingSnapRef.current = null;
                onError?.(msg.message);
              }
            } catch {
              // Ignore malformed events
            }
          }}
        />
      </View>
    );
  }
);

NativeWebViewThreeViewport.displayName = 'NativeWebViewThreeViewport';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090D18',
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: '#090D18',
  },
  busyOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(7, 10, 18, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  busyText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
});
