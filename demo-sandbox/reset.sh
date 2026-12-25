#!/bin/bash
# Restore demo files after a rehearsal run. Does not touch the cockpit plugin.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

cat > cart.js << 'EOF'
// Demo target for Tests, Explain, Refactor, Review, Fix.
// Bug: line total uses + instead of *. calc([{ price: 10, qty: 2 }]) returns 12, not 20.

function calc(items) {
  var t = 0;
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    if (it) {
      if (it.price) {
        if (it.qty) {
          t = t + it.price + it.qty;
        } else {
          t = t + it.price;
        }
      }
    }
  }
  return t;
}

function applyDiscount(total, code) {
  if (code == "SAVE10") {
    return total - total * 0.1;
  }
  if (code == "SAVE10") {
    return total;
  }
  return total;
}

function summarize(items) {
  var names = [];
  for (var i = 0; i < items.length; i++) {
    if (items[i] && items[i].name) {
      names.push(items[i].name);
    }
  }
  return names.join(", ");
}

module.exports = { calc, applyDiscount, summarize };
EOF

cat > inventory.js << 'EOF'
// Second agent target so two keypad slots can run in parallel.

const STOCK = {
  mug: 4,
  tee: 0,
  sticker: 12,
};

function available(sku) {
  return (STOCK[sku] || 0) > 0;
}

function reserve(sku, qty) {
  if (!available(sku)) {
    return { ok: false, reason: "oos" };
  }
  if (qty > STOCK[sku]) {
    return { ok: false, reason: "short" };
  }
  STOCK[sku] -= qty;
  return { ok: true, left: STOCK[sku] };
}

module.exports = { available, reserve, STOCK };
EOF

cat > pricing.ts << 'EOF'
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
EOF

rm -f cart.test.js inventory.test.js pricing.test.ts
echo "demo-sandbox reset"
