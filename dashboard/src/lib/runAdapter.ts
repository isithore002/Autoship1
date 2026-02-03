import type { Run as FrontendRun, RunStep, RunArtifacts } from '@/types/run';

// Backend types (matching the new backend structure)
type BackendRunStatus = "CREATED" | "RUNNING" | "COMPLETED" | "FAILED";
type BackendStepStatus = "PENDING" | "RUNNING" | "PASS" | "FAIL";
type BackendStepName = "Planning" | "Scaffolding" | "Building" | "Testing" | "Fixing (VibeCoder)" | "Deploying" | "Browser QA" | "Proof Bundle";

interface BackendStep {
  name: BackendStepName;
  status: BackendStepStatus;
  startedAt?: number;
  endedAt?: number;
  logs: string[];
}

interface BackendArtifacts {
  planJson?: string;
  testReport?: string;
  buildLog?: string;
  deployUrl?: string;
  installReport?: string;
  lintReport?: string;
  diffPatch?: string;
}

interface BackendRun {
  id: string;
  goal: string;
  template: "nextjs_basic" | "nextjs_firebase" | "mern_crud";
  status: BackendRunStatus;
  createdAt: number;
  updatedAt: number;
  steps: BackendStep[];
  liveLogs: string[];
  deployedUrl?: string;
  artifacts: BackendArtifacts;
  error?: string;
}

// Convert backend step name to frontend step id
function stepNameToId(name: BackendStepName): string {
  const mapping: Record<BackendStepName, string> = {
    "Planning": "planning",
    "Scaffolding": "scaffolding",
    "Building": "building",
    "Testing": "testing",
    "Fixing (VibeCoder)": "fixing",
    "Deploying": "deploying",
    "Browser QA": "browser-qa",
    "Proof Bundle": "proof-bundle",
  };
  return mapping[name] || name.toLowerCase().replace(/\s+/g, '-');
}

// Convert backend status to frontend status
function convertStatus(status: BackendRunStatus): FrontendRun['status'] {
  const mapping: Record<BackendRunStatus, FrontendRun['status']> = {
    "CREATED": "pending",
    "RUNNING": "running",
    "COMPLETED": "completed",
    "FAILED": "failed",
  };
  return mapping[status] || "pending";
}

// Convert backend step status to frontend step status
function convertStepStatus(status: BackendStepStatus): RunStep['status'] {
  const mapping: Record<BackendStepStatus, RunStep['status']> = {
    "PENDING": "pending",
    "RUNNING": "running",
    "PASS": "pass",
    "FAIL": "fail",
  };
  return mapping[status] || "pending";
}

// Convert backend template to frontend template
function convertTemplate(template: BackendRun['template']): string {
  const mapping: Record<BackendRun['template'], string> = {
    "nextjs_basic": "nextjs-website",
    "nextjs_firebase": "nextjs-firebase",
    "mern_crud": "mern-crud",
  };
  return mapping[template] || template;
}

// Convert backend artifacts to frontend artifacts
function convertArtifacts(backend: BackendArtifacts): RunArtifacts {
  return {
    planJson: backend.planJson,
    testReport: backend.testReport,
    buildReport: backend.buildLog, // backend uses buildLog, frontend uses buildReport
    installReport: backend.installReport,
    lintReport: backend.lintReport,
    diffPatch: backend.diffPatch,
    screenshots: undefined, // backend doesn't provide this
  };
}

// Convert backend run to frontend run
export function adaptBackendRun(backend: BackendRun): FrontendRun {
  // Distribute liveLogs to step logs
  const stepLogMap = new Map<string, string[]>();
  const stepNameToIdMap: Record<string, string> = {
    "Planning": "planning",
    "Scaffolding": "scaffolding",
    "Building": "building",
    "Testing": "testing",
    "Fixing (VibeCoder)": "fixing",
    "Deploying": "deploying",
    "Browser QA": "browser-qa",
    "Proof Bundle": "proof-bundle",
  };
  
  // Track which step is currently active based on logs
  let activeStepId = "planning";
  
  for (const log of backend.liveLogs) {
    // Parse log format: [Category] message
    const match = log.match(/^\[([^\]]+)\]\s*(.*)$/);
    if (match) {
      const [, category, message] = match;
      // If category matches a step name, update active step
      if (stepNameToIdMap[category]) {
        activeStepId = stepNameToIdMap[category];
      }
      // Add log to the active step (or the step it belongs to)
      const targetStepId = stepNameToIdMap[category] || activeStepId;
      if (!stepLogMap.has(targetStepId)) {
        stepLogMap.set(targetStepId, []);
      }
      // Include the full log line for context
      stepLogMap.get(targetStepId)!.push(message || log);
    } else {
      // Logs without bracket format go to active step
      if (!stepLogMap.has(activeStepId)) {
        stepLogMap.set(activeStepId, []);
      }
      stepLogMap.get(activeStepId)!.push(log);
    }
  }

  // Convert steps
  const timelineSteps: RunStep[] = backend.steps.map((step) => {
    const stepId = stepNameToId(step.name);
    // Combine logs from step.logs and parsed liveLogs
    const parsedLogs = stepLogMap.get(stepId) || [];
    const stepLogs = [...(step.logs || []), ...parsedLogs];
    
    return {
      id: stepId,
      name: step.name,
      status: convertStepStatus(step.status),
      startedAt: step.startedAt ? new Date(step.startedAt).toISOString() : undefined,
      endedAt: step.endedAt ? new Date(step.endedAt).toISOString() : undefined,
      logs: stepLogs.length > 0 ? stepLogs : [], // Ensure we always have an array
      outputs: {},
    };
  });

  return {
    id: backend.id,
    goal: backend.goal,
    template: convertTemplate(backend.template),
    status: convertStatus(backend.status),
    createdAt: new Date(backend.createdAt).toISOString(),
    updatedAt: new Date(backend.updatedAt).toISOString(),
    deployedUrl: backend.deployedUrl,
    timelineSteps,
    artifacts: convertArtifacts(backend.artifacts),
  };
}

// Convert frontend template to backend template
export function convertTemplateToBackend(template: string): BackendRun['template'] {
  const mapping: Record<string, BackendRun['template']> = {
    "nextjs-website": "nextjs_basic",
    "nextjs-firebase": "nextjs_firebase",
    "mern-crud": "mern_crud",
  };
  return mapping[template] || "nextjs_basic";
}

