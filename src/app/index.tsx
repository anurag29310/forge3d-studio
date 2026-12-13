import React, { useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { COLORS } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { CloudProvider, MeshQuality } from '@/types/models';

const PROMPT_IDEAS = [
  'Red futuristic sports car',
  'Cyberpunk companion robot',
  'Ceramic coffee mug',
  'Deep space rocket ship',
  'Royal golden crown',
  'Medieval knight sword',
  'Emerald crystal cluster',
  'Cozy medieval cottage house',
];

export default function CreateHomeScreen() {
  const router = useRouter();
  const { user, settings, models, create3DModel, setActiveModelId } = useApp();

  const [prompt, setPrompt] = useState('');
  const [quality, setQuality] = useState<MeshQuality>(settings.defaultQuality || 'high');
  const [provider, setProvider] = useState<CloudProvider>(settings.preferredProvider || 'local');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleQuickGalleryImport = async () => {
    setErrorMsg(null);
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
        base64: true,
      });

      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const dataUri = asset.base64
        ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
        : asset.uri;

      await create3DModel({
        name: asset.fileName ? asset.fileName.replace(/\.[^.]+$/, '') : 'Gallery 3D Scan',
        sourceType: 'gallery',
        imageDataUri: dataUri,
        reconstructionMode: 'volumetric',
        provider,
        quality,
        depthStrength: 1.2,
        isolateSubject: settings.autoIsolateSubject,
      });
      router.push('/studio');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not create 3D model from photo');
    }
  };

  const handleGenerateFromText = async () => {
    setErrorMsg(null);
    const clean = prompt.trim();
    if (!clean) {
      setErrorMsg('Enter a description or tap one of the prompt ideas below.');
      return;
    }

    try {
      await create3DModel({
        name: clean.slice(0, 36),
        sourceType: 'text',
        prompt: clean,
        reconstructionMode: 'volumetric',
        provider,
        quality,
        depthStrength: 1.0,
        isolateSubject: true,
      });
      setPrompt('');
      router.push('/studio');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to generate 3D model');
      Alert.alert('Generation Notice', err?.message || 'Failed to generate 3D model');
    }
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Top Greeting Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.greetingSub}>FORGE3D CREATOR STUDIO</Text>
            <Text style={styles.greetingTitle}>
              Hi, {user?.name?.split(' ')[0] || 'Creator'}
            </Text>
          </View>
          <Pressable style={styles.userChip} onPress={() => router.push('/profile')}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View>
              <Text style={styles.userChipEmail} numberOfLines={1}>
                {user?.email || 'Signed In'}
              </Text>
              <Text style={styles.userChipProvider}>
                {user?.authProvider.startsWith('google') ? 'Gmail Verified' : 'Studio Account'}
              </Text>
            </View>
          </Pressable>
        </View>

        {errorMsg && (
          <View style={styles.errorBox}>
            <Ionicons name="warning-outline" size={18} color="#FCA5A5" />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        )}

        {/* Primary Photo / Camera to 3D Banner */}
        <LinearGradient
          colors={['#312E81', '#1E1B4B', '#0F172A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroBadge}>
            <Ionicons name="scan" size={14} color={COLORS.accent} />
            <Text style={styles.heroBadgeText}>INSTANT PHOTO TO 3D MESH</Text>
          </View>
          <Text style={styles.heroTitle}>Capture Anything with Your Camera</Text>
          <Text style={styles.heroDesc}>
            Point your camera at any real-world object, snap a picture, and transform it into a
            watertight 360° 3D mesh ready for viewing & export.
          </Text>

          <View style={styles.heroButtons}>
            <Pressable
              testID="open-camera-cta"
              style={({ pressed }) => [styles.cameraPrimaryBtn, pressed && { opacity: 0.9 }]}
              onPress={() => router.push('/camera')}
            >
              <Ionicons name="camera" size={20} color="#0F172A" />
              <Text style={styles.cameraPrimaryBtnText}>Open Camera</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.gallerySecondaryBtn, pressed && { opacity: 0.85 }]}
              onPress={handleQuickGalleryImport}
            >
              <Ionicons name="images-outline" size={19} color={COLORS.white} />
              <Text style={styles.gallerySecondaryBtnText}>Upload Photo</Text>
            </Pressable>
          </View>
        </LinearGradient>

        {/* Text-to-3D Card ("Create 3D Model of Anything") */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Ionicons name="sparkles" size={19} color={COLORS.accent} />
              <Text style={styles.sectionTitle}>Text to 3D — Create Anything</Text>
            </View>
            <Text style={styles.sectionSub}>
              Describe any object, vehicle, prop, architecture, or sculpture to synthesize a 3D model.
            </Text>
          </View>

          <TextInput
            testID="text-to-3d-input"
            style={styles.promptInput}
            placeholder="e.g., Red futuristic sports car, golden royal crown, ceramic mug..."
            placeholderTextColor={COLORS.textMuted}
            multiline
            value={prompt}
            onChangeText={setPrompt}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}
          >
            {PROMPT_IDEAS.map((idea) => (
              <Pressable
                key={idea}
                style={({ pressed }) => [
                  styles.ideaChip,
                  prompt === idea && styles.ideaChipActive,
                  pressed && { opacity: 0.8 },
                ]}
                onPress={() => setPrompt(idea)}
              >
                <Text
                  style={[
                    styles.ideaChipText,
                    prompt === idea && styles.ideaChipTextActive,
                  ]}
                >
                  {idea}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Quality + Engine Row */}
          <View style={styles.optionsGrid}>
            <View style={styles.optionBlock}>
              <Text style={styles.optionLabel}>MESH QUALITY</Text>
              <View style={styles.SegmentGroup}>
                {(['standard', 'high', 'ultra'] as MeshQuality[]).map((q) => (
                  <Pressable
                    key={q}
                    style={[styles.miniPill, quality === q && styles.miniPillActive]}
                    onPress={() => setQuality(q)}
                  >
                    <Text
                      style={[styles.miniPillText, quality === q && styles.miniPillTextActive]}
                    >
                      {q.toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.optionBlock}>
              <Text style={styles.optionLabel}>3D ENGINE</Text>
              <View style={styles.SegmentGroup}>
                {(
                  [
                    { id: 'local', label: 'Local 3D' },
                    { id: 'meshy', label: 'Meshy AI' },
                    { id: 'tripo3d', label: 'Tripo3D' },
                  ] as { id: CloudProvider; label: string }[]
                ).map((eng) => (
                  <Pressable
                    key={eng.id}
                    style={[styles.miniPill, provider === eng.id && styles.miniPillActive]}
                    onPress={() => setProvider(eng.id)}
                  >
                    <Text
                      style={[
                        styles.miniPillText,
                        provider === eng.id && styles.miniPillTextActive,
                      ]}
                    >
                      {eng.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>

          <Pressable
            testID="generate-text-3d-btn"
            style={({ pressed }) => [styles.generateBtn, pressed && { opacity: 0.88 }]}
            onPress={handleGenerateFromText}
          >
            <Ionicons name="cube-outline" size={20} color={COLORS.white} />
            <Text style={styles.generateBtnText}>Generate 3D Model</Text>
          </Pressable>
        </View>

        {/* Recent 3D Creations */}
        <View style={styles.recentHeader}>
          <Text style={styles.recentTitle}>Recent 3D Creations ({models.length})</Text>
          <Pressable onPress={() => router.push('/library')}>
            <Text style={styles.viewAllLink}>View Vault</Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.recentList}
        >
          {models.slice(0, 6).map((item) => (
            <Pressable
              key={item.id}
              style={({ pressed }) => [styles.recentCard, pressed && { opacity: 0.85 }]}
              onPress={() => {
                setActiveModelId(item.id);
                router.push('/studio');
              }}
            >
              <View style={styles.recentPreview}>
                {item.imageDataUri ? (
                  <Image source={{ uri: item.imageDataUri }} style={styles.recentImage} />
                ) : (
                  <LinearGradient
                    colors={['#1E293B', '#0F172A']}
                    style={styles.recentPlaceholder}
                  >
                    <Ionicons name="cube" size={34} color={COLORS.accent} />
                  </LinearGradient>
                )}
                <View style={styles.recentTypeTag}>
                  <Text style={styles.recentTypeTagText}>
                    {item.sourceType === 'text' ? 'TEXT' : 'SCAN'}
                  </Text>
                </View>
              </View>
              <Text style={styles.recentName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.recentMeta}>
                {item.stats.triangles > 0
                  ? `${item.stats.triangles.toLocaleString()} tris`
                  : item.reconstructionMode.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: 18,
    paddingBottom: 36,
    gap: 18,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  greetingSub: {
    color: COLORS.accent,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  greetingTitle: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '800',
    marginTop: 2,
  },
  userChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: COLORS.card,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    maxWidth: 210,
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 12,
  },
  userChipEmail: {
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: '700',
    maxWidth: 135,
  },
  userChipProvider: {
    color: COLORS.success,
    fontSize: 10,
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    padding: 12,
    borderRadius: 12,
  },
  errorText: {
    color: '#FECACA',
    fontSize: 12.5,
    flex: 1,
  },
  heroCard: {
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.4)',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(34, 211, 238, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },
  heroBadgeText: {
    color: COLORS.accent,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  heroTitle: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 28,
  },
  heroDesc: {
    color: '#CBD5E1',
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 16,
  },
  heroButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  cameraPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.accent,
    paddingVertical: 13,
    borderRadius: 13,
  },
  cameraPrimaryBtnText: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 14.5,
  },
  gallerySecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    paddingVertical: 13,
    borderRadius: 13,
  },
  gallerySecondaryBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 14,
  },
  sectionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 13,
  },
  sectionHeader: {
    gap: 4,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
  },
  sectionSub: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  promptInput: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 14,
    padding: 13,
    minHeight: 74,
    color: COLORS.text,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  chipsScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  ideaChip: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  ideaChipActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentSoft,
  },
  ideaChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  ideaChipTextActive: {
    color: COLORS.accent,
  },
  optionsGrid: {
    gap: 10,
  },
  optionBlock: {
    gap: 5,
  },
  optionLabel: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  SegmentGroup: {
    flexDirection: 'row',
    gap: 7,
  },
  miniPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  miniPillActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  miniPillText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  miniPillTextActive: {
    color: COLORS.white,
  },
  generateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 13,
    marginTop: 2,
  },
  generateBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  recentTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  viewAllLink: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  recentList: {
    gap: 12,
  },
  recentCard: {
    width: 148,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  recentPreview: {
    width: '100%',
    height: 112,
    borderRadius: 11,
    overflow: 'hidden',
    backgroundColor: COLORS.bgElevated,
    marginBottom: 8,
  },
  recentImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  recentPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentTypeTag: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(7, 10, 18, 0.78)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  recentTypeTagText: {
    color: COLORS.accent,
    fontSize: 9.5,
    fontWeight: '800',
  },
  recentName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  recentMeta: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
});
