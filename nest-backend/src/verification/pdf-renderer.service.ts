import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { createCanvas } from '@napi-rs/canvas';

// pdfjs-dist 3.x exposes a CommonJS-compatible legacy build, which works in
// Nest's CommonJS runtime without a browser worker.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfjs = require('pdfjs-dist/legacy/build/pdf.js') as typeof import('pdfjs-dist');

// A 4 MB PDF can still declare a gigantic page. These limits stop a small
// file from asking the server to allocate a huge canvas.
const MAX_PAGE_POINTS = 5000; // longest side of a page, in PDF points (~69 inches)
const MAX_RENDER_SIDE_PX = 3000; // longest side of the rendered image
const TARGET_SCALE = 2;
const RENDER_TIMEOUT_MS = 20_000;

@Injectable()
export class PdfRendererService {
  private readonly logger = new Logger(PdfRendererService.name);

  async renderFirstPages(pdf: Buffer, maxPages = 2): Promise<Buffer[]> {
    const task = pdfjs.getDocument({
      data: new Uint8Array(pdf),
      disableFontFace: true,
      useWorkerFetch: false,
      isEvalSupported: false,
    });
    // If rendering hangs, destroying the task makes every pending await reject.
    const timer = setTimeout(() => {
      this.logger.warn('KYC PDF rendering timed out; cancelling');
      void task.destroy();
    }, RENDER_TIMEOUT_MS);
    try {
      const document = await task.promise;
      const pageCount = Math.min(document.numPages, maxPages);
      const images: Buffer[] = [];
      for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
        const page = await document.getPage(pageNumber);
        const base = page.getViewport({ scale: 1 });
        const longest = Math.max(base.width, base.height);
        if (!Number.isFinite(longest) || longest <= 0 || longest > MAX_PAGE_POINTS) {
          throw new Error(`page ${pageNumber} has an unreasonable size`);
        }
        // Normally 2x for a sharper image, but never larger than the pixel cap.
        const scale = Math.min(TARGET_SCALE, MAX_RENDER_SIDE_PX / longest);
        const viewport = page.getViewport({ scale });
        const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
        const context = canvas.getContext('2d');
        await page.render({ canvasContext: context as any, viewport }).promise;
        images.push(canvas.toBuffer('image/png'));
        page.cleanup();
      }
      await document.cleanup();
      if (!images.length) throw new Error('PDF contains no pages');
      return images;
    } catch (error) {
      this.logger.warn(`Unable to render KYC PDF: ${error instanceof Error ? error.message : 'unknown error'}`);
      throw new BadRequestException('The PDF could not be read. Upload a clear, valid PDF document.');
    } finally {
      clearTimeout(timer);
      void task.destroy();
    }
  }
}