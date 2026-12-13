import React, { useEffect } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { AuthScreen } from '@/components/AuthScreen';
import { COLORS } from '@/constants/theme';
import { AppProvider, useApp } from '@/context/AppContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

function AppShell() {
  const { isHydrated, user, isGenerating, generationStage, generationPercent } = useApp();

  useEffect(() => {
    if (isHydrated) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isHydrated]);

  if (!isHydrated) {
    return (
      <View style={styles.bootContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: COLORS.accent,
          tabBarInactiveTintColor: COLORS.textMuted,
          tabBarStyle: {
            backgroundColor: '#0B1020',
            borderTopColor: COLORS.border,
            borderTopWidth: 1,
            height: Platform.OS === 'ios' ? 86 : 72,
            paddingBottom: Platform.OS === 'ios' ? 24 : 12,
            paddingTop: 7,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '600',
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Create',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="sparkles" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="camera"
          options={{
            title: 'Camera',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="camera" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="studio"
          options={{
            title: '3D Studio',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="cube" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="library"
          options={{
            title: 'Vault',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="layers" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="person-circle" size={size} color={String(color)} />
            ),
          }}
        />
      </Tabs>

      {/* Auth Gate Overlay when signed out */}
      {!user && (
        <View style={styles.authOverlay}>
          <AuthScreen />
        </View>
      )}

      {/* Global 3D Generation Progress Modal Overlay */}
      {isGenerating && (
        <View style={styles.genOverlay}>
          <View style={styles.genCard}>
            <ActivityIndicator size="large" color={COLORS.accent} />
            <Text style={styles.genTitle}>Building 3D Model</Text>
            <Text style={styles.genStage}>{generationStage}</Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${generationPercent}%` }]} />
            </View>
            <Text style={styles.genPct}>{generationPercent}%</Text>
          </View>
        </View>
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  bootContainer: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
    backgroundColor: COLORS.bg,
  },
  genOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 200,
    backgroundColor: 'rgba(5, 8, 18, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  genCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  genTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 14,
  },
  genStage: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  progressTrack: {
    width: '100%',
    height: 8,
    backgroundColor: COLORS.bgElevated,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 18,
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
    borderRadius: 999,
  },
  genPct: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 8,
  },
});
