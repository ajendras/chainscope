/**
 * Core parser and type definitions for Chainscope.
 * Normalizes traces from LangChain, CrewAI, AutoGen and arbitrary JSON
 * into a consistent recursive tree of AgentStep nodes.
 *
 * All input validation throws descriptive errors to help developers
 * quickly understand malformed trace files.
 */

export interface ToolCall {
  /** Name of the invoked tool or function */
  name: string;
  /** Arguments supplied to the tool (structured object) */
  args: Record<string, any>;
  /** Textual or structured output returned by the tool */
  output: string;
  /** Execution time in milliseconds (optional) */
  latencyMs?: number;
  /** Error message if the tool failed */
  error?: string;
}

export interface AgentStep {
  /** Unique identifier for this step */
  id: string;
  /** Step category - determines UI rendering path */
  type: 'llm' | 'tool' | 'observation' | 'thought';
  /** Human-readable title shown in the trace tree */
  title: string;
  /** Additional descriptive text or thought content */
  content?: string;
  /** Original prompt template (LLM steps only) */
  prompt?: string;
  /** Variables substituted into the prompt template */
  variables?: Record<string, any>;
  /** Raw model output / completion */
  response?: string;
  /** Execution status */
  status: 'success' | 'error' | 'pending';
  /** Wall-clock latency in milliseconds */
  latencyMs?: number;
  /** Number of tokens used by this step */
  tokenCount?: number;
  /** Nested child steps (recursive) */
  children?: AgentStep[];
  /** Detailed tool invocation metadata (if type === 'tool') */
  toolCall?: ToolCall;
  /** Error payload when status is 'error' */
  error?: string;
}

export interface Trace {
  /** Unique trace identifier */
  id: string;
  /** Detected or declared framework */
  framework: 'crewai' | 'langchain' | 'autogen' | 'custom';
  /** Human-readable name of the agent run */
  name: string;
  /** Top-level execution steps */
  steps: AgentStep[];
  /** Aggregate metadata (tokens, cost, timestamps, etc.) */
  metadata?: {
    startedAt?: string;
    totalTokens?: number;
    totalCost?: number;
    model?: string;
    [key: string]: unknown;
  };
}

/**
 * Parses an arbitrary input (JSON object, string, or array) into a normalized Trace.
 * Automatically detects framework, normalizes steps, fills missing IDs,
 * and performs structural validation.
 *
 * @param input - Raw trace data from a file, API response, or demo object
 * @returns Fully validated Trace object ready for the UI
 * @throws {Error} With a helpful message if the data cannot be parsed or is malformed
 */
export function parseTrace(input: unknown): Trace {
  if (input == null) {
    throw new Error('parseTrace: input cannot be null or undefined');
  }

  let data: any;
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input);
    } catch (err) {
      throw new Error('parseTrace: input string is not valid JSON');
    }
  } else if (typeof input === 'object') {
    data = input;
  } else {
    throw new Error(`parseTrace: unsupported input type "${typeof input}"`);
  }

  const framework = inferFramework(JSON.stringify(data));

  let rawSteps: any[] = [];
  if (Array.isArray(data)) {
    rawSteps = data;
  } else if (Array.isArray(data.steps)) {
    rawSteps = data.steps;
  } else if (Array.isArray(data.intermediate_steps)) {
    // LangChain classic format
    rawSteps = normalizeLangchainIntermediateSteps(data.intermediate_steps);
  } else {
    // Single step or unknown shape - wrap it
    rawSteps = [data];
  }

  const normalizedSteps = rawSteps.map((s: any) => normalizeStep(s));

  const trace: Trace = {
    id: data.id || data.trace_id || `trace-${Date.now().toString(36)}`,
    framework,
    name:
      data.name ||
      data.title ||
      `${framework.charAt(0).toUpperCase() + framework.slice(1)} Agent Execution`,
    steps: normalizedSteps,
    metadata: {
      startedAt: data.started_at || data.startedAt || new Date().toISOString(),
      totalTokens:
        data.total_tokens ||
        data.totalTokens ||
        calculateTotalTokens(normalizedSteps),
      totalCost: data.total_cost || data.totalCost,
      model: data.model || data.llm_model,
      ...data.metadata,
    },
  };

  if (!validate(trace)) {
    throw new Error(
      'parseTrace: validation failed. Trace must contain a valid id, name, and non-empty steps array. ' +
        'Each step must have an id, type, and title. See the demo-trace.json for an example schema.'
    );
  }

  return trace;
}

/**
 * Detects the originating framework by scanning a serialized trace for
 * characteristic keywords. Used both by parseTrace and the CLI.
 */
export function inferFramework(log: string): 'crewai' | 'langchain' | 'autogen' | 'custom' {
  const lower = log.toLowerCase();
  if (lower.includes('crewai') || lower.includes('task') && lower.includes('agent_executor')) {
    return 'crewai';
  }
  if (
    lower.includes('langchain') ||
    lower.includes('lang_chain') ||
    lower.includes('intermediate_steps') ||
    lower.includes('run_manager')
  ) {
    return 'langchain';
  }
  if (lower.includes('autogen') || lower.includes('agentchat') || lower.includes('conversable')) {
    return 'autogen';
  }
  return 'custom';
}

/**
 * Validates a Trace object and all nested steps.
 * Returns true only when the minimal required fields are present and correctly typed.
 */
export function validate(trace: Trace): boolean {
  if (!trace || typeof trace !== 'object') return false;
  if (typeof trace.id !== 'string' || trace.id.length === 0) return false;
  if (typeof trace.name !== 'string' || trace.name.length === 0) return false;
  if (!Array.isArray(trace.steps) || trace.steps.length === 0) return false;

  return trace.steps.every((step) => validateStep(step));
}

function validateStep(step: AgentStep): boolean {
  if (!step || typeof step !== 'object') return false;
  if (typeof step.id !== 'string' || step.id.length === 0) return false;
  if (typeof step.type !== 'string' || step.type.length === 0) return false;
  if (typeof step.title !== 'string' || step.title.length === 0) return false;
  if (step.children !== undefined && !Array.isArray(step.children)) return false;
  return true;
}

/** Recursively normalizes any step-like object into our canonical AgentStep shape. */
function normalizeStep(input: any): AgentStep {
  if (!input || typeof input !== 'object') {
    return {
      id: 'invalid-step',
      type: 'observation',
      title: 'Invalid or missing step data',
      status: 'error',
      content: 'Parser could not interpret this node',
    };
  }

  const toolCall = extractToolCall(input);

  return {
    id: input.id || `step-${Math.random().toString(36).slice(2, 11)}`,
    type: determineStepType(input, toolCall),
    title: input.title || input.name || input.role || 'Unnamed Step',
    content: input.content || input.thought || input.observation || input.text,
    prompt: input.prompt || input.template || input.input_prompt,
    variables: input.variables || input.input_variables || extractVariables(input),
    response: input.response || input.output || input.result || input.completion,
    status: input.error ? 'error' : (input.status || 'success'),
    latencyMs: input.latencyMs || input.latency || input.time_elapsed,
    tokenCount: input.tokenCount || input.tokens || input.token_usage?.total_tokens,
    children: extractChildren(input),
    toolCall,
    error: input.error ? String(input.error) : undefined,
  };
}

function determineStepType(input: any, toolCall?: ToolCall): AgentStep['type'] {
  if (input.type) return input.type;
  if (input.prompt || input.template) return 'llm';
  if (toolCall) return 'tool';
  if (input.observation || input.output) return 'observation';
  return 'thought';
}

function extractToolCall(input: any): ToolCall | undefined {
  const candidate = input.toolCall || input.tool || input.function || input.action;
  if (!candidate) return undefined;

  let args = candidate.args || candidate.arguments || candidate.input || {};
  if (typeof args === 'string') {
    try {
      args = JSON.parse(args);
    } catch {
      args = { raw: args };
    }
  }

  return {
    name: candidate.name || candidate.tool || candidate.function || 'unknown_tool',
    args: args as Record<string, any>,
    output: candidate.output || input.output || input.result || '',
    latencyMs: candidate.latencyMs || input.latency,
    error: candidate.error || input.error,
  };
}

function extractVariables(input: any): Record<string, any> | undefined {
  if (input.variables) return input.variables;
  if (input.input_variables) return input.input_variables;
  if (input.query || input.user_query) {
    return { query: input.query || input.user_query };
  }
  return undefined;
}

function extractChildren(input: any): AgentStep[] | undefined {
  const children = input.children || input.steps || input.substeps;
  if (!Array.isArray(children)) return undefined;
  return children.map((c: any) => normalizeStep(c));
}

function normalizeLangchainIntermediateSteps(intermediate: any[]): any[] {
  return intermediate.map((entry, idx) => {
    const action = Array.isArray(entry) ? entry[0] : entry;
    const observation = Array.isArray(entry) ? entry[1] : undefined;
    return {
      id: `lc-step-${idx}`,
      type: 'tool',
      title: action?.tool || 'Tool Invocation',
      toolCall: {
        name: action?.tool || 'unknown',
        args: action?.tool_input || {},
        output: observation || '',
      },
      status: 'success',
    };
  });
}

function calculateTotalTokens(steps: AgentStep[]): number {
  return steps.reduce((sum, step) => {
    const own = typeof step.tokenCount === 'number' ? step.tokenCount : 0;
    const childTotal = step.children ? calculateTotalTokens(step.children) : 0;
    return sum + own + childTotal;
  }, 0);
}

// Re-export types for convenience
export type { Trace, AgentStep, ToolCall };
