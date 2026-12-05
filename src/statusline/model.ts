/** What the status line shows, independent of the agent it comes from. */
export interface Limit {
  label: string;
  usedPercent: number;
  resetsAt?: Date;
}

export interface Status {
  model?: string;
  effort?: string;
  branch?: string;
  contextPercent?: number;
  limits: Limit[];
}

export type Json = Record<string, unknown>;
