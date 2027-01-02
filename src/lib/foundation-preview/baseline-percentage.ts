/** A reported percentage does not contain a denominator. Accept only
 * whole, verified counted units. The range covers nearest rounding and
 * truncation at the entered precision; it does not assume Ezygo's policy. */
export function baselinePercentageRange(percentage: string, totalText: string): { min: number; max: number } | null {
  const match = /^(\d{1,3})(?:\.(\d{1,4}))?$/.exec(percentage.trim());
  if (!match || !/^\d{1,7}$/.test(totalText)) return null;
  const total = Number(totalText);
  if (total < 1 || total > 1000000) return null;
  const decimals = match[2] ?? "";
  const scale = 10 ** decimals.length;
  const value = Number(match[1]) * scale + Number(decimals || "0");
  if (value > 100 * scale) return null;
  // True percentage in displayed units is attended * 100 * scale / total.
  // Nearest-rounding or truncation: [value - 0.5, value + 1).
  // All intermediate integers are safely below Number.MAX_SAFE_INTEGER.
  const unit = 100 * scale;
  const min = Math.max(0, Math.ceil(((2 * value - 1) * total) / (2 * unit)));
  const max = Math.min(total, Math.ceil(((value + 1) * total) / unit) - 1);
  return { min, max };
}

export function matchesBaselinePercentage(percentage: string, total: number, attended: number): boolean {
  const range = baselinePercentageRange(percentage, String(total));
  return range !== null && Number.isSafeInteger(attended) && attended >= range.min && attended <= range.max;
}
