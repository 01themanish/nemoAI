import { PDFParse } from 'pdf-parse';

/** Extracts the text layer of a PDF. Scanned (image only) PDFs return little or no text. */
export async function extractPdfText(buffer: Buffer): Promise<string> {
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const result = await parser.getText();
    // The extractor adds "-- 1 of 3 --" page markers; they are not statement content.
    return (result.text ?? '').replace(/^--\s*\d+\s+of\s+\d+\s*--$/gm, '');
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}
