/** The 43 data characters of Code 39, in value order. */
export const CODE39_CHARACTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%';

/**
 * GS1 modulo 10 check digit for a run of digits that excludes the check digit itself.
 * Weights alternate 3, 1, 3… from the rightmost digit.
 */
export function gs1CheckDigit(digits: string): string {
  let sum = 0;
  for (let index = 0; index < digits.length; index++) {
    const fromRight = digits.length - 1 - index;
    sum += Number(digits[index]) * (fromRight % 2 === 0 ? 3 : 1);
  }
  return String((10 - (sum % 10)) % 10);
}

/** Optional Code 39 modulo 43 check character. Expects valid Code 39 data. */
export function code39CheckCharacter(data: string): string {
  let sum = 0;
  for (const character of data) sum += CODE39_CHARACTERS.indexOf(character);
  return CODE39_CHARACTERS.charAt(sum % 43);
}
