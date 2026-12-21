/**
 * Writes a whole number with spaces between groups of three digits, such as 10 000, as South
 * African and SI style do. Locale formatting would vary between browsers and use special spaces.
 */
export function count(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
