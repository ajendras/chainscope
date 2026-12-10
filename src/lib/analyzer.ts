/**
 * Analytics engine for Chainscope.
 *
 * Provides token usage calculations, bottleneck detection, and rich
 * Markdown/HTML report generation from a normalized Trace. All functions
 * are tree-recursive to handle nested agent steps correctly.
 */

import type { Trace, AgentStep } from './parser';

export interface TokenBreakdown {
  /** Grand total tokens across all steps */
  total: number;
  /** Estimated prompt tokens */
  prompt: number;
  /** Estimated completion tokens */
  completion: number;
  /** Tokens grouped by step type (llm, tool, observation, thought) */
  byStepType: Record<string, number>;
}

export interface SummaryReport {
  /** Trace identifier */
  id: string;
  /** Trace name */
  name: string;
  /** Detected framework */
  framework: string;
  /** Total number of steps (including nested) */
  totalSteps: number;
  /** Token usage statistics */
  tokenUsage: TokenBreakdown;
  /** High-latency steps sorted by duration */
  bottlenecks: AgentStep[];
  /** Percentage of steps that succeeded */
  successRate: number;
  /** Estimated monetary cost (rough, based on $5/M tokens) */
  estimatedCost: number;
  /** Full Markdown report suitable for export */
  markdown: string;
  /** Timestamp when report was generated */
  generatedAt: string;
}

/**
 * Recursively counts all steps in a trace tree.
 */
function countSteps(steps: AgentStep[]): number {
  return steps.reduce((sum, step) => {
    let total = 1; // self
    if (step.children && step.children.length > 0) {
      total += countSteps(step.children);
    }
    return sum + total;
  }, 0);
}

/**
 * Recursively counts successful steps.
 */
function countSuccessfulSteps(steps: AgentStep[]): number {
  return steps.reduce((sum, step) => {
    let total = step.status === 'success' ? 1 : 0;
    if (step.children && step.children.length > 0) {
      total += countSuccessfulSteps(step.children);
    }
    return sum + total;
  }, 0);
}

/**
 * Recursively walks the trace tree and aggregates token statistics.
 */
export function calculateTokenUsage(steps: AgentStep[]): TokenBreakdown {
  const breakdown: TokenBreakdown = {
    total: 0,
    prompt: 0,
    completion: 0,
    byStepType: {},
  };

  function traverse(step: AgentStep) {
    const tokens = typeof step.tokenCount === 'number' ? step.tokenCount : 0;
    breakdown.total += tokens;

    const type = step.type;
    breakdown.byStepType[type] = (breakdown.byStepType[type] || 0) + tokens;

    // Rough split for LLM steps (can be replaced with real tiktoken logic later)
    if (type === 'llm' || Boolean(step.prompt)) {
      breakdown.prompt += Math.floor(tokens * 0.65);
      breakdown.completion += Math.floor(tokens * 0.35);
    }

    if (step.children && step.children.length > 0) {
      step.children.forEach(traverse);
    }
  }

  steps.forEach(traverse);
  return breakdown;
}

/**
 * Returns steps whose latency exceeds 1200ms, sorted descending.
 * Looks at both top-level and nested steps.
 */
export function findBottlenecks(trace: Trace): AgentStep[] {
  const bottlenecks: AgentStep[] = [];

  function traverse(step: AgentStep) {
    if (
      typeof step.latencyMs === 'number' &&
      step.latencyMs > 1200
    ) {
      bottlenecks.push(step);
    }
    if (step.children && step.children.length > 0) {
      step.children.forEach(traverse);
    }
  }

  trace.steps.forEach(traverse);

  return bottlenecks.sort((a, b) => {
    const latencyA = a.latencyMs ?? 0;
    const latencyB = b.latencyMs ?? 0;
    return latencyB - latencyA;
  });
}

/**
 * Generates a complete Markdown report for the given trace.
 * Includes overview, token analytics, bottleneck list, and a
 * human-readable narrative.
 */
function generateMarkdownReport(
  trace: Trace,
  tokenUsage: TokenBreakdown,
  bottlenecks: AgentStep[],
  successRate: number,
  estimatedCost: number
): string {
  const now = new Date().toISOString();
  let md = `# Chainscope Report\n\n`;
  md += `**Trace:** ${trace.name}\n`;
  md += `**Framework:** ${trace.framework.toUpperCase()}\n`;
  md += `**Generated:** ${now}\n\n`;

  md += `## Overview\n\n`;
  md += `- **Total Steps:** ${countSteps(trace.steps)}\n`;
  md += `- **Success Rate:** ${successRate}%\n`;
  md += `- **Total Tokens:** ${tokenUsage.total.toLocaleString()}\n`;
  md += `- **Estimated Cost:** $${estimatedCost.toFixed(4)}\n\n`;

  md += `## Token Breakdown\n\n`;
  md += `| Category | Tokens | % of Total |\n`;
  md += `|----------|--------|------------|\n`;
  md += `| Prompt | ${tokenUsage.prompt.toLocaleString()} | ${Math.round((tokenUsage.prompt / tokenUsage.total) * 100) || 0}% |\n`;
  md += `| Completion | ${tokenUsage.completion.toLocaleString()} | ${Math.round((tokenUsage.completion / tokenUsage.total) * 100) || 0}% |\n`;
  md += `| **Total** | **${tokenUsage.total.toLocaleString()}** | **100%** |\n\n`;

  md += `### Tokens by Step Type\n\n`;
  Object.entries(tokenUsage.byStepType)
    .sort((a, b) => b[1] - a[1])
    .forEach(([type, count]) => {
      md += `- **${type.toUpperCase()}**: ${count.toLocaleString()} tokens\n`;
    });
  md += `\n`;

  if (bottlenecks.length > 0) {
    md += `## Bottlenecks (${bottlenecks.length})\n\n`;
    md += `The following steps exceeded 1.2s latency and may be worth optimizing.\n\n`;

    bottlenecks.forEach((step, index) => {
      md += `### ${index + 1}. ${step.title}\n`;
      md += `- **Type:** ${step.type}\n`;
      md += `- **Latency:** ${step.latencyMs}ms\n`;
      if (step.tokenCount) md += `- **Tokens:** ${step.tokenCount}\n`;
      if (step.toolCall?.name) md += `- **Tool:** ${step.toolCall.name}\n`;
      md += `\n`;
    });
  } else {
    md += `## Bottlenecks\n\nNo significant latency bottlenecks detected.\n\n`;
  }

  md += `## Recommendations\n\n`;
  if (successRate < 90) {
    md += `- Investigate failing steps (success rate is ${successRate}%)\n`;
  }
  if (tokenUsage.total > 8000) {
    md += `- Consider reducing context size or using summarization to lower token usage\n`;
  }
  if (bottlenecks.length > 0) {
    md += `- Cache results from slow tool calls (e.g. external APIs)\n`;
    md += `- Parallelize independent LLM calls where possible\n`;
  }
  md += `- Use Chainscope's PromptViewer to inspect exact inputs/outputs for any step above\n\n`;

  md += `---\nGenerated by Chainscope • Fully local • ${now}\n`;
  return md;
}

/**
 * Main analytics entrypoint. Returns a structured report containing
 * statistics and a ready-to-save Markdown document.
 *
 * @param trace - Parsed trace (must pass validate(trace))
 * @returns Complete SummaryReport with computed metrics and Markdown
 * @throws {Error} if trace is missing or invalid
 */
export function generateSummary(trace: Trace): SummaryReport {
  if (!trace || !trace.steps || trace.steps.length === 0) {
    throw new Error(
      'generateSummary: trace must contain at least one step. ' +
        'Use parseTrace() first and verify with validate(trace).'
    );
  }

  const tokenUsage = calculateTokenUsage(trace.steps);
  const bottlenecks = findBottlenecks(trace);
  const totalSteps = countSteps(trace.steps);
  const successfulSteps = countSuccessfulSteps(trace.steps);
  const successRate = totalSteps > 0 
    ? Math.round((successfulSteps / totalSteps) * 100) 
    : 100;
  const estimatedCost = Number((tokenUsage.total * 0.000005).toFixed(5)); // ~$5 per million tokens

  const markdown = generateMarkdownReport(
    trace,
    tokenUsage,
    bottlenecks,
    successRate,
    estimatedCost
  );

  return {
    id: trace.id,
    name: trace.name,
    framework: trace.framework,
    totalSteps,
    tokenUsage,
    bottlenecks,
    successRate,
    estimatedCost,
    markdown,
    generatedAt: new Date().toISOString(),
  };
}

// Re-export types for consumers
export type { Trace, AgentStep };
