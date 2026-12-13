/**
 * PDF entry point. The UI loads this module with dynamic import() only when a
 * PDF is made, so jsPDF and the QR library stay out of the first load.
 */
import { loadAssets } from './fonts';
import { makePriceListPdf, type PriceListInput } from './priceList';
import { makeQuotePdf, type QuoteInput } from './quote';

export async function quotePdfBlob(input: QuoteInput): Promise<Blob> {
  const a = await loadAssets();
  return makeQuotePdf(input, a).output('blob');
}

export async function priceListPdfBlob(input: PriceListInput): Promise<Blob> {
  const a = await loadAssets();
  return makePriceListPdf(input, a).output('blob');
}

/** Page count of a built document, for tests and the share sheet. */
export { makeQuotePdf, makePriceListPdf };
