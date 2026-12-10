import type { MaterialId, Palette } from '../types';

/**
 * Central palette definitions. Exactly 24 colors each.
 * Palette selection determines the colour family AND the material effect
 * (see drawing/brushes/materials.ts) – it is independent of the instrument.
 */
export const REGULAR: Palette = {
  id: 'regular',
  name: 'Класическа',
  colors: [
    { hex: '#E53935', name: 'Черешово червено' },
    { hex: '#FF7066', name: 'Корал' },
    { hex: '#FFBE98', name: 'Праскова' },
    { hex: '#FF912B', name: 'Оранжево' },
    { hex: '#FFC52C', name: 'Златистожълто' },
    { hex: '#FFEB55', name: 'Лимоненожълто' },
    { hex: '#B5DE45', name: 'Лайм' },
    { hex: '#65B84D', name: 'Тревистозелено' },
    { hex: '#27854A', name: 'Горскозелено' },
    { hex: '#83DEC0', name: 'Мента' },
    { hex: '#24C5C9', name: 'Тюркоаз' },
    { hex: '#79C9F5', name: 'Небесносиньо' },
    { hex: '#3289E8', name: 'Океанскосиньо' },
    { hex: '#3855C7', name: 'Кралскосиньо' },
    { hex: '#B6A0ED', name: 'Лавандула' },
    { hex: '#8950CC', name: 'Лилаво' },
    { hex: '#D644A5', name: 'Маджента' },
    { hex: '#F57EB9', name: 'Розова дъвка' },
    { hex: '#FFD0E4', name: 'Бебешкорозово' },
    { hex: '#EAC89C', name: 'Пясък' },
    { hex: '#BD8757', name: 'Карамел' },
    { hex: '#79503B', name: 'Шоколад' },
    { hex: '#242424', name: 'Черно' },
    { hex: '#FFFFFF', name: 'Бяло' },
  ],
};

export const SPARKLING: Palette = {
  id: 'sparkling',
  name: 'Блещукаща',
  colors: [
    { hex: '#D92E59', name: 'Рубин' },
    { hex: '#F29CB5', name: 'Перленорозово' },
    { hex: '#FFC6AD', name: 'Седефена праскова' },
    { hex: '#F4A447', name: 'Кехлибар' },
    { hex: '#EBC04E', name: 'Блестящо злато' },
    { hex: '#F5E3A5', name: 'Шампанско' },
    { hex: '#B4D65B', name: 'Перидот' },
    { hex: '#65C68C', name: 'Нефрит' },
    { hex: '#159B75', name: 'Изумруд' },
    { hex: '#A0EBD5', name: 'Аквамарин' },
    { hex: '#55DAD9', name: 'Лагуна' },
    { hex: '#B2E6FA', name: 'Ледено синьо' },
    { hex: '#438CE2', name: 'Сапфир' },
    { hex: '#6462D4', name: 'Индиго' },
    { hex: '#D0C2F6', name: 'Люляково сияние' },
    { hex: '#A16BE0', name: 'Аметист' },
    { hex: '#D86ACD', name: 'Орхидея' },
    { hex: '#F18ACD', name: 'Блестящо розово' },
    { hex: '#FAD2EE', name: 'Розов седеф' },
    { hex: '#DDA49B', name: 'Розово злато' },
    { hex: '#C58260', name: 'Мед' },
    { hex: '#A17B50', name: 'Бронз' },
    { hex: '#414352', name: 'Графит' },
    { hex: '#E0E5EF', name: 'Сребро' },
  ],
};

export const NEON: Palette = {
  id: 'neon',
  name: 'Неонова',
  colors: [
    { hex: '#FF1744', name: 'Лазерно червено' },
    { hex: '#FF496C', name: 'Горещ корал' },
    { hex: '#FF9566', name: 'Неонова праскова' },
    { hex: '#FF6D00', name: 'Електрическо оранжево' },
    { hex: '#FFB800', name: 'Неонов кехлибар' },
    { hex: '#F5FF00', name: 'Лазерно жълто' },
    { hex: '#CCFF00', name: 'Киселинен лайм' },
    { hex: '#76FF03', name: 'Електрическо зелено' },
    { hex: '#00F548', name: 'Лазерно зелено' },
    { hex: '#00FFAA', name: 'Неонова мента' },
    { hex: '#00FFE5', name: 'Електрически аква' },
    { hex: '#00E5FF', name: 'Лазерен циан' },
    { hex: '#00A3FF', name: 'Електрическо синьо' },
    { hex: '#4054FF', name: 'Ултрамарин' },
    { hex: '#B388FF', name: 'Неонова лавандула' },
    { hex: '#9D00FF', name: 'Електрическо виолетово' },
    { hex: '#D500F9', name: 'Лазерно лилаво' },
    { hex: '#FF00A8', name: 'Яркорозово' },
    { hex: '#FF69D4', name: 'Неонова роза' },
    { hex: '#FFF8A6', name: 'Неонов крем' },
    { hex: '#FFD000', name: 'Лазерно златно' },
    { hex: '#FF5733', name: 'Електрическа мед' },
    { hex: '#17152B', name: 'Полунощ' },
    { hex: '#F0FFFF', name: 'Ледено бяло' },
  ],
};

export const PALETTES: readonly Palette[] = [REGULAR, SPARKLING, NEON];

export const PALETTE_BY_ID: Record<MaterialId, Palette> = {
  regular: REGULAR,
  sparkling: SPARKLING,
  neon: NEON,
};

export const COLORS_PER_PALETTE = 24;
