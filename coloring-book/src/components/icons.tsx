import type { CSSProperties, ReactElement } from 'react';
import type { InstrumentId, MaterialId } from '../types';

/** All artwork is inline SVG (no icon font, no CDN) in the design's ink-outline style. */
const INK = '#2f3040';
const S = { stroke: INK, strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export function InstrumentIcon({ id, color }: { id: InstrumentId; color: string }): ReactElement {
  const style = { '--c': color } as CSSProperties;
  const fill = color;
  switch (id) {
    case 'pencil':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" style={style}>
          <g transform="rotate(35 32 32)">
            <rect x="22" y="3" width="20" height="9" rx="3" fill="#f57eb9" {...S} />
            <rect x="22" y="12" width="20" height="5" fill="#cfd3dc" {...S} />
            <rect x="22" y="17" width="20" height="25" fill={fill} {...S} />
            <path d="M32 17v25" stroke="rgba(47,48,64,.28)" strokeWidth="2.5" fill="none" />
            <path d="M22 42h20l-10 17Z" fill="#f1c995" {...S} />
            <path d="M28.6 53h6.8L32 59Z" fill={fill} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          </g>
        </svg>
      );
    case 'crayon':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" style={style}>
          <g transform="rotate(35 32 32)">
            <rect x="18" y="8" width="28" height="38" rx="4" fill={fill} {...S} />
            <rect x="18" y="17" width="28" height="19" fill="#fff" {...S} />
            <path d="M24 23h16M24 29h16" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M18 46h28l-5 11q-9 4-18 0Z" fill={fill} {...S} />
          </g>
        </svg>
      );
    case 'marker':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" style={style}>
          <g transform="rotate(35 32 32)">
            <rect x="21" y="2" width="22" height="22" rx="5" fill={fill} {...S} />
            <rect x="21" y="24" width="22" height="20" fill="#fff" {...S} />
            <path d="M26 31h12" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M24 44h16l-3 8H27Z" fill="#cfd3dc" {...S} />
            <path d="M27 52h10l-2 7h-6Z" fill={fill} {...S} />
          </g>
        </svg>
      );
    case 'bucket':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true" style={style}>
          <path d="M14 24q18-24 36 0" fill="none" {...S} />
          <path d="M11 25h42l-5 30q-16 5-32 0Z" fill="#cfd3dc" {...S} />
          <ellipse cx="32" cy="25" rx="21" ry="6" fill={fill} {...S} />
          <path d="M14 33q7 4 14 0M36 33q7 4 14 0" fill="none" stroke="rgba(47,48,64,.3)" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M53 25q5 6 5 11a4.5 4.5 0 0 1-9 0q0-5 4-11Z" fill={fill} {...S} />
        </svg>
      );
    case 'eraser':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <g transform="rotate(-35 32 32)">
            <rect x="9" y="19" width="46" height="26" rx="6" fill="#f57eb9" {...S} />
            <path d="M33 19v26" stroke={INK} strokeWidth="3" />
            <path d="M33 19h16a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H33Z" fill="#79c9f5" {...S} />
          </g>
        </svg>
      );
  }
}

export function PaletteIcon({ id }: { id: MaterialId }): ReactElement {
  if (id === 'sparkling') {
    return (
      <svg viewBox="0 0 32 28" aria-hidden="true">
        <path d="M13 3l2.6 7.2L23 13l-7.4 2.8L13 23l-2.6-7.2L3 13l7.4-2.8Z" fill="#ffd650" {...S} strokeWidth="2.2" />
        <path d="M25 3v6M22 6h6M26 17v5M23.5 19.5h5" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'neon') {
    return (
      <svg viewBox="0 0 32 28" aria-hidden="true">
        <path d="M18 2 6 16h8l-3 10 14-15h-8Z" fill="#00ffe5" {...S} strokeWidth="2.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 28" aria-hidden="true">
      <circle cx="9" cy="10" r="6" fill="#e53935" {...S} strokeWidth="2.2" />
      <circle cx="21" cy="10" r="6" fill="#ffc52c" {...S} strokeWidth="2.2" />
      <circle cx="15" cy="19" r="6" fill="#3289e8" {...S} strokeWidth="2.2" />
    </svg>
  );
}

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const BackIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M19 12H5m6-6-6 6 6 6" {...line} />
  </svg>
);
export const UndoIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 14 4 9l5-5" {...line} />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" {...line} />
  </svg>
);
export const RedoIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m15 14 5-5-5-5" {...line} />
    <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" {...line} />
  </svg>
);
export const SaveIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3v12m-5-5 5 5 5-5M5 20h14" {...line} />
  </svg>
);
export const CheckIcon = ({ color = '#fff' }: { color?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7" fill="none" stroke={color} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const CrossIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 6 12 12M18 6 6 18" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
  </svg>
);
export const ChevronDown = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" {...line} strokeWidth="3" />
  </svg>
);
export const ArrowRight = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
