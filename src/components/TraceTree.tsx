'use client';

import React, { useState, useCallback, useMemo } from 'react';
import type { AgentStep } from '@/lib/parser';

interface TraceTreeProps {
  steps: AgentStep[];
  onSelect: (step: AgentStep) => void;
  selectedId?: string;
  searchTerm?: string;
}

const TraceTree: React.FC<TraceTreeProps> = ({
  steps,
  onSelect,
  selectedId,
  searchTerm = '',
}) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggleExpanded = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const matchesSearch = useCallback((step: AgentStep, term: string): boolean => {
    if (!term) return true;
    const q = term.toLowerCase();
    
    const searchable: string[] = [
      step.id,
      step.type,
      step.title || '',
      step.content || '',
      step.prompt || '',
      step.response || '',
      step.status || '',
    ];

    if (step.toolCall) {
      searchable.push(
        step.toolCall.name,
        JSON.stringify(step.toolCall.args || {}),
        step.toolCall.output || ''
      );
    }

    return searchable.some((field) => field.toLowerCase().includes(q));
  }, []);

  const hasMatchingDescendant = useCallback((step: AgentStep, term: string): boolean => {
    if (!term) return true;
    if (matchesSearch(step, term)) return true;
    
    if (step.children && step.children.length > 0) {
      return step.children.some((child) => 
        matchesSearch(child, term) || hasMatchingDescendant(child, term)
      );
    }
    return false;
  }, [matchesSearch]);

  const renderNode = useCallback((step: AgentStep, depth: number = 0): React.ReactNode => {
    const hasChildren = !!(step.children && step.children.length > 0);
    const isExpanded = expandedIds.has(step.id);
    const isSelected = selectedId === step.id;
    const term = searchTerm.trim();
    
    const nodeMatches = matchesSearch(step, term);
    const hasDescendantMatch = hasMatchingDescendant(step, term);

    // Hide completely irrelevant nodes during search
    if (term && !nodeMatches && !hasDescendantMatch) {
      return null;
    }

    const shouldShowChildren = hasChildren && isExpanded && (!term || hasDescendantMatch);

    return (
      <div key={step.id} className="group">
        {/* Node row */}
        <div
          className={`trace-node ${isSelected ? 'trace-node-selected' : ''}`}
          style={{ paddingLeft: `${20 + depth * 26}px` }}
          onClick={() => onSelect(step)}
        >
          {/* Expand control */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (hasChildren) toggleExpanded(step.id);
            }}
            className={`w-4 h-4 flex items-center justify-center text-xs transition-transform flex-shrink-0 ${
              !hasChildren ? 'text-white/20' : 'text-white/60 hover:text-accent'
            }`}
            aria-label={isExpanded ? 'Collapse' : 'Expand'}
          >
            {hasChildren ? (isExpanded ? '▾' : '▸') : '●'}
          </button>

          {/* Status / type badge */}
          <div
            className={`status-badge ${
              step.status === 'error'
                ? 'border-accent text-accent'
                : 'border-white/40 text-white/70'
            }`}
          >
            {step.type === 'llm' ? 'LLM' : 
             step.type === 'tool' ? 'TOOL' : 
             step.type === 'observation' ? 'OBS' : 
             step.type.toUpperCase().slice(0, 4)}
          </div>

          {/* Main content */}
          <div className="flex-1 min-w-0 truncate">
            <span className="font-medium text-white">
              {step.title || step.content?.slice(0, 68) || 'Unnamed step'}
            </span>
            {step.latencyMs && (
              <span className="ml-4 text-[10px] font-mono text-white/40">
                {step.latencyMs}ms
              </span>
            )}
          </div>

          {/* Right metadata */}
          <div className="flex items-center gap-3 text-xs font-mono text-white/40">
            {step.tokenCount && (
              <div className="bg-white/5 px-2 py-px border border-white/10">
                {step.tokenCount}
              </div>
            )}
            {step.status === 'error' && (
              <div className="text-accent text-[10px] font-medium">ERR</div>
            )}
          </div>
        </div>

        {/* Children */}
        {shouldShowChildren && step.children && (
          <div className="border-l border-white/10 ml-[29px]">
            {step.children.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  }, [
    expandedIds, 
    selectedId, 
    searchTerm, 
    onSelect, 
    toggleExpanded, 
    matchesSearch, 
    hasMatchingDescendant
  ]);

  const renderedNodes = useMemo(() => {
    return steps.map((step) => renderNode(step, 0));
  }, [steps, renderNode]);

  if (steps.length === 0) {
    return (
      <div className="p-12 text-center text-white/30 text-sm">
        Trace contains no steps
      </div>
    );
  }

  return (
    <div className="py-2 text-sm select-none">
      {renderedNodes}
    </div>
  );
};

export default TraceTree;
