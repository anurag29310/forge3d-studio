import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { COLORS } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { CloudProvider, MeshQuality } from '@/types/models';

export default function ProfileSettingsScreen() {
  const { user, models, settings, updateSettings, signOut } = useApp();

  const [tripoKey, setTripoKey] = useState(settings.tripoApiKey);
  const [meshyKey, setMeshyKey] = useState(settings.meshyApiKey);
  const [replicateKey, setReplicateKey] = useState(settings.replicateApiKey);
  const [googleWebId, setGoogleWebId] = useState(settings.googleWebClientId);
  const [savedNotice, setSavedNotice] = useState(false);

  const photoScansCount = models.filter((m) => m.sourceType !== 'text').length;
  const textModelsCount = models.filter((m) => m.sourceType === 'text').length;

  const handleSaveKeys = async () => {
    await updateSettings({
      tripoApiKey: tripoKey.trim(),
      meshyApiKey: meshyKey.trim(),
      replicateApiKey: replicateKey.trim(),
      googleWebClientId: googleWebId.trim(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2600);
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
        <Text style={styles.screenTitle}>Account & 3D AI Settings</Text>

        {/* User Account Card */}
        <View style={styles.profileCard}>
          <View style={styles.profileTop}>
            <View style={styles.avatarBig}>
              <Text style={styles.avatarBigText}>{initials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.userName}>{user?.name || 'Creator'}</Text>
              <Text style={styles.userEmail}>{user?.email || ''}</Text>
              <View style={styles.providerBadge}>
                <Ionicons name="shield-checkmark" size={12} color={COLORS.accent} />
                <Text style={styles.providerBadgeText}>
                  {user?.authProvider.startsWith('google')
                    ? 'Signed in with Google (Gmail)'
                    : user?.authProvider === 'guest'
                    ? 'Guest Session'
                    : 'Email Studio Account'}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.statsBar}>
            <View style={styles.statCell}>
              <Text style={styles.statNum}>{models.length}</Text>
              <Text style={styles.statLabel}>Total Models</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCell}>
              <Text style={styles.statNum}>{photoScansCount}</Text>
              <Text style={styles.statLabel}>Photo Scans</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCell}>
              <Text style={styles.statNum}>{textModelsCount}</Text>
              <Text style={styles.statLabel}>Text-to-3D</Text>
            </View>
          </View>

          <Pressable
            testID="sign-out-button"
            style={styles.signOutBtn}
            onPress={signOut}
          >
            <Ionicons name="log-out-outline" size={18} color="#FCA5A5" />
            <Text style={styles.signOutText}>Sign Out of Account</Text>
          </Pressable>
        </View>

        {/* Default 3D Preferences */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Default 3D Studio Preferences</Text>

          <Text style={styles.fieldCaption}>DEFAULT 3D ENGINE</Text>
          <View style={styles.pillRow}>
            {(
              [
                { id: 'local', label: 'Local 3D' },
                { id: 'meshy', label: 'Meshy' },
                { id: 'tripo3d', label: 'Tripo3D' },
                { id: 'replicate', label: 'Replicate' },
              ] as { id: CloudProvider; label: string }[]
            ).map((p) => (
              <Pressable
                key={p.id}
                style={[
                  styles.choicePill,
                  settings.preferredProvider === p.id && styles.choicePillActive,
                ]}
                onPress={() => updateSettings({ preferredProvider: p.id })}
              >
                <Text
                  style={[
                    styles.choicePillText,
                    settings.preferredProvider === p.id && styles.choicePillTextActive,
                  ]}
                >
                  {p.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.fieldCaption}>DEFAULT MESH QUALITY</Text>
          <View style={styles.pillRow}>
            {(['standard', 'high', 'ultra'] as MeshQuality[]).map((q) => (
              <Pressable
                key={q}
                style={[
                  styles.choicePill,
                  settings.defaultQuality === q && styles.choicePillActive,
                ]}
                onPress={() => updateSettings({ defaultQuality: q })}
              >
                <Text
                  style={[
                    styles.choicePillText,
                    settings.defaultQuality === q && styles.choicePillTextActive,
                  ]}
                >
                  {q.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchTitle}>Auto-Isolate Subject from Photos</Text>
              <Text style={styles.switchSub}>Automatically segment foreground objects</Text>
            </View>
            <Switch
              value={settings.autoIsolateSubject}
              onValueChange={(v) => updateSettings({ autoIsolateSubject: v })}
              trackColor={{ false: COLORS.border, true: COLORS.primary }}
              thumbColor={COLORS.white}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchTitle}>Auto-Rotate Turntable in Studio</Text>
              <Text style={styles.switchSub}>Continuously spin 3D models on load</Text>
            </View>
            <Switch
              value={settings.autoRotateDefault}
              onValueChange={(v) => updateSettings({ autoRotateDefault: v })}
              trackColor={{ false: COLORS.border, true: COLORS.primary }}
              thumbColor={COLORS.white}
            />
          </View>
        </View>

        {/* Cloud 3D AI API Keys + Google OAuth Config */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Cloud 3D AI & Google OAuth Keys</Text>
          <Text style={styles.sectionDesc}>
            Local 3D generation works offline with zero keys. Optionally add Meshy, Tripo3D, or
            Replicate keys for cloud 360° AI models, or a Google OAuth Client ID.
          </Text>

          <View style={styles.inputWrap}>
            <Text style={styles.inputLabel}>Meshy AI API Key (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="msy_..."
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              secureTextEntry
              value={meshyKey}
              onChangeText={setMeshyKey}
            />
          </View>

          <View style={styles.inputWrap}>
            <Text style={styles.inputLabel}>Tripo3D API Key (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="tsk_..."
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              secureTextEntry
              value={tripoKey}
              onChangeText={setTripoKey}
            />
          </View>

          <View style={styles.inputWrap}>
            <Text style={styles.inputLabel}>Replicate API Token — TRELLIS (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="r8_..."
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              secureTextEntry
              value={replicateKey}
              onChangeText={setReplicateKey}
            />
          </View>

          <View style={styles.inputWrap}>
            <Text style={styles.inputLabel}>Google OAuth 2.0 Client ID (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="xxxx.apps.googleusercontent.com"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              value={googleWebId}
              onChangeText={setGoogleWebId}
            />
          </View>

          <Pressable style={styles.saveBtn} onPress={handleSaveKeys}>
            <Ionicons
              name={savedNotice ? 'checkmark-circle' : 'save-outline'}
              size={18}
              color={COLORS.white}
            />
            <Text style={styles.saveBtnText}>
              {savedNotice ? 'Settings Saved!' : 'Save API & OAuth Keys'}
            </Text>
          </Pressable>
        </View>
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
    gap: 16,
  },
  screenTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
  },
  profileCard: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 16,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarBig: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBigText: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: '800',
  },
  userName: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  userEmail: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 1,
  },
  providerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginTop: 6,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  providerBadgeText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  statsBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.bgElevated,
    borderRadius: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: COLORS.border,
  },
  statNum: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '800',
  },
  statLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    paddingVertical: 11,
    borderRadius: 12,
  },
  signOutText: {
    color: '#FCA5A5',
    fontWeight: '700',
    fontSize: 13.5,
  },
  sectionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 16.5,
    fontWeight: '800',
  },
  sectionDesc: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  fieldCaption: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginTop: 2,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choicePill: {
    flex: 1,
    minWidth: 68,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: COLORS.bgElevated,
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
    fontSize: 11.5,
    fontWeight: '700',
  },
  choicePillTextActive: {
    color: COLORS.white,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 4,
  },
  switchTitle: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  switchSub: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
  },
  inputWrap: {
    gap: 5,
  },
  inputLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: 13.5,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 4,
  },
  saveBtnText: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 14,
  },
});
