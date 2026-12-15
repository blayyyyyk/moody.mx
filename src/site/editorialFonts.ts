// Verified free web-loadable fonts curated from https://www.awwwards.com/best-free-fonts.html
// Loaded lazily on demand when selected from the hidden (H) controls panel so initial page load stays zero-cost.

export interface EditorialFont {
  label: string;
  family: string;
  cssUrl?: string;
  woffUrl?: string;
}

export const DEFAULT_EDITORIAL_FONT = 'Instrument Serif (Default)';

export const EDITORIAL_FONTS: EditorialFont[] = [
  { label: DEFAULT_EDITORIAL_FONT, family: 'Instrument Serif' },
  { label: 'OffBit Dot', family: 'OffBit Dot', woffUrl: 'https://fonts.cdnfonts.com/s/109666/OffBit-Dot.woff' },
  { label: 'OffBit 101', family: 'OffBit 101', woffUrl: 'https://fonts.cdnfonts.com/s/109666/OffBit-101.woff' },
  { label: 'OffBit Regular', family: 'OffBit Regular', woffUrl: 'https://fonts.cdnfonts.com/s/109666/OffBit-Regular.woff' },
  { label: 'Geist (Vercel)', family: 'Geist', cssUrl: 'https://fonts.googleapis.com/css2?family=Geist:wght@400;600&display=swap' },
  { label: 'Archivo Narrow', family: 'Archivo Narrow', cssUrl: 'https://fonts.googleapis.com/css2?family=Archivo+Narrow:ital,wght@0,400;1,400&display=swap' },
  { label: 'Ranade (Fontshare)', family: 'Ranade', cssUrl: 'https://api.fontshare.com/v2/css?f[]=ranade@400,401,500&display=swap' },
  { label: 'Chillax (Fontshare)', family: 'Chillax', cssUrl: 'https://api.fontshare.com/v2/css?f[]=chillax@400,500,600&display=swap' },
  { label: 'Clash Display (Fontshare)', family: 'Clash Display', cssUrl: 'https://api.fontshare.com/v2/css?f[]=clash-display@400,500,600&display=swap' },
  { label: 'Cabinet Grotesk (Fontshare)', family: 'Cabinet Grotesk', cssUrl: 'https://api.fontshare.com/v2/css?f[]=cabinet-grotesk@400,500,700&display=swap' },
  { label: 'Satoshi (Fontshare)', family: 'Satoshi', cssUrl: 'https://api.fontshare.com/v2/css?f[]=satoshi@400,401,500&display=swap' },
  { label: 'Archia', family: 'Archia', cssUrl: 'https://fonts.cdnfonts.com/css/archia' },
  { label: 'Bigilla', family: 'Bigilla', cssUrl: 'https://fonts.cdnfonts.com/css/bigilla' },
  { label: 'Branch', family: 'Branch', cssUrl: 'https://fonts.cdnfonts.com/css/branch' },
  { label: 'Calfine', family: 'Calfine', cssUrl: 'https://fonts.cdnfonts.com/css/calfine' },
  { label: 'Coffekan', family: 'coffekan', cssUrl: 'https://fonts.cdnfonts.com/css/coffekan' },
  { label: 'Creme Espana', family: 'Creme Espana', cssUrl: 'https://fonts.cdnfonts.com/css/creme-espana' },
  { label: 'Dirtyline 36Daysoftype', family: 'Dirtyline 36Daysoftype 2022', cssUrl: 'https://fonts.cdnfonts.com/css/dirtyline-36daysoftype-2022' },
  { label: 'Elanor', family: 'Elanor', cssUrl: 'https://fonts.cdnfonts.com/css/elanor' },
  { label: 'Eskool', family: 'Eskool', cssUrl: 'https://fonts.cdnfonts.com/css/eskool' },
  { label: 'Fogtwo No5', family: 'FogtwoNo5', cssUrl: 'https://fonts.cdnfonts.com/css/fogtwono5' },
  { label: 'Harmony', family: 'Harmony', cssUrl: 'https://fonts.cdnfonts.com/css/harmony' },
  { label: 'HK Grotesk', family: 'HK Grotesk', cssUrl: 'https://fonts.cdnfonts.com/css/hk-groteks' },
  { label: 'Humane', family: 'Humane', cssUrl: 'https://fonts.cdnfonts.com/css/humane' },
  { label: 'Junicode', family: 'Junicode', cssUrl: 'https://fonts.cdnfonts.com/css/junicode' },
  { label: 'Kalmansk', family: 'Kalmansk', cssUrl: 'https://fonts.cdnfonts.com/css/kalmansk' },
  { label: 'Karen', family: 'karen', cssUrl: 'https://fonts.cdnfonts.com/css/karen' },
  { label: 'Kenoky', family: 'KENOKY', cssUrl: 'https://fonts.cdnfonts.com/css/kenoky' },
  { label: 'Maghfirea', family: 'Maghfirea', cssUrl: 'https://fonts.cdnfonts.com/css/maghfirea' },
  { label: 'Magilio', family: 'Magilio', cssUrl: 'https://fonts.cdnfonts.com/css/magilio' },
  { label: 'Mamen Chisa', family: 'Mamenchisa', cssUrl: 'https://fonts.cdnfonts.com/css/mamenchisa' },
  { label: 'Manuscribe', family: 'Manuscribe Free', cssUrl: 'https://fonts.cdnfonts.com/css/manuscribe-free' },
  { label: 'Mersad', family: 'Mersad', cssUrl: 'https://fonts.cdnfonts.com/css/mersad' },
  { label: 'Migha', family: 'Migha', cssUrl: 'https://fonts.cdnfonts.com/css/migha' },
  { label: 'Milky Walky', family: 'Milky Walky', cssUrl: 'https://fonts.cdnfonts.com/css/milky-walky' },
  { label: 'Nafta', family: 'Nafta', cssUrl: 'https://fonts.cdnfonts.com/css/nafta' },
  { label: 'Neue Metana', family: 'Neue Metana', cssUrl: 'https://fonts.cdnfonts.com/css/neue-metana' },
  { label: 'Neutral Face', family: 'Neutral Face', cssUrl: 'https://fonts.cdnfonts.com/css/neutral-face' },
  { label: 'Projekt Blackbird', family: 'Blackbird', cssUrl: 'https://fonts.cdnfonts.com/css/blackbird' },
  { label: 'Remboy', family: 'Remboy', cssUrl: 'https://fonts.cdnfonts.com/css/remboy' },
  { label: 'Rockstar Display', family: 'Rockstar', cssUrl: 'https://fonts.cdnfonts.com/css/rockstar' },
  { label: 'São Torpes', family: 'Sao Torpes', cssUrl: 'https://fonts.cdnfonts.com/css/sao-torpes' },
  { label: 'Shrimp', family: 'Shrimp ;)', cssUrl: 'https://fonts.cdnfonts.com/css/shrimp' },
  { label: 'Subjectivity', family: 'Subjectivity', cssUrl: 'https://fonts.cdnfonts.com/css/subjectivity' },
  { label: 'Thunder', family: 'thunder', cssUrl: 'https://fonts.cdnfonts.com/css/thunder' },
  { label: 'Vegawanty', family: 'Vegawanty', cssUrl: 'https://fonts.cdnfonts.com/css/vegawanty' },
];

const loaded = new Set<string>();

export function applyEditorialFont(label: string): void {
  const entry = EDITORIAL_FONTS.find((f) => f.label === label) ?? EDITORIAL_FONTS[0];
  if (entry.label === DEFAULT_EDITORIAL_FONT) {
    document.documentElement.style.removeProperty('--serif');
    return;
  }
  if (!loaded.has(entry.label)) {
    loaded.add(entry.label);
    if (entry.cssUrl) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = entry.cssUrl;
      document.head.append(link);
    } else if (entry.woffUrl) {
      const style = document.createElement('style');
      style.textContent = `@font-face { font-family: '${entry.family}'; font-style: normal; font-weight: 400; font-display: swap; src: url('${entry.woffUrl}') format('woff'); }`;
      document.head.append(style);
    }
  }
  document.documentElement.style.setProperty('--serif', `'${entry.family}', 'Instrument Serif', serif`);
}
