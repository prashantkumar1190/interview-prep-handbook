// Build-time helper: returns a copy of a Prism theme whose token colors all meet WCAG AA (4.5:1)
// against the theme background. Failing colors are mixed toward black (light bg) or white (dark bg).

function toRgb(c) {
  let m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    const h = m[1].length === 3 ? [...m[1]].map((x) => x + x).join('') : m[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  m = c.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
  if (m) return [+m[1], +m[2], +m[3]];
  throw new Error(`Unsupported color: ${c}`);
}

const toHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => v / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(toRgb(a)), luminance(toRgb(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function fix(color, bg, min) {
  if (!color || contrast(color, bg) >= min) return color;
  const target = luminance(toRgb(bg)) > 0.5 ? [0, 0, 0] : [255, 255, 255];
  const src = toRgb(color);
  for (let t = 0.02; t <= 1; t += 0.02) {
    const mixed = toHex(src.map((v, i) => v + (target[i] - v) * t));
    if (contrast(mixed, bg) >= min) return mixed;
  }
  return toHex(target);
}

export function accessibleTheme(theme, min = 4.5) {
  const bg = theme.plain.backgroundColor;
  return {
    ...theme,
    plain: { ...theme.plain, color: fix(theme.plain.color, bg, min) },
    styles: theme.styles.map((s) => ({ ...s, style: { ...s.style, color: fix(s.style.color, bg, min) } })),
  };
}
