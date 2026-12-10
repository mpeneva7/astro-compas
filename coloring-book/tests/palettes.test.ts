import { describe, expect, it } from 'vitest';
import { PALETTES, PALETTE_BY_ID } from '../src/config/palettes';

const SPEC = {
  regular: ['#E53935','#FF7066','#FFBE98','#FF912B','#FFC52C','#FFEB55','#B5DE45','#65B84D','#27854A','#83DEC0','#24C5C9','#79C9F5','#3289E8','#3855C7','#B6A0ED','#8950CC','#D644A5','#F57EB9','#FFD0E4','#EAC89C','#BD8757','#79503B','#242424','#FFFFFF'],
  sparkling: ['#D92E59','#F29CB5','#FFC6AD','#F4A447','#EBC04E','#F5E3A5','#B4D65B','#65C68C','#159B75','#A0EBD5','#55DAD9','#B2E6FA','#438CE2','#6462D4','#D0C2F6','#A16BE0','#D86ACD','#F18ACD','#FAD2EE','#DDA49B','#C58260','#A17B50','#414352','#E0E5EF'],
  neon: ['#FF1744','#FF496C','#FF9566','#FF6D00','#FFB800','#F5FF00','#CCFF00','#76FF03','#00F548','#00FFAA','#00FFE5','#00E5FF','#00A3FF','#4054FF','#B388FF','#9D00FF','#D500F9','#FF00A8','#FF69D4','#FFF8A6','#FFD000','#FF5733','#17152B','#F0FFFF'],
} as const;

describe('palettes', () => {
  it('has the three palettes', () => expect(PALETTES.map((p) => p.id)).toEqual(['regular', 'sparkling', 'neon']));
  for (const id of ['regular', 'sparkling', 'neon'] as const) {
    describe(id, () => {
      const p = PALETTE_BY_ID[id];
      it('has exactly 24 colors matching the specification', () => {
        expect(p.colors).toHaveLength(24);
        expect(p.colors.map((c) => c.hex)).toEqual([...SPEC[id]]);
      });
      it('has valid unique hex values and unique accessible names', () => {
        for (const c of p.colors) expect(c.hex).toMatch(/^#[0-9A-F]{6}$/);
        expect(new Set(p.colors.map((c) => c.hex)).size).toBe(24);
        expect(new Set(p.colors.map((c) => c.name)).size).toBe(24);
        for (const c of p.colors) expect(c.name.length).toBeGreaterThan(1);
      });
    });
  }
  it('white is an ordinary color (last of regular), not an eraser', () => {
    expect(PALETTE_BY_ID.regular.colors[23].hex).toBe('#FFFFFF');
  });
});
