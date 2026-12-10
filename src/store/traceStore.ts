import { create } from 'zustand';
import type { Trace, AgentStep } from '@/lib/parser';

export interface TraceFilters {
  /** Filter steps by type (llm, tool, observation, thought) */
  types?: string[];
  /** Filter by status (success, error) */
  status?: string[];
  /** Minimum latency threshold in ms */
  minLatencyMs?: number;
}

interface TraceStore {
  /** Currently loaded normalized trace */
  currentTrace: Trace | null;
  /** Step currently open in the DetailPanel */
  selectedStep: AgentStep | null;
  /** Global free-text search term (applied live to TraceTree) */
  searchTerm: string;
  /** Future-proof filter object (not yet wired to UI) */
  filters: TraceFilters;
  /** Load a new trace (replaces previous, clears selection) */
  loadTrace: (trace: Trace | null) => void;
  /** Select a step for inspection in the right-hand panel */
  selectStep: (step: AgentStep | null) => void;
  /** Update search term (live filters the tree) */
  setSearch: (term: string) => void;
  /** Update active filters */
  setFilters: (filters: TraceFilters) => void;
  /** Reset everything to initial empty state */
  reset: () => void;
}

/**
 * Zustand store managing trace state, selection, search and filters.
 * All updates are synchronous and trigger minimal re-renders thanks
 * to Zustand's shallow equality checks.
 */
export const useTraceStore = create<TraceStore>((set, get) => ({
  currentTrace: null,
  selectedStep: null,
  searchTerm: '',
  filters: {},

  loadTrace: (trace: Trace | null) => {
    if (trace && !trace.steps) {
      throw new Error('loadTrace: trace must have a steps array');
    }
    set({
      currentTrace: trace,
      // Do not auto-select here; let the caller decide (matches page.tsx behavior)
      selectedStep: null,
    });
  },

  selectStep: (step: AgentStep | null) => {
    set({ selectedStep: step });
  },

  setSearch: (term: string) => {
    set({ searchTerm: term.trim() });
  },

  setFilters: (filters: TraceFilters) => {
    set({ filters });
  },

  reset: () => {
    set({
      currentTrace: null,
      selectedStep: null,
      searchTerm: '',
      filters: {},
    });
  },
}));
