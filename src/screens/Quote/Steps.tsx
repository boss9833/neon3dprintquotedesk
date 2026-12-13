/** The five quote steps. Each reads and writes the job in the store. */
import { useState } from 'react';
import { priceLinks, rate } from '../../engine/catalog';
import { BLANK, BLANK_FIL, SAMPLE, SPECS } from '../../engine/defaults';
import { gstinLooksValid, stateFromGstin, stateName } from '../../engine/gst';
import { clone, inr, num } from '../../engine/num';
import { roundUp } from '../../engine/pricing';
import { MATERIALS, type AddOn, type Filament, type Job, type PriceMode } from '../../engine/types';
import { useResult, useStore } from '../../state/store';
import { Button, LinkButton } from '../../ui/Button';
import { FieldShell, NumberField, SelectField, TextField } from '../../ui/Field';
import { HelpButton } from '../../ui/Help';
import { Icon } from '../../ui/Icon';
import { PlateDrawing } from '../../ui/PlateDrawing';
import { Segmented } from '../../ui/Segmented';
import { Stepper } from '../../ui/Stepper';
import { TimeField } from '../../ui/TimeField';
import { useToast } from '../../ui/Toast';
import { CatalogPicker, StatePicker } from './Pickers';
import s from './Quote.module.css';

function useJob() {
  const { state, setJob } = useStore();
  const patch = (p: Partial<Job>) => setJob((j) => ({ ...j, ...p }));
  return { job: state.job, setJob, patch, cfg: state.cfg };
}

/* ---------------- 1. Customer ---------------- */
export function CustomerStep() {
  const { job, setJob } = useJob();
  const toast = useToast();
  const [picking, setPicking] = useState(false);
  const c = job.cust;
  const set = (p: Partial<Job['cust']>) => setJob((j) => ({ ...j, cust: { ...j.cust, ...p } }));
  const gstWarn =
    c.gstin && !gstinLooksValid(c.gstin)
      ? 'This does not look like a GSTIN (15 characters, like 29ABCDE1234F1Z5). You can still go on.'
      : undefined;
  return (
    <div className={s.stepBody}>
      <div className={s.quick}>
        <Button
          small
          icon="plus"
          onClick={() => {
            setJob(clone(BLANK));
            toast('Blank job ready');
          }}
        >
          Start a blank job
        </Button>
        <Button
          small
          icon="doc"
          onClick={() => {
            setJob(clone(SAMPLE));
            toast('Sample job loaded: 100 two-colour NFC keychain tags');
          }}
        >
          Load the sample
        </Button>
      </div>
      <div className={s.group}>
        <h2 className={s.groupTitle}>Bill to</h2>
        <div className={s.grid}>
          <TextField
            label="Customer or contact name"
            help="cname"
            value={c.name}
            onChange={(v) => set({ name: v })}
            testId="c-name"
            autoComplete="off"
          />
          <TextField
            label="Company"
            help="company"
            value={c.company}
            onChange={(v) => set({ company: v })}
            testId="c-company"
          />
          <TextField
            label="Phone"
            help="phone"
            type="tel"
            inputMode="tel"
            value={c.phone}
            onChange={(v) => set({ phone: v })}
            testId="c-phone"
          />
          <TextField
            label="Email"
            help="email"
            type="email"
            inputMode="email"
            value={c.email}
            onChange={(v) => set({ email: v })}
            testId="c-email"
          />
          <TextField
            label="Address"
            help="addr"
            multiline
            value={c.addr}
            onChange={(v) => set({ addr: v })}
            className={s.span2}
            testId="c-addr"
          />
        </div>
      </div>
      <div className={s.group}>
        <h2 className={s.groupTitle}>GST</h2>
        <div className={s.grid}>
          <TextField
            label="Customer GSTIN"
            help="cgstin"
            upper
            maxLength={15}
            placeholder="Leave blank if not registered"
            value={c.gstin}
            warn={gstWarn}
            testId="c-gstin"
            onChange={(v) => {
              const sc = stateFromGstin(v);
              set(sc ? { gstin: v, state: sc } : { gstin: v });
            }}
          />
          <FieldShell label="State (place of supply)" help="pos" id="c-state-btn">
            <button
              type="button"
              id="c-state-btn"
              className={s.pickBtn}
              onClick={() => setPicking(true)}
              data-testid="c-state"
            >
              <span>
                {stateName(c.state) || 'Pick a state'} <span className={s.code}>{c.state}</span>
              </span>
              <Icon name="down" size={20} />
            </button>
          </FieldShell>
        </div>
      </div>
      {picking ? (
        <StatePicker value={c.state} onPick={(code) => set({ state: code })} onClose={() => setPicking(false)} />
      ) : null}
    </div>
  );
}

/* ---------------- 2. Item and slicer ---------------- */
export function ItemStep() {
  const { job, patch, setJob } = useJob();
  const R = useResult();
  const it = job.item;
  const setItem = (p: Partial<Job['item']>) => setJob((j) => ({ ...j, item: { ...j.item, ...p } }));
  return (
    <div className={s.stepBody}>
      <div className={s.group}>
        <h2 className={s.groupTitle}>The item</h2>
        <div className={s.grid}>
          <TextField
            label="Item name"
            help="iname"
            value={it.name}
            onChange={(v) => setItem({ name: v })}
            className={s.span2}
            placeholder="What you are printing"
            testId="i-name"
          />
          <Stepper
            label="Quantity"
            help="qty"
            unit="pcs"
            value={job.qty}
            onChange={(v) => patch({ qty: v })}
            warn={R.q ? undefined : 'Enter a quantity to see a price.'}
            testId="qty"
          />
          <SelectField
            label="Nozzle and layer"
            help="spec"
            value={it.spec}
            onChange={(v) => setItem({ spec: v })}
            options={[...new Set([...SPECS, it.spec].filter(Boolean))].map((x) => ({ value: x, label: x }))}
            testId="i-spec"
          />
          <div className={s.span2}>
            <Segmented
              label="HSN or SAC"
              help="hsn"
              value={(['3926', '9989', '998898'].includes(it.hsn) ? it.hsn : '3926') as '3926' | '9989' | '998898'}
              onChange={(v) => setItem({ hsn: v })}
              testId="i-hsn"
              options={[
                { value: '3926', label: '3926', sub: 'Printed goods' },
                { value: '9989', label: '9989', sub: 'Printing service' },
                { value: '998898', label: '998898', sub: 'Job work' },
              ]}
            />
          </div>
          <TextField
            label="Notes printed under the item"
            help="notes"
            value={it.notes}
            onChange={(v) => setItem({ notes: v })}
            className={s.span2}
            placeholder="Size, finish, colours"
            testId="i-notes"
          />
        </div>
      </div>
      <div className={s.group}>
        <h2 className={s.groupTitle}>From Bambu Studio, one full plate</h2>
        <div className={s.grid}>
          <Stepper
            label="Pieces per plate"
            help="pp"
            unit="pcs"
            value={job.pp}
            min={1}
            onChange={(v) => patch({ pp: v })}
            hint={num(job.pp) < 1 ? 'Counted as 1 until you enter the plate count.' : undefined}
            testId="pp"
          />
          <NumberField
            label="Warm-up in that time"
            help="prep"
            suffix="min"
            integer
            value={job.prep}
            onChange={(v) => patch({ prep: v })}
            testId="prep"
          />
          <div className={s.span2}>
            <TimeField h={job.ph} m={job.pm} onChange={(h, m) => patch({ ph: h, pm: m })} />
          </div>
        </div>
        <PlateDrawing pp={R.pp} plates={R.plates} rem={R.rem} c1={job.fil[0]?.c} c2={job.fil[1]?.c} />
      </div>
    </div>
  );
}

/* ---------------- 3. Filament ---------------- */
export function FilamentStep() {
  const { job, setJob, cfg } = useJob();
  const [picking, setPicking] = useState<number | null>(null);
  const setFil = (i: number, p: Partial<Filament>) =>
    setJob((j) => ({ ...j, fil: j.fil.map((f, k) => (k === i ? { ...f, ...p } : f)) }));
  const remove = (i: number) =>
    setJob((j) => {
      const fil = j.fil.filter((_, k) => k !== i);
      return {
        ...j,
        fil: fil.length ? fil : [{ b: '', n: '', t: 'PLA', p: '', sg: 1000, g: '', w: '', c: '#1d2126' }],
      };
    });
  const add = () =>
    setJob((j) =>
      j.fil.length >= 4
        ? j
        : { ...j, fil: [...j.fil, { ...clone(j.fil[j.fil.length - 1] ?? BLANK_FIL), g: 0, w: 0, c: '#c4a35a' }] },
    );
  return (
    <div className={s.stepBody}>
      <p className={s.lead}>Any brand, up to 4 on one plate. Prices include GST.</p>
      {job.fil.map((f, i) => {
        const links = priceLinks(f);
        return (
          <article key={i} className={s.card} data-testid={`fil-${i}`} aria-label={`Filament ${i + 1}`}>
            <header className={s.cardHead}>
              <span
                className={s.swatch}
                style={{ background: /^#[0-9a-f]{6}$/i.test(f.c) ? f.c : '#1d2126' }}
                aria-hidden="true"
              />
              <h2 className={s.cardTitle}>
                Filament {i + 1}
                <span className={s.cardSub}>{`${f.b} ${f.n}`.trim() || 'Not picked yet'}</span>
              </h2>
              <Button
                small
                variant="danger"
                icon="trash"
                onClick={() => remove(i)}
                aria-label={`Remove filament ${i + 1}`}
                data-testid={`fil-remove-${i}`}
              >
                Remove
              </Button>
            </header>
            <Button block icon="search" onClick={() => setPicking(i)} data-testid={`fil-pick-${i}`}>
              Pick from your list
            </Button>
            <div className={s.pair}>
              <TextField
                label="Brand"
                help="fbrand"
                value={f.b}
                onChange={(v) => setFil(i, { b: v })}
                testId={`fil-b-${i}`}
              />
              <TextField
                label="Filament name"
                help="fname"
                value={f.n}
                onChange={(v) => setFil(i, { n: v })}
                testId={`fil-n-${i}`}
              />
            </div>
            <div className={s.grid}>
              <SelectField
                label="Material"
                help="material"
                value={f.t}
                onChange={(v) => setFil(i, { t: v })}
                options={[...new Set([...MATERIALS, f.t])].map((m) => ({ value: m, label: m }))}
                testId={`fil-t-${i}`}
              />
            </div>
            <div className={s.pair}>
              <NumberField
                label="Spool price"
                help="spool"
                prefix="₹"
                value={f.p}
                onChange={(v) => setFil(i, { p: v })}
                testId={`fil-p-${i}`}
              />
              <NumberField
                label="Spool size"
                help="spool"
                suffix="g"
                integer
                value={f.sg}
                onChange={(v) => setFil(i, { sg: v })}
                testId={`fil-sg-${i}`}
                hint={
                  <span data-testid={`fil-rate-${i}`} className={s.rate}>
                    {inr(rate(f))}/kg
                  </span>
                }
              />
            </div>
            <div className={s.pair}>
              <NumberField
                label="Grams on plate"
                help="grams"
                suffix="g"
                value={f.g}
                onChange={(v) => setFil(i, { g: v })}
                testId={`fil-g-${i}`}
              />
              <NumberField
                label="Waste per plate"
                help="waste"
                suffix="g"
                value={f.w}
                onChange={(v) => setFil(i, { w: v })}
                testId={`fil-w-${i}`}
              />
            </div>
            <div className={s.grid}>
              <ColourField value={f.c} onChange={(v) => setFil(i, { c: v })} index={i} />
              <div className={s.links}>
                <span className={s.linksLabel}>Check today&rsquo;s price</span>
                <div className={s.linksRow}>
                  <LinkButton href={links.amazon}>Amazon price</LinkButton>
                  <LinkButton href={links.robu}>Robu price</LinkButton>
                </div>
              </div>
            </div>
          </article>
        );
      })}
      {job.fil.length < 4 ? (
        <Button block icon="plus" onClick={add} data-testid="fil-add">
          Add a filament
        </Button>
      ) : (
        <p className={s.lead}>Four filaments is the most one plate can take.</p>
      )}
      {picking !== null ? (
        <CatalogPicker
          cat={cfg.cat}
          onClose={() => setPicking(null)}
          onPick={(x) => setFil(picking, { b: x.b, n: x.n, t: x.t, p: x.p, sg: x.g })}
        />
      ) : null}
    </div>
  );
}

function ColourField({ value, onChange, index }: { value: string; onChange(v: string): void; index: number }) {
  const id = `fil-c-${index}`;
  return (
    <FieldShell label="Colour on the drawing" help="colour" id={id}>
      <div className={s.colour}>
        <input
          id={id}
          type="color"
          className={s.colourInput}
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#1d2126'}
          onChange={(e) => onChange(e.target.value)}
          data-testid={id}
        />
        <span className={`${s.colourHex} num`}>{(value || '').toUpperCase()}</span>
      </div>
    </FieldShell>
  );
}

/* ---------------- 4. Labour and extras ---------------- */
export function ExtrasStep() {
  const { job, patch, setJob, cfg } = useJob();
  const R = useResult();
  const setAdd = (i: number, p: Partial<AddOn>) =>
    setJob((j) => ({ ...j, adds: j.adds.map((a, k) => (k === i ? { ...a, ...p } : a)) }));
  return (
    <div className={s.stepBody}>
      <div className={s.group}>
        <h2 className={s.groupTitle}>
          Labour
          <span className={s.groupNote}>
            {inr(num(cfg.labour))} an hour, {Math.round(R.lmin)} min this job
          </span>
        </h2>
        <div className={s.grid}>
          <NumberField
            label="Setup and slicing, per job"
            help="setup"
            suffix="min"
            value={job.setup}
            onChange={(v) => patch({ setup: v })}
            testId="setup"
          />
          <NumberField
            label="Plate change, per plate"
            help="handle"
            suffix="min"
            value={job.handle}
            onChange={(v) => patch({ handle: v })}
            testId="handle"
          />
          <NumberField
            label="Finishing, per piece"
            help="post"
            suffix="min"
            value={job.post}
            onChange={(v) => patch({ post: v })}
            testId="post"
          />
          <NumberField
            label="Check and pack, per piece"
            help="pack"
            suffix="min"
            value={job.pack}
            onChange={(v) => patch({ pack: v })}
            testId="pack"
          />
          <NumberField
            label="3D design or file repair"
            help="design"
            suffix="hours"
            value={job.dh}
            onChange={(v) => patch({ dh: v })}
            testId="dh"
          />
        </div>
      </div>
      <div className={s.group}>
        <h2 className={s.groupTitle}>
          Add-ons <HelpButton k="addon" label="add-ons" />
        </h2>
        {job.adds.length ? (
          <ul className={s.adds}>
            {job.adds.map((a, i) => (
              <li key={i} className={s.addRow} data-testid={`add-${i}`}>
                <TextField
                  label="Add-on"
                  help="addon"
                  value={a.name}
                  onChange={(v) => setAdd(i, { name: v })}
                  className={s.addName}
                  placeholder="NFC tag, magnet, key ring"
                  testId={`add-name-${i}`}
                />
                <NumberField
                  label="Price each"
                  help="addon"
                  prefix="₹"
                  value={a.cost}
                  onChange={(v) => setAdd(i, { cost: v })}
                  testId={`add-cost-${i}`}
                />
                <NumberField
                  label="Per piece"
                  help="addon"
                  integer
                  value={a.per}
                  onChange={(v) => setAdd(i, { per: v })}
                  testId={`add-per-${i}`}
                />
                <Button
                  small
                  variant="danger"
                  icon="trash"
                  className={s.addRemove}
                  aria-label={`Remove add-on ${a.name || i + 1}`}
                  onClick={() => setJob((j) => ({ ...j, adds: j.adds.filter((_, k) => k !== i) }))}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className={s.lead}>No add-ons. Add NFC tags, magnets, key rings or inserts here.</p>
        )}
        <Button
          block
          icon="plus"
          onClick={() => setJob((j) => ({ ...j, adds: [...j.adds, { name: '', cost: 0, per: 1 }] }))}
          data-testid="add-add"
        >
          Add an add-on
        </Button>
      </div>
      <div className={s.group}>
        <h2 className={s.groupTitle}>Packaging and delivery</h2>
        <div className={s.grid}>
          <NumberField
            label="Packaging per piece"
            help="pkg"
            prefix="₹"
            value={job.pkg}
            onChange={(v) => patch({ pkg: v })}
            testId="pkg"
          />
          <NumberField
            label="Delivery for the order"
            help="del"
            prefix="₹"
            value={job.del}
            onChange={(v) => patch({ del: v })}
            testId="del"
          />
        </div>
      </div>
    </div>
  );
}

/* ---------------- 5. Price ---------------- */
export function PriceStep({ summary }: { summary?: React.ReactNode }) {
  const { job, setJob, cfg } = useJob();
  const R = useResult();
  const d = num(cfg.round) ? 0 : 2;
  const p = job.price;
  const setPrice = (x: Partial<Job['price']>) => setJob((j) => ({ ...j, price: { ...j.price, ...x } }));
  const room = (n: number) => roundUp(R.fairPiece * (1 + n / 100), cfg.round);
  return (
    <div className={s.stepBody}>
      <div className={s.group}>
        <Segmented<PriceMode>
          label="Price to quote"
          help="mode"
          stack
          value={p.mode}
          testId="mode"
          onChange={(m) => {
            if (m === 'manual' && (p.manual === '' || p.manual == null))
              setPrice({ mode: m, manual: String(R.fairPiece) });
            else setPrice({ mode: m });
          }}
          options={[
            { value: 'fair', label: 'Fair price', sub: inr(R.fairPiece, d) },
            { value: 'r10', label: 'With 10% room', sub: inr(room(10), d) },
            { value: 'r20', label: 'With 20% room', sub: inr(room(20), d) },
            { value: 'r30', label: 'With 30% room', sub: inr(room(30), d) },
            { value: 'manual', label: 'My own price', sub: p.mode === 'manual' ? inr(R.piece, d) : 'Any, even ₹0' },
          ]}
        />
        {p.mode === 'manual' ? (
          <NumberField
            label="My price per piece"
            help="manual"
            prefix="₹"
            value={p.manual}
            placeholder="0 for free"
            onChange={(v) => setPrice({ manual: v })}
            testId="manual"
          />
        ) : null}
        <div className={s.discRow}>
          <NumberField
            label="Discount"
            help="disc"
            prefix={p.dt === 'amt' ? '₹' : undefined}
            suffix={p.dt === 'pct' ? '%' : undefined}
            value={p.disc}
            onChange={(v) => setPrice({ disc: v })}
            testId="disc"
          />
          <Segmented<'pct' | 'amt'>
            label="Discount is in"
            help="disc"
            value={p.dt}
            onChange={(v) => setPrice({ dt: v })}
            testId="disc-type"
            options={[
              { value: 'pct', label: '%' },
              { value: 'amt', label: '₹' },
            ]}
          />
        </div>
      </div>
      {summary}
    </div>
  );
}
