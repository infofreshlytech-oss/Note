/** Restrained palette used for tag colour dots and chips. */
export const TAG_COLORS = ['#2E7D6E', '#3E6FA8', '#7A5AA6', '#B8633C', '#A8842C', '#AE5468'];

/** Deterministic colour for a tag name, so tags keep their colour after reloads. */
export function tagColor(name: string): string {
  let hash = 0;
  const key = name.trim().toLowerCase();
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return TAG_COLORS[hash % TAG_COLORS.length];
}
