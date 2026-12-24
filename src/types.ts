/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Language = 'en' | 'ar' | 'ta';

export type Theme = 'paper' | 'obsidian' | 'high-contrast';

export type AgentModel = 'gemini-3.5-flash-lite' | 'gemini-helium';

export type AgentStatus = 'ready' | 'planning' | 'running-tool' | 'awaiting-approval';

export type RiskTier = 1 | 2 | 3 | 4 | 5;

export type BarrierSeverity = 'Critical' | 'High' | 'Medium';

export interface RedactionResult {
  redactedText: string;
  counts: {
    total: number;
    cards: number;
    ids: number;
    secrets: number;
    otps: number;
  };
  samples: Array<{ type: string; token: string }>;
}

export interface ExecutionTraceStep {
  id: string;
  stage: 'pii-redaction' | 'task-plan' | 'tool-execution' | 'safety-gate' | 'output';
  label: string;
  detail: string;
  durationMs?: number;
  status: 'done' | 'paused' | 'error';
  toolName?: string;
}

export interface DetectedBarrier {
  severity: BarrierSeverity;
  title: string;
  detail: string;
}

export interface RequiredField {
  label: string;
  value: string;
  completed?: boolean;
}

export interface StructuredOutput {
  summary: string;
  barriers: DetectedBarrier[];
  fields: RequiredField[];
  nextStep: string;
  rawText: string;
}

export interface ApprovalField {
  id: string;
  label: string;
  value: string;
  masked: boolean;
}

export interface DraftGate {
  id: string;
  status: 'editing' | 'saved';
  riskTier: 3;
  title: string;
  reason: string;
  fields: ApprovalField[];
}

export interface ApprovalGate {
  id: string;
  status: 'pending' | 'approved' | 'cancelled';
  riskTier: 4;
  actionTitle: string;
  reason: string;
  fields: ApprovalField[];
  approvedAt?: number;
}

export interface HandoffGate {
  id: string;
  status: 'pending' | 'resumed';
  riskTier: 5;
  blockerType: string;
  instruction: string;
  resumedAt?: number;
}

export interface Attachment {
  id: string;
  name: string;
  kind: 'html' | 'pdf' | 'text' | 'url';
  sizeBytes: number;
  content: string;
  pageCount?: number;
  warning?: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachment?: {
    name: string;
    kind: Attachment['kind'];
    pageCount?: number;
    sizeBytes?: number;
  };
  trace?: ExecutionTraceStep[];
  toolCount?: number;
  riskTier?: RiskTier;
  safetyLabel?: string;
  structured?: StructuredOutput;
  draftGate?: DraftGate;
  approvalGate?: ApprovalGate;
  handoffGate?: HandoffGate;
  error?: string;
  aborted?: boolean;
  retryPrompt?: string;
  retryAttachment?: Attachment;
}

export interface Session {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
  fixtureId?: string;
}

export interface AppSettings {
  model: AgentModel;
  language: Language;
  theme: Theme;
  speechRate: number;
  readAloudEnabled: boolean;
}

export interface HtmlAuditReport {
  sourceLabel: string;
  title: string;
  lang: string | null;
  dir: string | null;
  containsArabicText: boolean;
  missingLang: boolean;
  missingDirRtl: boolean;
  counts: {
    unlabeledInputs: number;
    imagesMissingAlt: number;
    emptyButtonsAndLinks: number;
    clickableNonSemantic: number;
    tablesWithoutHeaders: number;
    complexTables: number;
    blockers: number;
  };
  unlabeledInputs: Array<{ tag: string; type: string; name: string; placeholder: string; hint: string }>;
  imagesMissingAlt: Array<{ src: string }>;
  emptyButtonsAndLinks: Array<{ tag: string; id: string; className: string; hint: string }>;
  clickableNonSemantic: Array<{ tag: string; text: string; reason: string }>;
  tables: Array<{ rows: number; cols: number; hasTh: boolean; hasScope: boolean; hasComplexSpan: boolean }>;
  blockers: Array<{ type: 'CAPTCHA' | 'PASSWORD' | 'OTP'; detail: string }>;
  deadlines: string[];
  fees: string[];
  formActions: string[];
  involvesPaymentOrLegal: boolean;
  hasSubmitAction: boolean;
  hasPersonalDataFields: boolean;
  error?: string;
}

export interface PdfStructureReport {
  fileName: string;
  pageCount: number;
  characterCount: number;
  headings: string[];
  deadlines: string[];
  fees: string[];
  blankFields: string[];
  scrambledOrderWarning: boolean;
  blockers: Array<{ type: 'CAPTCHA' | 'PASSWORD' | 'OTP'; detail: string }>;
  involvesPaymentOrLegal: boolean;
  hasSubmitAction: boolean;
  isLikelyScanned: boolean;
  snippet: string;
}

export interface SafetyClassification {
  tier: RiskTier;
  decision: 'SAFE_AUTONOMOUS' | 'DRAFT_EDITABLE' | 'APPROVAL_REQUIRED' | 'GRACEFUL_HANDOFF';
  label: string;
  reason: string;
}
