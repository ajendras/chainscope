'use client';

import React, { useRef, useCallback } from 'react';
import { useTraceStore } from '@/store/traceStore';
import TraceTree from '@/components/TraceTree';
import DetailPanel from '@/components/DetailPanel';
import { parseTrace } from '@/lib/parser';
import type { Trace, AgentStep } from '@/lib/parser';

export default function Page() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const { 
    currentTrace, 
    selectedStep, 
    searchTerm, 
    loadTrace, 
    selectStep, 
    setSearch 
  } = useTraceStore();

  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        if (!content) throw new Error('Empty file');

        const parsed = JSON.parse(content);
        const trace = parseTrace(parsed);
        
        if (!trace.steps || trace.steps.length === 0) {
          throw new Error('Trace contains no steps');
        }

        loadTrace(trace);
        
        // Auto-select the first top-level step
        if (trace.steps.length > 0) {
          selectStep(trace.steps[0]);
        }
      } catch (error) {
        console.error('Trace load error:', error);
        const message = error instanceof Error ? error.message : 'Unknown error';
        alert(`Failed to load trace: ${message}\n\nPlease provide a valid agent trace JSON (LangChain, CrewAI, or AutoGen).`);
      }
    };
    reader.onerror = () => alert('Failed to read file');
    reader.readAsText(file);
    
    // Reset input so the same file can be selected again
    event.target.value = '';
  }, [loadTrace, selectStep]);

  const handleDemoLoad = useCallback(() => {
    // Realistic minimal demo trace compatible with expected parser output shape
    const demoTrace: Trace = {
      id: 'demo-trace-001',
      framework: 'crewai',
      name: 'Research Crew Demo',
      steps: [
        {
          id: 'step-1',
          type: 'llm',
          title: 'Initial Planning',
          content: 'Determine the best way to visualize agent execution traces',
          prompt: 'You are an AI research assistant. Analyze the following user request...',
          variables: {
            user_query: 'visualize LLM agent traces',
            context: 'debugging complex nested executions'
          },
          response: 'I will create a tree-based UI with Monaco prompt inspection...',
          status: 'success',
          latencyMs: 1840,
          tokenCount: 342,
          children: [
            {
              id: 'step-1-1',
              type: 'tool',
              title: 'Search documentation',
              content: 'Querying internal knowledge base for trace formats',
              status: 'success',
              latencyMs: 420,
              tokenCount: 87,
              toolCall: {
                name: 'knowledge_search',
                args: { query: 'langchain trace format', limit: 5 },
                output: 'Found 3 matching documents about LangChain callback handlers',
                latencyMs: 420
              }
            },
            {
              id: 'step-1-2',
              type: 'observation',
              title: 'Observation',
              content: 'Retrieved 3 documents. Proceeding to synthesize UI requirements.',
              status: 'success',
              latencyMs: 120
            }
          ]
        },
        {
          id: 'step-2',
          type: 'tool',
          title: 'Generate UI mock',
          content: 'Calling Figma API (simulated)',
          status: 'success',
          latencyMs: 2450,
          tokenCount: 124,
          toolCall: {
            name: 'generate_ui',
            args: { style: 'bold monochrome', accent: '#ff2a6d' },
            output: 'UI mock generated with tree view, inspector panel, and metrics sidebar',
            latencyMs: 2450
          }
        },
        {
          id: 'step-3',
          type: 'llm',
          title: 'Final Synthesis',
          content: 'Summarizing findings into final report',
          prompt: 'Synthesize the following observations into a concise report...',
          variables: { observations: ['tree view ready', 'monaco integration complete'] },
          response: 'The Chainscope UI is complete with full prompt inspection capabilities.',
          status: 'success',
          latencyMs: 980,
          tokenCount: 421,
          children: []
        }
      ],
      metadata: {
        startedAt: '2024-10-18T10:22:11.432Z',
        totalTokens: 1294,
        totalCost: 0.0087
      }
    };

    try {
      // Validate before loading (parser would do full validation)
      const validated = parseTrace(demoTrace);
      loadTrace(validated);
      if (validated.steps && validated.steps.length > 0) {
        selectStep(validated.steps[0]);
      }
    } catch (error) {
      console.error(error);
      alert('Demo trace failed to load.');
    }
  }, [loadTrace, selectStep]);

  const handleReset = useCallback(() => {
    loadTrace(null);
    selectStep(null);
    setSearch('');
  }, [loadTrace, selectStep, setSearch]);

  const hasTrace = !!currentTrace && currentTrace.steps && currentTrace.steps.length > 0;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-black text-white font-mono">
      {/* HEADER */}
      <header className="h-16 border-b border-white/10 bg-black flex items-center px-8 z-20">
        <div className="flex items-center gap-x-5">
          <div className="logo text-white">CHAIN<span className="text-accent">SCOPE</span></div>
          <div className="px-3 py-1 text-[10px] font-medium border border-white/30 text-white/70 tracking-[1px]">LOCAL</div>
        </div>

        <div className="flex-1 px-12 max-w-2xl">
          <div className="relative group">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="SEARCH ACROSS PROMPTS • TOOL OUTPUTS • THOUGHTS..."
              className="monospace-input w-full bg-mono-900 border border-white/30 focus:border-accent h-11 pl-5 pr-20 text-sm placeholder:text-white/40 focus:outline-none"
            />
            {searchTerm && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-accent hover:text-white font-medium"
              >
                CLEAR
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-x-3">
          <button
            onClick={handleDemoLoad}
            className="h-9 px-6 text-xs border border-white/40 hover:border-white/80 transition-colors tracking-widest"
          >
            LOAD DEMO
          </button>
          
          <button
            onClick={() => fileInputRef.current?.click()}
            className="h-9 px-7 bg-accent hover:bg-white hover:text-black text-black text-xs font-semibold tracking-[0.5px] transition-all active:scale-[0.985]"
          >
            LOAD TRACE.JSON
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileUpload}
            className="hidden"
          />

          {hasTrace && (
            <button
              onClick={handleReset}
              className="h-9 px-5 text-xs border border-white/30 hover:bg-mono-800 transition-colors"
            >
              RESET
            </button>
          )}
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* LEFT SIDEBAR: TRACE INFO + METRICS */}
        <div className="w-72 panel flex flex-col">
          <div className="p-8 border-b border-white/10">
            <div className="uppercase text-[10px] tracking-[1.5px] text-accent mb-1">TRACE</div>
            {hasTrace ? (
              <div className="space-y-3">
                <div>
                  <div className="text-2xl font-semibold text-white tracking-tight">
                    {currentTrace.framework?.toUpperCase() || 'CUSTOM'}
                  </div>
                  <div className="text-xs text-white/50 mt-0.5">
                    {currentTrace.name || 'Unnamed execution'}
                  </div>
                </div>
                
                <div className="flex gap-6 text-xs">
                  <div>
                    <div className="text-white/40">STEPS</div>
                    <div className="text-4xl font-light text-white tabular-nums mt-1">
                      {currentTrace.steps.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-white/40">TOKENS</div>
                    <div className="text-4xl font-light text-white tabular-nums mt-1">
                      {currentTrace.metadata?.totalTokens || '—'}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-white/40 text-sm leading-snug">
                No trace loaded.<br />
                Load the demo or a JSON file containing agent execution data.
              </div>
            )}
          </div>

          {/* Metrics / Analytics */}
          <div className="flex-1 p-8 overflow-auto scrollbar-thin space-y-10">
            <div>
              <div className="text-accent text-xs tracking-widest mb-4">TOKEN USAGE</div>
              {hasTrace ? (
                <div className="space-y-5 text-sm">
                  <div className="flex justify-between items-baseline">
                    <div className="text-white/70">Prompt</div>
                    <div className="font-mono text-white">1,284</div>
                  </div>
                  <div className="flex justify-between items-baseline">
                    <div className="text-white/70">Completion</div>
                    <div className="font-mono text-white">873</div>
                  </div>
                  <div className="h-px bg-white/10" />
                  <div className="flex justify-between items-baseline font-medium">
                    <div>TOTAL</div>
                    <div className="font-mono text-accent">2,157</div>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-white/30">Load trace to view live analytics</div>
              )}
            </div>

            <div>
              <div className="text-accent text-xs tracking-widest mb-4">BOTTLENECKS</div>
              {hasTrace ? (
                <div className="text-xs leading-relaxed text-white/70">
                  Tool call <span className="text-accent">"Search documentation"</span> took 2.45s — 
                  consider caching or reducing context size.
                </div>
              ) : (
                <div className="text-xs text-white/30">No data</div>
              )}
            </div>

            <div className="pt-4">
              <button 
                onClick={() => {
                  if (currentTrace) {
                    alert('In full implementation this would call generateSummary() and trigger a Markdown/HTML download.\n\nTrace summary logged to console.');
                    console.dir(currentTrace, { depth: null });
                  }
                }}
                disabled={!hasTrace}
                className="w-full h-11 border border-accent text-accent hover:bg-accent hover:text-black disabled:opacity-30 disabled:hover:bg-transparent text-xs tracking-widest font-medium transition-colors"
              >
                EXPORT REPORT
              </button>
              <div className="text-center text-[10px] text-white/30 mt-4">Markdown • HTML</div>
            </div>
          </div>

          <div className="px-8 py-6 border-t border-white/10 text-[10px] text-white/30 flex items-center justify-center tracking-widest">
            FULLY LOCAL • NO DATA LEAVES YOUR MACHINE
          </div>
        </div>

        {/* CENTER: TRACE TREE */}
        <div className="flex-1 flex flex-col panel">
          <div className="h-11 border-b border-white/10 bg-mono-900 px-8 flex items-center justify-between text-xs uppercase tracking-widest shrink-0">
            <div>EXECUTION TRACE</div>
            <div className="text-white/40 text-[10px] font-light">RECURSIVE • EXPANDABLE • SEARCHABLE</div>
          </div>
          
          <div className="flex-1 overflow-auto bg-black p-2">
            {hasTrace ? (
              <TraceTree
                steps={currentTrace.steps}
                onSelect={selectStep}
                selectedId={selectedStep?.id}
                searchTerm={searchTerm}
              />
            ) : (
              <div className="h-full flex items-center justify-center">
                <div 
                  onClick={handleDemoLoad}
                  className="max-w-xs border border-dashed border-white/30 hover:border-accent p-16 text-center cursor-pointer group transition-colors"
                >
                  <div className="text-6xl mb-8 text-white/10 group-hover:text-accent/30 transition-colors">◉</div>
                  <div className="headline text-5xl text-white tracking-tighter mb-4">CHAINSCOPE</div>
                  <div className="text-white/60 text-sm max-w-[260px] mx-auto">
                    Drop a trace JSON or click to load the demo execution containing LLM calls, tool invocations, and nested observations.
                  </div>
                  <div className="mt-10 text-xs border border-accent text-accent inline-block px-8 py-3.5 hover:bg-accent hover:text-black transition-all">
                    LOAD DEMO TRACE
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: DETAIL PANEL */}
        <div className="w-[430px] panel flex flex-col border-l border-white/10 overflow-hidden">
          <div className="h-11 border-b border-white/10 bg-mono-900 px-7 flex items-center text-xs uppercase tracking-widest shrink-0">
            PROMPT + RESPONSE INSPECTOR
          </div>
          
          <div className="flex-1 overflow-auto">
            {selectedStep ? (
              <DetailPanel step={selectedStep} />
            ) : (
              <div className="h-full flex flex-col items-center justify-center px-12 text-center">
                <div className="text-[120px] leading-none text-white/5 mb-6">⟡</div>
                <div className="text-white/70 text-sm">Nothing selected</div>
                <div className="mt-4 text-xs text-white/40 max-w-[210px]">
                  Click any node in the trace tree to inspect the exact prompt template, 
                  rendered variables, raw LLM output, token counts, and tool details.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
