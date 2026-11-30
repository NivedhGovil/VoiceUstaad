/**
 * A reply as it is shown: short lines, not a paragraph. A technician glances at the phone
 * between jobs, so each sentence (the machine and fault, the safety step, each check) gets a
 * line of its own, and a numbered check ("1) Belt: …") always starts a new line. Only the
 * screen changes: the words, and what is spoken, stay as they are.
 */
const SENTENCE_END = /([.?!।])\s+(?=["“(₹\d\p{Lu}\p{Script=Devanagari}\p{Script=Gujarati}\p{Script=Kannada}•])/gu;
/** "Rs. 350", "e.g. a fuse", "No. 2": a full stop that does not end a sentence. */
const NOT_AN_END = /\b(rs|no|e\.g|i\.e|approx|vs|dr|mr|mrs|st)\.$/i;

export function readable(text: string): string {
  if (!text) return text;
  return text
    .split('\n')
    .map((line) => {
      // A numbered check starts a line: "…dekho: 1) Belt … 2) Capacitor …".
      let out = line.replace(/\s+(?=[1-9]\)\s)/g, '\n');
      // One sentence per line, when the line has more than one.
      out = out.replace(SENTENCE_END, (match, end: string, offset: number, all: string) => (NOT_AN_END.test(all.slice(Math.max(0, offset - 8), offset + 1)) ? match : `${end}\n`));
      return out;
    })
    .join('\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}
