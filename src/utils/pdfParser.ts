/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as pdfjsLib from 'pdfjs-dist';
// Bundle worker locally via Vite so it works offline without CDN/CORS issues
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedPdfResult {
  text: string;
  pageCount: number;
  isLikelyScanned: boolean;
  warning?: string;
}

/**
 * Extracts text from a user-uploaded PDF file entirely on the client side.
 * Includes graceful fallbacks for scanned/image-only or malformed PDFs.
 */
export async function extractTextFromPdfFile(file: File): Promise<ParsedPdfResult> {
  const buffer = await file.arrayBuffer();
  if (buffer.byteLength === 0) {
    throw new Error('This PDF file is empty.');
  }

  let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
  let pdfDoc: pdfjsLib.PDFDocumentProxy | null = null;
  try {
    loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
    });
    pdfDoc = await loadingTask.promise;
    const pageCount = pdfDoc.numPages;
    const maxPagesToRead = Math.min(pageCount, 30);
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= maxPagesToRead; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const content = await page.getTextContent();
      const items = content.items as Array<{ str?: string; hasEOL?: boolean }>;
      const lines: string[] = [];
      let currentLine = '';

      for (const item of items) {
        if (typeof item.str !== 'string') continue;
        currentLine += item.str;
        if (item.hasEOL) {
          lines.push(currentLine.trim());
          currentLine = '';
        } else {
          currentLine += ' ';
        }
      }
      if (currentLine.trim()) {
        lines.push(currentLine.trim());
      }

      pageTexts.push(`[Page ${pageNum}]\n${lines.join('\n')}`);
    }

    const combined = pageTexts.join('\n\n').trim();
    const meaningfulChars = combined.replace(/\[Page \d+\]|\s+/g, '').length;
    const isLikelyScanned = meaningfulChars < 30;

    return {
      text: isLikelyScanned
        ? `[Page 1]\nNo selectable text layer was found in ${file.name} (${pageCount} page${pageCount === 1 ? '' : 's'}). This document appears to be scanned or image-only.`
        : combined,
      pageCount,
      isLikelyScanned,
      warning: isLikelyScanned
        ? 'This PDF appears to be scanned or image-only, so text extraction is limited.'
        : pageCount > maxPagesToRead
          ? `Extracted the first ${maxPagesToRead} of ${pageCount} pages.`
          : undefined,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (/password/i.test(msg)) {
      throw new Error('This PDF is password-protected. Please unlock it first before uploading.');
    }
    throw new Error(
      'Could not read this PDF file. It may be corrupted or in an unsupported format.'
    );
  } finally {
    if (pdfDoc) {
      await pdfDoc.cleanup().catch(() => {});
    }
    if (loadingTask) {
      await loadingTask.destroy().catch(() => {});
    }
  }
}
