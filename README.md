# Forge3D Studio — Mobile & Web 3D Model Creator (Expo / React Native)

**Forge3D Studio** is a cross-platform mobile and web app built with **React Native (Expo)** and **Three.js** that turns **captured camera photos**, **uploaded images**, and **text descriptions** into interactive, exportable 3D models (`.GLB`, `.OBJ`, `.STL`).

## Features

- **Google (Gmail) Sign-In & Studio Accounts**
  - Supports live **Google OAuth 2.0** (`expo-auth-session`) via configurable Google Client IDs (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` or in-app settings).
  - Includes an instant **Gmail Account Picker / Custom Gmail Login**, **Email & Password Sign Up / Sign In**, and **Guest Mode** for zero-setup testing.
- **Live Camera Object Scanner (`expo-camera`)**
  - Open the device camera directly inside the app, toggle front/back lenses & flash, frame any object, snap a picture, and convert it into a 3D model.
  - Also supports **Photo Library Import** (`expo-image-picker`) and **1-Tap Studio Sample Captures**.
- **Hybrid 3D Generation Engine (Offline + Cloud AI)**
  - **Local Instant 3D Engine (Zero API Keys Needed)**:
    - Automatic foreground subject isolation (corner-seeded border clustering flood-fill) + Chamfer silhouette distance inflation + shape-from-shading surface detail.
    - 4 Reconstruction Modes: **Volumetric 360° Closed Mesh**, **3D Bas-Relief Plaque**, **360° Rotational Lathe**, and **Face-Culled 3D Voxel Sculpture**.
    - **Semantic Text-to-3D Synthesizer** for generating 3D vehicles, robots, mugs, rockets, crowns, weapons, crystals, trees, buildings, furniture, and procedural harmonic sculptures from any text prompt.
  - **Optional Cloud 360° AI Providers**:
    - Built-in integrations for **Meshy AI**, **Tripo3D**, and **Replicate (TRELLIS)** — add your API keys anytime in the **Profile** tab.
- **Interactive 60fps 3D Studio & Exporter**
  - Orbit, pinch-zoom, auto-rotate turntable, ground grid, and HD PNG render capture.
  - Shading modes: **Textured**, **Clay**, **Wireframe**, **Normals**, and **Point Cloud**.
  - Lighting rigs: **Studio**, **Sunset**, **Cyber**, and **Daylight**, plus real-time material finish & 3D depth controls.
  - Export real **`.GLB`** (glTF 2.0 binary with embedded textures), **`.OBJ`**, and 3D-printable **`.STL`** files via `expo-sharing` / browser download.

## Quick Start

```bash
# Install dependencies
npm install

# Start Expo (scan QR code with Expo Go on iOS / Android, or press 'w' for Web)
npm start

# Launch directly on Mobile Simulators or Web
npm run ios
npm run android
npm run web
```
