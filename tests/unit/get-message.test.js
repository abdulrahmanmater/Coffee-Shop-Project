import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { getMessage } from "../../js/i18n.js";
import { installMemoryStorage } from "../support/memory-storage.js";

describe("i18n getMessage helper", () => {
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

  it("resolves English validation messages", () => {
    setLang("en");

    assert.equal(getMessage("nameRequired"), "Please enter your full name.");
    assert.equal(
      getMessage("invalidEmail"),
      "Please enter a valid email address."
    );
  });

  it("resolves Arabic validation messages", () => {
    setLang("ar");

    assert.equal(getMessage("nameRequired"), "من فضلك أدخل اسمك الكامل.");
    assert.equal(getMessage("phoneRequired"), "من فضلك أدخل رقم هاتفك.");
  });

  it("prefixes keys with validation. and returns the prefixed key when missing", () => {
    setLang("en");
    assert.equal(getMessage("doesNotExist"), "validation.doesNotExist");

    setLang("ar");
    assert.equal(getMessage("doesNotExist"), "validation.doesNotExist");
  });

  it("reflects live language changes without caching", () => {
    setLang("en");
    const first = getMessage("nameRequired");

    setLang("ar");
    const second = getMessage("nameRequired");

    setLang("en");
    const third = getMessage("nameRequired");

    assert.equal(first, "Please enter your full name.");
    assert.equal(second, "من فضلك أدخل اسمك الكامل.");
    assert.equal(third, "Please enter your full name.");
  });

  it("normalizes non-Arabic document languages to English", () => {
    for (const lang of ["ar-EG", "fr", ""]) {
      setLang(lang);
      assert.equal(
        getMessage("nameRequired"),
        "Please enter your full name.",
        `lang=${JSON.stringify(lang)}`
      );
    }
  });

  it("coerces non-string keys without throwing", () => {
    setLang("en");

    assert.equal(getMessage(123), "validation.123");
    assert.equal(getMessage(undefined), "validation.undefined");
    assert.equal(getMessage(""), "validation.");
  });

  it("does not mutate localStorage and returns identical repeated results", () => {
    storage.setItem("seed-key", "seed-value");
    const before = storage.dump();
    const beforeLength = storage.length;

    for (const lang of ["en", "ar"]) {
      setLang(lang);
      assert.equal(getMessage("nameRequired"), getMessage("nameRequired"));
      getMessage("doesNotExist");
    }

    assert.deepEqual(storage.dump(), before);
    assert.equal(storage.length, beforeLength);
    assert.equal(storage.getItem("seed-key"), "seed-value");
  });
});
