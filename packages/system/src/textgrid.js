/**
 * TextGrid — text measured in letter cells. With a monospace face a string of n characters is
 * exactly n cells wide, so wrapping and fitting are counted, never measured in a browser.
 */
export class TextGrid {
  /** Word-wrap to lines of at most `cells` characters. A button face like "[ Undo ]" stays whole; a word longer than a line is broken. */
  wrap(text, cells) {
    const width = Math.max(1, Math.floor(cells));
    const out = [];
    for (const para of String(text ?? '').split('\n')) {
      let line = '';
      for (let word of para.match(/\S*(?:\[ [^\]\n]*? \]|\( \))\S*|\S+/g) ?? []) {
        while ([...word].length > width) {
          if (line) { out.push(line); line = ''; }
          out.push([...word].slice(0, width).join(''));
          word = [...word].slice(width).join('');
        }
        const next = line ? `${line} ${word}` : word;
        if ([...next].length <= width) line = next;
        else { out.push(line); line = word; }
      }
      out.push(line);
    }
    return out;
  }

  /** Characters a string takes, as cells. */
  cells(text) { return [...String(text ?? '')].length; }

  /** Pad or cut to exactly `cells` (cut ends in "~", the truncation mark). */
  pad(text, cells, align = 'left') {
    const chars = [...String(text ?? '')];
    if (chars.length > cells) return cells > 0 ? `${chars.slice(0, cells - 1).join('')}~` : '';
    const fill = ' '.repeat(cells - chars.length);
    return align === 'right' ? fill + chars.join('') : chars.join('') + fill;
  }
}

export const textGrid = new TextGrid();
