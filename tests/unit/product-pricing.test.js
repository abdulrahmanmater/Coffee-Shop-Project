import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { getProductPriceRange } from "../../js/product-pricing.js";

function makeProduct(prices) {
  return {
    variants: prices.map(price => ({ price })),
  };
}

describe("getProductPriceRange", () => {
  it("returns the correct min and max for distinct prices", () => {
    assert.deepEqual(getProductPriceRange(makeProduct([15, 9, 24])), {
      min: 9,
      max: 24,
    });
  });

  it("returns equal min and max for equal prices and a single variant", () => {
    assert.deepEqual(getProductPriceRange(makeProduct([12, 12])), {
      min: 12,
      max: 12,
    });
    assert.deepEqual(getProductPriceRange(makeProduct([19])), {
      min: 19,
      max: 19,
    });
  });

  it("returns null when variants is missing, undefined, null, or non-array", () => {
    assert.equal(getProductPriceRange({}), null);
    assert.equal(getProductPriceRange({ variants: undefined }), null);
    assert.equal(getProductPriceRange({ variants: null }), null);
    assert.equal(getProductPriceRange({ variants: "12" }), null);
    assert.equal(getProductPriceRange({ variants: { price: 12 } }), null);
  });

  it("returns null for an empty variants array", () => {
    assert.equal(getProductPriceRange({ variants: [] }), null);
  });

  it("filters non-finite prices and returns null when all prices are invalid", () => {
    assert.deepEqual(
      getProductPriceRange({
        variants: [
          { price: "8.5" },
          { price: NaN },
          { price: Infinity },
          { price: -Infinity },
          { price: 14 },
        ],
      }),
      { min: 8.5, max: 14 }
    );
    assert.equal(
      getProductPriceRange(makeProduct(["abc", NaN, Infinity, -Infinity])),
      null
    );
  });

  it("coerces numeric strings with Number()", () => {
    assert.deepEqual(getProductPriceRange(makeProduct(["20.50", "10"])), {
      min: 10,
      max: 20.5,
    });
  });

  it("preserves Number() coercion for null, empty strings, booleans, missing prices, zero, and negatives", () => {
    assert.deepEqual(getProductPriceRange(makeProduct([null, ""])), {
      min: 0,
      max: 0,
    });
    assert.deepEqual(getProductPriceRange(makeProduct(["   "])), {
      min: 0,
      max: 0,
    });
    assert.deepEqual(getProductPriceRange(makeProduct([true, false])), {
      min: 0,
      max: 1,
    });
    assert.equal(getProductPriceRange({ variants: [{}] }), null);
    assert.deepEqual(getProductPriceRange({ variants: [{}, { price: 10 }] }), {
      min: 10,
      max: 10,
    });
    assert.deepEqual(getProductPriceRange(makeProduct([0, -5])), {
      min: -5,
      max: 0,
    });
  });

  it("throws native TypeError for null or undefined product arguments", () => {
    assert.throws(() => getProductPriceRange(undefined), TypeError);
    assert.throws(() => getProductPriceRange(null), TypeError);
    assert.throws(() => getProductPriceRange(), TypeError);
  });

  it("throws native TypeError for null or undefined variant elements", () => {
    assert.throws(
      () => getProductPriceRange({ variants: [null, { price: 10 }] }),
      TypeError
    );
    assert.throws(
      () => getProductPriceRange({ variants: [undefined] }),
      TypeError
    );
  });

  it("does not mutate inputs and returns a fresh result object each time", () => {
    const variants = Object.freeze([
      Object.freeze({ price: 20 }),
      Object.freeze({ price: 10 }),
    ]);
    const product = Object.freeze({ variants });
    const snapshot = JSON.stringify(product);

    const first = getProductPriceRange(product);
    const second = getProductPriceRange(product);

    assert.deepEqual(first, { min: 10, max: 20 });
    assert.deepEqual(second, { min: 10, max: 20 });
    assert.notEqual(first, second);
    first.min = 999;
    assert.deepEqual(second, { min: 10, max: 20 });
    assert.equal(JSON.stringify(product), snapshot);
  });
});
