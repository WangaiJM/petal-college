// "Jane Wanjiru" → "JW", shown when there is no photo.
export function initialsOf(name: string) {
  const words = name.split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((word) => word[0]).join("").toUpperCase();
}
