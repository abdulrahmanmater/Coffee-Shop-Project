import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  CART_STORAGE_KEY,
  MAX_QUANTITY,
  getCart,
  normalizeCart,
  saveCart,
} from "../../js/cart-storage.js";
import { installMemoryStorage } from "../support/memory-storage.js";

const HOUSE_BLEND_250_WHOLE = {
  productId: 1,
  title: "House Blend",
  image: "images/products/1.jpg",
  size: "250g",
  type: "whole-bean",
  quantity: 2,
  unitPrice: 19,
};

const HOUSE_BLEND_250_GROUND = {
  productId: 1,
  title: "House Blend",
  image: "images/products/1.jpg",
  size: "250g",
  type: "ground",
  quantity: 1,
  unitPrice: 20,
};

const ESPRESSO_250_WHOLE = {
  productId: 2,
  title: "Espresso Roast",
  image: "images/products/2.jpg",
  size: "250g",
  type: "whole-bean",
  quantity: 1,
  unitPrice: 15,
};

function item(overrides = {}) {
  return { ...HOUSE_BLEND_250_WHOLE, ...overrides };
}

let storage;

beforeEach(() => {
  storage = installMemoryStorage();
});

describe("cart-storage constants", () => {
  it("exposes the documented storage key and maximum quantity", () => {
    assert.equal(CART_STORAGE_KEY, "coffee-shop-cart");
    assert.equal(MAX_QUANTITY, 99);
  });
});

describe("normalizeCart", () => {
  it("returns an empty array for non-array input", () => {
    for (const value of [undefined, null, {}, "[]", 42, true]) {
      assert.deepEqual(normalizeCart(value), []);
    }
  });

  it("keeps valid items, recalculates totalPrice, and drops unknown fields", () => {
    const result = normalizeCart([
      { ...HOUSE_BLEND_250_WHOLE, totalPrice: 1, extra: "ignored" },
    ]);

    assert.deepEqual(result, [
      {
        productId: 1,
        title: "House Blend",
        image: "images/products/1.jpg",
        size: "250g",
        type: "whole-bean",
        quantity: 2,
        unitPrice: 19,
        totalPrice: 38,
      },
    ]);
  });

  it("normalizes legacy numeric strings into numbers", () => {
    const result = normalizeCart([
      {
        productId: "1",
        title: "House Blend",
        image: "images/products/1.jpg",
        size: "250g",
        type: "whole-bean",
        quantity: "2",
        unitPrice: "19",
      },
    ]);

    assert.deepEqual(result, [
      {
        productId: 1,
        title: "House Blend",
        image: "images/products/1.jpg",
        size: "250g",
        type: "whole-bean",
        quantity: 2,
        unitPrice: 19,
        totalPrice: 38,
      },
    ]);
  });

  it("drops null, primitive, and array entries while keeping valid ones", () => {
    const result = normalizeCart([
      null,
      "not-an-item",
      5,
      [],
      HOUSE_BLEND_250_WHOLE,
    ]);

    assert.equal(result.length, 1);
    assert.equal(result[0].productId, 1);
  });

  it("rejects invalid, unknown, or non-integer product ids", () => {
    const invalidIds = [
      undefined,
      null,
      0,
      -1,
      1.5,
      "abc",
      "",
      true,
      999,
      "999",
    ];

    for (const productId of invalidIds) {
      assert.deepEqual(
        normalizeCart([item({ productId })]),
        [],
        `productId ${JSON.stringify(productId)} should be rejected`,
      );
    }
  });

  it("rejects invalid quantities", () => {
    const invalidQuantities = [
      0,
      -2,
      1.5,
      "2.5",
      NaN,
      Infinity,
      "abc",
      "",
      null,
      undefined,
      true,
    ];

    for (const quantity of invalidQuantities) {
      assert.deepEqual(
        normalizeCart([item({ quantity })]),
        [],
        `quantity ${JSON.stringify(quantity)} should be rejected`,
      );
    }
  });

  it("caps quantities above MAX_QUANTITY at 99 and recalculates totalPrice", () => {
    for (const quantity of [100, 500, "150"]) {
      const [result] = normalizeCart([item({ quantity })]);

      assert.equal(result.quantity, 99);
      assert.equal(result.totalPrice, 19 * 99);
    }
  });

  it("rejects invalid unit prices but accepts zero", () => {
    const invalidPrices = [-1, NaN, Infinity, null, undefined, "", "free", {}, true];

    for (const unitPrice of invalidPrices) {
      assert.deepEqual(
        normalizeCart([item({ unitPrice })]),
        [],
        `unitPrice ${JSON.stringify(unitPrice)} should be rejected`,
      );
    }

    const [freeItem] = normalizeCart([item({ unitPrice: 0, quantity: 3 })]);

    assert.equal(freeItem.unitPrice, 0);
    assert.equal(freeItem.totalPrice, 0);
  });

  it("rejects missing, non-string, or blank title and image", () => {
    const invalidTextValues = [undefined, null, 12, "", "   "];

    for (const value of invalidTextValues) {
      assert.deepEqual(normalizeCart([item({ title: value })]), []);
      assert.deepEqual(normalizeCart([item({ image: value })]), []);
    }
  });

  it("rejects variants that do not belong to the product", () => {
    const unsupportedVariants = [
      { size: "999g", type: "whole-bean" },
      { size: "250g", type: "decaf" },
      { size: "250ml", type: "whole-bean" },
      { size: undefined, type: "whole-bean" },
      { size: "250g", type: undefined },
      { size: 250, type: "whole-bean" },
    ];

    for (const variant of unsupportedVariants) {
      assert.deepEqual(
        normalizeCart([item(variant)]),
        [],
        `variant ${JSON.stringify(variant)} should be rejected`,
      );
    }

    // Espresso Roast has no 1kg/ground variant.
    assert.deepEqual(
      normalizeCart([
        {
          ...ESPRESSO_250_WHOLE,
          size: "1kg",
          type: "ground",
        },
      ]),
      [],
    );
  });

  it("keeps multiple variants of the same product and multiple products", () => {
    const result = normalizeCart([
      HOUSE_BLEND_250_WHOLE,
      HOUSE_BLEND_250_GROUND,
      ESPRESSO_250_WHOLE,
    ]);

    assert.equal(result.length, 3);
    assert.deepEqual(
      result.map((entry) => [
        entry.productId,
        entry.size,
        entry.type,
        entry.unitPrice,
        entry.quantity,
        entry.totalPrice,
      ]),
      [
        [1, "250g", "whole-bean", 19, 2, 38],
        [1, "250g", "ground", 20, 1, 20],
        [2, "250g", "whole-bean", 15, 1, 15],
      ],
    );
  });
});

describe("saveCart", () => {
  it("normalizes the cart before persisting and returns the normalized cart", () => {
    const returned = saveCart([
      { ...HOUSE_BLEND_250_WHOLE, quantity: 500, totalPrice: 5 },
      null,
      item({ productId: 999 }),
    ]);

    assert.equal(returned.length, 1);
    assert.equal(returned[0].quantity, 99);
    assert.equal(returned[0].totalPrice, 19 * 99);

    assert.deepEqual(JSON.parse(storage.getItem(CART_STORAGE_KEY)), returned);
  });

  it("persists an empty array when given non-array input", () => {
    storage.setItem(CART_STORAGE_KEY, JSON.stringify([HOUSE_BLEND_250_WHOLE]));

    const returned = saveCart("not-an-array");

    assert.deepEqual(returned, []);
    assert.equal(storage.getItem(CART_STORAGE_KEY), "[]");
  });

  it("swallows storage errors and still returns the normalized cart", () => {
    storage.setItem = () => {
      throw new Error("QuotaExceededError");
    };

    const returned = saveCart([HOUSE_BLEND_250_WHOLE]);

    assert.equal(returned.length, 1);
    assert.equal(returned[0].totalPrice, 38);
  });
});

describe("getCart", () => {
  it("returns an empty array when nothing is stored", () => {
    assert.deepEqual(getCart(), []);
  });

  it("returns an empty array for corrupt or non-array stored values", () => {
    for (const raw of [
      "{not valid json",
      JSON.stringify({ productId: 1 }),
      JSON.stringify("cart"),
      JSON.stringify(42),
      "null",
      "true",
    ]) {
      storage.setItem(CART_STORAGE_KEY, raw);
      assert.deepEqual(getCart(), [], `stored value ${raw} should yield []`);
    }
  });

  it("returns an empty array when storage access throws", () => {
    storage.getItem = () => {
      throw new Error("SecurityError");
    };

    assert.deepEqual(getCart(), []);
  });

  it("repairs and persists stored carts that differ from the normalized form", () => {
    const stored = [
      {
        productId: "1",
        title: "House Blend",
        image: "images/products/1.jpg",
        size: "250g",
        type: "whole-bean",
        quantity: 500,
        unitPrice: "19",
        totalPrice: 1,
        legacyField: true,
      },
      { productId: 999, title: "Ghost", image: "x.jpg", size: "250g", type: "whole-bean", quantity: 1, unitPrice: 5 },
      null,
    ];

    storage.setItem(CART_STORAGE_KEY, JSON.stringify(stored));

    const cart = getCart();

    assert.equal(cart.length, 1);
    assert.deepEqual(cart[0], {
      productId: 1,
      title: "House Blend",
      image: "images/products/1.jpg",
      size: "250g",
      type: "whole-bean",
      quantity: 99,
      unitPrice: 19,
      totalPrice: 19 * 99,
    });

    const persisted = JSON.parse(storage.getItem(CART_STORAGE_KEY));
    assert.deepEqual(persisted, cart);
  });

  it("does not rewrite storage when the stored cart is already normalized", () => {
    const normalized = saveCart([HOUSE_BLEND_250_WHOLE, ESPRESSO_250_WHOLE]);

    let writes = 0;
    const originalSetItem = storage.setItem.bind(storage);
    storage.setItem = (key, value) => {
      writes += 1;
      originalSetItem(key, value);
    };

    const cart = getCart();

    assert.deepEqual(cart, normalized);
    assert.equal(writes, 0);
  });
});
