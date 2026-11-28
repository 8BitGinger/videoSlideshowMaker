import type { CSSProperties } from 'react';
import { alpha, resolveColor, resolveFont, type Theme } from '@shared/themes';
import type { TextStyle } from '@shared/types';

/** CSS for a text style, shared by the stage and the inline text editor. */
export function textCss(style: TextStyle, theme: Theme, isTitle = false): CSSProperties {
  const heading = style.font === 'heading';
  const color = resolveColor(style.color, theme);
  const effect = style.effect === 'theme' ? (isTitle ? theme.titleEffect : 'none') : style.effect;
  const css: CSSProperties = {
    fontFamily: resolveFont(style.font, theme),
    fontSize: style.size,
    fontWeight: style.weight || (heading ? theme.headingWeight : 400),
    color,
    textAlign: style.align,
    lineHeight: style.lineHeight,
    letterSpacing: `${style.letterSpacing + (heading ? theme.headingTracking : 0)}em`,
    fontStyle: style.italic ? 'italic' : 'normal',
    textTransform: style.uppercase || (heading && theme.headingUpper) ? 'uppercase' : 'none',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
  };
  switch (effect) {
    case 'gradient':
      css.backgroundImage = `linear-gradient(100deg, ${color} 0%, ${theme.colors.accent2} 55%, ${theme.colors.accent} 100%)`;
      css.WebkitBackgroundClip = 'text';
      css.backgroundClip = 'text';
      css.color = 'transparent';
      break;
    case 'glow':
      css.textShadow = `0 0 18px ${alpha(theme.colors.accent, 0.75)}, 0 0 48px ${alpha(theme.colors.accent, 0.45)}`;
      break;
    case 'shadow':
      css.textShadow = '0 4px 28px rgba(0,0,0,0.55), 0 2px 6px rgba(0,0,0,0.35)';
      break;
    case 'outline':
      css.WebkitTextStroke = `${Math.max(1.5, style.size / 40)}px ${color}`;
      css.color = 'transparent';
      break;
  }
  return css;
}

export const vAlignFlex = (v: TextStyle['vAlign']) => (v === 'top' ? 'flex-start' : v === 'bottom' ? 'flex-end' : 'center');
