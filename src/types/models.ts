export type AuthProviderType = 'google' | 'google-demo' | 'email' | 'guest';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  picture?: string;
  authProvider: AuthProviderType;
  createdAt: string;
}

export type ReconstructionMode = 'volumetric' | 'relief' | 'lathe' | 'voxel';

export type CloudProvider = 'local' | 'tripo3d' | 'meshy' | 'replicate';

export type MeshQuality = 'standard' | 'high' | 'ultra';

export type RenderShading = 'textured' | 'clay' | 'wireframe' | 'normals' | 'points';

export type LightingPreset = 'studio' | 'sunset' | 'cyber' | 'daylight';

export interface AppSettings {
  googleWebClientId: string;
  googleIosClientId: string;
  googleAndroidClientId: string;
  preferredProvider: CloudProvider;
  tripoApiKey: string;
  meshyApiKey: string;
  replicateApiKey: string;
  defaultQuality: MeshQuality;
  autoIsolateSubject: boolean;
  autoRotateDefault: boolean;
}

export interface MaterialConfig {
  roughness: number;
  metalness: number;
  scale: number;
  extrusionMultiplier: number;
}

export interface ModelStats {
  vertices: number;
  triangles: number;
  generationMs: number;
}

export interface Model3DRecord {
  id: string;
  userId: string;
  name: string;
  sourceType: 'camera' | 'gallery' | 'text';
  prompt?: string;
  imageDataUri?: string;
  reconstructionMode: ReconstructionMode;
  providerUsed: CloudProvider;
  quality: MeshQuality;
  depthStrength: number;
  isolateSubject: boolean;
  glbUrl?: string;
  stats: ModelStats;
  materialConfig: MaterialConfig;
  createdAt: string;
}

export interface GenerationRequest {
  name?: string;
  sourceType: 'camera' | 'gallery' | 'text';
  prompt?: string;
  imageDataUri?: string;
  reconstructionMode: ReconstructionMode;
  provider: CloudProvider;
  quality: MeshQuality;
  depthStrength: number;
  isolateSubject: boolean;
}
