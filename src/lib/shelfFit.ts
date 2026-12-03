/**
 * Which books fit on one shelf at this screen width.
 *
 * Books sit where they were put. If a shelf holds more than fits (say it was arranged on a wider
 * screen), they are kept left to right as far as there's room, and a book that doesn't fit steps down
 * to the next shelf (on screen only; its saved spot isn't touched). A small book still gets the space
 * a wider one couldn't use. Books saved to this shelf are placed before any that stepped down from the
 * shelf above.
 */
export function fitRow<T extends { key: string; w: number }>(
  own: readonly T[],
  carried: readonly T[],
  inner: number,
  gap: number,
  xOf: (it: T) => number,
): { kept: T[]; stepDown: T[] } {
  const byX = (a: T, b: T) => xOf(a) - xOf(b);
  const kept: T[] = [];
  const stepDown: T[] = [];
  let used = 0;
  const place = (it: T) => {
    const need = it.w + (kept.length ? gap : 0);
    if (kept.length && used + need > inner) return false; // a shelf always keeps at least one
    kept.push(it);
    used += need;
    return true;
  };
  [...own].sort(byX).forEach((it) => place(it) || stepDown.push(it));
  [...carried].sort(byX).forEach((it) => place(it) || stepDown.push(it));
  kept.sort(byX);
  return { kept, stepDown };
}
