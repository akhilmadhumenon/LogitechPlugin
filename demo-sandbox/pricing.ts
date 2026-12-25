// Demo target for the Types key. No annotations on purpose.

export function unitPrice(base, taxRate, member) {
  const taxed = base + base * taxRate;
  if (member) {
    return taxed * 0.9;
  }
  return taxed;
}

export function cartTotal(lines, taxRate, member) {
  let sum = 0;
  for (const line of lines) {
    sum += unitPrice(line.price, taxRate, member) * line.qty;
  }
  return sum;
}
