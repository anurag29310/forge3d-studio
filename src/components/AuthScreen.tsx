import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { COLORS } from '@/constants/theme';
import { useApp } from '@/context/AppContext';

const DEMO_GMAIL_ACCOUNTS = [
  {
    name: 'Alex Rivera',
    email: 'alex.rivera3d@gmail.com',
    initials: 'AR',
    badgeColor: '#4F46E5',
  },
  {
    name: 'Maya Patel',
    email: 'maya.studio@gmail.com',
    initials: 'MP',
    badgeColor: '#0891B2',
  },
];

export function AuthScreen() {
  const {
    hasRealGoogleClientId,
    signInWithRealGoogleOAuth,
    signInWithGmailAccount,
    signInWithEmail,
    signUpWithEmail,
    signInAsGuest,
    settings,
    updateSettings,
  } = useApp();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Google Sign-In Modal state
  const [googleModalOpen, setGoogleModalOpen] = useState(false);
  const [customGmail, setCustomGmail] = useState('');
  const [customGmailName, setCustomGmailName] = useState('');
  const [showOAuthConfig, setShowOAuthConfig] = useState(false);
  const [oauthClientIdInput, setOauthClientIdInput] = useState(settings.googleWebClientId);

  const handleGooglePress = async () => {
    setError(null);
    if (hasRealGoogleClientId) {
      setLoading(true);
      try {
        await signInWithRealGoogleOAuth();
        return;
      } catch (err: any) {
        setError(err?.message || 'Google OAuth failed. You can also sign in via Gmail picker.');
        setGoogleModalOpen(true);
      } finally {
        setLoading(false);
      }
      return;
    }
    setGoogleModalOpen(true);
  };

  const handleQuickGmail = async (acctEmail: string, acctName: string) => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGmailAccount(acctEmail, acctName);
      setGoogleModalOpen(false);
    } catch (err: any) {
      setError(err?.message || 'Failed to sign in with Gmail');
    } finally {
      setLoading(false);
    }
  };

  const handleCustomGmailSubmit = async () => {
    setError(null);
    const normalized = customGmail.trim().includes('@')
      ? customGmail.trim()
      : `${customGmail.trim()}@gmail.com`;
    if (!customGmail.trim()) {
      setError('Please enter your Gmail address.');
      return;
    }
    setLoading(true);
    try {
      await signInWithGmailAccount(normalized, customGmailName);
      setGoogleModalOpen(false);
    } catch (err: any) {
      setError(err?.message || 'Could not sign in with Gmail');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAndRunOAuth = async () => {
    if (!oauthClientIdInput.trim()) {
      setError('Paste a valid Google OAuth Client ID first.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await updateSettings({
        googleWebClientId: oauthClientIdInput.trim(),
        googleIosClientId: oauthClientIdInput.trim(),
        googleAndroidClientId: oauthClientIdInput.trim(),
      });
      setGoogleModalOpen(false);
      await signInWithRealGoogleOAuth();
    } catch (err: any) {
      setError(err?.message || 'Google OAuth sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async () => {
    setError(null);
    setLoading(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(name, email, password);
      }
    } catch (err: any) {
      setError(err?.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={['#060913', '#0D1428', '#090D1A']} style={styles.root}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            {/* Brand Header */}
            <View style={styles.brandWrap}>
              <LinearGradient
                colors={[COLORS.primary, COLORS.accent]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.logoBadge}
              >
                <Ionicons name="cube" size={32} color={COLORS.white} />
              </LinearGradient>
              <Text style={styles.brandTitle}>Forge3D Studio</Text>
              <Text style={styles.brandSubtitle}>
                Snap a photo with your camera or describe anything to generate interactive 3D models.
              </Text>

              <View style={styles.featurePills}>
                <View style={styles.pill}>
                  <Ionicons name="camera-outline" size={13} color={COLORS.accent} />
                  <Text style={styles.pillText}>Camera to 3D</Text>
                </View>
                <View style={styles.pill}>
                  <Ionicons name="sparkles-outline" size={13} color={COLORS.accent} />
                  <Text style={styles.pillText}>Text to 3D</Text>
                </View>
                <View style={styles.pill}>
                  <Ionicons name="download-outline" size={13} color={COLORS.accent} />
                  <Text style={styles.pillText}>GLB / OBJ / STL</Text>
                </View>
              </View>
            </View>

            {error && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color="#FCA5A5" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* Primary Gmail / Google Login Button */}
            <Pressable
              testID="google-login-button"
              style={({ pressed }) => [styles.googleBtn, pressed && { opacity: 0.9 }]}
              onPress={handleGooglePress}
              disabled={loading}
            >
              <View style={styles.googleIconCircle}>
                <Text style={styles.googleG}>G</Text>
              </View>
              <Text style={styles.googleBtnText}>Continue with Google (Gmail)</Text>
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerLabel}>OR USE EMAIL</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Sign In / Sign Up Mode Switcher */}
            <View style={styles.segmentRow}>
              <Pressable
                style={[styles.segmentBtn, mode === 'signin' && styles.segmentBtnActive]}
                onPress={() => {
                  setMode('signin');
                  setError(null);
                }}
              >
                <Text style={[styles.segmentText, mode === 'signin' && styles.segmentTextActive]}>
                  Sign In
                </Text>
              </Pressable>
              <Pressable
                style={[styles.segmentBtn, mode === 'signup' && styles.segmentBtnActive]}
                onPress={() => {
                  setMode('signup');
                  setError(null);
                }}
              >
                <Text style={[styles.segmentText, mode === 'signup' && styles.segmentTextActive]}>
                  Create Account
                </Text>
              </Pressable>
            </View>

            {mode === 'signup' && (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Full Name</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Alex Rivera"
                  placeholderTextColor={COLORS.textMuted}
                  value={name}
                  onChangeText={setName}
                />
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Email Address</Text>
              <TextInput
                style={styles.input}
                placeholder="you@gmail.com"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Password</Text>
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
            </View>

            <Pressable
              style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.88 }]}
              onPress={handleEmailSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.primaryBtnText}>
                  {mode === 'signin' ? 'Sign In to Studio' : 'Create Studio Account'}
                </Text>
              )}
            </Pressable>

            <Pressable
              testID="guest-login-button"
              style={styles.guestBtn}
              onPress={signInAsGuest}
              disabled={loading}
            >
              <Text style={styles.guestBtnText}>Continue as Guest Creator</Text>
              <Ionicons name="arrow-forward" size={15} color={COLORS.textSecondary} />
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Google / Gmail Account Picker Modal */}
      <Modal
        visible={googleModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setGoogleModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.googleSheet}>
            <View style={styles.googleSheetHeader}>
              <View style={styles.googleHeaderLeft}>
                <View style={[styles.googleIconCircle, { backgroundColor: '#EEF2FF' }]}>
                  <Text style={styles.googleG}>G</Text>
                </View>
                <View>
                  <Text style={styles.googleSheetTitle}>Sign in with Google</Text>
                  <Text style={styles.googleSheetSub}>Choose a Gmail account for Forge3D</Text>
                </View>
              </View>
              <Pressable onPress={() => setGoogleModalOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={COLORS.textSecondary} />
              </Pressable>
            </View>

            <Text style={styles.sectionCaption}>ONE-TAP DEMO GMAIL ACCOUNTS</Text>
            {DEMO_GMAIL_ACCOUNTS.map((acct) => (
              <Pressable
                key={acct.email}
                testID={`gmail-account-${acct.initials.toLowerCase()}`}
                style={({ pressed }) => [styles.accountRow, pressed && { opacity: 0.8 }]}
                onPress={() => handleQuickGmail(acct.email, acct.name)}
              >
                <View style={[styles.avatarCircle, { backgroundColor: acct.badgeColor }]}>
                  <Text style={styles.avatarInitials}>{acct.initials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.accountName}>{acct.name}</Text>
                  <Text style={styles.accountEmail}>{acct.email}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
              </Pressable>
            ))}

            <Text style={[styles.sectionCaption, { marginTop: 14 }]}>
              OR USE YOUR OWN GMAIL ADDRESS
            </Text>
            <TextInput
              testID="custom-gmail-input"
              style={styles.sheetInput}
              placeholder="your.name@gmail.com"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={customGmail}
              onChangeText={setCustomGmail}
            />
            <TextInput
              style={[styles.sheetInput, { marginTop: 8 }]}
              placeholder="Display Name (optional)"
              placeholderTextColor={COLORS.textMuted}
              value={customGmailName}
              onChangeText={setCustomGmailName}
            />
            <Pressable
              testID="confirm-custom-gmail"
              style={styles.sheetPrimaryBtn}
              onPress={handleCustomGmailSubmit}
            >
              <Text style={styles.sheetPrimaryBtnText}>Continue with Gmail</Text>
            </Pressable>

            <Pressable
              style={styles.oauthToggle}
              onPress={() => setShowOAuthConfig((v) => !v)}
            >
              <Ionicons
                name={showOAuthConfig ? 'chevron-up' : 'key-outline'}
                size={14}
                color={COLORS.accent}
              />
              <Text style={styles.oauthToggleText}>
                {showOAuthConfig
                  ? 'Hide Google OAuth 2.0 Client ID Setup'
                  : 'Configure Real Google OAuth Client ID'}
              </Text>
            </Pressable>

            {showOAuthConfig && (
              <View style={styles.oauthBox}>
                <Text style={styles.oauthHelp}>
                  Paste your Google Cloud OAuth 2.0 Client ID to authenticate via live Google browser redirect:
                </Text>
                <TextInput
                  style={styles.sheetInput}
                  placeholder="xxxx-xxxx.apps.googleusercontent.com"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="none"
                  value={oauthClientIdInput}
                  onChangeText={setOauthClientIdInput}
                />
                <Pressable style={styles.oauthSaveBtn} onPress={handleSaveAndRunOAuth}>
                  <Text style={styles.oauthSaveBtnText}>Save Client ID & Launch Google OAuth</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 430,
    backgroundColor: 'rgba(19, 26, 46, 0.92)',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  brandWrap: {
    alignItems: 'center',
    marginBottom: 22,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -0.4,
  },
  brandSubtitle: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  featurePills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.25)',
  },
  pillText: {
    color: COLORS.accent,
    fontSize: 11.5,
    fontWeight: '600',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: 'rgba(239, 68, 68, 0.4)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 11,
    marginBottom: 14,
  },
  errorText: {
    color: '#FECACA',
    fontSize: 12.5,
    flex: 1,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: COLORS.white,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  googleIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleG: {
    fontSize: 16,
    fontWeight: '900',
    color: '#4285F4',
  },
  googleBtnText: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.bgElevated,
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: COLORS.cardHover,
  },
  segmentText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: COLORS.text,
  },
  inputGroup: {
    marginBottom: 12,
  },
  inputLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: COLORS.text,
    fontSize: 14,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 13,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  guestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 16,
    paddingVertical: 8,
  },
  guestBtnText: {
    color: COLORS.textSecondary,
    fontSize: 13.5,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  googleSheet: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  googleSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  googleHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  googleSheetTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '700',
  },
  googleSheetSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  sectionCaption: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 11,
    borderRadius: 12,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 14,
  },
  accountName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  accountEmail: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
  },
  sheetInput: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: 13.5,
  },
  sheetPrimaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 10,
  },
  sheetPrimaryBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 14,
  },
  oauthToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingVertical: 4,
  },
  oauthToggleText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  oauthBox: {
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  oauthHelp: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  oauthSaveBtn: {
    backgroundColor: '#0284C7',
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  oauthSaveBtnText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
