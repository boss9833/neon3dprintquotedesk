/**
 * PDF flow: context to open the options sheet, plus loading and delivery helpers.
 * The sheet itself (./PdfSheet) and jsPDF (../pdf) load only when first needed.
 */
import { createContext, lazy, Suspense, useCallback, useContext, useState, type ReactNode } from 'react';
import type { SavedDoc } from '../engine/types';
import { canShareFile, downloadBlob, pdfFile, shareFile } from '../ui/download';

export type Intent = 'make' | 'share';
export interface OpenReq {
  intent: Intent;
  record?: SavedDoc;
}

const Ctx = createContext<(r: OpenReq) => void>(() => {});
export const usePdf = () => useContext(Ctx);

const PdfSheet = lazy(() => import('./PdfSheet'));

/** Load the PDF module; a failed chunk usually means a new version replaced this one. */
export async function loadPdf() {
  try {
    return await import('../pdf');
  } catch {
    throw new Error('update');
  }
}

export function pdfErrorText(e: unknown): string {
  return (e as Error)?.message === 'update'
    ? 'The app was updated. Reload the page to make PDFs.'
    : 'Could not build the PDF. Try again.';
}

/** Share on phones when the browser can share files; download otherwise. */
export async function deliver(
  blob: Blob,
  name: string,
  preferShare: boolean,
): Promise<'shared' | 'downloaded' | 'cancelled' | 'needs-tap'> {
  const file = pdfFile(blob, name);
  if (preferShare && file && canShareFile(file)) {
    const r = await shareFile(file, name);
    if (r === 'shared') return 'shared';
    if (r === 'cancelled') return 'cancelled';
    return 'needs-tap';
  }
  downloadBlob(blob, name);
  return 'downloaded';
}

export function PdfProvider({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<OpenReq | null>(null);
  const open = useCallback((r: OpenReq) => setReq(r), []);
  return (
    <Ctx.Provider value={open}>
      {children}
      {req ? (
        <Suspense fallback={null}>
          <PdfSheet req={req} onClose={() => setReq(null)} />
        </Suspense>
      ) : null}
    </Ctx.Provider>
  );
}
