/**
 * Shared star-rating helper. Produces a fixed 5-element array describing
 * which stars should render as "filled" for a given rating.
 *
 * `hover`, when provided and non-zero, takes precedence over `rating` for
 * determining which stars are filled (used by interactive rating pickers
 * that need to preview the hovered value). `score` on each entry is the
 * 1-based star position, useful for click/aria handlers.
 */
export function toStarRating(rating: number, hover = 0): { filled: boolean; score: number }[] {
  const active = hover || rating;
  return Array.from({ length: 5 }, (_, i) => ({ filled: i < Math.round(active), score: i + 1 }));
}
