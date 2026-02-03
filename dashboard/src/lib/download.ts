/**
 * Downloads run artifacts as a ZIP file
 */
export function downloadArtifactsZip(run: {
  id: string;
  goal: string;
  artifacts: {
    planJson?: string;
    lintReport?: string;
    testReport?: string;
    buildReport?: string;
    diffs?: string[];
    screenshots?: string[];
  };
}) {
  // Create a simple text-based ZIP structure
  // For a real implementation, you'd use a library like JSZip
  // But for MVP, we'll create a simple archive format
  
  const files: Array<{ name: string; content: string }> = [];
  
  if (run.artifacts.planJson) {
    files.push({ name: 'plan.json', content: run.artifacts.planJson });
  }
  
  if (run.artifacts.lintReport) {
    files.push({ name: 'lint-report.txt', content: run.artifacts.lintReport });
  }
  
  if (run.artifacts.testReport) {
    files.push({ name: 'test-report.txt', content: run.artifacts.testReport });
  }
  
  if (run.artifacts.buildReport) {
    files.push({ name: 'build-report.txt', content: run.artifacts.buildReport });
  }
  
  if (run.artifacts.diffs && run.artifacts.diffs.length > 0) {
    files.push({ name: 'diffs.txt', content: run.artifacts.diffs.join('\n') });
  }
  
  // Create a simple archive format (TAR-like)
  // For production, use JSZip library
  const archiveContent = files.map(file => 
    `=== ${file.name} ===\n${file.content}\n\n`
  ).join('\n');
  
  const blob = new Blob([archiveContent], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `run-${run.id}-artifacts.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

