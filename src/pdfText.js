/**
 * Text the PDF's standard fonts cannot draw.
 *
 * jsPDF's built-in Helvetica encodes WinAnsi (Latin-1 plus a few typographic
 * marks) and nothing else, so a Japanese title, part name, note or instruction
 * would print as garbage. Rather than bundle a multi-megabyte CJK font, such a
 * string is drawn by the browser — which has the glyphs — onto a canvas at print
 * resolution and placed as an image. Every built-in symbol, taiko and jiuchi name
 * is Latin, so only text the user typed ever takes this path.
 */

// WinAnsi (cp1252) characters outside Latin-1 that the standard fonts encode.
const WIN_ANSI_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');

const PX_PER_MM = 24; // ≈ 610 dpi: crisp in print, small as PNGs of short strings
const PT_TO_MM = 25.4 / 72;
const FAMILY = 'Helvetica, Arial, sans-serif'; // the browser falls back for CJK

/**
 * Whether a string has a character the PDF's standard fonts cannot draw.
 * @param {string|null|undefined} text
 * @returns {boolean}
 */
export function needsRaster(text) {
  for (const ch of text ?? '') {
    if (ch.codePointAt(0) > 0xff && !WIN_ANSI_EXTRA.has(ch)) return true;
  }
  return false;
}

/**
 * Wraps text to a width: at spaces where it can, and between characters inside
 * a run too wide for one line — which is also how Japanese, written without
 * spaces, wraps. Explicit newlines start a new line.
 * @param {string} text
 * @param {number} maxW
 * @param {(s: string) => number} measure - Width of a string, same units as maxW.
 * @returns {string[]}
 */
export function wrapLines(text, maxW, measure) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/(?<=\s)/)) {
      if (measure((line + word).trimEnd()) <= maxW) {
        line += word;
        continue;
      }
      if (line.trim()) lines.push(line.trimEnd());
      line = '';
      for (const ch of word) {
        if (line && measure((line + ch).trimEnd()) > maxW) {
          lines.push(line.trimEnd());
          line = '';
        }
        line += ch;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

/** Whether this environment can rasterise text (not under Node in tests). */
export function canRaster() {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

/**
 * @typedef {{ fontPt: number, style: string }} RasterFont
 * `style` is jsPDF's: 'normal' | 'bold' | 'italic' | 'bolditalic'.
 */

function canvasFont({ fontPt, style }) {
  const slant = /italic/.test(style) ? 'italic ' : '';
  const weight = /bold/.test(style) ? 'bold ' : '';
  return `${slant}${weight}${fontPt * PT_TO_MM * PX_PER_MM}px ${FAMILY}`;
}

let measureCtx = null;
function context(font) {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  measureCtx.font = canvasFont(font);
  return measureCtx;
}

/**
 * Rendered width of a string in millimetres.
 * @param {string} text
 * @param {RasterFont} font
 * @returns {number}
 */
export function measureRaster(text, font) {
  return context(font).measureText(text).width / PX_PER_MM;
}

const cache = new Map();

/**
 * Renders a string to a transparent PNG at print resolution. Memoised, so a part
 * name repeated on every row is rendered once.
 * @param {string} text
 * @param {RasterFont} font
 * @param {string} color - CSS colour, e.g. jsPDF's `getTextColor()` hex.
 * @returns {{ key: string, dataUrl: string, w: number, h: number, ascent: number, pad: number, textW: number }}
 *   Image size, baseline offset from its top, and left padding before the
 *   text — all in millimetres.
 */
export function rasterText(text, font, color) {
  const key = `pdftext:${font.style}:${font.fontPt}:${color}:${text}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const m = context(font).measureText(text);
  const sizePx = font.fontPt * PT_TO_MM * PX_PER_MM;
  const ascent = Math.ceil(m.fontBoundingBoxAscent ?? sizePx * 0.9);
  const descent = Math.ceil(m.fontBoundingBoxDescent ?? sizePx * 0.3);
  const pad = Math.ceil(sizePx * 0.1); // room for glyphs overhanging their advance

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(m.width) + 2 * pad;
  canvas.height = ascent + descent + 2 * pad;
  const ctx = canvas.getContext('2d');
  ctx.font = canvasFont(font);
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, pad, pad + ascent);

  const out = {
    key,
    dataUrl: canvas.toDataURL('image/png'),
    w: canvas.width / PX_PER_MM,
    h: canvas.height / PX_PER_MM,
    ascent: (pad + ascent) / PX_PER_MM,
    pad: pad / PX_PER_MM,
    textW: m.width / PX_PER_MM,
  };
  cache.set(key, out);
  return out;
}
