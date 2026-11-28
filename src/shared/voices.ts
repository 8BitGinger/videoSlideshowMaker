// Piper voices offered in the app (a curated subset of rhasspy/piper-voices).
// Voice licenses differ: "free" voices come from public-domain or CC0
// recordings; the others are for personal / non-commercial use only.
export interface VoiceInfo {
  key: string;
  label: string;
  accent: string;
  sizeMb: number;
  free: boolean;
  license: string;
}

export const DEFAULT_VOICE = 'en_US-kristin-medium';

export const VOICES: VoiceInfo[] = [
  { key: 'en_US-kristin-medium', label: 'Kristin — calm, clear (female)', accent: 'American', sizeMb: 64, free: true, license: 'Public domain' },
  { key: 'en_US-john-medium', label: 'John — warm, deep (male)', accent: 'American', sizeMb: 64, free: true, license: 'Public domain' },
  { key: 'en_US-norman-medium', label: 'Norman — steady (male)', accent: 'American', sizeMb: 64, free: true, license: 'Public domain' },
  { key: 'en_US-joe-medium', label: 'Joe — friendly (male)', accent: 'American', sizeMb: 63, free: true, license: 'CC0' },
  { key: 'en_US-lessac-medium', label: 'Lessac — bright (female)', accent: 'American', sizeMb: 63, free: false, license: 'Research / non-commercial' },
  { key: 'en_US-amy-medium', label: 'Amy — upbeat (female)', accent: 'American', sizeMb: 63, free: false, license: 'See voice dataset' },
  { key: 'en_US-ryan-medium', label: 'Ryan — confident (male)', accent: 'American', sizeMb: 63, free: false, license: 'CC BY-NC-SA 4.0' },
  { key: 'en_GB-jenny_dioco-medium', label: 'Jenny (female)', accent: 'British', sizeMb: 63, free: false, license: 'See voice dataset' },
  { key: 'en_GB-alan-medium', label: 'Alan (male)', accent: 'British', sizeMb: 63, free: false, license: 'See voice dataset' },
];

export const PIPER_ENGINE_URL = 'https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_windows_amd64.zip';

export function voiceUrls(key: string): { model: string; config: string } {
  // e.g. en_US-kristin-medium -> en/en_US/kristin/medium/en_US-kristin-medium.onnx
  const [locale, name, quality] = key.split('-');
  const base = `https://huggingface.co/rhasspy/piper-voices/resolve/main/${locale.split('_')[0]}/${locale}/${name}/${quality}/${key}.onnx`;
  return { model: base, config: `${base}.json` };
}
