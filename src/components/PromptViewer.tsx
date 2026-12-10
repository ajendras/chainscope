'use client';

import React, { useState, useMemo, useCallback } from 'react';
import Editor from '@monaco-editor/react';

interface PromptViewerProps {
  /** Raw prompt template (may contain {variable} placeholders) */
  prompt: string;
  /** Variables that were injected into the template */
  variables?: Record<string, any>;
  /** Raw LLM response / completion */
  response: string;
  /** Optional token count for this specific call */
  tokenCount?: number;
}

/**
 * Monaco-based prompt inspector. Displays the original template,
 * interpolated variables, rendered prompt, and final LLM response.
 * All editors are read-only with high-contrast HC-Black theme to match
 * the bold monochrome aesthetic.
 */
const PromptViewer: React.FC<PromptViewerProps> = ({
  prompt,
  variables = {},
  response,
  tokenCount,
}) => {
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  const renderedPrompt = useMemo(() => {
    if (!prompt) return '';
    let result = prompt;
    Object.entries(variables).forEach(([key, value]) => {
      const regex = new RegExp(`\\{${key}\\}`, 'gi');
      const replacement =
        typeof value === 'object' && value !== null
          ? JSON.stringify(value, null, 2)
          : String(value);
      result = result.replace(regex, replacement);
    });
    return result;
  }, [prompt, variables]);

  const copyToClipboard = useCallback((text: string, section: string) => {
    if (!text.trim()) return;
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedSection(section);
        setTimeout(() => setCopiedSection(null), 1450);
      })
      .catch((err) => {
        console.error('Copy failed', err);
      });
  }, []);

  const editorOptions = {
    readOnly: true,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    fontSize: 13,
    fontFamily: 'ui-monospace, Menlo, Monaco, Consolas, monospace',
    lineNumbers: 'on' as const,
    wordWrap: 'on' as const,
    automaticLayout: true,
    padding: { top: 12, bottom: 12 },
  };

  return (
    <div className="px-6 py-7 space-y-10 text-sm">
      {/* Header bar */}
      <div className="flex items-center justify-between pb-5 border-b border-white/10">
        <div>
          <div className="text-accent tracking-[2px] text-xs font-medium">LLM PROMPT</div>
          <div className="text-2xl font-semibold text-white mt-1 tracking-tighter">INSPECTOR</div>
        </div>

        {tokenCount && (
          <div className="text-right">
            <div className="text-[10px] text-white/40">TOKENS USED</div>
            <div className="text-4xl font-light text-accent tabular-nums tracking-tighter mt-0.5">
              {tokenCount}
            </div>
          </div>
        )}
      </div>

      {/* Prompt Template */}
      <div>
        <div className="flex justify-between items-baseline mb-3">
          <div className="uppercase text-xs tracking-widest text-white/60">Template</div>
          <button
            onClick={() => copyToClipboard(prompt, 'template')}
            className="text-xs font-medium px-5 py-1 border border-transparent hover:border-accent text-accent hover:text-white transition-colors"
          >
            {copiedSection === 'template' ? 'COPIED ✓' : 'COPY TEMPLATE'}
          </button>
        </div>
        <div className="border border-white/10 bg-black overflow-hidden h-44">
          <Editor
            height="100%"
            language="markdown"
            value={prompt || '# No prompt template provided'}
            theme="hc-black"
            options={editorOptions}
          />
        </div>
      </div>

      {/* Variables */}
      {Object.keys(variables).length > 0 && (
        <div>
          <div className="flex justify-between items-baseline mb-3">
            <div className="uppercase text-xs tracking-widest text-white/60">Injected Variables</div>
            <button
              onClick={() =>
                copyToClipboard(JSON.stringify(variables, null, 2), 'variables')
              }
              className="text-xs font-medium px-5 py-1 border border-transparent hover:border-accent text-accent hover:text-white transition-colors"
            >
              {copiedSection === 'variables' ? 'COPIED ✓' : 'COPY JSON'}
            </button>
          </div>
          <div className="panel p-5 font-mono text-xs bg-black border border-white/10 max-h-40 overflow-auto text-white/80 whitespace-pre">
            {JSON.stringify(variables, null, 2)}
          </div>
        </div>
      )}

      {/* Rendered Prompt */}
      <div>
        <div className="uppercase text-xs tracking-widest text-white/60 mb-3">
          Rendered Prompt (after variable substitution)
        </div>
        <div className="border border-white/10 bg-black overflow-hidden h-40">
          <Editor
            height="100%"
            language="markdown"
            value={renderedPrompt || 'No rendered prompt available'}
            theme="hc-black"
            options={{
              ...editorOptions,
              lineNumbers: 'off' as const,
            }}
          />
        </div>
      </div>

      {/* LLM Response */}
      <div>
        <div className="flex justify-between items-baseline mb-3">
          <div className="uppercase text-xs tracking-widest text-white/60">Model Response</div>
          <button
            onClick={() => copyToClipboard(response, 'response')}
            className="text-xs font-medium px-5 py-1 border border-transparent hover:border-accent text-accent hover:text-white transition-colors"
          >
            {copiedSection === 'response' ? 'COPIED ✓' : 'COPY RESPONSE'}
          </button>
        </div>
        <div className="border border-white/10 bg-black overflow-hidden h-[260px]">
          <Editor
            height="100%"
            language="markdown"
            value={response || '(empty response)'}
            theme="hc-black"
            options={editorOptions}
          />
        </div>
      </div>

      <div className="text-[10px] text-white/30 pt-4 border-t border-white/10">
        Prompt and response are shown exactly as sent/received by the LLM.
        Token counts are derived from the raw API payload.
      </div>
    </div>
  );
};

export default PromptViewer;
