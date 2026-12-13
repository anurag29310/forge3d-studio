import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';

import { generateCloud3DModel } from '@/services/cloud3dService';
import { SAMPLE_PHOTO_PRESETS } from '@/utils/samplePhotos';
import {
  AppSettings,
  GenerationRequest,
  MaterialConfig,
  Model3DRecord,
  ModelStats,
  UserProfile,
} from '@/types/models';

WebBrowser.maybeCompleteAuthSession();

const STORAGE_KEYS = {
  USER: '@forge3d/user_v1',
  MODELS: '@forge3d/models_v1',
  SETTINGS: '@forge3d/settings_v1',
  EMAIL_ACCOUNTS: '@forge3d/accounts_v1',
};

const DEFAULT_SETTINGS: AppSettings = {
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '',
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '',
  googleAndroidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '',
  preferredProvider: 'local',
  tripoApiKey: process.env.EXPO_PUBLIC_TRIPO_API_KEY || '',
  meshyApiKey: process.env.EXPO_PUBLIC_MESHY_API_KEY || '',
  replicateApiKey: process.env.EXPO_PUBLIC_REPLICATE_API_KEY || '',
  defaultQuality: 'high',
  autoIsolateSubject: true,
  autoRotateDefault: true,
};

interface StoredEmailAccount {
  id: string;
  name: string;
  email: string;
  password: string;
}

interface AppContextValue {
  isHydrated: boolean;
  user: UserProfile | null;
  settings: AppSettings;
  models: Model3DRecord[];
  activeModelId: string | null;
  activeModel: Model3DRecord | null;
  isGenerating: boolean;
  generationStage: string;
  generationPercent: number;

  hasRealGoogleClientId: boolean;
  signInWithRealGoogleOAuth: () => Promise<void>;
  signInWithGmailAccount: (email: string, name: string, avatarUrl?: string) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  signInAsGuest: () => Promise<void>;
  signOut: () => Promise<void>;

  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  setActiveModelId: (id: string | null) => void;
  create3DModel: (req: GenerationRequest) => Promise<Model3DRecord>;
  updateModelMaterial: (id: string, patch: Partial<MaterialConfig>) => Promise<void>;
  updateModelStats: (id: string, stats: ModelStats) => Promise<void>;
  renameModel: (id: string, name: string) => Promise<void>;
  deleteModel: (id: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function makeStarterModels(userId: string): Model3DRecord[] {
  const sneaker = SAMPLE_PHOTO_PRESETS[0];
  const gem = SAMPLE_PHOTO_PRESETS[2];
  const now = Date.now();
  return [
    {
      id: `starter-sneaker-${userId}`,
      userId,
      name: sneaker.name,
      sourceType: 'camera',
      imageDataUri: sneaker.dataUri,
      reconstructionMode: 'volumetric',
      providerUsed: 'local',
      quality: 'high',
      depthStrength: 1.15,
      isolateSubject: true,
      stats: { vertices: 18420, triangles: 36500, generationMs: 145 },
      materialConfig: { roughness: 0.4, metalness: 0.1, scale: 1.0, extrusionMultiplier: 1.0 },
      createdAt: new Date(now - 3600_000).toISOString(),
    },
    {
      id: `starter-crown-${userId}`,
      userId,
      name: 'Golden Royal Crown',
      sourceType: 'text',
      prompt: 'Golden royal crown with glowing cyan jewels',
      reconstructionMode: 'volumetric',
      providerUsed: 'local',
      quality: 'high',
      depthStrength: 1.0,
      isolateSubject: true,
      stats: { vertices: 3840, triangles: 6420, generationMs: 42 },
      materialConfig: { roughness: 0.25, metalness: 0.78, scale: 1.0, extrusionMultiplier: 1.0 },
      createdAt: new Date(now - 7200_000).toISOString(),
    },
    {
      id: `starter-gem-${userId}`,
      userId,
      name: gem.name,
      sourceType: 'camera',
      imageDataUri: gem.dataUri,
      reconstructionMode: 'volumetric',
      providerUsed: 'local',
      quality: 'high',
      depthStrength: 1.25,
      isolateSubject: true,
      stats: { vertices: 14200, triangles: 28100, generationMs: 120 },
      materialConfig: { roughness: 0.18, metalness: 0.25, scale: 1.0, extrusionMultiplier: 1.0 },
      createdAt: new Date(now - 10800_000).toISOString(),
    },
  ];
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [allModels, setAllModels] = useState<Model3DRecord[]>([]);
  const [activeModelId, setActiveModelId] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStage, setGenerationStage] = useState('');
  const [generationPercent, setGenerationPercent] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const [rawUser, rawSettings, rawModels] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.USER),
          AsyncStorage.getItem(STORAGE_KEYS.SETTINGS),
          AsyncStorage.getItem(STORAGE_KEYS.MODELS),
        ]);

        if (rawSettings) {
          setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(rawSettings) });
        }
        let parsedModels: Model3DRecord[] = [];
        if (rawModels) {
          parsedModels = JSON.parse(rawModels);
          setAllModels(parsedModels);
        }
        if (rawUser) {
          const parsedUser: UserProfile = JSON.parse(rawUser);
          setUser(parsedUser);
          const userModels = parsedModels.filter((m) => m.userId === parsedUser.id);
          if (userModels.length > 0) {
            setActiveModelId(userModels[0].id);
          }
        }
      } catch (err) {
        console.warn('Hydration warning:', err);
      } finally {
        setIsHydrated(true);
      }
    })();
  }, []);

  const persistModels = useCallback(async (next: Model3DRecord[]) => {
    setAllModels(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.MODELS, JSON.stringify(next));
    } catch (e) {
      console.warn('Persist models warning:', e);
    }
  }, []);

  const ensureUserStarterModels = useCallback(
    async (loggedInUser: UserProfile) => {
      const existing = allModels.filter((m) => m.userId === loggedInUser.id);
      if (existing.length > 0) {
        setActiveModelId(existing[0].id);
        return;
      }
      const starters = makeStarterModels(loggedInUser.id);
      const merged = [...starters, ...allModels];
      await persistModels(merged);
      setActiveModelId(starters[0].id);
    },
    [allModels, persistModels]
  );

  const completeLogin = useCallback(
    async (profile: UserProfile) => {
      setUser(profile);
      await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(profile));
      await ensureUserStarterModels(profile);
    },
    [ensureUserStarterModels]
  );

  const activeClientId = useMemo(() => {
    if (Platform.OS === 'ios') return settings.googleIosClientId || settings.googleWebClientId;
    if (Platform.OS === 'android')
      return settings.googleAndroidClientId || settings.googleWebClientId;
    return settings.googleWebClientId;
  }, [settings]);

  const hasRealGoogleClientId = Boolean(activeClientId && activeClientId.trim().length > 8);

  const signInWithRealGoogleOAuth = useCallback(async () => {
    const clientId = activeClientId.trim();
    if (!clientId) {
      throw new Error('Google OAuth Client ID is not configured.');
    }

    const redirectUri = AuthSession.makeRedirectUri({
      scheme: 'forge3d',
    });

    const request = new AuthSession.AuthRequest({
      clientId,
      scopes: ['openid', 'profile', 'email'],
      responseType: AuthSession.ResponseType.Token,
      redirectUri,
      usePKCE: false,
    });

    const result = await request.promptAsync({
      authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
    });

    if (result.type !== 'success' || !result.authentication?.accessToken) {
      throw new Error('Google sign-in was cancelled or did not return an access token.');
    }

    const userInfoRes = await fetch('https://www.googleapis.com/userinfo/v2/me', {
      headers: { Authorization: `Bearer ${result.authentication.accessToken}` },
    });
    if (!userInfoRes.ok) {
      throw new Error('Failed to fetch Google user profile.');
    }
    const info = await userInfoRes.json();
    const profile: UserProfile = {
      id: `google-${info.id || info.email}`,
      email: info.email || 'user@gmail.com',
      name: info.name || info.given_name || 'Google User',
      picture: info.picture,
      authProvider: 'google',
      createdAt: new Date().toISOString(),
    };
    await completeLogin(profile);
  }, [activeClientId, completeLogin]);

  const signInWithGmailAccount = useCallback(
    async (email: string, name: string, avatarUrl?: string) => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('Please enter a valid Gmail address.');
      }
      const displayName =
        name.trim() ||
        cleanEmail
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());

      const profile: UserProfile = {
        id: `gmail-${cleanEmail}`,
        email: cleanEmail,
        name: displayName,
        picture: avatarUrl,
        authProvider: 'google-demo',
        createdAt: new Date().toISOString(),
      };
      await completeLogin(profile);
    },
    [completeLogin]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        throw new Error('Please enter both email and password.');
      }
      const rawAccounts = await AsyncStorage.getItem(STORAGE_KEYS.EMAIL_ACCOUNTS);
      const accounts: StoredEmailAccount[] = rawAccounts ? JSON.parse(rawAccounts) : [];
      const found = accounts.find((a) => a.email === cleanEmail);

      if (found && found.password !== password) {
        throw new Error('Incorrect password for this account.');
      }

      const name =
        found?.name ||
        cleanEmail
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());

      const profile: UserProfile = {
        id: found?.id || `email-${cleanEmail}`,
        email: cleanEmail,
        name,
        authProvider: 'email',
        createdAt: new Date().toISOString(),
      };
      await completeLogin(profile);
    },
    [completeLogin]
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      if (!name.trim() || !cleanEmail.includes('@') || password.length < 4) {
        throw new Error('Please provide your name, a valid email, and a 4+ character password.');
      }
      const rawAccounts = await AsyncStorage.getItem(STORAGE_KEYS.EMAIL_ACCOUNTS);
      const accounts: StoredEmailAccount[] = rawAccounts ? JSON.parse(rawAccounts) : [];
      if (accounts.some((a) => a.email === cleanEmail)) {
        throw new Error('An account with this email already exists. Please sign in instead.');
      }
      const newAcc: StoredEmailAccount = {
        id: `email-${cleanEmail}`,
        name: name.trim(),
        email: cleanEmail,
        password,
      };
      await AsyncStorage.setItem(STORAGE_KEYS.EMAIL_ACCOUNTS, JSON.stringify([...accounts, newAcc]));
      await completeLogin({
        id: newAcc.id,
        email: newAcc.email,
        name: newAcc.name,
        authProvider: 'email',
        createdAt: new Date().toISOString(),
      });
    },
    [completeLogin]
  );

  const signInAsGuest = useCallback(async () => {
    const profile: UserProfile = {
      id: 'guest-studio-user',
      email: 'guest@forge3d.local',
      name: 'Guest Creator',
      authProvider: 'guest',
      createdAt: new Date().toISOString(),
    };
    await completeLogin(profile);
  }, [completeLogin]);

  const signOut = useCallback(async () => {
    setUser(null);
    setActiveModelId(null);
    await AsyncStorage.removeItem(STORAGE_KEYS.USER);
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      await AsyncStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(next));
    },
    [settings]
  );

  const userModels = useMemo(() => {
    if (!user) return [];
    return allModels.filter((m) => m.userId === user.id);
  }, [allModels, user]);

  const activeModel = useMemo(() => {
    if (!userModels.length) return null;
    return userModels.find((m) => m.id === activeModelId) || userModels[0];
  }, [userModels, activeModelId]);

  const create3DModel = useCallback(
    async (req: GenerationRequest): Promise<Model3DRecord> => {
      if (!user) {
        throw new Error('Please sign in first to create 3D models.');
      }

      setIsGenerating(true);
      setGenerationPercent(8);
      setGenerationStage(
        req.sourceType === 'text'
          ? 'Parsing prompt semantics & material parameters...'
          : 'Analyzing captured photo & isolating foreground subject...'
      );

      try {
        let glbUrl: string | undefined;

        if (req.provider !== 'local') {
          const cloudRes = await generateCloud3DModel({
            provider: req.provider,
            settings,
            sourceType: req.sourceType,
            imageDataUri: req.imageDataUri,
            prompt: req.prompt,
            onProgress: (p) => {
              setGenerationStage(p.stage);
              setGenerationPercent(p.percent);
            },
          });
          glbUrl = cloudRes.glbUrl;
        } else {
          // Staged pipeline feedback while local 3D mesh topology prepares
          await new Promise((r) => setTimeout(r, 220));
          setGenerationPercent(42);
          setGenerationStage(
            req.sourceType === 'text'
              ? 'Assembling parametric 3D geometry & PBR shaders...'
              : 'Computing monocular depth field & surface normals...'
          );
          await new Promise((r) => setTimeout(r, 260));
          setGenerationPercent(78);
          setGenerationStage('Constructing watertight 3D mesh & UV texture map...');
          await new Promise((r) => setTimeout(r, 200));
        }

        setGenerationPercent(100);
        setGenerationStage('3D Model Ready!');

        const autoName =
          req.name?.trim() ||
          (req.prompt?.trim()
            ? req.prompt.trim().slice(0, 36)
            : `3D Scan ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);

        const newRecord: Model3DRecord = {
          id: `model-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          userId: user.id,
          name: autoName,
          sourceType: req.sourceType,
          prompt: req.prompt,
          imageDataUri: req.imageDataUri,
          reconstructionMode: req.reconstructionMode,
          providerUsed: req.provider,
          quality: req.quality,
          depthStrength: req.depthStrength,
          isolateSubject: req.isolateSubject,
          glbUrl,
          stats: { vertices: 0, triangles: 0, generationMs: 0 },
          materialConfig: {
            roughness: 0.4,
            metalness: 0.12,
            scale: 1.0,
            extrusionMultiplier: 1.0,
          },
          createdAt: new Date().toISOString(),
        };

        const next = [newRecord, ...allModels];
        await persistModels(next);
        setActiveModelId(newRecord.id);
        return newRecord;
      } finally {
        setIsGenerating(false);
      }
    },
    [user, settings, allModels, persistModels]
  );

  const updateModelMaterial = useCallback(
    async (id: string, patch: Partial<MaterialConfig>) => {
      const next = allModels.map((m) =>
        m.id === id ? { ...m, materialConfig: { ...m.materialConfig, ...patch } } : m
      );
      await persistModels(next);
    },
    [allModels, persistModels]
  );

  const updateModelStats = useCallback(
    async (id: string, stats: ModelStats) => {
      const current = allModels.find((m) => m.id === id);
      if (
        current &&
        current.stats.vertices === stats.vertices &&
        current.stats.triangles === stats.triangles
      ) {
        return;
      }
      const next = allModels.map((m) => (m.id === id ? { ...m, stats } : m));
      await persistModels(next);
    },
    [allModels, persistModels]
  );

  const renameModel = useCallback(
    async (id: string, name: string) => {
      const clean = name.trim();
      if (!clean) return;
      const next = allModels.map((m) => (m.id === id ? { ...m, name: clean } : m));
      await persistModels(next);
    },
    [allModels, persistModels]
  );

  const deleteModel = useCallback(
    async (id: string) => {
      const next = allModels.filter((m) => m.id !== id);
      await persistModels(next);
      if (activeModelId === id) {
        const remaining = next.filter((m) => m.userId === user?.id);
        setActiveModelId(remaining[0]?.id || null);
      }
    },
    [allModels, activeModelId, user?.id, persistModels]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      isHydrated,
      user,
      settings,
      models: userModels,
      activeModelId: activeModel?.id || null,
      activeModel,
      isGenerating,
      generationStage,
      generationPercent,
      hasRealGoogleClientId,
      signInWithRealGoogleOAuth,
      signInWithGmailAccount,
      signInWithEmail,
      signUpWithEmail,
      signInAsGuest,
      signOut,
      updateSettings,
      setActiveModelId,
      create3DModel,
      updateModelMaterial,
      updateModelStats,
      renameModel,
      deleteModel,
    }),
    [
      isHydrated,
      user,
      settings,
      userModels,
      activeModel,
      isGenerating,
      generationStage,
      generationPercent,
      hasRealGoogleClientId,
      signInWithRealGoogleOAuth,
      signInWithGmailAccount,
      signInWithEmail,
      signUpWithEmail,
      signInAsGuest,
      signOut,
      updateSettings,
      create3DModel,
      updateModelMaterial,
      updateModelStats,
      renameModel,
      deleteModel,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within AppProvider');
  }
  return ctx;
}
