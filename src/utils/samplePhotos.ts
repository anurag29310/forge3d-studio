export interface SamplePhotoPreset {
  id: string;
  name: string;
  category: string;
  recommendedMode: 'volumetric' | 'relief' | 'lathe' | 'voxel';
  description: string;
  dataUri: string;
}

function encodeSvgDataUri(svg: string): string {
  const clean = svg.trim();
  if (typeof btoa === 'function') {
    return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(clean)))}`;
  }
  return `data:image/svg+xml;utf8,${encodeURIComponent(clean)}`;
}

export const SAMPLE_PHOTO_PRESETS: SamplePhotoPreset[] = [
  {
    id: 'sample-sneaker',
    name: 'Cyber Runner Sneaker',
    category: 'Footwear',
    recommendedMode: 'volumetric',
    description: 'High-contrast studio profile ideal for 360° volumetric mesh inflation.',
    dataUri: encodeSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
        <rect width="512" height="512" fill="#F1F5F9"/>
        <defs>
          <linearGradient id="bodyGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#4F46E5"/>
            <stop offset="55%" stop-color="#2563EB"/>
            <stop offset="100%" stop-color="#06B6D4"/>
          </linearGradient>
          <linearGradient id="soleGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="100%" stop-color="#CBD5E1"/>
          </linearGradient>
        </defs>
        <path d="M84 318 C92 265, 145 220, 198 168 C215 152, 238 158, 250 185 C270 202, 325 226, 396 248 C432 260, 446 292, 440 326 L84 326 Z" fill="url(#bodyGrad)"/>
        <path d="M168 232 C220 245, 285 266, 362 280 C340 302, 240 305, 160 286 Z" fill="#22D3EE" opacity="0.85"/>
        <path d="M225 182 L265 204 M248 198 L288 220 M272 214 L312 234" stroke="#E2E8F0" stroke-width="10" stroke-linecap="round"/>
        <path d="M72 322 L448 322 C456 346, 442 368, 412 370 L96 370 C74 370, 66 348, 72 322 Z" fill="url(#soleGrad)"/>
        <circle cx="138" cy="346" r="11" fill="#38BDF8"/>
        <circle cx="182" cy="346" r="11" fill="#38BDF8"/>
      </svg>
    `),
  },
  {
    id: 'sample-vase',
    name: 'Terracotta Amphora Vase',
    category: 'Pottery',
    recommendedMode: 'lathe',
    description: 'Symmetrical ceramic silhouette tailored for 360° rotational lathe reconstruction.',
    dataUri: encodeSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
        <rect width="512" height="512" fill="#F8FAFC"/>
        <defs>
          <radialGradient id="clay" cx="38%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#FB923C"/>
            <stop offset="55%" stop-color="#EA580C"/>
            <stop offset="100%" stop-color="#7C2D12"/>
          </radialGradient>
        </defs>
        <path d="M196 86 L316 86 C322 108, 294 128, 294 156 C294 192, 376 226, 372 310 C368 382, 320 420, 296 436 L216 436 C192 420, 144 382, 140 310 C136 226, 218 192, 218 156 C218 128, 190 108, 196 86 Z" fill="url(#clay)"/>
        <rect x="150" y="274" width="212" height="22" rx="10" fill="#FDE68A" opacity="0.85"/>
        <rect x="162" y="314" width="188" height="14" rx="7" fill="#FEF3C7" opacity="0.65"/>
      </svg>
    `),
  },
  {
    id: 'sample-gem',
    name: 'Royal Emerald Crystal',
    category: 'Jewelry & Props',
    recommendedMode: 'volumetric',
    description: 'Faceted gemstone with strong luminance planes for crisp 3D facets.',
    dataUri: encodeSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
        <rect width="512" height="512" fill="#0F172A"/>
        <polygon points="256,64 392,168 344,424 168,424 120,168" fill="#10B981"/>
        <polygon points="256,64 392,168 256,210" fill="#6EE7B7"/>
        <polygon points="256,64 120,168 256,210" fill="#34D399"/>
        <polygon points="120,168 256,210 168,424" fill="#059669"/>
        <polygon points="392,168 256,210 344,424" fill="#047857"/>
        <polygon points="256,210 344,424 168,424" fill="#10B981"/>
        <polygon points="256,122 326,182 298,358 214,358 186,182" fill="#A7F3D0" opacity="0.45"/>
      </svg>
    `),
  },
  {
    id: 'sample-robot',
    name: 'Mini Bot Companion',
    category: 'Character',
    recommendedMode: 'voxel',
    description: 'Cute toy character great for both Volumetric 3D and Voxel block meshes.',
    dataUri: encodeSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
        <rect width="512" height="512" fill="#F1F5F9"/>
        <line x1="256" y1="62" x2="256" y2="108" stroke="#475569" stroke-width="14" stroke-linecap="round"/>
        <circle cx="256" cy="56" r="18" fill="#EF4444"/>
        <rect x="148" y="106" width="216" height="150" rx="38" fill="#3B82F6"/>
        <rect x="174" y="136" width="164" height="86" rx="22" fill="#0F172A"/>
        <circle cx="218" cy="178" r="20" fill="#22D3EE"/>
        <circle cx="294" cy="178" r="20" fill="#22D3EE"/>
        <rect x="164" y="268" width="184" height="148" rx="28" fill="#2563EB"/>
        <rect x="202" y="298" width="108" height="68" rx="14" fill="#93C5FD"/>
        <rect x="112" y="280" width="40" height="104" rx="20" fill="#60A5FA"/>
        <rect x="360" y="280" width="40" height="104" rx="20" fill="#60A5FA"/>
        <rect x="192" y="416" width="44" height="52" rx="14" fill="#1E3A8A"/>
        <rect x="276" y="416" width="44" height="52" rx="14" fill="#1E3A8A"/>
      </svg>
    `),
  },
];
