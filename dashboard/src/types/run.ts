export type StepStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface RunStep {
  id: string;
  name: string;
  status: StepStatus;
  startedAt?: string;
  endedAt?: string;
  logs: string[];
  outputs?: Record<string, unknown>;
}

export interface RunArtifacts {
  planJson?: string;
  lintReport?: string;
  testReport?: string;
  buildReport?: string;
  installReport?: string;

  // NEW: single patch artifact (from injectFailure demo)
  diffPatch?: string;

  // Optional future extensions
  screenshots?: string[];
}

export interface Run {
  id: string;
  userId?: string;
  goal: string;
  template: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  createdAt: string;
  updatedAt: string;
  deployedUrl?: string;
  previewUrl?: string; // Live dev server preview
  timelineSteps: RunStep[];
  artifacts: RunArtifacts;
}

export interface Settings {
  deployProvider: 'vercel' | 'firebase' | 'netlify';
  testMode: boolean;
  maxRetryCount: number;
  modelChoice: 'gemini-3-pro' | 'gemini-3-flash';
  injectFailure?: boolean; // For demo purposes
}

export const TEMPLATES = [
  { value: 'nextjs-website', label: 'Next.js Website' },
  { value: 'nextjs-firebase', label: 'Next.js + Firebase App' },
  { value: 'mern-crud', label: 'MERN CRUD App' },
  { value: 'react-dashboard', label: 'React Dashboard' },
] as const;

export const DEFAULT_STEPS: Omit<RunStep, 'logs' | 'outputs'>[] = [
  { id: 'planning', name: 'Planning', status: 'pending' },
  { id: 'scaffolding', name: 'Scaffolding', status: 'pending' },
  { id: 'building', name: 'Building', status: 'pending' },
  { id: 'testing', name: 'Testing', status: 'pending' },
  { id: 'fixing', name: 'Fixing (VibeCoder)', status: 'pending' },
  { id: 'deploying', name: 'Deploying', status: 'pending' },
  { id: 'browser-qa', name: 'Browser QA', status: 'pending' },
  { id: 'proof-bundle', name: 'Proof Bundle', status: 'pending' },
];
