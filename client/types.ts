import type { AngleMode } from '../shared/mathEngine';

export type { AngleMode };

export interface HistoryItem {
  id: string;
  expression: string;
  result: string;
  angleMode: AngleMode;
  timestamp: string;
}

export type ThemeMode = 'light' | 'dark';

export type KeypadButtonCategory = 'number' | 'operator' | 'scientific' | 'action' | 'equals';

export interface KeypadButtonConfig {
  id: string;
  label: string;
  secondLabel?: string;
  ariaLabel: string;
  secondAriaLabel?: string;
  category: KeypadButtonCategory;
  action: () => void;
  active?: boolean;
  colSpan?: number;
  title?: string;
}
