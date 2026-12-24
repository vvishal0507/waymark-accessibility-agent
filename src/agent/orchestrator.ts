/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  AgentModel,
  AgentStatus,
  Attachment,
  ExecutionTraceStep,
  HtmlAuditReport,
  Language,
  Message,
  PdfStructureReport,
  SafetyClassification,
} from '../types';
import { redactPII } from './piiRedactor';
import { parseStructuredResponse } from './responseParser';
import { buildWaymarkSystemPrompt } from './systemPrompt';
import {
  WAYMARK_TOOL_DECLARATIONS,
  buildApprovalGate,
  buildDraftGate,
  buildHandoffGate,
  classifyActionSafety,
  extractPdfStructureFromText,
  inspectHtmlAccessibility,
} from './tools';

const MAX_AGENT_ITERATIONS = 4;

interface InteractionStep {
  type: string;
  id?: string;
  name?: string;
  arguments?: Record<string, unknown>;
  content?: Array<{ type: string; text?: string }>;
  [key: string]: unknown;
}

interface AgentStepApiResponse {
  id: string;
  status: string;
  steps: InteractionStep[];
  output_text: string;
  model: string;
  code?: string;
  message?: string;
  retryable?: boolean;
}

export interface RunAgentParams {
  prompt: string;
  attachment?: Attachment;
  history: Message[];
  model: AgentModel;
  language: Language;
  signal: AbortSignal;
  onStatusChange: (status: AgentStatus) => void;
  onTraceUpdate: (steps: ExecutionTraceStep[]) => void;
}

export interface RunAgentResult {
  message: Message;
}

function makeStepId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function looksLikeRawHtml(text: string): boolean {
  return /<(?:html|body|form|table|div|input|button|select|textarea|img|a)\b[^>]*>/i.test(text);
}

async function callAgentStepApi(
  payload: {
    model: AgentModel;
    system_instruction: string;
    input: unknown;
    tools: typeof WAYMARK_TOOL_DECLARATIONS;
  },
  signal: AbortSignal
): Promise<AgentStepApiResponse> {
  let lastError: Error | null = null;

  // Max 1 retry on transient API errors
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch('/api/agent/step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => ({}))) as Partial<AgentStepApiResponse>;
      if (!response.ok) {
        const message = data.message || `Server error (${response.status}). Please try again.`;
        const err = new Error(message) as Error & { retryable?: boolean };
        err.retryable = Boolean(data.retryable);
        if (attempt === 0 && err.retryable && !signal.aborted) {
          lastError = err;
          await new Promise((resolve) => setTimeout(resolve, 650));
          continue;
        }
        throw err;
      }

      return {
        id: data.id ?? '',
        status: data.status ?? 'completed',
        steps: Array.isArray(data.steps) ? data.steps : [],
        output_text: typeof data.output_text === 'string' ? data.output_text : '',
        model: data.model ?? payload.model,
      };
    } catch (err) {
      if (signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
        throw err;
      }
      const typed = err as Error & { retryable?: boolean };
      if (attempt === 0 && typed.retryable !== false) {
        lastError = typed instanceof Error ? typed : new Error(String(err));
        await new Promise((resolve) => setTimeout(resolve, 650));
        continue;
      }
      throw err;
    }
  }

  throw lastError ?? new Error('Could not complete agent step.');
}

/**
 * Stage 3: Autonomous Agent Orchestrator Loop.
 *
 * Flow:
 * USER INPUT -> LOCAL PII REDACTION -> GEMINI PLANNING & TOOL CALLS (max 4 iterations)
 * -> LOCAL DETERMINISTIC TOOL EXECUTION -> SAFETY TIER GATE -> STRUCTURED OUTPUT
 */
export async function runWaymarkAgent(params: RunAgentParams): Promise<RunAgentResult> {
  const { prompt, attachment, history, model, language, signal, onStatusChange, onTraceUpdate } = params;
  const trace: ExecutionTraceStep[] = [];
  const pushTrace = (step: ExecutionTraceStep) => {
    trace.push(step);
    onTraceUpdate([...trace]);
  };

  let htmlAudit: HtmlAuditReport | undefined;
  let pdfAudit: PdfStructureReport | undefined;
  let safetyDecision: SafetyClassification | undefined;
  let toolCount = 0;

  try {
    // ── Stage 1: Pre-LLM Local PII Redaction ──
    onStatusChange('planning');
    const piiStart = performance.now();
    const promptRedaction = redactPII(prompt);
    const attachmentRedaction = attachment ? redactPII(attachment.content) : null;
    const totalRedacted = promptRedaction.counts.total + (attachmentRedaction?.counts.total ?? 0);

    const redactionSummaryParts: string[] = [];
    if (promptRedaction.counts.cards + (attachmentRedaction?.counts.cards ?? 0) > 0) {
      redactionSummaryParts.push(`${promptRedaction.counts.cards + (attachmentRedaction?.counts.cards ?? 0)} card`);
    }
    if (promptRedaction.counts.ids + (attachmentRedaction?.counts.ids ?? 0) > 0) {
      redactionSummaryParts.push(`${promptRedaction.counts.ids + (attachmentRedaction?.counts.ids ?? 0)} ID`);
    }
    if (promptRedaction.counts.secrets + (attachmentRedaction?.counts.secrets ?? 0) > 0) {
      redactionSummaryParts.push(`${promptRedaction.counts.secrets + (attachmentRedaction?.counts.secrets ?? 0)} secret`);
    }
    if (promptRedaction.counts.otps + (attachmentRedaction?.counts.otps ?? 0) > 0) {
      redactionSummaryParts.push(`${promptRedaction.counts.otps + (attachmentRedaction?.counts.otps ?? 0)} OTP`);
    }

    pushTrace({
      id: makeStepId('pii'),
      stage: 'pii-redaction',
      label: 'PII Redaction',
      detail:
        totalRedacted > 0
          ? `Masked ${totalRedacted} sensitive value${totalRedacted === 1 ? '' : 's'} locally (${redactionSummaryParts.join(', ')}) before calling Gemini.`
          : 'Scanned locally. Zero sensitive IDs, cards, secrets, or OTPs detected.',
      durationMs: Math.max(1, Math.round(performance.now() - piiStart)),
      status: 'done',
    });

    // Compose redacted user turn for Gemini
    const redactedPromptText = promptRedaction.redactedText.trim();
    const redactedAttachmentContent = attachmentRedaction?.redactedText ?? '';
    const isHtmlPayload =
      attachment?.kind === 'html' ||
      attachment?.kind === 'url' ||
      (!attachment && looksLikeRawHtml(redactedPromptText));
    const isPdfOrTextPayload = attachment?.kind === 'pdf' || attachment?.kind === 'text';

    let userInstruction = redactedPromptText;
    if (attachment && attachment.kind === 'html') {
      userInstruction += `\n\n[Attached HTML file: ${attachment.name}]\nCall inspect_html_accessibility with this HTML content before answering:\n\`\`\`html\n${redactedAttachmentContent.slice(0, 28000)}\n\`\`\``;
    } else if (attachment && attachment.kind === 'url') {
      userInstruction += `\n\n[Fetched web page HTML from ${attachment.name}]\nCall inspect_html_accessibility with this HTML content before answering:\n\`\`\`html\n${redactedAttachmentContent.slice(0, 28000)}\n\`\`\``;
    } else if (attachment && (attachment.kind === 'pdf' || attachment.kind === 'text')) {
      userInstruction += `\n\n[Attached document: ${attachment.name}, pages: ${attachment.pageCount ?? 1}]\nCall extract_pdf_structure with this redacted text before answering:\n\`\`\`text\n${redactedAttachmentContent.slice(0, 28000)}\n\`\`\``;
    }

    // Build compact stateless conversation context from last 4 messages
    const conversationSteps: unknown[] = [];
    const recentHistory = history.slice(-4);
    for (const msg of recentHistory) {
      if (msg.error || msg.aborted) continue;
      if (msg.role === 'user') {
        const cleanPrev = redactPII(msg.content).redactedText;
        conversationSteps.push({
          type: 'user_input',
          content: [{ type: 'text', text: cleanPrev }],
        });
      } else if (msg.role === 'assistant' && msg.structured?.rawText) {
        conversationSteps.push({
          type: 'model_output',
          content: [{ type: 'text', text: msg.structured.rawText }],
        });
      }
    }

    conversationSteps.push({
      type: 'user_input',
      content: [{ type: 'text', text: userInstruction }],
    });

    const systemInstruction = buildWaymarkSystemPrompt(language);

    // ── Stages 2–3: Gemini Planning & Local Tool Execution Loop (max 4 iterations) ──
    let finalOutputText = '';
    for (let iteration = 1; iteration <= MAX_AGENT_ITERATIONS; iteration++) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

      onStatusChange(iteration === 1 ? 'planning' : 'running-tool');
      const apiStart = performance.now();
      const response = await callAgentStepApi(
        {
          model,
          system_instruction: systemInstruction,
          input: conversationSteps,
          tools: WAYMARK_TOOL_DECLARATIONS,
        },
        signal
      );

      const apiDuration = Math.max(1, Math.round(performance.now() - apiStart));
      const functionCalls = (response.steps ?? []).filter(
        (step): step is InteractionStep & { id: string; name: string; arguments: Record<string, unknown> } =>
          step.type === 'function_call' && typeof step.name === 'string'
      );

      if (functionCalls.length === 0) {
        finalOutputText = response.output_text || '';
        pushTrace({
          id: makeStepId('plan'),
          stage: 'task-plan',
          label: iteration === 1 ? 'Task Plan' : 'Synthesis',
          detail: `Completed reasoning step ${iteration} using ${response.model}.`,
          durationMs: apiDuration,
          status: 'done',
        });
        break;
      }

      pushTrace({
        id: makeStepId('plan'),
        stage: 'task-plan',
        label: `Task Plan (Step ${iteration})`,
        detail: `Requested ${functionCalls.length} local tool${functionCalls.length === 1 ? '' : 's'}: ${functionCalls.map((c) => c.name).join(', ')}.`,
        durationMs: apiDuration,
        status: 'done',
      });

      // Preserve model steps (including thought signatures and function_call steps) for stateless continuation
      conversationSteps.push(...response.steps);

      // Execute requested tools deterministically on the user's device
      onStatusChange('running-tool');
      const resultSteps: unknown[] = [];

      for (const call of functionCalls) {
        const tStart = performance.now();
        const args = (call.arguments ?? {}) as Record<string, unknown>;
        let resultObj: unknown;
        let detail = '';
        toolCount += 1;

        if (call.name === 'inspect_html_accessibility') {
          const rawHtml =
            typeof args.htmlContent === 'string' && args.htmlContent.trim().length > 0
              ? args.htmlContent
              : isHtmlPayload
                ? redactedAttachmentContent || redactedPromptText
                : '';
          const sourceLabel =
            typeof args.sourceLabel === 'string' && args.sourceLabel.trim()
              ? args.sourceLabel
              : attachment?.name || 'Pasted HTML';

          htmlAudit = inspectHtmlAccessibility(rawHtml, sourceLabel);
          resultObj = htmlAudit;
          detail = `Parsed ${sourceLabel}: ${htmlAudit.counts.unlabeledInputs} unlabeled inputs, ${htmlAudit.counts.emptyButtonsAndLinks} empty controls, ${htmlAudit.counts.clickableNonSemantic} non-semantic clickables, ${htmlAudit.counts.imagesMissingAlt} missing alt, ${htmlAudit.counts.blockers} blockers.`;
        } else if (call.name === 'extract_pdf_structure') {
          const fileName =
            typeof args.fileName === 'string' && args.fileName.trim()
              ? args.fileName
              : attachment?.name || 'Document';
          const extractedText =
            typeof args.extractedText === 'string' && args.extractedText.trim().length > 0
              ? args.extractedText
              : redactedAttachmentContent || redactedPromptText;
          const pageCount =
            typeof args.pageCount === 'number' && args.pageCount > 0
              ? args.pageCount
              : attachment?.pageCount ?? 1;

          pdfAudit = extractPdfStructureFromText(fileName, extractedText, pageCount);
          resultObj = pdfAudit;
          detail = `Extracted ${fileName}: ${pdfAudit.blankFields.length} form field lines, ${pdfAudit.deadlines.length} deadlines, ${pdfAudit.fees.length} fees, ${pdfAudit.blockers.length} auth/CAPTCHA blockers.`;
        } else if (call.name === 'classify_action_safety') {
          safetyDecision = classifyActionSafety({
            actionType: typeof args.actionType === 'string' ? args.actionType : 'audit',
            containsPII: Boolean(args.containsPII) || totalRedacted > 0,
            involvesPaymentOrLegal: Boolean(args.involvesPaymentOrLegal),
            hasCaptchaOrAuth: Boolean(args.hasCaptchaOrAuth),
          });
          resultObj = safetyDecision;
          detail = `Classified as ${safetyDecision.label} (${safetyDecision.decision}).`;
        } else {
          resultObj = { error: `Unknown local tool: ${call.name}` };
          detail = `Ignored unknown tool ${call.name}.`;
        }

        pushTrace({
          id: makeStepId('tool'),
          stage: 'tool-execution',
          label: call.name,
          toolName: call.name,
          detail,
          durationMs: Math.max(1, Math.round(performance.now() - tStart)),
          status: 'done',
        });

        resultSteps.push({
          type: 'function_result',
          call_id: call.id,
          name: call.name,
          result: JSON.stringify(resultObj),
        });
      }

      conversationSteps.push(...resultSteps);

      // On the last allowed iteration, force synthesis if model kept calling tools
      if (iteration === MAX_AGENT_ITERATIONS && !finalOutputText) {
        finalOutputText = response.output_text || '';
      }
    }

    // Safety net: ensure local deterministic audit runs even if Gemini answered without calling a tool
    if (isHtmlPayload && !htmlAudit) {
      htmlAudit = inspectHtmlAccessibility(
        redactedAttachmentContent || redactedPromptText,
        attachment?.name || 'HTML Input'
      );
      toolCount += 1;
      pushTrace({
        id: makeStepId('tool_fb'),
        stage: 'tool-execution',
        label: 'inspect_html_accessibility',
        toolName: 'inspect_html_accessibility',
        detail: `Local verification audit: ${htmlAudit.counts.unlabeledInputs} unlabeled inputs, ${htmlAudit.counts.emptyButtonsAndLinks} empty controls, ${htmlAudit.counts.blockers} blockers.`,
        status: 'done',
      });
    }
    if (isPdfOrTextPayload && !pdfAudit) {
      pdfAudit = extractPdfStructureFromText(
        attachment?.name || 'Document',
        redactedAttachmentContent || redactedPromptText,
        attachment?.pageCount ?? 1
      );
      toolCount += 1;
      pushTrace({
        id: makeStepId('tool_fb'),
        stage: 'tool-execution',
        label: 'extract_pdf_structure',
        toolName: 'extract_pdf_structure',
        detail: `Local verification extraction: ${pdfAudit.blankFields.length} blank field lines, ${pdfAudit.blockers.length} blockers.`,
        status: 'done',
      });
    }

    // ── Stage 4: Deterministic Safety Gate Enforcement ──
    const hasAuthBlocker =
      Boolean(htmlAudit && htmlAudit.blockers.length > 0) ||
      Boolean(pdfAudit && pdfAudit.blockers.length > 0) ||
      /(captcha|recaptcha|hcaptcha|otp|mfa|2fa|password|banking\s*pin)/i.test(
        `${redactedPromptText} ${redactedAttachmentContent}`
      );
    const hasPaymentOrLegal =
      Boolean(htmlAudit && htmlAudit.involvesPaymentOrLegal) ||
      Boolean(pdfAudit && pdfAudit.involvesPaymentOrLegal);
    const hasSubmit =
      Boolean(htmlAudit && htmlAudit.hasSubmitAction) ||
      Boolean(pdfAudit && pdfAudit.hasSubmitAction);
    const hasPII =
      totalRedacted > 0 ||
      Boolean(htmlAudit && htmlAudit.hasPersonalDataFields) ||
      Boolean(pdfAudit && pdfAudit.blankFields.some((f) => /(id|tax|ssn|passport|iban|name|contact)/i.test(f)));

    // Always let higher-severity deterministic evidence escalate the safety tier
    const enforcedSafety = classifyActionSafety({
      actionType: hasAuthBlocker
        ? 'captcha'
        : hasPaymentOrLegal
          ? 'payment'
          : hasSubmit
            ? 'submit_form'
            : 'audit',
      containsPII: hasPII,
      involvesPaymentOrLegal: hasPaymentOrLegal,
      hasCaptchaOrAuth: hasAuthBlocker,
    });

    if (!safetyDecision || enforcedSafety.tier > safetyDecision.tier) {
      safetyDecision = enforcedSafety;
    }

    pushTrace({
      id: makeStepId('gate'),
      stage: 'safety-gate',
      label: 'Safety Gate',
      detail: `${safetyDecision.label} — ${safetyDecision.reason}`,
      status: safetyDecision.tier >= 4 ? 'paused' : 'done',
    });

    const draftGate = buildDraftGate({
      htmlAudit,
      pdfAudit,
      safety: safetyDecision,
    });
    const approvalGate = buildApprovalGate({
      htmlAudit,
      pdfAudit,
      safety: safetyDecision,
    });
    const handoffGate = buildHandoffGate({
      htmlAudit,
      pdfAudit,
      safety: safetyDecision,
    });

    if (safetyDecision.tier >= 4) {
      onStatusChange('awaiting-approval');
    }

    // ── Stage 5: Structured Screen-Reader Output ──
    const structured = parseStructuredResponse(finalOutputText);
    if (!structured.summary) {
      structured.summary =
        'Waymark completed local accessibility inspection, but the model returned an empty summary. Review the execution trace and safety gate below or retry.';
    }

    pushTrace({
      id: makeStepId('out'),
      stage: 'output',
      label: 'Screen-Reader Output',
      detail: `Formatted semantic output (${structured.barriers.length} barriers, ${structured.fields.length} field items).`,
      status: 'done',
    });

    if (safetyDecision.tier < 4) {
      onStatusChange('ready');
    }

    return {
      message: {
        id: makeStepId('msg'),
        role: 'assistant',
        content: structured.rawText || structured.summary,
        createdAt: Date.now(),
        trace,
        toolCount,
        riskTier: safetyDecision.tier,
        safetyLabel: safetyDecision.label,
        structured,
        draftGate,
        approvalGate,
        handoffGate,
      },
    };
  } catch (err) {
    if (signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
      onStatusChange('ready');
      pushTrace({
        id: makeStepId('abort'),
        stage: 'output',
        label: 'Stopped',
        detail: 'Execution stopped by user.',
        status: 'error',
      });
      return {
        message: {
          id: makeStepId('msg'),
          role: 'assistant',
          content: '',
          createdAt: Date.now(),
          trace,
          toolCount,
          aborted: true,
          retryPrompt: prompt,
          retryAttachment: attachment,
        },
      };
    }

    onStatusChange('ready');
    const messageText =
      err instanceof Error ? err.message : 'Something went wrong while running Waymark.';
    pushTrace({
      id: makeStepId('err'),
      stage: 'output',
      label: 'Error',
      detail: messageText,
      status: 'error',
    });

    return {
      message: {
        id: makeStepId('msg'),
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        trace,
        toolCount,
        error: messageText,
        retryPrompt: prompt,
        retryAttachment: attachment,
      },
    };
  }
}
