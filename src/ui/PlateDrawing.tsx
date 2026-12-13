/** Live drawing of the 350 × 320 mm textured PEI plate with the pieces laid out. */
import { useId } from 'react';
import s from './PlateDrawing.module.css';

const safeColour = (c: string | undefined, d: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : d);

export function PlateDrawing({
  pp,
  plates,
  rem,
  c1,
  c2,
}: {
  pp: number;
  plates: number;
  rem: number;
  c1?: string;
  c2?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const W = 350;
  const H = 320;
  const n = Math.min(Math.max(1, pp), 400);
  const cols = Math.max(1, Math.ceil(Math.sqrt((n * W) / H)));
  const rows = Math.ceil(n / cols);
  const pad = W * 0.06;
  const cw = (W - pad * 2) / cols;
  const ch = (H - pad * 2) / rows;
  const sz = Math.max(2, Math.min(cw, ch) * 0.74);
  const col1 = safeColour(c1, '#1d2126');
  const col2 = c2 ? safeColour(c2, '#f2f2ee') : null;
  const parts = [];
  for (let i = 0; i < n; i++) {
    const cx = pad + ((i % cols) + 0.5) * cw;
    const cy = pad + (Math.floor(i / cols) + 0.5) * ch;
    parts.push(
      <g key={i}>
        <rect
          x={cx - sz / 2}
          y={cy - sz * 0.36}
          width={sz}
          height={sz * 0.72}
          rx={sz * 0.14}
          fill={col1}
          stroke="rgba(0,0,0,.35)"
          strokeWidth={0.6}
        />
        {col2 && sz > 7 ? (
          <rect x={cx - sz * 0.22} y={cy - sz * 0.12} width={sz * 0.44} height={sz * 0.24} rx={1} fill={col2} />
        ) : null}
      </g>,
    );
  }
  const chips = [];
  const show = Math.min(plates, 12);
  for (let i = 0; i < show; i++) {
    const last = i === plates - 1 && rem > 0;
    chips.push(
      <li key={i} className={last ? s.part : s.chip}>
        Plate {i + 1}: {last ? rem : pp} pcs
      </li>,
    );
  }
  return (
    <figure className={s.fig}>
      <svg
        viewBox={`-6 -6 ${W + 18} ${H + 22}`}
        className={s.svg}
        role="img"
        aria-label={`Build plate: ${pp} piece${pp === 1 ? '' : 's'} per plate on the 350 by 320 mm bed`}
      >
        <defs>
          <linearGradient id={`pei${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#d6b46b" />
            <stop offset="1" stopColor="#a7832f" />
          </linearGradient>
          <pattern id={`tex${uid}`} width="5" height="5" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r=".9" fill="rgba(255,255,255,.22)" />
            <circle cx="4" cy="3.8" r=".7" fill="rgba(0,0,0,.14)" />
          </pattern>
        </defs>
        <rect x={6} y={8} width={W} height={H} rx={12} fill="rgba(20,20,40,.16)" />
        <rect x={0} y={0} width={W} height={H} rx={12} fill={`url(#pei${uid})`} />
        <rect x={0} y={0} width={W} height={H} rx={12} fill={`url(#tex${uid})`} />
        <rect x={W * 0.42} y={H - 5} width={W * 0.16} height={10} rx={3} fill="#1a1a2e" opacity={0.55} />
        {parts}
      </svg>
      <figcaption className={s.cap}>
        <span>
          {pp} piece{pp === 1 ? '' : 's'} per plate on the 350 × 320 mm bed
        </span>
        {plates > 0 ? (
          <ul className={s.chips} aria-label="Plates for this order">
            {chips}
            {plates > 12 ? <li className={s.chip}>and {plates - 12} more plates</li> : null}
          </ul>
        ) : null}
      </figcaption>
    </figure>
  );
}
