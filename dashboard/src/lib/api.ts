import { Run } from '@/types/run';
import { adaptBackendRun, convertTemplateToBackend } from './runAdapter';

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5050";

export async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options?.headers,
      },
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  } catch (error) {
    if (error instanceof TypeError && error.message.includes("fetch")) {
      throw new Error("Backend not reachable. Is the server running on port 5050?");
    }
    throw error;
  }
}

export async function checkHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/api/health`);
    return response.ok;
  } catch {
    return false;
  }
}

export const api = {
  health: checkHealth,

  createRun: async (goal: string, template: string) => {
    const backendTemplate = convertTemplateToBackend(template);
    const result = await fetchApi<{ runId: string }>('/api/runs', {
      method: 'POST',
      body: JSON.stringify({ goal, template: backendTemplate }),
    });
    return result;
  },

  startRun: (runId: string, injectFailure?: boolean) =>
    fetchApi<{ ok: boolean; status: string }>(`/api/runs/${runId}/start`, {
      method: 'POST',
    }),

  getRun: async (runId: string) => {
    const result = await fetchApi<{ run: any }>(`/api/runs/${runId}`);
    return adaptBackendRun(result.run);
  },

  getAllRuns: async () => {
    const result = await fetchApi<{ runs: any[] }>('/api/runs');
    return result.runs.map(adaptBackendRun);
  },
};

