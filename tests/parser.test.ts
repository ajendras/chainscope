import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { parseTrace, inferFramework, validate } from '../src/lib/parser';
import type { Trace, AgentStep } from '../src/lib/parser';

describe('Chainscope Parser', () => {
  let demoTrace: Trace;

  beforeEach(() => {
    const demoPath = path.resolve(__dirname, '../examples/demo-trace.json');
    const raw = JSON.parse(fs.readFileSync(demoPath, 'utf-8'));
    demoTrace = parseTrace(raw);
  });

  describe('inferFramework', () => {
    it('correctly identifies CrewAI logs', () => {
      expect(inferFramework('CrewAI task started with sequential process')).toBe('crewai');
      expect(inferFramework('Using CrewAI version 0.51.0 - Agent execution')).toBe('crewai');
      expect(inferFramework('Crew output: Task completed by researcher')).toBe('crewai');
    });

    it('correctly identifies LangChain logs', () => {
      expect(inferFramework('LangChain AgentExecutor with tools')).toBe('langchain');
      expect(inferFramework('Callback: on_llm_start for chain run')).toBe('langchain');
      expect(inferFramework('langchain.schema.output_parser')).toBe('langchain');
    });

    it('correctly identifies AutoGen logs', () => {
      expect(inferFramework('AutoGen GroupChatManager initiated')).toBe('autogen');
      expect(inferFramework('AssistantAgent received message from UserProxy')).toBe('autogen');
      expect(inferFramework('autogen.agentchat.conversable_agent')).toBe('autogen');
    });

    it('defaults to langchain for unknown formats', () => {
      expect(inferFramework('Some generic execution log without keywords')).toBe('langchain');
      expect(inferFramework('')).toBe('langchain');
      expect(inferFramework('random text')).toBe('langchain');
    });
  });

  describe('parseTrace', () => {
    it('parses the realistic CrewAI demo trace into canonical form', () => {
      expect(demoTrace).toBeDefined();
      expect(demoTrace.id).toBe('crewai-research-001');
      expect(demoTrace.framework).toBe('crewai');
      expect(demoTrace.name).toBe('AI Agent Framework Analysis Crew');
      expect(demoTrace.steps.length).toBe(10);
      expect(demoTrace.metadata?.totalTokens).toBe(15320);
      expect(demoTrace.metadata?.totalCost).toBe(0.0766);
    });

    it('preserves and normalizes nested step structure', () => {
      const llmStep = demoTrace.steps.find(
        (s: AgentStep) => s.type === 'llm' && s.children && s.children.length > 0
      );
      expect(llmStep).toBeDefined();
      expect(llmStep!.children!.length).toBeGreaterThan(0);
      expect(llmStep!.children![0].type).toBe('tool');
      expect(llmStep!.children![0].toolCall?.name).toBe('web_search');
    });

    it('normalizes a raw LangChain trace shape', () => {
      const rawLangchain = {
        id: 'lc-run-1',
        session_id: 'abc123',
        steps: [
          {
            type: 'llm',
            action: 'plan',
            prompt: 'You are a researcher. Think step by step about {query}',
            output: 'I should search the web first.',
            token_usage: 245,
          },
          {
            type: 'tool',
            tool: 'search',
            input: { query: 'AI agent frameworks' },
            observation: 'Found LangChain, CrewAI, AutoGen',
          },
        ],
        metadata: {
          started_at: '2024-10-18T10:22:11Z',
        },
      };

      const parsed = parseTrace(rawLangchain);
      expect(parsed.framework).toBe('langchain');
      expect(parsed.steps).toHaveLength(2);
      expect(parsed.steps[0].type).toBe('llm');
      expect(parsed.steps[0].title).toBe('plan');
      expect(parsed.steps[0].prompt).toContain('researcher');
      expect(parsed.steps[1].type).toBe('tool');
      expect(parsed.steps[1].toolCall?.name).toBe('search');
    });

    it('normalizes a raw CrewAI trace shape', () => {
      const rawCrewAI = {
        crew_name: 'ResearchCrew',
        tasks: [
          {
            description: 'Research the latest frameworks',
            output: 'LangGraph is the new standard...',
            agent: 'Researcher',
            tools_used: ['web_search'],
          },
          {
            description: 'Write comparison report',
            output: '# Final Report ...',
            agent: 'Writer',
          },
        ],
        token_usage: 8740,
      };

      const parsed = parseTrace(rawCrewAI);
      expect(parsed.framework).toBe('crewai');
      expect(parsed.name).toBe('ResearchCrew');
      expect(parsed.steps).toHaveLength(2);
      expect(parsed.steps[0].type).toBe('llm');
      expect(parsed.steps[0].title).toBe('Research the latest frameworks');
      expect(parsed.steps[0].response).toContain('LangGraph');
    });

    it('throws descriptive errors for malformed input', () => {
      expect(() => parseTrace(null)).toThrow(
        'parseTrace: input must be a non-null object'
      );
      expect(() => parseTrace('string input')).toThrow(
        'parseTrace: input must be a non-null object'
      );
      expect(() => parseTrace({})).toThrow(
        'parseTrace: trace must contain steps array'
      );
      expect(() => parseTrace({ steps: 'not-an-array' })).toThrow(
        'parseTrace: trace must contain steps array'
      );
    });

    it('gracefully handles error-containing steps', () => {
      const errorInput = {
        id: 'error-run',
        framework: 'crewai',
        name: 'Error Demo',
        steps: [
          {
            id: 'err-1',
            type: 'tool',
            description: 'Call external API',
            error: 'Rate limit exceeded. Try again in 60s.',
            status: 'error',
          },
          {
            id: 'ok-1',
            type: 'observation',
            description: 'Fallback to cached data',
            status: 'success',
          },
        ],
      };

      const parsed = parseTrace(errorInput);
      expect(parsed.steps[0].status).toBe('error');
      expect(parsed.steps[0].error).toContain('Rate limit');
      expect(parsed.steps[0].title).toBe('Call external API');
      expect(parsed.steps[1].status).toBe('success');
    });

    it('adds missing IDs, defaults status, and ensures consistent shape', () => {
      const incomplete = {
        name: 'Incomplete Trace',
        steps: [
          {
            type: 'llm',
            prompt: 'Hello',
            response: 'Hi there',
          },
          {
            type: 'tool',
            toolCall: {
              name: 'calculator',
              args: { op: 'add' },
              output: '42',
            },
          },
        ],
      };

      const parsed = parseTrace(incomplete);
      expect(parsed.id).toMatch(/^trace-[a-z0-9]+$/);
      expect(parsed.steps[0].id).toMatch(/^step-[a-z0-9]+$/);
      expect(parsed.steps[0].status).toBe('success');
      expect(parsed.steps[0].title).toBe('LLM Call');
      expect(parsed.steps[1].title).toBe('calculator');
      expect(parsed.steps[1].toolCall?.name).toBe('calculator');
    });
  });

  describe('validate', () => {
    it('returns true for well-formed canonical traces', () => {
      expect(validate(demoTrace)).toBe(true);
    });

    it('returns false for traces missing critical fields', () => {
      const bad1 = { ...demoTrace, steps: undefined };
      expect(validate(bad1 as any)).toBe(false);

      const bad2 = { ...demoTrace, id: '' };
      expect(validate(bad2)).toBe(false);

      const bad3 = {
        ...demoTrace,
        steps: [{ type: 'llm' }] as AgentStep[],
      };
      expect(validate(bad3)).toBe(false);
    });

    it('returns true for minimal valid trace', () => {
      const minimal: Trace = {
        id: 'min-1',
        framework: 'langchain',
        name: 'Minimal',
        steps: [
          {
            id: 's1',
            type: 'thought',
            title: 'Start',
            status: 'success',
          },
        ],
        metadata: {},
      };
      expect(validate(minimal)).toBe(true);
    });
  });

  describe('edge cases', () => {
    it('handles trace with zero steps', () => {
      const emptyTraceInput = {
        id: 'empty-1',
        framework: 'crewai',
        name: 'Empty Execution',
        steps: [],
      };
      const parsed = parseTrace(emptyTraceInput);
      expect(parsed.steps).toEqual([]);
      expect(validate(parsed)).toBe(true); // empty is allowed by parser
    });

    it('recursively processes deep nesting without stack overflow', () => {
      let current: any = { id: 'deep-leaf', type: 'observation', title: 'Leaf', status: 'success' };
      for (let i = 0; i < 25; i++) {
        current = {
          id: `level-${i}`,
          type: 'llm',
          title: `Nested level ${i}`,
          status: 'success',
          children: [current],
        };
      }
      const deepInput = {
        id: 'deep-trace',
        framework: 'autogen',
        name: 'Deep Nesting Test',
        steps: [current],
      };

      const parsed = parseTrace(deepInput);
      expect(parsed.steps[0].children).toBeDefined();
      // Walk one level to confirm structure survived
      let node = parsed.steps[0];
      for (let i = 0; i < 5; i++) {
        expect(node.children).toBeDefined();
        node = node.children![0];
      }
      expect(node.id).toContain('level');
    });

    it('searchable content is normalized for tool calls and observations', () => {
      const parsed = demoTrace;
      const toolStep = parsed.steps.find((s) => s.toolCall !== undefined);
      expect(toolStep).toBeDefined();
      expect(toolStep!.toolCall!.name).toBeDefined();
      expect(toolStep!.toolCall!.output).toBeDefined();
    });
  });
});
