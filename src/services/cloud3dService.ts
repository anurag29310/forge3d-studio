import { AppSettings, CloudProvider } from '@/types/models';

export interface CloudTaskProgress {
  stage: string;
  percent: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Generates a full 360° .GLB 3D model via cloud AI APIs (Meshy, Tripo3D, or Replicate)
 * when an API key is configured by the user.
 */
export async function generateCloud3DModel(params: {
  provider: Exclude<CloudProvider, 'local'>;
  settings: AppSettings;
  sourceType: 'camera' | 'gallery' | 'text';
  imageDataUri?: string;
  prompt?: string;
  onProgress?: (p: CloudTaskProgress) => void;
}): Promise<{ glbUrl: string }> {
  const { provider, settings, sourceType, imageDataUri, prompt, onProgress } = params;

  if (provider === 'meshy') {
    const key = settings.meshyApiKey.trim();
    if (!key) {
      throw new Error('Meshy API key is missing. Add it in Profile -> Cloud AI Settings or switch to Local 3D Engine.');
    }
    return runMeshyGeneration({ key, sourceType, imageDataUri, prompt, onProgress });
  }

  if (provider === 'tripo3d') {
    const key = settings.tripoApiKey.trim();
    if (!key) {
      throw new Error('Tripo3D API key is missing. Add it in Profile -> Cloud AI Settings or switch to Local 3D Engine.');
    }
    return runTripoGeneration({ key, sourceType, imageDataUri, prompt, onProgress });
  }

  const key = settings.replicateApiKey.trim();
  if (!key) {
    throw new Error('Replicate API key is missing. Add it in Profile -> Cloud AI Settings or switch to Local 3D Engine.');
  }
  return runReplicateGeneration({ key, imageDataUri, prompt, onProgress });
}

async function runMeshyGeneration(opts: {
  key: string;
  sourceType: 'camera' | 'gallery' | 'text';
  imageDataUri?: string;
  prompt?: string;
  onProgress?: (p: CloudTaskProgress) => void;
}): Promise<{ glbUrl: string }> {
  const isText = opts.sourceType === 'text' || !opts.imageDataUri;
  const endpoint = isText
    ? 'https://api.meshy.ai/openapi/v2/text-to-3d'
    : 'https://api.meshy.ai/openapi/v1/image-to-3d';

  opts.onProgress?.({ stage: 'Submitting job to Meshy 3D AI...', percent: 10 });

  const body = isText
    ? {
        mode: 'preview',
        prompt: opts.prompt || 'Detailed 3D object',
        art_style: 'realistic',
        should_remesh: true,
      }
    : {
        image_url: opts.imageDataUri,
        enable_pbr: true,
        should_remesh: true,
      };

  const createRes = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${opts.key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!createRes.ok) {
    const errTxt = await createRes.text();
    throw new Error(`Meshy API error (${createRes.status}): ${errTxt}`);
  }

  const created = await createRes.json();
  const taskId = created.result;
  if (!taskId) {
    throw new Error('Meshy API did not return a task ID.');
  }

  for (let attempt = 0; attempt < 90; attempt++) {
    await sleep(3000);
    const pollRes = await fetch(`${endpoint}/${taskId}`, {
      headers: { Authorization: `Bearer ${opts.key}` },
    });
    if (!pollRes.ok) continue;
    const statusData = await pollRes.json();
    const pct = typeof statusData.progress === 'number' ? statusData.progress : 25;
    opts.onProgress?.({
      stage: `Meshy AI synthesizing 360° mesh (${pct}%)...`,
      percent: Math.max(15, Math.min(95, pct)),
    });

    if (statusData.status === 'SUCCEEDED' && statusData.model_urls?.glb) {
      return { glbUrl: statusData.model_urls.glb };
    }
    if (statusData.status === 'FAILED' || statusData.status === 'EXPIRED') {
      throw new Error(statusData.task_error?.message || 'Meshy 3D generation failed.');
    }
  }

  throw new Error('Meshy 3D generation timed out.');
}

async function runTripoGeneration(opts: {
  key: string;
  sourceType: 'camera' | 'gallery' | 'text';
  imageDataUri?: string;
  prompt?: string;
  onProgress?: (p: CloudTaskProgress) => void;
}): Promise<{ glbUrl: string }> {
  opts.onProgress?.({ stage: 'Submitting job to Tripo3D AI...', percent: 12 });

  const isText = opts.sourceType === 'text' || !opts.imageDataUri;
  let taskPayload: Record<string, unknown>;

  if (isText) {
    taskPayload = {
      type: 'text_to_model',
      prompt: opts.prompt || 'Detailed 3D object',
    };
  } else {
    taskPayload = {
      type: 'image_to_model',
      file: {
        type: 'jpg',
        url: opts.imageDataUri,
      },
    };
  }

  const createRes = await fetch('https://api.tripo3d.ai/v2/openapi/task', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${opts.key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(taskPayload),
  });

  if (!createRes.ok) {
    const errTxt = await createRes.text();
    throw new Error(`Tripo3D API error (${createRes.status}): ${errTxt}`);
  }

  const created = await createRes.json();
  const taskId = created?.data?.task_id;
  if (!taskId) {
    throw new Error('Tripo3D did not return a valid task_id.');
  }

  for (let attempt = 0; attempt < 90; attempt++) {
    await sleep(3000);
    const pollRes = await fetch(`https://api.tripo3d.ai/v2/openapi/task/${taskId}`, {
      headers: { Authorization: `Bearer ${opts.key}` },
    });
    if (!pollRes.ok) continue;
    const pollJson = await pollRes.json();
    const task = pollJson?.data;
    const pct = typeof task?.progress === 'number' ? task.progress : 30;

    opts.onProgress?.({
      stage: `Tripo3D generating 360° model (${pct}%)...`,
      percent: Math.max(15, Math.min(96, pct)),
    });

    if (task?.status === 'success') {
      const glbUrl = task?.output?.pbr_model || task?.output?.model;
      if (glbUrl) return { glbUrl };
      throw new Error('Tripo3D succeeded without a GLB URL.');
    }
    if (task?.status === 'failed' || task?.status === 'cancelled') {
      throw new Error('Tripo3D task failed.');
    }
  }

  throw new Error('Tripo3D generation timed out.');
}

async function runReplicateGeneration(opts: {
  key: string;
  imageDataUri?: string;
  prompt?: string;
  onProgress?: (p: CloudTaskProgress) => void;
}): Promise<{ glbUrl: string }> {
  if (!opts.imageDataUri) {
    throw new Error('Replicate TRELLIS requires a captured photo or uploaded image.');
  }

  opts.onProgress?.({ stage: 'Starting Replicate TRELLIS 3D reconstruction...', percent: 15 });

  const createRes = await fetch('https://api.replicate.com/v1/models/firtoz/trellis/predictions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${opts.key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      input: {
        images: [opts.imageDataUri],
        generate_model: true,
        texture_size: 1024,
      },
    }),
  });

  if (!createRes.ok) {
    const errTxt = await createRes.text();
    throw new Error(`Replicate API error (${createRes.status}): ${errTxt}`);
  }

  const prediction = await createRes.json();
  const pollUrl = prediction?.urls?.get;
  if (!pollUrl) {
    throw new Error('Replicate did not return a prediction polling URL.');
  }

  for (let attempt = 0; attempt < 90; attempt++) {
    await sleep(3000);
    const pollRes = await fetch(pollUrl, {
      headers: { Authorization: `Bearer ${opts.key}` },
    });
    if (!pollRes.ok) continue;
    const statusJson = await pollRes.json();

    opts.onProgress?.({
      stage: `Replicate TRELLIS status: ${statusJson.status}...`,
      percent: Math.min(94, 20 + attempt * 2),
    });

    if (statusJson.status === 'succeeded') {
      const glbUrl = statusJson.output?.model_file || statusJson.output;
      if (typeof glbUrl === 'string') return { glbUrl };
      throw new Error('Replicate output did not include a GLB file URL.');
    }
    if (statusJson.status === 'failed' || statusJson.status === 'canceled') {
      throw new Error(statusJson.error || 'Replicate prediction failed.');
    }
  }

  throw new Error('Replicate generation timed out.');
}
