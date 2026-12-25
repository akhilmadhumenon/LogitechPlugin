// Demo target for Tests, Explain, Refactor, Review, Fix.
// Line total is price * qty. calc([{ price: 10, qty: 2 }]) returns 20.

function calc(items) {
  let total = 0;
  for (const item of items) {
    if (!item || !item.price) continue;
    total += item.qty ? item.price * item.qty : item.price;
  }
  return total;
}

function applyDiscount(total, code) {
  if (code == "SAVE10") {
    return total - total * 0.1;
  }
  return total;
}

function summarize(items) {
  const names = [];
  for (const item of items) {
    if (item && item.name) names.push(item.name);
  }
  return names.join(", ");
}

module.exports = { calc, applyDiscount, summarize };
