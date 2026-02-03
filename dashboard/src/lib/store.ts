import type { Run } from "@/types/run";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5050";

// ---------- Backend Types ----------

type BackendRunStatus = "CREATED" | "RUNNING" | "COMPLETED" | "FAILED";

type BackendStepStatus = "PENDING" | "RUNNING" | "PASS" | "FAIL";

type BackendRun = {
  id: string;
  goal: string;
  template: string;
  status: BackendRunStatus;
  createdAt: number;
  updatedAt: number;
  steps: Array<{
    name: string;
    status: BackendStepStatus;
    startedAt?: number;
    endedAt?: number;
    logs: string[];
  }>;
  liveLogs: string[];
  deployedUrl?: string;
  previewUrl?: string; // Live dev server preview
  artifacts: {
    planJson?: string;
    testReport?: string;
    buildLog?: string;
    deployUrl?: string;
    diffPatch?: string;
    installReport?: string;
    // optional future fields
    lintReport?: string;
    buildReport?: string;
  };
  error?: string;
};

// ---------- Helpers ----------

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BACKEND_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

function mapStatus(status: BackendRunStatus): Run["status"] {
  switch (status) {
    case "CREATED":
      return "pending";
    case "RUNNING":
      return "running";
    case "COMPLETED":
      return "completed";
    case "FAILED":
      return "failed";
    default:
      return "pending";
  }
}

function mapStepStatus(status: BackendStepStatus): "pending" | "running" | "completed" | "failed" {
  switch (status) {
    case "PENDING":
      return "pending";
    case "RUNNING":
      return "running";
    case "PASS":
      return "completed";
    case "FAIL":
      return "failed";
    default:
      return "pending";
  }
}

function mapBackendRunToFrontend(run: BackendRun): Run {
  // Map step names to IDs for frontend
  const stepNameToId: Record<string, string> = {
    "Planning": "planning",
    "Scaffolding": "scaffolding",
    "Building": "building",
    "Testing": "testing",
    "Fixing (VibeCoder)": "fixing",
    "Deploying": "deploying",
    "Browser QA": "browser-qa",
    "Proof Bundle": "proof-bundle",
  };

  // Distribute liveLogs to step logs
  const stepLogMap = new Map<string, string[]>();
  let activeStepId = "planning";

  for (const log of run.liveLogs) {
    // Parse log format: [Category] message
    const match = log.match(/^\[([^\]]+)\]\s*(.*)$/);
    if (match) {
      const [, category, message] = match;
      // If category matches a step name, update active step
      if (stepNameToId[category]) {
        activeStepId = stepNameToId[category];
      }
      // Add log to the active step (or the step it belongs to)
      const targetStepId = stepNameToId[category] || activeStepId;
      if (!stepLogMap.has(targetStepId)) {
        stepLogMap.set(targetStepId, []);
      }
      // Include the message part (without the category prefix)
      stepLogMap.get(targetStepId)!.push(message || log);
    } else {
      // Logs without bracket format go to active step
      if (!stepLogMap.has(activeStepId)) {
        stepLogMap.set(activeStepId, []);
      }
      stepLogMap.get(activeStepId)!.push(log);
    }
  }

  return {
    id: run.id,
    goal: run.goal,
    template: normalizeTemplateFromBackend(run.template),
    status: mapStatus(run.status),
    createdAt: new Date(run.createdAt).toISOString(),
    updatedAt: new Date(run.updatedAt).toISOString(),
    deployedUrl: run.deployedUrl || run.artifacts.deployUrl || "",
    previewUrl: run.previewUrl || "", // Live preview URL
    // Frontend Timeline expects timelineSteps
    timelineSteps: run.steps.map((s) => {
      const stepId = stepNameToId[s.name] || s.name.toLowerCase().replace(/\s+/g, "-");
      const parsedLogs = stepLogMap.get(stepId) || [];
      const allLogs = [...(s.logs || []), ...parsedLogs];

      return {
        id: stepId,
        name: s.name,
        status: mapStepStatus(s.status),
        logs: allLogs.length > 0 ? allLogs : [],
        startedAt: s.startedAt ? new Date(s.startedAt).toISOString() : undefined,
        endedAt: s.endedAt ? new Date(s.endedAt).toISOString() : undefined,
        outputs: {},
      };
    }),
    // Frontend expects artifacts object
    artifacts: {
      planJson: run.artifacts.planJson,
      lintReport: "✔ lint ok (simulation)",
      testReport: run.artifacts.testReport,
      buildReport: run.artifacts.buildLog,
      installReport: run.artifacts.installReport,
      diffPatch: run.artifacts.diffPatch,
    },
  } as Run;
}

// ---------- Settings (local) ----------

import type { Settings } from "@/types/run";

const SETTINGS_KEY = "autoship_settings";

export const defaultSettings: Settings = {
  deployProvider: 'vercel',
  testMode: true,
  maxRetryCount: 3,
  modelChoice: 'gemini-3-flash',
  injectFailure: false,
};

export function getSettings(): Settings {
  try {
    if (typeof window === 'undefined') return defaultSettings;
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings;
    return { ...defaultSettings, ...JSON.parse(raw) };
  } catch {
    return defaultSettings;
  }
}

export function saveSettings(settings: Settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

// ---------- API functions used in Dashboard ----------

export async function createRun(goal: string, template: string): Promise<Run> {
  const { runId } = await http<{ runId: string }>("/api/runs", {
    method: "POST",
    body: JSON.stringify({
      goal,
      template: normalizeTemplate(template),
    }),
  });

  // Immediately fetch run details
  const { run } = await http<{ run: BackendRun }>(`/api/runs/${runId}`);
  return mapBackendRunToFrontend(run);
}

export async function startRun(runId: string, injectFailure?: boolean) {
  // injectFailure optional (backend may ignore for now)
  await http(`/api/runs/${runId}/start`, {
    method: "POST",
    body: JSON.stringify({ injectFailure: !!injectFailure }),
  });
}

export function getArtifactsZipUrl(runId: string) {
  const backend = import.meta.env.VITE_BACKEND_URL || "http://localhost:5050";
  return `${backend.replace(/\/$/, "")}/api/runs/${runId}/artifacts.zip`;
}

export function pollRun(runId: string, onUpdate: (run: Run) => void, pollMs = 1500) {
  let stopped = false;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const tick = async () => {
    if (stopped) return;

    try {
      const { run } = await http<{ run: BackendRun }>(`/api/runs/${runId}`);
      const frontendRun = mapBackendRunToFrontend(run);
      onUpdate(frontendRun);

      // Stop polling if run is completed or failed
      if (frontendRun.status === 'completed' || frontendRun.status === 'failed') {
        stopped = true;
        return;
      }
    } catch (error) {
      // ignore transient polling errors, but log for debugging
      console.warn('Polling error:', error);
    }

    // Continue polling if not stopped
    if (!stopped) {
      timeoutId = setTimeout(tick, pollMs);
    }
  };

  tick();

  // return stopPolling function
  return () => {
    stopped = true;
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  };
}

export async function getRun(id: string): Promise<Run | undefined> {
  try {
    const { run } = await http<{ run: BackendRun }>(`/api/runs/${id}`);
    return mapBackendRunToFrontend(run);
  } catch {
    return undefined;
  }
}

export async function getRuns(): Promise<Run[]> {
  try {
    const { runs } = await http<{ runs: BackendRun[] }>("/api/runs");
    return runs.map(mapBackendRunToFrontend);
  } catch {
    return [];
  }
}

// ---------- Template normalization ----------

function normalizeTemplate(template: string): "nextjs_basic" | "nextjs_firebase" | "mern_crud" {
  // Your UI uses template values like "nextjs-website", etc.
  // Map them to backend accepted values
  if (template.includes("firebase")) return "nextjs_firebase";
  if (template.includes("mern")) return "mern_crud";
  return "nextjs_basic";
}

function normalizeTemplateFromBackend(template: string): string {
  // Convert backend template to frontend template
  if (template === "nextjs_firebase") return "nextjs-firebase";
  if (template === "mern_crud") return "mern-crud";
  return "nextjs-website";
}
