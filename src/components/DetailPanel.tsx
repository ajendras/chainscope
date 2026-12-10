'use client';

import React, { useState, useCallback } from 'react';
import type { AgentStep } from '@/lib/parser';
import PromptViewer from './PromptViewer';

interface DetailPanelProps {
  /** The currently selected AgentStep to inspect */
  step: AgentStep;
}

/**
 * Contextual inspector panel that renders either a PromptViewer (for LLM calls)
 * or a detailed ToolCard (for tool invocations). Includes copy buttons and
 * high-contrast monochrome styling consistent with the rest of Chainscope.
 */
const DetailPanel: React.FC<DetailPanelProps> = ({ step }) => {
  const [copiedType, setCopiedType] = useState<string | null>(null);

  const isLLM = step.type === 'llm' || Boolean(step.prompt);
  const isTool = step.type === 'tool' || Boolean(step.toolCall);

  const copyToClipboard = useCallback((content: string, label: string) => {
    if (!content) return;
    navigator.clipboard.writeText(content).then(() => {
      setCopiedType(label);
      setTimeout(() => setCopiedType(null), 1600);
    }).catch(() => {
      // Fallback for environments where clipboard is blocked
      console.log('Copied content:', content);
    });
  }, []);

  const handleCopyFullStep = useCallback(() => {
    copyToClipboard(JSON.stringify(step, null, 2), 'full-step');
  }, [step, copyToClipboard]);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#0a0a0a]">
      {/* Step header with metadata */}
      <div className="shrink-0 border-b border-white/10 bg-mono-900 px-7 py-6">
        <div className="flex items-start gap-4">
          <div
            className={`status-badge ${
              step.status === 'error'
                ? 'border-accent text-accent'
                : 'border-white/40 text-white/70'
            }`}
          >
            {step.type.toUpperCase()}
          </div>

          <div className="flex-1 min-w-0">
            <div className="text-[21px] font-semibold leading-none text-white tracking-[-0.02em]">
              {step.title}
            </div>
            {step.content && step.content !== step.title && (
              <div className="mt-4 text-sm text-white/70 leading-relaxed line-clamp-3">
                {step.content}
              </div>
            )}
          </div>
        </div>

        <div className="mt-7 flex items-center gap-x-8 text-xs font-mono">
          {step.latencyMs !== undefined && (
            <div>
              <span className="text-white/40">LATENCY</span>
              <span className="ml-3 text-white tabular-nums">{step.latencyMs}ms</span>
            </div>
          )}
          {step.tokenCount !== undefined && (
            <div>
              <span className="text-white/40">TOKENS</span>
              <span className="ml-3 text-accent tabular-nums">{step.tokenCount}</span>
            </div>
          )}
          {step.status === 'error' && (
            <div className="text-accent font-medium">EXECUTION ERROR</div>
          )}
        </div>
      </div>

      {/* Main content area */}
      <div className="flex-1 overflow-auto scrollbar-thin">
        {isLLM ? (
          <PromptViewer
            prompt={step.prompt || step.content || ''}
            variables={step.variables || {}}
            response={step.response || 'No response captured.'}
            tokenCount={step.tokenCount}
          />
        ) : isTool && step.toolCall ? (
          <div className="p-7 space-y-9">
            {/* Tool name */}
            <div>
              <div className="text-accent text-xs tracking-[1.5px] font-medium mb-1">TOOL EXECUTION</div>
              <div className="text-2xl font-semibold text-white font-mono tracking-tight">
                {step.toolCall.name}
              </div>
            </div>

            {/* Arguments */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="uppercase text-xs tracking-widest text-white/60">Input Arguments</div>
                <button
                  onClick={() =>
                    copyToClipboard(
                      JSON.stringify(step.toolCall!.args, null, 2),
                      'tool-args'
                    )
                  }
                  className="text-xs text-accent hover:text-white transition-colors border border-transparent hover:border-accent/60 px-4 py-1"
                >
                  {copiedType === 'tool-args' ? 'COPIED ✓' : 'COPY'}
                </button>
              </div>
              <div className="panel p-5 font-mono text-sm overflow-auto max-h-64 text-white/80 border-white/10 bg-black">
                {JSON.stringify(step.toolCall.args, null, 2)}
              </div>
            </div>

            {/* Output */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="uppercase text-xs tracking-widest text-white/60">Tool Output</div>
                <button
                  onClick={() => copyToClipboard(step.toolCall!.output, 'tool-output')}
                  className="text-xs text-accent hover:text-white transition-colors border border-transparent hover:border-accent/60 px-4 py-1"
                >
                  {copiedType === 'tool-output' ? 'COPIED ✓' : 'COPY'}
                </button>
              </div>
              <div className="panel p-5 text-sm whitespace-pre-wrap font-light leading-relaxed border-white/10 bg-black text-white/90 max-h-[280px] overflow-auto">
                {step.toolCall.output || '(empty output)'}
              </div>
              {step.toolCall.latencyMs && (
                <div className="mt-3 text-right text-[10px] text-white/40">
                  completed in {step.toolCall.latencyMs}ms
                </div>
              )}
            </div>

            {step.error && (
              <div className="panel border-accent/40 p-5">
                <div className="uppercase text-accent text-xs tracking-widest mb-2">ERROR TRACE</div>
                <pre className="font-mono text-xs text-accent/90 whitespace-pre-wrap">
                  {step.error}
                </pre>
              </div>
            )}

            {/* Simulated diff control */}
            <button
              onClick={() => {
                alert(
                  'DIFF would compare this tool call against the nearest prior invocation of the same tool.\n\nFull structured data available via COPY FULL STEP button below.'
                );
              }}
              className="w-full border border-white/30 py-4 text-xs tracking-[1px] hover:bg-white/5 text-white/70 hover:text-white transition-colors"
            >
              COMPARE WITH PREVIOUS INVOCATION
            </button>
          </div>
        ) : (
          /* Generic step viewer (observations, thoughts, nested) */
          <div className="p-8 text-sm">
            <div className="prose prose-invert text-white/80">
              {step.content || step.response || 'No detailed content available for this node.'}
            </div>

            {step.children && step.children.length > 0 && (
              <div className="mt-12">
                <div className="uppercase text-accent text-xs tracking-widest mb-5">
                  NESTED STEPS ({step.children.length})
                </div>
                <div className="space-y-6 border-l border-white/10 pl-6">
                  {step.children.map((child, idx) => (
                    <div key={child.id || idx} className="text-xs">
                      <div className="font-medium text-white">{child.title}</div>
                      <div className="text-white/50 mt-1 line-clamp-2">
                        {child.content || child.response || '—'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer actions */}
      <div className="shrink-0 border-t border-white/10 bg-mono-900 p-4 flex gap-3">
        <button
          onClick={handleCopyFullStep}
          className="flex-1 h-11 border border-white/30 text-xs tracking-widest hover:bg-mono-800 transition-colors text-white/80 hover:text-white"
        >
          {copiedType === 'full-step' ? 'COPIED FULL STEP' : 'COPY FULL STEP'}
        </button>

        <button
          onClick={() => {
            const summary = `## ${step.title}\n\n**Type:** ${step.type}\n**Status:** ${step.status}\n\n${
              step.prompt ? `**Prompt:**\n\`\`\`\n${step.prompt}\n\`\`\`\n\n` : ''
            }${
              step.response ? `**Response:**\n\`\`\`\n${step.response}\n\`\`\`` : ''
            }`;
            copyToClipboard(summary, 'markdown');
            alert('Markdown summary copied to clipboard (full HTML export available in CLI).');
          }}
          className="flex-1 h-11 bg-accent text-black text-xs font-semibold tracking-widest hover:brightness-110 active:scale-[0.985] transition-all"
        >
          EXPORT AS MD
        </button>
      </div>
    </div>
  );
};

export default DetailPanel;
