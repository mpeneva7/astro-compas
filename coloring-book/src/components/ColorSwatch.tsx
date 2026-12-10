import { contrastOn } from '../utils/color';
import { CheckIcon } from './icons';
import type { PaletteColor } from '../types';

interface Props {
  color: PaletteColor;
  selected: boolean;
  onSelect: (hex: string) => void;
}

/** Large round swatch. Selected state = thick ring + enlarged + check mark (not colour alone). */
export function ColorSwatch({ color, selected, onSelect }: Props) {
  return (
    <button
      type="button"
      className="swatch"
      aria-label={color.name}
      aria-pressed={selected}
      title={color.name}
      style={{ background: color.hex }}
      onClick={() => onSelect(color.hex)}
    >
      <CheckIcon color={contrastOn(color.hex)} />
    </button>
  );
}
