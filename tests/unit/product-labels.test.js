import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getCategoryName } from "../../js/product-labels.js";

describe("getCategoryName", () => {
  it("returns known category translations in English", () => {
    const expectedEnglish = {
      coffee: "Coffee",
      decaf: "Decaf",
      "cold-brew": "Cold Brew",
      "hot-drinks": "Hot Drinks",
      tea: "Tea",
      merchandise: "Merchandise",
    };

    for (const [category, expected] of Object.entries(expectedEnglish)) {
      assert.equal(getCategoryName(category, "en"), expected);
    }
  });

  it("returns known category translations in Arabic", () => {
    const expectedArabic = {
      coffee: "قهوة",
      decaf: "قهوة منزوعة الكافيين",
      "cold-brew": "قهوة باردة",
      "hot-drinks": "مشروبات ساخنة",
      tea: "شاي",
      merchandise: "منتجات",
    };

    for (const [category, expected] of Object.entries(expectedArabic)) {
      assert.equal(getCategoryName(category, "ar"), expected);
    }
  });

  it("humanizes an unknown hyphenated slug including single-origin-test", () => {
    assert.equal(getCategoryName("single-origin-test", "en"), "Single Origin Test");
    assert.equal(getCategoryName("single-origin-test", "ar"), "Single Origin Test");
  });

  it("returns a non-empty translation differing from its key verbatim", () => {
    const result = getCategoryName("cold-brew", "en");

    assert.equal(result, "Cold Brew");
    assert.notEqual(result, "shop.categoryNames.cold-brew");
  });

  it("falls back to the humanized category name when the translation key is unknown", () => {
    assert.equal(getCategoryName("limited-edition-blend", "en"), "Limited Edition Blend");
    assert.equal(getCategoryName("spring-harvest", "ar"), "Spring Harvest");
  });

  it("preserves the native TypeError behavior for non-string categories with missing keys", () => {
    assert.throws(() => getCategoryName(123, "en"), TypeError);
    assert.throws(() => getCategoryName(null, "en"), TypeError);
    assert.throws(() => getCategoryName(undefined, "ar"), TypeError);
  });

  it("does not mutate a valid string category", () => {
    const category = "cold-brew";
    const before = `${category}`;

    getCategoryName(category, "en");
    getCategoryName(category, "ar");

    assert.equal(category, before);
    assert.equal(typeof category, "string");

    const unknown = "single-origin-test";
    getCategoryName(unknown, "en");
    assert.equal(unknown, "single-origin-test");
  });
});
