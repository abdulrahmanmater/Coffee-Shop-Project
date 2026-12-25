import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { t, translate } from "../../js/i18n.js";
import { installMemoryStorage } from "../support/memory-storage.js";

describe("i18n translate helper", () => {
  let hadOwnDocument;
  let originalDocument;
  let storage;

  beforeEach(() => {
    hadOwnDocument = Object.hasOwn(globalThis, "document");
    originalDocument = globalThis.document;
    storage = installMemoryStorage();
  });

  afterEach(() => {
    if (hadOwnDocument) {
      globalThis.document = originalDocument;
    } else {
      delete globalThis.document;
    }
    delete globalThis.localStorage;
  });

  function setLang(lang) {
    globalThis.document = { documentElement: { lang } };
  }

  it("resolves English translations from the document language", () => {
    setLang("en");

    assert.equal(translate("common.shop"), "Shop");
    assert.equal(translate("common.home"), t("common.home", "en"));
  });

  it("resolves Arabic translations from the document language", () => {
    setLang("ar");

    assert.equal(translate("common.shop"), "المتجر");
    assert.equal(translate("common.shop"), t("common.shop", "ar"));
    assert.notEqual(translate("common.shop"), "Shop");
  });

  it("reflects dynamic language changes between consecutive calls without caching", () => {
    setLang("ar");
    const first = translate("common.shop");

    setLang("en");
    const second = translate("common.shop");

    setLang("ar");
    const third = translate("common.shop");

    assert.equal(first, "المتجر");
    assert.equal(second, "Shop");
    assert.equal(third, "المتجر");
  });

  it("normalizes non-Arabic document languages to English", () => {
    for (const lang of ["ar-EG", "fr", ""]) {
      setLang(lang);
      assert.equal(translate("common.shop"), "Shop", `lang=${JSON.stringify(lang)}`);
    }
  });

  it("returns the original key for missing translation keys in both languages", () => {
    const missingKey = "nonexistent.section.missingKey";

    setLang("en");
    assert.equal(translate(missingKey), missingKey);

    setLang("ar");
    assert.equal(translate(missingKey), missingKey);
  });

  it("returns the original key for object-valued translation keys", () => {
    setLang("en");
    assert.equal(translate("shop"), "shop");
    assert.equal(translate("shop.categoryNames"), "shop.categoryNames");

    setLang("ar");
    assert.equal(translate("shop"), "shop");
  });

  it("preserves native TypeError behavior for invalid keys", () => {
    setLang("en");

    assert.throws(() => translate(null), TypeError);
    assert.throws(() => translate(123), TypeError);
    assert.throws(() => translate(), TypeError);
  });

  it("does not mutate localStorage on valid calls", () => {
    storage.setItem("seed-key", "seed-value");
    const before = storage.dump();
    const beforeLength = storage.length;

    for (const lang of ["en", "ar"]) {
      setLang(lang);
      translate("common.shop");
      translate("common.home");
      translate("nonexistent.key");
    }

    assert.deepEqual(storage.dump(), before);
    assert.equal(storage.length, beforeLength);
    assert.equal(storage.getItem("seed-key"), "seed-value");
  });
});
