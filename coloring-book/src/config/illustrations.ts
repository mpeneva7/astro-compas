import type { CategoryDef, IllustrationDef } from '../types';

/**
 * Illustration registry.
 *
 * Adding an illustration = drop the square outline (PNG or SVG) into
 * public/illustrations/<category>/, run `npm run make:assets` (thumbnail) and
 * add ONE entry below. Nothing in the drawing engine needs to change: regions
 * are detected from the outline raster automatically.
 */
export const CATEGORIES: readonly CategoryDef[] = [
  { id: 'mermaids', tone: '#b9c7f7', name: 'Морски приказки', accent: '#79C9F5' },
  { id: 'dinosaurs', tone: '#a8dc8e', name: 'Дино свят', accent: '#B5DE45' },
  { id: 'princesses', tone: '#caa9ef', name: 'Вълшебни принцеси', accent: '#F57EB9' },
  { id: 'animals', tone: '#ffda55', name: 'Животни', accent: '#FFC52C' },
  { id: 'unicorns', tone: '#ffc4d8', name: 'Еднорози', accent: '#B6A0ED' },
];

const BASE = 'illustrations';

function entry(
  category: string,
  file: string,
  name: string,
  accent: string,
  ext: 'png' | 'svg',
): IllustrationDef {
  return {
    id: file,
    category,
    name,
    outline: `${BASE}/${category}/${file}.${ext}`,
    thumbnail: `${BASE}/${category}/${file}.thumb.webp`,
    accent,
  };
}

export const ILLUSTRATIONS: readonly IllustrationDef[] = [
  entry('mermaids', 'merboy-trident', 'Морски принц', '#79C9F5', 'svg'),
  entry('mermaids', 'mermaid-long-hair', 'Русалка с дълга коса', '#83DEC0', 'svg'),
  entry('mermaids', 'mermaid-short-hair', 'Русалка с къса коса', '#B6A0ED', 'svg'),
  entry('dinosaurs', 'dinosaur-grass-2', 'Динозавърче в тревата', '#B5DE45', 'png'),
  entry('dinosaurs', 'dinosaur-grass-1', 'Щастливо динозавърче', '#FFC52C', 'png'),
  entry('dinosaurs', 'dinosaur-happy-3', 'Весело динозавърче', '#FFBE98', 'png'),
  entry('dinosaurs', 'dino-triceratops-4', 'Трицератопс при скалите', '#FFC52C', 'png'),
  entry('dinosaurs', 'dino-triceratops-5', 'Трицератопс с листа', '#83DEC0', 'png'),
  entry('animals', 'animal-lion', 'Лъвче', '#FFC52C', 'png'),
  entry('animals', 'animal-monkey', 'Маймунка', '#FF912B', 'png'),
  entry('animals', 'animal-elephant', 'Слонче', '#79C9F5', 'png'),
  entry('princesses', 'princess-magic-dress-2', 'Принцеса с вълшебна рокля', '#B6A0ED', 'png'),
  entry('princesses', 'princess-braid-1', 'Принцеса с цветна плитка', '#F57EB9', 'png'),
  entry('princesses', 'princess-butterfly-3', 'Принцеса с пеперуда', '#FFD0E4', 'png'),
];

export function illustrationsOf(categoryId: string): IllustrationDef[] {
  return ILLUSTRATIONS.filter((i) => i.category === categoryId);
}

export function findIllustration(id: string): IllustrationDef | undefined {
  return ILLUSTRATIONS.find((i) => i.id === id);
}
