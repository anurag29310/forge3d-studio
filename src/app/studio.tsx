import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ThreeViewport, ThreeViewportHandle } from '@/components/ThreeViewport';
import { COLORS } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { ExportFormat } from '@/engine/exporters';
import { saveAndShareExport } from '@/services/fileExportService';
import { LightingPreset, RenderShading } from '@/types/models';

const SHADING_OPTIONS: { id: RenderShading; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'textured', label: 'Textured', icon: 'color-palette-outline' },
  { id: 'clay', label: 'Clay', icon: 'ellipse-outline' },
  { id: 'wireframe', label: 'Wireframe', icon: 'git-network-outline' },
  { id: 'normals', label: 'Normals', icon: 'prism-outline' },
  { id: 'points', label: 'Points', icon: 'apps-outline' },
];

const LIGHTING_OPTIONS: { id: LightingPreset; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'cyber', label: 'Cyber' },
  { id: 'daylight', label: 'Daylight' },
];

export default function StudioViewerScreen() {
  const router = useRouter();
  const {
    activeModel,
    settings,
    updateModelStats,
    updateModelMaterial,
  } = useApp();

  const viewportRef = useRef<ThreeViewportHandle | null>(null);

  const [shading, setShading] = useState<RenderShading>('textured');
  const [lighting, setLighting] = useState<LightingPreset>('studio');
  const [autoRotate, setAutoRotate] = useState<boolean>(settings.autoRotateDefault);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [panelTab, setPanelTab] = useState<'view' | 'material' | 'export'>('view');
  const [exportingFormat, setExportingFormat] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const handleExport = async (format: ExportFormat) => {
    if (!viewportRef.current || !activeModel || exportingFormat) return;
    setExportingFormat(format);
    try {
      const payload = await viewportRef.current.exportModel(format);
      await saveAndShareExport(payload);
      showToast(`Exported ${payload.filename} successfully!`);
    } catch (err: any) {
      Alert.alert('Export Error', err?.message || 'Failed to export 3D file');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleSnapshot = async () => {
    if (!viewportRef.current || !activeModel) return;
    try {
      const dataUrl = await viewportRef.current.captureSnapshot();
      const base64 = dataUrl.split(',')[1] || '';
      const safe = activeModel.name.toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || 'render';
      await saveAndShareExport({
        filename: `${safe}-render.png`,
        mimeType: 'image/png',
        base64,
        isBinary: true,
      });
      showToast('Saved HD 3D Render PNG!');
    } catch (err: any) {
      Alert.alert('Snapshot Error', err?.message || 'Could not capture render');
    }
  };

  if (!activeModel) {
    return (
      <SafeAreaView style={styles.emptySafe}>
        <Ionicons name="cube-outline" size={56} color={COLORS.textMuted} />
        <Text style={styles.emptyTitle}>No Active 3D Model</Text>
        <Text style={styles.emptySub}>
          Open the Camera to capture an object or generate one from text!
        </Text>
        <Pressable style={styles.emptyBtn} onPress={() => router.push('/camera')}>
          <Ionicons name="camera" size={18} color="#0F172A" />
          <Text style={styles.emptyBtnText}>Open Camera Scanner</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const mc = activeModel.materialConfig;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Interactive 3D Viewport Area */}
      <View style={styles.viewportContainer}>
        <ThreeViewport
          ref={viewportRef}
          model={activeModel}
          shading={shading}
          lighting={lighting}
          autoRotate={autoRotate}
          showGrid={showGrid}
          onStatsReady={(stats) => updateModelStats(activeModel.id, stats)}
          onError={(msg) => showToast(msg)}
        />

        {/* Top Left Model Info HUD */}
        <View style={styles.hudTopLeft} pointerEvents="box-none">
          <View style={styles.hudPill}>
            <View style={styles.liveDot} />
            <Text style={styles.hudModelName} numberOfLines={1}>
              {activeModel.name}
            </Text>
          </View>
          <View style={styles.hudStatsPill}>
            <Text style={styles.hudStatsText}>
              {activeModel.stats.vertices.toLocaleString()} verts •{' '}
              {activeModel.stats.triangles.toLocaleString()} tris •{' '}
              {activeModel.reconstructionMode.toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Right Floating Viewport Controls */}
        <View style={styles.hudRightRail}>
          <Pressable
            testID="toggle-autorotate-btn"
            style={[styles.railBtn, autoRotate && styles.railBtnActive]}
            onPress={() => setAutoRotate((v) => !v)}
          >
            <Ionicons
              name="sync"
              size={18}
              color={autoRotate ? COLORS.accent : COLORS.textSecondary}
            />
          </Pressable>
          <Pressable
            style={[styles.railBtn, showGrid && styles.railBtnActive]}
            onPress={() => setShowGrid((v) => !v)}
          >
            <Ionicons
              name="grid-outline"
              size={18}
              color={showGrid ? COLORS.accent : COLORS.textSecondary}
            />
          </Pressable>
          <Pressable
            style={styles.railBtn}
            onPress={() => viewportRef.current?.resetCamera()}
          >
            <Ionicons name="locate-outline" size={19} color={COLORS.text} />
          </Pressable>
          <Pressable style={styles.railBtn} onPress={handleSnapshot}>
            <Ionicons name="camera-outline" size={19} color={COLORS.text} />
          </Pressable>
        </View>

        {toast && (
          <View style={styles.toastBanner}>
            <Ionicons name="checkmark-circle" size={16} color={COLORS.success} />
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        )}
      </View>

      {/* Bottom Studio Control Deck */}
      <View style={styles.controlDeck}>
        <View style={styles.deckTabs}>
          {(
            [
              { id: 'view', label: 'Shading & Light', icon: 'eye-outline' },
              { id: 'material', label: 'Material & Depth', icon: 'options-outline' },
              { id: 'export', label: 'Export 3D', icon: 'download-outline' },
            ] as const
          ).map((t) => (
            <Pressable
              key={t.id}
              testID={`studio-tab-${t.id}`}
              style={[styles.deckTabBtn, panelTab === t.id && styles.deckTabBtnActive]}
              onPress={() => setPanelTab(t.id)}
            >
              <Ionicons
                name={t.icon}
                size={15}
                color={panelTab === t.id ? COLORS.accent : COLORS.textMuted}
              />
              <Text
                style={[
                  styles.deckTabText,
                  panelTab === t.id && styles.deckTabTextActive,
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {panelTab === 'view' && (
          <View style={styles.tabBody}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.rowChips}
            >
              {SHADING_OPTIONS.map((s) => (
                <Pressable
                  key={s.id}
                  testID={`shading-${s.id}`}
                  style={[styles.modeChip, shading === s.id && styles.modeChipActive]}
                  onPress={() => setShading(s.id)}
                >
                  <Ionicons
                    name={s.icon}
                    size={15}
                    color={shading === s.id ? COLORS.accent : COLORS.textSecondary}
                  />
                  <Text
                    style={[
                      styles.modeChipText,
                      shading === s.id && styles.modeChipTextActive,
                    ]}
                  >
                    {s.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.lightRow}>
              <Text style={styles.inlineCaption}>LIGHTING:</Text>
              {LIGHTING_OPTIONS.map((l) => (
                <Pressable
                  key={l.id}
                  style={[styles.lightChip, lighting === l.id && styles.lightChipActive]}
                  onPress={() => setLighting(l.id)}
                >
                  <Text
                    style={[
                      styles.lightChipText,
                      lighting === l.id && styles.lightChipTextActive,
                    ]}
                  >
                    {l.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {panelTab === 'material' && (
          <View style={styles.tabBody}>
            <View style={styles.lightRow}>
              <Text style={styles.inlineCaption}>FINISH:</Text>
              {[
                { label: 'Matte', roughness: 0.85, metalness: 0.05 },
                { label: 'Satin', roughness: 0.42, metalness: 0.12 },
                { label: 'Glossy', roughness: 0.14, metalness: 0.2 },
                { label: 'Chrome', roughness: 0.18, metalness: 0.85 },
              ].map((preset) => {
                const selected =
                  Math.abs(mc.roughness - preset.roughness) < 0.08 &&
                  Math.abs(mc.metalness - preset.metalness) < 0.15;
                return (
                  <Pressable
                    key={preset.label}
                    style={[styles.lightChip, selected && styles.lightChipActive]}
                    onPress={() =>
                      updateModelMaterial(activeModel.id, {
                        roughness: preset.roughness,
                        metalness: preset.metalness,
                      })
                    }
                  >
                    <Text
                      style={[
                        styles.lightChipText,
                        selected && styles.lightChipTextActive,
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.lightRow}>
              <Text style={styles.inlineCaption}>3D DEPTH:</Text>
              {[
                { label: '0.75x', val: 0.75 },
                { label: '1.0x', val: 1.0 },
                { label: '1.35x', val: 1.35 },
                { label: '1.75x', val: 1.75 },
              ].map((d) => {
                const selected = Math.abs(mc.extrusionMultiplier - d.val) < 0.05;
                return (
                  <Pressable
                    key={d.label}
                    style={[styles.lightChip, selected && styles.lightChipActive]}
                    onPress={() =>
                      updateModelMaterial(activeModel.id, { extrusionMultiplier: d.val })
                    }
                  >
                    <Text
                      style={[
                        styles.lightChipText,
                        selected && styles.lightChipTextActive,
                      ]}
                    >
                      {d.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {panelTab === 'export' && (
          <View style={styles.exportRow}>
            {(
              [
                { fmt: 'glb', title: '.GLB', sub: 'AR / Blender / Web' },
                { fmt: 'obj', title: '.OBJ', sub: 'Wavefront Mesh' },
                { fmt: 'stl', title: '.STL', sub: '3D Print Ready' },
              ] as const
            ).map((item) => (
              <Pressable
                key={item.fmt}
                testID={`export-${item.fmt}-btn`}
                style={({ pressed }) => [
                  styles.exportCard,
                  pressed && { opacity: 0.85 },
                ]}
                onPress={() => handleExport(item.fmt)}
                disabled={Boolean(exportingFormat)}
              >
                {exportingFormat === item.fmt ? (
                  <ActivityIndicator size="small" color={COLORS.accent} />
                ) : (
                  <Ionicons name="download-outline" size={20} color={COLORS.accent} />
                )}
                <Text style={styles.exportTitle}>{item.title}</Text>
                <Text style={styles.exportSub}>{item.sub}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  emptySafe: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  emptySub: {
    color: COLORS.textSecondary,
    fontSize: 13.5,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyBtnText: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 14,
  },
  viewportContainer: {
    flex: 1,
    position: 'relative',
  },
  hudTopLeft: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 68,
    gap: 6,
  },
  hudPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(11, 16, 32, 0.84)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    maxWidth: '100%',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.accent,
  },
  hudModelName: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  hudStatsPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(11, 16, 32, 0.75)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  hudStatsText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  hudRightRail: {
    position: 'absolute',
    top: 12,
    right: 12,
    gap: 8,
  },
  railBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railBtnActive: {
    borderColor: COLORS.accent,
    backgroundColor: 'rgba(34, 211, 238, 0.14)',
  },
  toastBanner: {
    position: 'absolute',
    bottom: 14,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
    borderWidth: 1,
    borderColor: COLORS.success,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  toastText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '700',
  },
  controlDeck: {
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 12,
  },
  deckTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.bgElevated,
    borderRadius: 11,
    padding: 3,
  },
  deckTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    borderRadius: 9,
  },
  deckTabBtnActive: {
    backgroundColor: COLORS.cardHover,
  },
  deckTabText: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: '700',
  },
  deckTabTextActive: {
    color: COLORS.text,
  },
  tabBody: {
    gap: 10,
  },
  rowChips: {
    gap: 8,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modeChipActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentSoft,
  },
  modeChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  modeChipTextActive: {
    color: COLORS.white,
  },
  lightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  inlineCaption: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '800',
    width: 68,
  },
  lightChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  lightChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  lightChipText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  lightChipTextActive: {
    color: COLORS.white,
  },
  exportRow: {
    flexDirection: 'row',
    gap: 10,
  },
  exportCard: {
    flex: 1,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 3,
  },
  exportTitle: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  exportSub: {
    color: COLORS.textMuted,
    fontSize: 10,
    textAlign: 'center',
  },
});
