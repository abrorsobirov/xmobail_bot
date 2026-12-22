// Compares a name typed in Latin or Cyrillic with text recognised from a screenshot, which may use either.
const CYR: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", ғ: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", қ: "k", л: "l", м: "m", н: "n",
  о: "o", ў: "u", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ҳ: "h", ц: "s", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya",
};
export function skeleton(s: string) {
  return s.toLowerCase().replace(/[а-яёғқўҳ]/g, (c) => CYR[c] ?? "")
    .normalize("NFD").replace(/[^a-z]/g, "")
    .replace(/kh/g, "h").replace(/zh|dj/g, "j").replace(/x/g, "h").replace(/q/g, "k").replace(/w/g, "v")
    .replace(/i?y([aeou])/g, "$1").replace(/y/g, "i").replace(/o/g, "u").replace(/(.)\1+/g, "$1");
}
function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
export function nameInText(name: string, text: string) {
  const words = text.split(/[^\p{L}'ʻʼ‘’`]+/u).map(skeleton).filter((w) => w.length > 1);
  return name.trim().split(/[\s-]+/).map(skeleton).filter(Boolean).every((n) => {
    const slack = n.length >= 8 ? 2 : n.length >= 5 ? 1 : 0;
    return words.some((w) => distance(n, w) <= slack);
  });
}
