/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Code2,
  FileText,
  Globe,
  Mic,
  MicOff,
  Paperclip,
  Square,
  X,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { Attachment, Language } from '../types';
import { extractTextFromPdfFile } from '../utils/pdfParser';
import { getSpeechRecognitionCtor, type SpeechRecognitionInstance } from '../utils/speech';

interface ComposerProps {
  t: Translations;
  language: Language;
  isBusy: boolean;
  initialText?: string;
  onConsumeInitialText?: () => void;
  onSend: (text: string, attachment?: Attachment) => void;
  onStop: () => void;
  centered?: boolean;
}

const ACCEPTED_EXT = /\.(pdf|html|htm|txt|md)$/i;

export function Composer({
  t,
  language,
  isBusy,
  initialText,
  onConsumeInitialText,
  onSend,
  onStop,
  centered = false,
}: ComposerProps) {
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteTab, setPasteTab] = useState<'html' | 'url'>('html');
  const [rawHtml, setRawHtml] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [parsingFile, setParsingFile] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const speechSupported = Boolean(getSpeechRecognitionCtor());

  useEffect(() => {
    if (initialText) {
      setText(initialText);
      onConsumeInitialText?.();
      textareaRef.current?.focus();
    }
  }, [initialText, onConsumeInitialText]);

  // Auto-expand textarea height cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  // Clean up speech recognition on unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const handleSubmit = () => {
    if (isBusy) return;
    const trimmed = text.trim();
    if (!trimmed && !attachment) {
      setLocalError('Enter a question or attach an HTML, PDF, or text file first.');
      textareaRef.current?.focus();
      return;
    }

    setLocalError(null);
    const defaultPrompt =
      attachment?.kind === 'pdf'
        ? 'Extract all form fields, deadlines, fees, and accessibility barriers from this PDF.'
        : attachment?.kind === 'html' || attachment?.kind === 'url'
          ? 'Audit this HTML page for accessibility barriers, required fields, and safety gates.'
          : 'Inspect this document for accessibility barriers and required actions.';

    onSend(trimmed || defaultPrompt, attachment ?? undefined);
    setText('');
    setAttachment(null);
    setPasteOpen(false);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setLocalError(null);
    if (!ACCEPTED_EXT.test(file.name)) {
      setLocalError('Unsupported file type. Upload a .pdf, .html, .htm, .txt, or .md file.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setLocalError('File is too large. Please upload a file under 12 MB.');
      return;
    }

    setParsingFile(true);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.pdf')) {
        const parsed = await extractTextFromPdfFile(file);
        setAttachment({
          id: `att_${Date.now()}`,
          name: file.name,
          kind: 'pdf',
          sizeBytes: file.size,
          content: parsed.text,
          pageCount: parsed.pageCount,
          warning: parsed.warning,
        });
      } else {
        const content = await file.text();
        if (!content.trim()) {
          throw new Error('The selected file appears to be empty.');
        }
        const kind: Attachment['kind'] = lower.endsWith('.html') || lower.endsWith('.htm') ? 'html' : 'text';
        setAttachment({
          id: `att_${Date.now()}`,
          name: file.name,
          kind,
          sizeBytes: file.size,
          content,
        });
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not read the selected file.');
    } finally {
      setParsingFile(false);
    }
  };

  const handleAttachHtml = () => {
    if (!rawHtml.trim()) {
      setLocalError('Paste HTML markup before attaching.');
      return;
    }
    setLocalError(null);
    setAttachment({
      id: `att_${Date.now()}`,
      name: 'pasted-markup.html',
      kind: 'html',
      sizeBytes: rawHtml.length,
      content: rawHtml,
    });
    setRawHtml('');
    setPasteOpen(false);
  };

  const handleFetchUrl = async () => {
    const trimmedUrl = urlInput.trim();
    if (!trimmedUrl) {
      setLocalError('Enter a web address starting with https:// or http://.');
      return;
    }
    setLocalError(null);
    setFetchingUrl(true);
    try {
      const res = await fetch('/api/fetch-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmedUrl }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        html?: string;
        message?: string;
      };
      if (!res.ok || !data.html) {
        throw new Error(data.message || 'Could not fetch that page. Paste its HTML directly instead.');
      }
      setAttachment({
        id: `att_${Date.now()}`,
        name: data.url || trimmedUrl,
        kind: 'url',
        sizeBytes: data.html.length,
        content: data.html,
      });
      setUrlInput('');
      setPasteOpen(false);
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : 'Could not fetch that page. You can paste its HTML directly.'
      );
    } finally {
      setFetchingUrl(false);
    }
  };

  const toggleVoiceInput = () => {
    if (!speechSupported) return;
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    setLocalError(null);
    const recognition = new Ctor();
    recognition.lang = language === 'ar' ? 'ar-AE' : language === 'ta' ? 'ta-IN' : 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
      setLocalError('Voice input could not capture speech. Check microphone permission.');
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  return (
    <div className={centered ? 'w-full max-w-[720px] mx-auto' : 'w-full max-w-[760px] mx-auto'}>
      {/* Expandable Paste HTML / URL panel */}
      {pasteOpen && (
        <div
          className="mb-2.5 rounded-xl border p-3.5"
          style={{
            backgroundColor: 'var(--wm-elevated)',
            borderColor: 'var(--wm-border)',
            boxShadow: 'var(--wm-shadow)',
          }}
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div role="tablist" aria-label={t.pastePanelTitle} className="flex items-center gap-1 rounded-md border p-0.5" style={{ borderColor: 'var(--wm-border)', backgroundColor: 'var(--wm-surface)' }}>
              <button
                type="button"
                role="tab"
                aria-selected={pasteTab === 'html'}
                onClick={() => setPasteTab('html')}
                className="rounded px-2.5 py-1 text-xs font-bold whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: pasteTab === 'html' ? 'var(--wm-elevated)' : 'transparent',
                  color: pasteTab === 'html' ? 'var(--wm-ink)' : 'var(--wm-muted)',
                }}
              >
                {t.pasteTabHtml}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={pasteTab === 'url'}
                onClick={() => setPasteTab('url')}
                className="rounded px-2.5 py-1 text-xs font-bold whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: pasteTab === 'url' ? 'var(--wm-elevated)' : 'transparent',
                  color: pasteTab === 'url' ? 'var(--wm-ink)' : 'var(--wm-muted)',
                }}
              >
                {t.pasteTabUrl}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPasteOpen(false)}
              aria-label={t.close}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md cursor-pointer"
              style={{ color: 'var(--wm-muted)' }}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>

          {pasteTab === 'html' ? (
            <div className="space-y-2.5">
              <textarea
                value={rawHtml}
                onChange={(e) => setRawHtml(e.target.value)}
                rows={4}
                placeholder={t.pasteHtmlPlaceholder}
                aria-label={t.pasteTabHtml}
                dir="ltr"
                className="w-full rounded-lg border p-2.5 font-mono text-xs resize-y"
                style={{
                  backgroundColor: 'var(--wm-bg)',
                  borderColor: 'var(--wm-border)',
                  color: 'var(--wm-ink)',
                }}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPasteOpen(false)}
                  className="rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer"
                  style={{ borderColor: 'var(--wm-border)', color: 'var(--wm-ink)' }}
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleAttachHtml}
                  className="rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer"
                  style={{ backgroundColor: 'var(--wm-accent)', color: 'var(--wm-accent-ink)' }}
                >
                  {t.attachToTask}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder={t.pasteUrlPlaceholder}
                aria-label={t.pasteTabUrl}
                dir="ltr"
                className="flex-1 rounded-lg border px-3 py-2 text-xs font-mono"
                style={{
                  backgroundColor: 'var(--wm-bg)',
                  borderColor: 'var(--wm-border)',
                  color: 'var(--wm-ink)',
                }}
              />
              <button
                type="button"
                disabled={fetchingUrl}
                onClick={handleFetchUrl}
                className="shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold disabled:opacity-60 cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'var(--wm-accent)', color: 'var(--wm-accent-ink)' }}
              >
                {fetchingUrl ? t.fetching : t.fetchAndAttach}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main floating composer surface */}
      <div
        className="rounded-2xl border p-3 transition-colors"
        style={{
          backgroundColor: 'var(--wm-elevated)',
          borderColor: 'var(--wm-border)',
          boxShadow: 'var(--wm-shadow)',
        }}
      >
        {/* Attached file chip */}
        {attachment && (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <div
              className="inline-flex max-w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs"
              style={{
                backgroundColor: 'var(--wm-surface)',
                borderColor: 'var(--wm-border)',
                color: 'var(--wm-ink)',
              }}
            >
              {attachment.kind === 'pdf' ? (
                <FileText size={13} className="shrink-0" style={{ color: 'var(--wm-muted)' }} aria-hidden="true" />
              ) : attachment.kind === 'url' ? (
                <Globe size={13} className="shrink-0" style={{ color: 'var(--wm-muted)' }} aria-hidden="true" />
              ) : (
                <Code2 size={13} className="shrink-0" style={{ color: 'var(--wm-muted)' }} aria-hidden="true" />
              )}
              <span className="truncate max-w-[260px] font-medium">{attachment.name}</span>
              {attachment.pageCount ? (
                <span className="shrink-0 font-mono text-[11px]" style={{ color: 'var(--wm-muted)' }}>
                  {attachment.pageCount}p
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => setAttachment(null)}
                aria-label={`${t.removeAttachment}: ${attachment.name}`}
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded cursor-pointer"
                style={{ color: 'var(--wm-muted)' }}
              >
                <X size={12} aria-hidden="true" />
              </button>
            </div>
            {attachment.warning && (
              <span className="text-xs" style={{ color: 'var(--wm-high-ink)' }}>
                {attachment.warning}
              </span>
            )}
          </div>
        )}

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.html,.htm,.txt,.md"
          onChange={handleFileChange}
          className="hidden"
          aria-hidden="true"
        />

        {/* Multiline input */}
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (localError) setLocalError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          rows={centered ? 2 : 1}
          placeholder={t.composerPlaceholder}
          aria-label={t.composerPlaceholder}
          className="w-full resize-none bg-transparent px-1 py-1 text-[15px] leading-relaxed focus:outline-none"
          style={{
            color: 'var(--wm-ink)',
            maxHeight: '200px',
          }}
        />

        {/* Bottom action row */}
        <div className="mt-2 flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--wm-border)' }}>
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              disabled={parsingFile || isBusy}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--wm-muted)' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'var(--wm-hover)';
                e.currentTarget.style.color = 'var(--wm-ink)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.color = 'var(--wm-muted)';
              }}
            >
              <Paperclip size={14} aria-hidden="true" />
              <span>{parsingFile ? 'Reading...' : t.attachFile}</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              aria-expanded={pasteOpen}
              onClick={() => {
                setPasteOpen((v) => !v);
                setLocalError(null);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: pasteOpen ? 'var(--wm-hover)' : 'transparent',
                color: pasteOpen ? 'var(--wm-ink)' : 'var(--wm-muted)',
              }}
            >
              <Code2 size={14} aria-hidden="true" />
              <span>{t.pasteHtmlUrl}</span>
            </button>

            <button
              type="button"
              disabled={!speechSupported || isBusy}
              onClick={toggleVoiceInput}
              title={speechSupported ? (isListening ? t.voiceListening : t.voiceInput) : t.voiceUnsupported}
              aria-label={speechSupported ? (isListening ? t.voiceListening : t.voiceInput) : t.voiceUnsupported}
              aria-pressed={isListening}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              style={{
                backgroundColor: isListening ? 'var(--wm-accent-soft)' : 'transparent',
                color: isListening ? 'var(--wm-ink)' : 'var(--wm-muted)',
              }}
            >
              {isListening ? (
                <MicOff size={14} aria-hidden="true" />
              ) : (
                <Mic size={14} aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isListening ? t.voiceListening : t.voiceInput}</span>
            </button>
          </div>

          {isBusy ? (
            <button
              type="button"
              onClick={onStop}
              aria-label={t.stop}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--wm-critical-bg)',
                color: 'var(--wm-critical-ink)',
                border: '1px solid var(--wm-critical-ink)',
              }}
            >
              <Square size={12} fill="currentColor" aria-hidden="true" />
              <span>{t.stop}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              aria-label={t.send}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-opacity hover:opacity-90 cursor-pointer"
              style={{
                backgroundColor: 'var(--wm-accent)',
                color: 'var(--wm-accent-ink)',
              }}
            >
              <ArrowUp size={17} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Inline validation / upload error */}
      {localError && (
        <p
          role="alert"
          className="mt-2 px-2 text-xs font-medium"
          style={{ color: 'var(--wm-critical-ink)' }}
        >
          {localError}
        </p>
      )}
    </div>
  );
}
