// Turn a typed or pasted outline into slides. It is forgiving on purpose:
//   # Headings or plain lines become slide titles
//   - bullets / * bullets / 1. numbers / indented lines become bullet points
//   > a line in quotes becomes a quote slide (— Name for who said it)
//   "87% of people…" as a title becomes a big-number slide
//   Say: … or Notes: … becomes the slide's narration script
// The first slide is a title slide; "Thank you" / "Questions" ends on a closing slide.
import { createSlide } from './layouts';
import type { Aspect, ListElement, Slide, TextElement } from './types';

export interface OutlineSlide {
  title: string;
  bullets: { text: string; level: number }[];
  paragraphs: string[];
  quote?: { text: string; by: string };
  notes: string[];
}

const BULLET = /^(\s*)([-*•+]|\d+[.)])\s+(.*)$/;
const HEADING = /^#{1,6}\s+(.*)$/;
const NOTE = /^\s*(say|notes?|narration|script)\s*:\s*(.*)$/i;
const QUOTE = /^\s*>\s?(.*)$/;
const ATTRIBUTION = /^\s*(—|--|–)\s*\S/;
const STAT = /^\s*([$€£]?\d[\d,.]*\s*(%|x|×|k|m|bn|\+)?)\s+(.{3,})$/i;
const CLOSING = /^(thank|thanks|questions|q\s*&\s*a|the end|contact|get in touch|let'?s talk)/i;

const indentOf = (raw: string) => raw.replace(/\t/g, '  ').match(/^\s*/)![0].length;

export function parseOutline(text: string): OutlineSlide[] {
  const lines = text.replace(/\r/g, '').split('\n');
  const hasHeadings = lines.some((l) => HEADING.test(l.trim()));
  const hasStructure = hasHeadings || lines.some((l) => BULLET.test(l) || /^\s+\S/.test(l));
  const slides: OutlineSlide[] = [];
  let cur = null as OutlineSlide | null;
  const start = (title: string): OutlineSlide => {
    const s: OutlineSlide = { title: title.trim(), bullets: [], paragraphs: [], notes: [] };
    slides.push(s);
    cur = s;
    return s;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const trimmed = line.trim();
    if (!trimmed) {
      // Without any structure, blank lines separate slides.
      if (!hasStructure) cur = null;
      continue;
    }
    const heading = HEADING.exec(trimmed);
    if (heading) {
      start(heading[1]);
      continue;
    }
    const note = NOTE.exec(trimmed);
    if (note) {
      (cur ?? start('')).notes.push(note[2]);
      continue;
    }
    const quote = QUOTE.exec(line);
    if (quote) {
      // A quote after other content starts its own slide.
      const target: OutlineSlide = cur && (cur.quote || (!cur.bullets.length && !cur.paragraphs.length && !cur.title)) ? cur : start('');
      target.quote = { text: (target.quote ? `${target.quote.text} ` : '') + quote[1].trim(), by: target.quote?.by ?? '' };
      continue;
    }
    const c: OutlineSlide | null = cur;
    if (c && c.quote && ATTRIBUTION.test(trimmed) && !c.bullets.length) {
      c.quote.by = trimmed.replace(/^\s*(—|--|–)\s*/, '');
      continue;
    }
    const bullet = BULLET.exec(line);
    const indented = indentOf(line) > 0;
    // Without headings, a new slide starts at an unindented, non-bullet line.
    if (!c || (!hasHeadings && !bullet && !indented && hasStructure) || c.quote) {
      start(trimmed);
      continue;
    }
    if (bullet) c.bullets.push({ text: bullet[3].trim(), level: Math.min(3, Math.floor(bullet[1].replace(/\t/g, '  ').length / 2)) });
    else if (indented && !hasHeadings) c.bullets.push({ text: trimmed, level: Math.min(3, Math.max(0, Math.floor(indentOf(line) / 2) - 1)) });
    else c.paragraphs.push(trimmed);
  }
  return slides.filter((s) => s.title || s.bullets.length || s.paragraphs.length || s.quote);
}

/** Which layout suits this outline slide. */
export function outlineLayout(s: OutlineSlide, index: number, count: number): string {
  if (s.quote) return 'quote';
  if (index === 0 && !s.bullets.length) return 'title';
  if (index === count - 1 && CLOSING.test(s.title) && s.bullets.length < 2) return 'closing';
  if (!s.bullets.length && STAT.test(s.title)) return 'stat';
  if (s.bullets.length) return 'bullets';
  if (s.paragraphs.length) return 'textBlock';
  return 'section';
}

export const LAYOUT_NAMES: Record<string, string> = {
  title: 'Title',
  closing: 'Closing',
  quote: 'Quote',
  stat: 'Big number',
  bullets: 'Bullets',
  textBlock: 'Title + text',
  section: 'Section',
};

function setText(slide: Slide, slot: string, text: string) {
  const el = slide.elements.find((e) => e.slot === slot) as TextElement | undefined;
  if (el && el.type === 'text') el.text = text;
}

function removeSlot(slide: Slide, slot: string) {
  slide.elements = slide.elements.filter((e) => e.slot !== slot);
}

export function outlineToSlides(text: string, aspect: Aspect): Slide[] {
  const parsed = parseOutline(text);
  let section = 0;
  return parsed.map((o, i) => {
    const layout = outlineLayout(o, i, parsed.length);
    const slide = createSlide(layout, aspect);
    const body = o.paragraphs.join('\n');
    switch (layout) {
      case 'title':
        setText(slide, 'title', o.title || 'Untitled');
        if (body) setText(slide, 'subtitle', body);
        else removeSlot(slide, 'subtitle');
        removeSlot(slide, 'kicker');
        break;
      case 'closing':
        setText(slide, 'title', o.title);
        if (o.paragraphs[0]) setText(slide, 'subtitle', o.paragraphs[0]);
        else removeSlot(slide, 'subtitle');
        if (o.paragraphs[1]) setText(slide, 'caption', o.paragraphs[1]);
        else removeSlot(slide, 'caption');
        break;
      case 'quote':
        setText(slide, 'quote', o.quote!.text);
        if (o.quote!.by) setText(slide, 'author', `— ${o.quote!.by}`);
        else removeSlot(slide, 'author');
        break;
      case 'stat': {
        const m = STAT.exec(o.title)!;
        setText(slide, 'stat', m[1].trim());
        setText(slide, 'label', m[3].trim());
        if (body) setText(slide, 'caption', body);
        else removeSlot(slide, 'caption');
        break;
      }
      case 'bullets': {
        setText(slide, 'title', o.title);
        const list = slide.elements.find((e) => e.type === 'list') as ListElement;
        list.items = o.bullets;
        // Long lists get smaller text so they fit.
        if (o.bullets.length > 5) list.style.size = Math.round(list.style.size * Math.max(0.6, 5 / o.bullets.length));
        slide.duration = Math.max(4500, 2500 + o.bullets.length * 1100);
        break;
      }
      case 'textBlock':
        setText(slide, 'title', o.title);
        setText(slide, 'body', body);
        slide.duration = Math.max(5000, 2500 + body.split(/\s+/).length * 220);
        break;
      default:
        section += 1;
        setText(slide, 'number', String(section).padStart(2, '0'));
        setText(slide, 'title', o.title);
        removeSlot(slide, 'subtitle');
    }
    slide.notes = o.notes.join('\n');
    return slide;
  });
}

export const OUTLINE_EXAMPLE = `# Our summer trip
Three weeks, two countries, one tiny car
Say: Welcome! Here is the story of our summer road trip.

# Where we went
- Lisbon, Portugal
- The Algarve coast
- Seville, Spain
Say: We started in Lisbon and drove south along the coast.

# 1,200 miles driven
Mostly with the windows down

> Not all those who wander are lost.
— J.R.R. Tolkien

# What we learned
Pack less than you think. Leave room for the unexpected, and always say yes to the local bakery.

# Thank you
Questions? Ask us anything.`;
