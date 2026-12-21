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

/**
 * Expands the six data digits of a UPC-E number to the UPC-A number it stands for, whose check
 * digit UPC-E shares. `numberSystem` is 0 or 1.
 */
export function expandUpcE(numberSystem: string, digits: string): string {
  const d = Array.from(digits);
  const pick = (...positions: number[]) => positions.map((at) => d[at] ?? '').join('');
  const last = Number(d[5]);
  let body: string;
  if (last <= 2) body = `${pick(0, 1, 5)}0000${pick(2, 3, 4)}`;
  else if (last === 3) body = `${pick(0, 1, 2)}00000${pick(3, 4)}`;
  else if (last === 4) body = `${pick(0, 1, 2, 3)}00000${pick(4)}`;
  else body = `${pick(0, 1, 2, 3, 4)}0000${pick(5)}`;
  return numberSystem + body;
}

/** ISSN check character: modulo 11 over the first seven digits, where 10 is written X. */
export function issnCheckCharacter(digits: string): string {
  let sum = 0;
  for (let index = 0; index < 7; index++) sum += Number(digits[index]) * (8 - index);
  const check = (11 - (sum % 11)) % 11;
  return check === 10 ? 'X' : String(check);
}
