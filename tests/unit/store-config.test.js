import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  COUPON_STORAGE_KEY,
  DISCOUNT_RATE,
  SHIPPING_COST,
  VALID_COUPONS,
  calculateDiscount,
  isValidCoupon,
} from "../../js/store-config.js";

describe("store-config constants", () => {
  it("exposes the existing coupon codes, storage key, discount rate, and shipping cost", () => {
    assert.deepEqual(VALID_COUPONS, ["mai20", "jack20", "sale20"]);
    assert.equal(COUPON_STORAGE_KEY, "coffee-shop-coupon");
    assert.equal(DISCOUNT_RATE, 0.2);
    assert.equal(SHIPPING_COST, 5);
  });
});

describe("isValidCoupon", () => {
  it("accepts each supported coupon code", () => {
    for (const code of ["mai20", "jack20", "sale20"]) {
      assert.equal(isValidCoupon(code), true, `expected ${code} to be valid`);
    }
  });

  it("matches stored codes case-sensitively without trimming or coercing", () => {
    for (const value of [
      "MAI20",
      "Mai20",
      " mai20",
      "mai20 ",
      "SAVE50",
      "",
      "mai",
      "20",
      null,
      undefined,
      20,
      ["mai20"],
    ]) {
      assert.equal(isValidCoupon(value), false, `expected ${String(value)} to be invalid`);
    }
  });
});

describe("calculateDiscount", () => {
  it("calculates the 20% discount for positive subtotals with each valid coupon", () => {
    assert.equal(calculateDiscount(100, "mai20"), 20);
    assert.equal(calculateDiscount(47.5, "jack20"), 9.5);
    assert.equal(calculateDiscount(52, "sale20"), 10.4);
  });

  it("returns zero when the coupon is invalid, missing, or subtotal is not positive", () => {
    assert.equal(calculateDiscount(100, "invalid"), 0);
    assert.equal(calculateDiscount(100, "MAI20"), 0);
    assert.equal(calculateDiscount(100, null), 0);
    assert.equal(calculateDiscount(100, undefined), 0);
    assert.equal(calculateDiscount(100, ""), 0);
    assert.equal(calculateDiscount(0, "mai20"), 0);
    assert.equal(calculateDiscount(-10, "mai20"), 0);
    assert.equal(calculateDiscount(NaN, "mai20"), 0);
  });

  it("keeps exact unrounded floating-point results and current toFixed display rounding", () => {
    assert.equal(calculateDiscount(38, "mai20"), 7.6000000000000005);
    assert.equal(calculateDiscount(0.1, "mai20"), 0.020000000000000004);
    assert.equal(calculateDiscount(19.99, "mai20"), 3.9979999999999998);

    const discount = calculateDiscount(38, "mai20");
    assert.equal(discount.toFixed(2), "7.60");
    assert.equal((38 - discount).toFixed(2), "30.40");
    assert.equal((38 - discount + SHIPPING_COST).toFixed(2), "35.40");

    assert.equal(calculateDiscount(0.01, "mai20").toFixed(2), "0.00");
    assert.ok(calculateDiscount(0.01, "mai20") > 0);
    assert.equal((19.99 - calculateDiscount(19.99, "mai20")).toFixed(2), "15.99");
    assert.equal((19.99 - calculateDiscount(19.99, "mai20") + SHIPPING_COST).toFixed(2), "20.99");
  });
});
