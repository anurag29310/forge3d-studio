import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraType, CameraView, FlashMode, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { usePathname, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { COLORS } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { SAMPLE_PHOTO_PRESETS } from '@/utils/samplePhotos';
import { CloudProvider, MeshQuality, ReconstructionMode } from '@/types/models';

const RECON_MODES: {
  id: ReconstructionMode;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    id: 'volumetric',
    title: 'Volumetric 360°',
    subtitle: 'Closed front + back inflated 3D object',
    icon: 'cube',
  },
  {
    id: 'relief',
    title: '3D Bas-Relief',
    subtitle: 'Sculpted relief on printable base',
    icon: 'layers',
  },
  {
    id: 'lathe',
    title: '360° Lathe',
    subtitle: 'Revolved symmetry (vases, mugs, bottles)',
    icon: 'sync-circle',
  },
  {
    id: 'voxel',
    title: '3D Voxel',
    subtitle: 'Blocky voxelized 3D sculpture',
    icon: 'grid',
  },
];

const DEPTH_PRESETS = [
  { label: 'Subtle', value: 0.75 },
  { label: 'Balanced', value: 1.2 },
  { label: 'Deep', value: 1.65 },
  { label: 'Sculpt+', value: 2.1 },
];

export default function CameraScanScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const isFocused = pathname === '/camera';
  const { user, settings, create3DModel } = useApp();
  const [permission, requestPermission] = useCameraPermissions();

  const cameraRef = useRef<CameraView | null>(null);
  const [facing, setFacing] = useState<CameraType>('back');
  const [flash, setFlash] = useState<FlashMode>('off');
  const [cameraMountError, setCameraMountError] = useState<string | null>(null);
  const [snapping, setSnapping] = useState(false);

  // Captured / selected image state
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [sourceKind, setSourceKind] = useState<'camera' | 'gallery'>('camera');
  const [modelName, setModelName] = useState('');
  const [mode, setMode] = useState<ReconstructionMode>('volumetric');
  const [isolateSubject, setIsolateSubject] = useState<boolean>(settings.autoIsolateSubject);
  const [depthStrength, setDepthStrength] = useState<number>(1.2);
  const [quality, setQuality] = useState<MeshQuality>(settings.defaultQuality || 'high');
  const [provider, setProvider] = useState<CloudProvider>(settings.preferredProvider || 'local');

  const handleSnapPicture = async () => {
    if (!cameraRef.current || snapping) return;
    setSnapping(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.85,
        base64: true,
      });
      if (photo) {
        const uri = photo.base64
          ? `data:image/jpeg;base64,${photo.base64}`
          : photo.uri;
        setCapturedUri(uri);
        setSourceKind('camera');
        setModelName(`Camera Scan ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
      }
    } catch (err: any) {
      Alert.alert(
        'Camera Capture Notice',
        err?.message || 'Unable to capture from camera. Try picking an image or sample object below.'
      );
    } finally {
      setSnapping(false);
    }
  };

  const handlePickGallery = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
        base64: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const uri = asset.base64
        ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
        : asset.uri;
      setCapturedUri(uri);
      setSourceKind('gallery');
      setModelName(asset.fileName ? asset.fileName.replace(/\.[^.]+$/, '') : 'Photo 3D Object');
    } catch (err: any) {
      Alert.alert('Photo Library Error', err?.message || 'Could not open image library.');
    }
  };

  const handleSelectSample = (sample: (typeof SAMPLE_PHOTO_PRESETS)[number]) => {
    setCapturedUri(sample.dataUri);
    setSourceKind('camera');
    setModelName(sample.name);
    setMode(sample.recommendedMode);
  };

  const handleCreate3D = async () => {
    if (!capturedUri) return;
    try {
      await create3DModel({
        name: modelName.trim() || 'Captured 3D Object',
        sourceType: sourceKind,
        imageDataUri: capturedUri,
        reconstructionMode: mode,
        provider,
        quality,
        depthStrength,
        isolateSubject,
      });
      setCapturedUri(null);
      router.push('/studio');
    } catch (err: any) {
      Alert.alert('3D Generation Failed', err?.message || 'Could not reconstruct 3D model');
    }
  };

  // STEP 2 VIEW: Captured Photo Review & 3D Mesh Builder
  if (capturedUri) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.configScroll}>
          <View style={styles.topBar}>
            <Pressable
              testID="retake-photo-btn"
              style={styles.backPill}
              onPress={() => setCapturedUri(null)}
            >
              <Ionicons name="arrow-back" size={17} color={COLORS.text} />
              <Text style={styles.backPillText}>Retake</Text>
            </Pressable>
            <Text style={styles.topBarTitle}>Photo to 3D Setup</Text>
            <View style={{ width: 72 }} />
          </View>

          <View style={styles.previewFrame}>
            <Image source={{ uri: capturedUri }} style={styles.previewImage} />
            <View style={styles.previewBadge}>
              <Ionicons name="checkmark-circle" size={14} color={COLORS.success} />
              <Text style={styles.previewBadgeText}>Picture Ready for 3D</Text>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>MODEL NAME</Text>
            <TextInput
              testID="captured-model-name-input"
              style={styles.textInput}
              value={modelName}
              onChangeText={setModelName}
              placeholder="e.g. Vintage Ceramic Mug"
              placeholderTextColor={COLORS.textMuted}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>3D RECONSTRUCTION MODE</Text>
            <View style={styles.modeGrid}>
              {RECON_MODES.map((m) => {
                const active = mode === m.id;
                return (
                  <Pressable
                    key={m.id}
                    testID={`recon-mode-${m.id}`}
                    style={[styles.modeCard, active && styles.modeCardActive]}
                    onPress={() => setMode(m.id)}
                  >
                    <Ionicons
                      name={m.icon}
                      size={22}
                      color={active ? COLORS.accent : COLORS.textSecondary}
                    />
                    <Text style={[styles.modeTitle, active && { color: COLORS.white }]}>
                      {m.title}
                    </Text>
                    <Text style={styles.modeSub}>{m.subtitle}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.toggleCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>Auto-Isolate Foreground Object</Text>
              <Text style={styles.toggleSub}>
                Removes background borders so only the subject becomes a 3D object
              </Text>
            </View>
            <Switch
              value={isolateSubject}
              onValueChange={setIsolateSubject}
              trackColor={{ false: COLORS.border, true: COLORS.primary }}
              thumbColor={COLORS.white}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>3D VOLUME / DEPTH EXTRUSION</Text>
            <View style={styles.pillRow}>
              {DEPTH_PRESETS.map((dp) => (
                <Pressable
                  key={dp.label}
                  style={[
                    styles.choicePill,
                    Math.abs(depthStrength - dp.value) < 0.05 && styles.choicePillActive,
                  ]}
                  onPress={() => setDepthStrength(dp.value)}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      Math.abs(depthStrength - dp.value) < 0.05 && styles.choicePillTextActive,
                    ]}
                  >
                    {dp.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>MESH DENSITY & AI PROVIDER</Text>
            <View style={styles.pillRow}>
              {(['standard', 'high', 'ultra'] as MeshQuality[]).map((q) => (
                <Pressable
                  key={q}
                  style={[styles.choicePill, quality === q && styles.choicePillActive]}
                  onPress={() => setQuality(q)}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      quality === q && styles.choicePillTextActive,
                    ]}
                  >
                    {q.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={[styles.pillRow, { marginTop: 8 }]}>
              {(
                [
                  { id: 'local', label: 'Local Instant' },
                  { id: 'meshy', label: 'Meshy AI' },
                  { id: 'tripo3d', label: 'Tripo3D' },
                  { id: 'replicate', label: 'Replicate' },
                ] as { id: CloudProvider; label: string }[]
              ).map((p) => (
                <Pressable
                  key={p.id}
                  style={[styles.choicePill, provider === p.id && styles.choicePillActive]}
                  onPress={() => setProvider(p.id)}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      provider === p.id && styles.choicePillTextActive,
                    ]}
                  >
                    {p.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <Pressable
            testID="confirm-create-3d-btn"
            style={({ pressed }) => [styles.build3DBtn, pressed && { opacity: 0.9 }]}
            onPress={handleCreate3D}
          >
            <Ionicons name="cube" size={21} color="#0F172A" />
            <Text style={styles.build3DBtnText}>Create 3D Model Now</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // STEP 1 VIEW: Live Camera Viewfinder + Gallery + Sample Capture Strip
  const canRenderLiveCamera = Boolean(
    user && isFocused && permission?.granted && !cameraMountError
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.cameraScreenWrap}>
        {/* Top Camera Controls */}
        <View style={styles.camHeader}>
          <View>
            <Text style={styles.camHeaderTitle}>3D Object Scanner</Text>
            <Text style={styles.camHeaderSub}>Center subject with clear lighting</Text>
          </View>
          <View style={styles.camTopControls}>
            <Pressable
              style={styles.iconBtn}
              onPress={() => setFlash((f) => (f === 'off' ? 'on' : 'off'))}
            >
              <Ionicons
                name={flash === 'on' ? 'flash' : 'flash-off-outline'}
                size={19}
                color={flash === 'on' ? COLORS.warning : COLORS.text}
              />
            </Pressable>
            <Pressable
              style={styles.iconBtn}
              onPress={() => setFacing((c) => (c === 'back' ? 'front' : 'back'))}
            >
              <Ionicons name="camera-reverse-outline" size={20} color={COLORS.text} />
            </Pressable>
          </View>
        </View>

        {/* Camera Viewfinder Box */}
        <View style={styles.viewfinderBox}>
          {canRenderLiveCamera ? (
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing={facing}
              flash={flash}
              onMountError={(e) => setCameraMountError(e.message || 'No camera hardware detected')}
            />
          ) : (
            <View style={styles.permissionFallback}>
              <View style={styles.camIconCircle}>
                <Ionicons name="camera-outline" size={36} color={COLORS.accent} />
              </View>
              <Text style={styles.permTitle}>
                {cameraMountError
                  ? 'Camera Hardware Unavailable'
                  : 'Enable Camera to Scan Objects'}
              </Text>
              <Text style={styles.permDesc}>
                {cameraMountError
                  ? 'No physical camera stream was detected on this device. Upload any photo or select a studio sample below to generate a 3D model!'
                  : 'Grant camera access to snap live pictures and convert them directly into interactive 3D models.'}
              </Text>
              {!cameraMountError && (
                <Pressable
                  testID="grant-camera-permission-btn"
                  style={styles.permBtn}
                  onPress={requestPermission}
                >
                  <Ionicons name="videocam" size={18} color={COLORS.white} />
                  <Text style={styles.permBtnText}>Allow Camera Access</Text>
                </Pressable>
              )}
              <Pressable style={styles.permSecondaryBtn} onPress={handlePickGallery}>
                <Ionicons name="image-outline" size={17} color={COLORS.accent} />
                <Text style={styles.permSecondaryText}>Pick Photo from Device</Text>
              </Pressable>
            </View>
          )}

          {/* 3D Framing Reticle Overlay */}
          {canRenderLiveCamera && (
            <View pointerEvents="none" style={styles.reticleOverlay}>
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />
              <View style={styles.reticleHintPill}>
                <Text style={styles.reticleHintText}>FIT OBJECT INSIDE 3D FRAME</Text>
              </View>
            </View>
          )}
        </View>

        {/* Shutter + Gallery Trigger Row */}
        <View style={styles.shutterBar}>
          <Pressable style={styles.sideActionBtn} onPress={handlePickGallery}>
            <Ionicons name="images" size={22} color={COLORS.text} />
            <Text style={styles.sideActionText}>Gallery</Text>
          </Pressable>

          <Pressable
            testID="camera-shutter-btn"
            style={({ pressed }) => [
              styles.shutterOuter,
              !canRenderLiveCamera && { opacity: 0.45 },
              pressed && { transform: [{ scale: 0.95 }] },
            ]}
            disabled={!canRenderLiveCamera || snapping}
            onPress={handleSnapPicture}
          >
            <View style={styles.shutterInner}>
              {snapping ? (
                <ActivityIndicator color="#0F172A" />
              ) : (
                <Ionicons name="camera" size={26} color="#0F172A" />
              )}
            </View>
          </Pressable>

          <Pressable
            style={styles.sideActionBtn}
            onPress={() => handleSelectSample(SAMPLE_PHOTO_PRESETS[0])}
          >
            <Ionicons name="flash-outline" size={22} color={COLORS.accent} />
            <Text style={[styles.sideActionText, { color: COLORS.accent }]}>Demo Snap</Text>
          </Pressable>
        </View>

        {/* Quick Sample Studio Captures (Works even without webcam!) */}
        <View style={styles.sampleStripWrap}>
          <Text style={styles.sampleStripLabel}>INSTANT STUDIO SAMPLE CAPTURES</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sampleStrip}
          >
            {SAMPLE_PHOTO_PRESETS.map((sample) => (
              <Pressable
                key={sample.id}
                testID={`sample-photo-${sample.id}`}
                style={({ pressed }) => [styles.sampleChip, pressed && { opacity: 0.8 }]}
                onPress={() => handleSelectSample(sample)}
              >
                <Image source={{ uri: sample.dataUri }} style={styles.sampleThumb} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.sampleName} numberOfLines={1}>
                    {sample.name}
                  </Text>
                  <Text style={styles.sampleMode}>{sample.recommendedMode.toUpperCase()}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  cameraScreenWrap: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 12,
  },
  camHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  camHeaderTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  camHeaderSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  camTopControls: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewfinderBox: {
    flex: 1,
    minHeight: 250,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#0C1222',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  permissionFallback: {
    padding: 24,
    alignItems: 'center',
    maxWidth: 340,
  },
  camIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  permTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  permDesc: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 16,
  },
  permBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
  },
  permBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 14,
  },
  permSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 6,
  },
  permSecondaryText: {
    color: COLORS.accent,
    fontWeight: '700',
    fontSize: 13.5,
  },
  reticleOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    margin: 28,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  corner: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderColor: COLORS.accent,
  },
  cornerTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 12 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 12 },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 12,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 12,
  },
  reticleHintPill: {
    backgroundColor: 'rgba(7, 10, 18, 0.72)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 8,
  },
  reticleHintText: {
    color: COLORS.accent,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  shutterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 4,
  },
  sideActionBtn: {
    alignItems: 'center',
    gap: 4,
    minWidth: 72,
  },
  sideActionText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  shutterOuter: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 4,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  shutterInner: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sampleStripWrap: {
    gap: 6,
  },
  sampleStripLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  sampleStrip: {
    gap: 10,
  },
  sampleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    width: 175,
    backgroundColor: COLORS.card,
    padding: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sampleThumb: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: COLORS.bgElevated,
  },
  sampleName: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  sampleMode: {
    color: COLORS.accent,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  // Config Step Styles
  configScroll: {
    padding: 18,
    paddingBottom: 36,
    gap: 16,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.card,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  backPillText: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
  },
  topBarTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
  },
  previewFrame: {
    height: 220,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  previewImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  previewBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(7, 10, 18, 0.82)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  previewBadgeText: {
    color: COLORS.white,
    fontSize: 11.5,
    fontWeight: '700',
  },
  fieldGroup: {
    gap: 7,
  },
  fieldLabel: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  textInput: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: COLORS.text,
    fontSize: 14,
  },
  modeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  modeCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  modeCardActive: {
    borderColor: COLORS.accent,
    backgroundColor: 'rgba(34, 211, 238, 0.1)',
  },
  modeTitle: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700',
    marginTop: 2,
  },
  modeSub: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 15,
  },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.card,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  toggleTitle: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  toggleSub: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    marginTop: 2,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choicePill: {
    flex: 1,
    minWidth: 72,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  choicePillActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  choicePillText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  choicePillTextActive: {
    color: COLORS.white,
  },
  build3DBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: COLORS.accent,
    paddingVertical: 15,
    borderRadius: 14,
    marginTop: 4,
  },
  build3DBtnText: {
    color: '#0F172A',
    fontSize: 15.5,
    fontWeight: '900',
  },
});
