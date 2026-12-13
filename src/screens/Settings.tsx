/** Settings: rates, watts, filament list, company, payment, numbering, terms, team sharing, owner view. */
import { useState, type ReactNode } from 'react';
import { catRate, editCatalog } from '../engine/catalog';
import { OWNER_HELP } from '../engine/help';
import { inr } from '../engine/num';
import { fy, getCtr, nextNo, setCtr, today } from '../engine/numbering';
import { machinePerHour } from '../engine/pricing';
import { exportSettings, importSettings, restoreDefaults } from '../engine/settings';
import { MATERIALS, type Business, type Config, type DocType } from '../engine/types';
import { signOut } from '../auth';
import { useStore } from '../state/store';
import { Button } from '../ui/Button';
import { NumberField, SelectField, TextField } from '../ui/Field';
import { HelpButton } from '../ui/Help';
import { Icon } from '../ui/Icon';
import { copyText } from '../ui/download';
import { useToast } from '../ui/Toast';
import { RAIL, useMedia } from '../ui/useMedia';
import s from './Screens.module.css';

function Section({
  title,
  sub,
  children,
  open,
  testId,
}: {
  title: string;
  sub?: string;
  children: ReactNode;
  open: boolean;
  testId?: string;
}) {
  const [initial] = useState(open);
  // Mount a section's fields only once it has been opened: closed sections cost nothing on load.
  const [seen, setSeen] = useState(open);
  return (
    <details
      className={s.sec}
      open={initial}
      data-testid={testId}
      onToggle={(e) => {
        if ((e.currentTarget as HTMLDetailsElement).open) setSeen(true);
      }}
    >
      <summary className={s.secHead}>
        <span className={s.secTitles}>
          <h2 className={s.secTitle}>{title}</h2>
          {sub ? <span className={s.secSub}>{sub}</span> : null}
        </span>
        <span className={s.secChev} aria-hidden="true">
          <Icon name="down" size={20} />
        </span>
      </summary>
      <div className={s.secBody}>{seen ? children : null}</div>
    </details>
  );
}

const RATE_FIELDS: { k: keyof Config; label: string; help?: string; prefix?: string; suffix?: string }[] = [
  { k: 'printer', label: 'Printer cost with AMS', help: 'printer', prefix: '₹' },
  { k: 'resale', label: 'Resale value at end', help: 'resale', suffix: '%' },
  { k: 'life', label: 'Working life', help: 'life', suffix: 'print hours' },
  { k: 'maint', label: 'Repairs and parts', help: 'maint', prefix: '₹', suffix: 'per hour' },
  { k: 'tariff', label: 'Electricity, all-in', help: 'tariff', prefix: '₹', suffix: 'per kWh' },
  { k: 'fail', label: 'Reprint allowance', help: 'fail', suffix: '%' },
  { k: 'labour', label: 'Labour', help: 'labour', prefix: '₹', suffix: 'per hour' },
  { k: 'drate', label: 'Design', help: 'drate', prefix: '₹', suffix: 'per hour' },
  { k: 'gst', label: 'GST', help: 'gst', suffix: '%' },
  { k: 'valid', label: 'Quote valid for', help: 'valid', suffix: 'days' },
  { k: 'due', label: 'Invoice due in', help: 'due', suffix: 'days' },
];

const BIZ_FIELDS: {
  k: keyof Business;
  label: string;
  help?: string;
  upper?: boolean;
  multiline?: boolean;
  type?: 'email' | 'tel';
}[] = [
  { k: 'name', label: 'Brand name in header', help: 'bname' },
  { k: 'legal', label: 'Legal name', help: 'legal' },
  { k: 'prop', label: 'Proprietor line', help: 'prop' },
  { k: 'tag', label: 'Tagline', help: 'tag' },
  { k: 'addr', label: 'Address', help: 'baddr', multiline: true },
  { k: 'gstin', label: 'Your GSTIN', help: 'gstin', upper: true },
  { k: 'pan', label: 'PAN', help: 'pan', upper: true },
  { k: 'msme', label: 'MSME (Udyam) number', help: 'msme' },
  { k: 'line', label: 'Product line in footer', help: 'line' },
  { k: 'email', label: 'Email', help: 'contact', type: 'email' },
  { k: 'ph1', label: 'Phone 1', help: 'contact', type: 'tel' },
  { k: 'ph2', label: 'Phone 2', help: 'contact', type: 'tel' },
];

const PAY_FIELDS: { k: keyof Business; label: string; help?: string; upper?: boolean }[] = [
  { k: 'bank', label: 'Bank', help: 'bank' },
  { k: 'acname', label: 'Account name', help: 'bank' },
  { k: 'acno', label: 'Account number', help: 'bank' },
  { k: 'ifsc', label: 'IFSC', help: 'bank', upper: true },
  { k: 'branch', label: 'Branch', help: 'bank' },
  { k: 'upi', label: 'UPI ID for the scan-to-pay code', help: 'upi' },
];

export function SettingsScreen() {
  const { state, setCfg, setOwner } = useStore();
  const { cfg, owner } = state;
  const toast = useToast();
  const wide = useMedia(RAIL);
  const [paste, setPaste] = useState('');
  const [pin, setPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const f = fy(today());
  const set = (p: Partial<Config>) => setCfg((c) => ({ ...c, ...p }));
  const setBiz = (k: keyof Business, v: string) => setCfg((c) => ({ ...c, biz: { ...c.biz, [k]: v } }));
  const setNum = (p: Partial<Config['num']>) => setCfg((c) => ({ ...c, num: { ...c.num, ...p } }));
  const setNext = (doc: DocType, v: string) => setCfg((c) => ({ ...c, num: setCtr(c.num, doc, f, v) }));

  const tryOwner = () => {
    if (pin === String(cfg.pin)) {
      setOwner(true);
      setPin('');
      toast('Owner view on for this browser session');
    } else {
      toast('Wrong PIN');
    }
  };

  return (
    <div className={s.screen}>
      <header className={s.head}>
        <h1 className={s.h1}>Settings</h1>
        <p className={s.lead}>
          Starting values are Bengaluru figures from December 2026. Check them against your own bills. Changes save on
          this device; use Copy settings to give your team the same rates.
        </p>
      </header>

      <div className={s.secs}>
        <Section
          title="Machine and running costs"
          sub={`Machine time works out to ${inr(machinePerHour(cfg), 2)} per print hour`}
          open
          testId="sec-rates"
        >
          <div className={s.grid}>
            {RATE_FIELDS.map((x) => (
              <NumberField
                key={x.k}
                label={x.label}
                help={x.help}
                prefix={x.prefix}
                suffix={x.suffix}
                value={cfg[x.k] as string | number}
                onChange={(v) => set({ [x.k]: v } as Partial<Config>)}
                testId={`s-${x.k}`}
              />
            ))}
            <SelectField
              label="Round piece price up to"
              help="round"
              value={String(cfg.round)}
              onChange={(v) => set({ round: Number(v) })}
              testId="s-round"
              options={[
                { value: '0', label: 'Exact paise' },
                { value: '1', label: 'Nearest ₹1' },
                { value: '5', label: 'Nearest ₹5' },
                { value: '10', label: 'Nearest ₹10' },
              ]}
            />
          </div>
          <p className={s.note} data-testid="mach-note">
            Machine time works out to {inr(machinePerHour(cfg), 2)} per print hour at these values.
          </p>
        </Section>

        <Section title="Average watts by material" open={wide}>
          <div className={s.secHelp}>
            <span>A plate uses the highest figure among its filaments.</span>
            <HelpButton k="watts" label="average watts" />
          </div>
          <div className={s.grid4}>
            {MATERIALS.map((t) => (
              <NumberField
                key={t}
                label={t}
                help="watts"
                suffix="W"
                value={cfg.watts[t] ?? ''}
                onChange={(v) => setCfg((c) => ({ ...c, watts: { ...c.watts, [t]: v } }))}
                testId={`w-${t}`}
              />
            ))}
          </div>
        </Section>

        <Section
          title="Filament list"
          sub={`${cfg.cat.length} filaments, prices incl. GST`}
          open={wide}
          testId="sec-cat"
        >
          <ul className={s.catList}>
            {cfg.cat.map((x, i) => (
              <li key={i} className={s.catRow} data-testid={`cat-${i}`}>
                <TextField
                  label="Brand"
                  help="fbrand"
                  value={x.b}
                  onChange={(v) => set({ cat: editCatalog(cfg.cat, i, { b: v }) })}
                />
                <TextField
                  label="Name"
                  help="fname"
                  value={x.n}
                  onChange={(v) => set({ cat: editCatalog(cfg.cat, i, { n: v }) })}
                />
                <SelectField
                  label="Material"
                  help="material"
                  value={x.t}
                  onChange={(v) => set({ cat: editCatalog(cfg.cat, i, { t: v }) })}
                  options={[...new Set([...MATERIALS, x.t])].map((m) => ({ value: m, label: m }))}
                />
                <NumberField
                  label="Spool price"
                  help="spool"
                  prefix="₹"
                  value={x.p}
                  onChange={(v) => set({ cat: editCatalog(cfg.cat, i, { p: v }) })}
                  testId={`cat-p-${i}`}
                />
                <NumberField
                  label="Spool size"
                  help="spool"
                  suffix="g"
                  value={x.g}
                  onChange={(v) => set({ cat: editCatalog(cfg.cat, i, { g: v }) })}
                />
                <div className={s.catFoot}>
                  <span className={s.catMeta} data-testid={`cat-src-${i}`}>
                    <b className="num">{inr(catRate(x))}/kg</b>
                    {x.src
                      ? ` · ${x.src === 'estimate' ? 'estimate' : x.src === 'your price' ? 'your price' : 'checked on ' + x.src}`
                      : ''}
                  </span>
                  <Button
                    small
                    variant="danger"
                    icon="trash"
                    aria-label={`Remove ${x.b} ${x.n}`}
                    onClick={() => set({ cat: cfg.cat.filter((_, j) => j !== i) })}
                  />
                </div>
              </li>
            ))}
          </ul>
          <Button
            block
            icon="plus"
            onClick={() =>
              set({ cat: [...cfg.cat, { b: '', n: 'New filament', t: 'PLA', p: 1000, g: 1000, src: 'your price' }] })
            }
            data-testid="cat-add"
          >
            Add a filament
          </Button>
          <p className={s.note}>
            Prices include GST, for a normal spool, as seen on Indian stores in December 2026. Ones marked estimate had
            no Indian listing to check. Online prices change weekly, so put in what you paid.
          </p>
        </Section>

        <Section title="Company on documents" open={wide} testId="sec-biz">
          <div className={s.grid}>
            {BIZ_FIELDS.map((x) => (
              <TextField
                key={x.k}
                label={x.label}
                help={x.help}
                upper={x.upper}
                multiline={x.multiline}
                type={x.type}
                inputMode={x.type}
                className={x.multiline ? s.span2 : undefined}
                value={cfg.biz[x.k]}
                onChange={(v) => setBiz(x.k, v)}
                testId={`b-${x.k}`}
              />
            ))}
          </div>
        </Section>

        <Section title="Payment details" open={wide}>
          <div className={s.grid}>
            {PAY_FIELDS.map((x) => (
              <TextField
                key={x.k}
                label={x.label}
                help={x.help}
                upper={x.upper}
                value={cfg.biz[x.k]}
                onChange={(v) => setBiz(x.k, v)}
                testId={`b-${x.k}`}
              />
            ))}
          </div>
        </Section>

        <Section title="Document numbers" sub={`Financial year ${f}`} open={wide} testId="sec-num">
          <div className={s.grid}>
            <TextField
              label="Quotation prefix"
              help="prefix"
              value={cfg.num.qp}
              onChange={(v) => setNum({ qp: v })}
              testId="n-qp"
            />
            <NumberField
              label="Next quotation number"
              help="nextno"
              value={getCtr(cfg.num, 'q', f)}
              integer
              onChange={(v) => setNext('q', v)}
              testId="n-q"
              hint={`Next: ${nextNo('q', today(), cfg)}`}
            />
            <TextField
              label="Proforma prefix"
              help="prefix"
              value={cfg.num.pp}
              onChange={(v) => setNum({ pp: v })}
              testId="n-pp"
            />
            <NumberField
              label="Next proforma number"
              help="nextno"
              value={getCtr(cfg.num, 'pi', f)}
              integer
              onChange={(v) => setNext('pi', v)}
              testId="n-pi"
              hint={`Next: ${nextNo('pi', today(), cfg)}`}
            />
            <TextField
              label="Tax invoice prefix"
              help="prefix"
              value={cfg.num.ip}
              onChange={(v) => setNum({ ip: v })}
              testId="n-ip"
            />
            <NumberField
              label="Next tax invoice number"
              help="invno"
              value={getCtr(cfg.num, 'inv', f)}
              integer
              onChange={(v) => setNext('inv', v)}
              testId="n-inv"
              hint={`Next: ${nextNo('inv', today(), cfg)}`}
            />
          </div>
          <p className={s.note}>
            These are for financial year {f}. The year goes after the prefix by itself, and numbering starts again at 1
            every April.
          </p>
        </Section>

        <Section title="Terms" open={wide}>
          <div className={s.grid1}>
            <TextField
              label="Payment terms"
              help="pay"
              multiline
              value={cfg.pay}
              onChange={(v) => set({ pay: v })}
              testId="s-pay"
            />
            <TextField
              label="Quotation terms, one per line"
              help="terms"
              multiline
              value={cfg.terms}
              onChange={(v) => set({ terms: v })}
              testId="s-terms"
            />
          </div>
        </Section>

        <Section title="Share with your team" open={wide} testId="sec-share">
          <p className={s.note}>
            Copy settings puts the rates, filaments and company details on your clipboard. Your team pastes it here and
            presses Load pasted settings.
          </p>
          <div className={s.btnRow}>
            <Button
              icon="copy"
              data-testid="copy-settings"
              onClick={async () => {
                const ok = await copyText(exportSettings(cfg));
                toast(ok ? 'Settings copied. Send them to your team.' : 'The browser blocked copying.');
              }}
            >
              Copy settings
            </Button>
          </div>
          <TextField
            label="Paste settings here"
            help="paste"
            multiline
            value={paste}
            onChange={setPaste}
            testId="paste-box"
            placeholder='{"np3":1,…}'
          />
          <div className={s.btnRow}>
            <Button
              variant="primary"
              data-testid="load-settings"
              onClick={() => {
                const r = importSettings(paste, cfg);
                if (!r.ok) {
                  toast('That text is not a settings code. Copy it again and paste the whole thing.');
                  return;
                }
                setCfg(r.cfg);
                setPaste('');
                toast('Settings loaded');
              }}
            >
              Load pasted settings
            </Button>
            <Button
              data-testid="restore-defaults"
              onClick={() => {
                setCfg((c) => restoreDefaults(c));
                toast('Starting values restored. Document numbers kept.');
              }}
            >
              Restore starting values
            </Button>
          </div>
        </Section>

        <Section
          title="Owner view"
          sub={owner ? 'On for this browser session' : 'For the owner only'}
          open={wide || owner}
          testId="sec-owner"
        >
          {owner ? (
            <div className={s.grid} data-testid="owner-on">
              <p className={`${s.note} ${s.span2}`}>
                Owner view is on in this browser session. The summary shows your cost floors and how far a discount can
                go.
              </p>
              <div className={s.ownerField}>
                <NumberField
                  label="Handling and overheads (%)"
                  suffix="%"
                  value={cfg.oh}
                  onChange={(v) => set({ oh: v })}
                  testId="o-oh"
                />
                <HelpButton k="ohOwner" label="handling and overheads" entry={OWNER_HELP} />
              </div>
              <div className={s.pinRow}>
                <TextField
                  label="New PIN"
                  help="newpin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  value={newPin}
                  onChange={setNewPin}
                  testId="o-newpin"
                  placeholder="Leave blank to keep"
                />
                <Button
                  onClick={() => {
                    if (!newPin.trim()) return toast('Type a new PIN first');
                    set({ pin: newPin.trim() });
                    setNewPin('');
                    toast('PIN changed');
                  }}
                >
                  Change PIN
                </Button>
              </div>
              <Button className={s.span2} onClick={() => setOwner(false)} data-testid="owner-off">
                Turn owner view off
              </Button>
            </div>
          ) : (
            <form
              className={s.pinRow}
              onSubmit={(e) => {
                e.preventDefault();
                tryOwner();
              }}
            >
              <TextField
                label="PIN"
                help="pin"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={pin}
                onChange={setPin}
                testId="owner-pin"
              />
              <Button type="submit" variant="primary" icon="lock" data-testid="owner-on-btn">
                Turn on
              </Button>
            </form>
          )}
        </Section>
        <Section title="Sign out" sub="This device is signed in" open={wide} testId="sec-account">
          <div className={s.secHelp}>
            <span>Sign out on a shared or borrowed phone.</span>
            <HelpButton k="signout" label="signing out" />
          </div>
          <Button icon="lock" onClick={() => void signOut()} data-testid="sign-out">
            Sign out of this device
          </Button>
        </Section>
      </div>
      <p className={s.version}>Neon Print quote desk {__APP_VERSION__}. Data stays on this device.</p>
    </div>
  );
}
