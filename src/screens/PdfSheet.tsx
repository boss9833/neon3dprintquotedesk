/** PDF options sheet. Loaded on demand from PdfFlow. */
import { useMemo, useState } from 'react';
import { FONT_WARNING, hasUnprintable } from '../engine/fontcheck';
import { gstinLooksValid, totals } from '../engine/gst';
import { clone, inr, num } from '../engine/num';
import { addDays, bumpIfAuto, DOC_NAME, fileName, nextNo, today } from '../engine/numbering';
import type { Customer, DocType, QuoteItem, SavedDoc } from '../engine/types';
import type { PdfOptions } from '../pdf/quote';
import { newId } from '../state/migrate';
import { useStore } from '../state/store';
import { Button } from '../ui/Button';
import { HelpButton } from '../ui/Help';
import { canShareFile, downloadBlob, pdfFile, shareFile } from '../ui/download';
import { loadPdf, pdfErrorText, type OpenReq } from './PdfFlow';
import { SelectField, TextField, Toggle } from '../ui/Field';
import { Segmented } from '../ui/Segmented';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { useFormItemMissing, useQuoteItems } from './actions';
import s from './PdfFlow.module.css';

const isPhone = () => {
  try {
    return window.matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
};

const TOGGLES: [keyof PdfOptions, string][] = [
  ['bd', 'Cost breakdown for each item'],
  ['spec', 'Print details under items'],
  ['hsn', 'HSN and SAC summary'],
  ['words', 'Amount in words'],
  ['bank', 'Bank details'],
  ['qr', 'Scan-to-pay UPI code'],
  ['sign', 'Signature'],
  ['terms', 'Terms'],
  ['disc', 'Show discount as a line'],
  ['msme', 'MSME number'],
];

export default function PdfSheet({ req, onClose }: { req: OpenReq; onClose(): void }) {
  const { state, setCfg, setSaved } = useStore();
  const toast = useToast();
  const formItems = useQuoteItems();
  const missing = useFormItemMissing();
  const rec = req.record;
  const items: QuoteItem[] = rec ? rec.items : formItems;
  const cust: Customer = rec ? rec.job.cust : state.job.cust;
  const cfg = state.cfg;

  const startDoc: DocType = rec && rec.doc !== 'draft' ? rec.doc : 'q';
  const iso0 = rec && rec.doc !== 'draft' && rec.date ? rec.date : today();
  const [doc, setDoc] = useState<DocType>(startDoc);
  const [date, setDate] = useState(iso0);
  const [auto, setAuto] = useState(!(rec && rec.doc !== 'draft'));
  const [no, setNo] = useState(rec && rec.doc !== 'draft' ? rec.no : nextNo(startDoc, iso0, cfg));
  const [o, setO] = useState(() => defaults(startDoc));
  const [until, setUntil] = useState(addDays(iso0, startDoc === 'q' ? num(cfg.valid) : num(cfg.due)));
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<{ blob: Blob; name: string } | null>(null);

  function defaults(d: DocType) {
    const isQ = d === 'q';
    return {
      copy: isQ ? '' : 'ORIGINAL FOR RECIPIENT',
      rcm: 'No' as 'No' | 'Yes',
      bd: false,
      spec: true,
      hsn: !isQ,
      words: true,
      bank: true,
      qr: !isQ,
      sign: true,
      terms: true,
      disc: true,
      msme: true,
    };
  }

  const pickDoc = (d: DocType) => {
    setDoc(d);
    setO(defaults(d));
    setUntil(addDays(date || today(), d === 'q' ? num(cfg.valid) : num(cfg.due)));
    if (auto) setNo(nextNo(d, date || today(), cfg));
  };
  const pickDate = (v: string) => {
    setDate(v);
    setUntil(addDays(v || today(), doc === 'q' ? num(cfg.valid) : num(cfg.due)));
    if (auto) setNo(nextNo(doc, v || today(), cfg));
  };

  const T = useMemo(() => totals(items, cust.state, cfg), [items, cust.state, cfg]);
  const warnings = useMemo(() => {
    const w: string[] = [];
    if (doc === 'inv')
      w.push('Tax invoice numbers must run in order with no gaps. Make tax invoices from one phone or computer only.');
    if (!cust.name && !cust.company) w.push('The customer name is empty.');
    if (doc === 'inv' && cust.gstin && !gstinLooksValid(cust.gstin))
      w.push('The customer GSTIN does not look valid (15 characters, like 29ABCDE1234F1Z5).');
    if (!rec && missing)
      w.push('The item now in the form is not on this quote. Close and press Add to quote if it should be.');
    const txt = [
      cust.name,
      cust.company,
      cust.addr,
      ...items.map((x) => `${x.name} ${x.notes} ${x.mats}`),
      cfg.biz.addr,
      cfg.biz.name,
    ].join(' ');
    if (hasUnprintable(txt))
      w.push(`Some text uses letters the PDF font does not have (for example Kannada or Hindi). ${FONT_WARNING}`);
    return w;
  }, [doc, cust, items, cfg.biz, rec, missing]);

  const who = cust.company || cust.name || 'this customer';
  const sub = `${items.length} item${items.length === 1 ? '' : 's'} for ${who}, grand total ${inr(T.grand)}.`;

  async function make() {
    if (busy) return;
    setBusy(true);
    const usedNo = no.trim() || nextNo(doc, date || today(), cfg);
    const opts: PdfOptions = { doc, no: usedNo, date, until, ...o };
    let blob: Blob;
    try {
      const pdf = await loadPdf();
      blob = await pdf.quotePdfBlob({ items, cust, cfg, o: opts });
    } catch (e) {
      setBusy(false);
      toast(pdfErrorText(e));
      return;
    }
    // Created: move the counter (only for the auto number) and save the document.
    setCfg((c) => ({ ...c, num: bumpIfAuto(c, doc, date || today(), usedNo) }));
    const record: SavedDoc = {
      id: rec?.id ?? newId(),
      no: usedNo,
      doc,
      date,
      cust: cust.company || cust.name,
      items: clone(items),
      grand: T.grand,
      job: clone(rec ? rec.job : state.job),
      basket: clone(rec ? (rec.basket ?? { items: rec.items }) : state.basket),
    };
    setSaved((list) => {
      const rest = list.filter((x) => x.id !== record.id && x.no !== record.no);
      return [record, ...rest];
    });
    const name = fileName(`${usedNo} ${cust.company || cust.name || ''}`) + '.pdf';
    setBusy(false);
    const phone = isPhone();
    const file = pdfFile(blob, name);
    if (req.intent === 'share' && file && canShareFile(file)) {
      const r = await shareFile(file, name);
      if (r === 'shared') {
        toast('PDF shared');
        onClose();
        return;
      }
      setReady({ blob, name });
      return;
    }
    if (phone && file && canShareFile(file)) {
      setReady({ blob, name });
      return;
    }
    downloadBlob(blob, name);
    toast(`PDF saved: ${name}`);
    onClose();
  }

  if (ready) {
    return (
      <Sheet open onClose={onClose} title="PDF ready" sub={ready.name} id="pdf-sheet">
        <p className={s.readyText}>Send it straight to WhatsApp or Gmail, or keep a copy on this phone.</p>
        <div className={s.readyActions}>
          <Button
            variant="primary"
            icon="share"
            block
            onClick={async () => {
              const f = pdfFile(ready.blob, ready.name);
              const r = f ? await shareFile(f, ready.name) : 'failed';
              if (r === 'shared') {
                toast('PDF shared');
                onClose();
              } else if (r === 'failed') {
                downloadBlob(ready.blob, ready.name);
                toast(`PDF saved: ${ready.name}`);
                onClose();
              }
            }}
          >
            Share PDF
          </Button>
          <Button
            icon="download"
            block
            onClick={() => {
              downloadBlob(ready.blob, ready.name);
              toast(`PDF saved: ${ready.name}`);
              onClose();
            }}
          >
            Download PDF
          </Button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={req.intent === 'share' ? 'Share a PDF' : 'Make a PDF'}
      sub={sub}
      size="tall"
      id="pdf-sheet"
      footer={
        <>
          <Button onClick={onClose} className={s.grow}>
            Cancel
          </Button>
          <Button
            variant="primary"
            icon={req.intent === 'share' ? 'share' : 'doc'}
            onClick={make}
            disabled={busy}
            className={s.grow2}
            data-testid="pdf-make"
          >
            {busy ? 'Making…' : req.intent === 'share' ? 'Make and share' : `Make ${DOC_NAME[doc].toLowerCase()}`}
          </Button>
        </>
      }
    >
      <div className={s.stack}>
        <Segmented<DocType>
          label="Document"
          help="doctype"
          value={doc}
          onChange={pickDoc}
          testId="doc-type"
          options={[
            { value: 'q', label: 'Quotation' },
            { value: 'pi', label: 'Proforma invoice' },
            { value: 'inv', label: 'Tax invoice' },
          ]}
        />
        {warnings.length ? (
          <ul className={s.warns} data-testid="pdf-warnings">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        ) : null}
        <TextField
          label="Number"
          help={doc === 'inv' ? 'invno' : 'docno'}
          value={no}
          testId="pdf-no"
          onChange={(v) => {
            setNo(v);
            setAuto(v === nextNo(doc, date || today(), cfg));
          }}
          hint={
            auto
              ? 'Suggested. The counter moves on once this PDF is made.'
              : 'Your own number. The counter stays where it is.'
          }
        />
        <div className={s.two}>
          <DateField label="Date" help="pdate" value={date} onChange={pickDate} testId="pdf-date" />
          <DateField
            label={doc === 'q' ? 'Valid until' : 'Due date'}
            help="until"
            value={until}
            onChange={setUntil}
            testId="pdf-until"
          />
        </div>
        <SelectField
          label="Copy label"
          help="copylabel"
          value={o.copy}
          onChange={(v) => setO({ ...o, copy: v })}
          options={[
            { value: '', label: 'No label' },
            { value: 'ORIGINAL FOR RECIPIENT', label: 'Original for recipient' },
            { value: 'DUPLICATE FOR TRANSPORTER', label: 'Duplicate for transporter' },
            { value: 'TRIPLICATE FOR SUPPLIER', label: 'Triplicate for supplier' },
          ]}
        />
        {doc !== 'q' ? (
          <SelectField
            label="Tax payable under reverse charge"
            help="rcm"
            value={o.rcm}
            onChange={(v) => setO({ ...o, rcm: v === 'Yes' ? 'Yes' : 'No' })}
            options={[
              { value: 'No', label: 'No' },
              { value: 'Yes', label: 'Yes' },
            ]}
          />
        ) : null}
        <fieldset className={s.toggles}>
          <legend className={s.legend}>On the PDF</legend>
          {TOGGLES.map(([k, label]) => (
            <Toggle
              key={k}
              label={label}
              help={`o_${k}`}
              checked={!!o[k as keyof typeof o]}
              testId={`opt-${k}`}
              onChange={(v) => setO({ ...o, [k]: v })}
            />
          ))}
        </fieldset>
      </div>
    </Sheet>
  );
}

function DateField({
  label,
  help,
  value,
  onChange,
  testId,
}: {
  label: string;
  help: string;
  value: string;
  onChange(v: string): void;
  testId?: string;
}) {
  const id = `d-${label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div className={s.dateField}>
      <span className={s.dateRow}>
        <label htmlFor={id} className={s.dateLabel}>
          {label}
        </label>
        <HelpButton k={help} label={label} />
      </span>
      <input
        id={id}
        type="date"
        className={s.date}
        value={value}
        data-testid={testId}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
