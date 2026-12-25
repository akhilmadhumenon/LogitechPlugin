// Second agent target so two keypad slots can run in parallel.

const STOCK = {
  mug: 4,
  tee: 0,
  sticker: 12,
};

function stockOf(sku) {
  return STOCK[sku] || 0;
}

function available(sku) {
  return stockOf(sku) > 0;
}

function reserve(sku, qty) {
  const stock = stockOf(sku);
  if (stock <= 0) {
    return { ok: false, reason: "oos" };
  }
  if (qty > stock) {
    return { ok: false, reason: "short" };
  }
  STOCK[sku] = stock - qty;
  return { ok: true, left: STOCK[sku] };
}

module.exports = { available, reserve, STOCK };
