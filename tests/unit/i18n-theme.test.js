import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  LANGUAGES,
  applyLanguage,
  normalizeLanguage,
  t,
} from "../../js/i18n.js";
import {
  THEMES,
  applyTheme,
  applyUserTheme,
  normalizeTheme,
} from "../../js/theme.js";

function createFakeDocument() {
  const textElement = {
    dataset: { i18n: "common.home" },
    textContent: "",
  };
  const placeholderElement = {
    dataset: { i18nPlaceholder: "auth.emailPlaceholder" },
    placeholder: "",
  };
  const ariaElement = {
    dataset: { i18nAriaLabel: "common.cart" },
    attributes: {},
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
  };
  const altElement = {
    dataset: { i18nAlt: "home.heroImageAlt" },
    attributes: {},
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
  };
  const titleAttributeElement = {
    dataset: { i18nTitle: "locations.cairo.mapTitle" },
    attributes: {},
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
  };
  const titleElement = {
    dataset: { i18n: "meta.homeTitle" },
    textContent: "",
  };
  const missingKeyElement = {
    dataset: { i18n: "missing.translation.key" },
    textContent: "",
  };

  const queryMap = {
    "[data-i18n]": [textElement, missingKeyElement],
    "[data-i18n-placeholder]": [placeholderElement],
    "[data-i18n-aria-label]": [ariaElement],
    "[data-i18n-alt]": [altElement],
    "[data-i18n-title]": [titleAttributeElement],
  };

  return {
    documentElement: { lang: "", dir: "" },
    querySelectorAll(selector) {
      return queryMap[selector] ?? [];
    },
    querySelector(selector) {
      return selector === "title[data-i18n]" ? titleElement : null;
    },
    elements: {
      textElement,
      placeholderElement,
      ariaElement,
      altElement,
      titleAttributeElement,
      titleElement,
      missingKeyElement,
    },
  };
}

describe("theme", () => {
  beforeEach(() => {
    globalThis.document = { documentElement: { dataset: {} } };
  });

  afterEach(() => {
    delete globalThis.document;
  });

  it("exposes dark and light theme names", () => {
    assert.deepEqual(THEMES, { DARK: "dark", LIGHT: "light" });
  });

  it("normalizes only the exact light value to light and everything else to dark", () => {
    assert.equal(normalizeTheme("light"), "light");
    assert.equal(normalizeTheme("dark"), "dark");

    for (const value of ["LIGHT", "Dark", "", null, undefined, "blue", 1, {}]) {
      assert.equal(normalizeTheme(value), "dark");
    }
  });

  it("applyTheme writes the normalized theme to documentElement.dataset.theme", () => {
    applyTheme("light");
    assert.equal(document.documentElement.dataset.theme, "light");

    applyTheme("dark");
    assert.equal(document.documentElement.dataset.theme, "dark");

    applyTheme("unsupported");
    assert.equal(document.documentElement.dataset.theme, "dark");
  });

  it("applyUserTheme applies user preferences and falls back to dark for guests", () => {
    applyUserTheme({ preferences: { theme: "light" } });
    assert.equal(document.documentElement.dataset.theme, "light");

    applyUserTheme({ preferences: { theme: "invalid" } });
    assert.equal(document.documentElement.dataset.theme, "dark");

    applyUserTheme(null);
    assert.equal(document.documentElement.dataset.theme, "dark");

    applyUserTheme({});
    assert.equal(document.documentElement.dataset.theme, "dark");
  });
});

describe("i18n translation lookup", () => {
  it("exposes English and Arabic language codes", () => {
    assert.deepEqual(LANGUAGES, { EN: "en", AR: "ar" });
  });

  it("normalizes unsupported languages to English", () => {
    assert.equal(normalizeLanguage("ar"), "ar");
    assert.equal(normalizeLanguage("en"), "en");

    for (const value of ["AR", "fr", "", null, undefined, "arabic"]) {
      assert.equal(normalizeLanguage(value), "en");
    }
  });

  it("returns translated strings for English and Arabic", () => {
    assert.equal(t("common.home", "en"), "Home");
    assert.equal(t("common.home", "ar"), "الرئيسية");
    assert.equal(t("cart.emptyCart", "en"), "Your cart is empty.");
    assert.equal(t("cart.emptyCart", "ar"), "السلة فارغة.");
    assert.equal(t("meta.homeTitle", "en"), "Coffee Shop  | Home");
    assert.equal(t("meta.homeTitle", "ar"), "Coffee Shop  | الرئيسية");
  });

  it("defaults to English and normalizes unsupported languages", () => {
    assert.equal(t("common.shop"), "Shop");
    assert.equal(t("common.shop", "fr"), "Shop");
    assert.equal(t("common.shop", "AR"), "Shop");
  });

  it("returns the key itself for missing keys or non-string translations", () => {
    assert.equal(t("does.not.exist", "en"), "does.not.exist");
    assert.equal(t("does.not.exist", "ar"), "does.not.exist");
    assert.equal(t("common", "en"), "common");
    assert.equal(t("common.missing", "en"), "common.missing");
  });

  it("provides non-empty translations for every key in the en and ar dictionaries", () => {
    const keys = [
      "common.home",
      "common.shop",
      "common.signIn",
      "common.cart",
      "checkout.orderPlacedTitle",
      "checkout.orderPlacedMessage",
      "checkout.emptyOrder",
      "cart.emptyCart",
      "cart.couponApplied",
      "cart.invalidCoupon",
      "shop.showingProducts",
      "shop.categoryNames.coffee",
      "product.addToCart",
      "product.addedToCart",
      "product.selectOptions",
      "validation.invalidCredentials",
      "validation.emailExists",
      "account.accountUpdated",
      "meta.homeTitle",
      "meta.cartTitle",
      "meta.checkoutTitle",
    ];

    for (const key of keys) {
      for (const language of ["en", "ar"]) {
        const translation = t(key, language);

        assert.equal(typeof translation, "string");
        assert.notEqual(translation, key, `${language} is missing ${key}`);
        assert.ok(translation.length > 0, `${language} translation for ${key} is empty`);
      }
    }
  });

  it("returns the Arabic phone validation messages in Arabic", () => {
    assert.equal(t("validation.phoneRequired", "ar"), "من فضلك أدخل رقم هاتفك.");
    assert.equal(
      t("validation.invalidEgyptianPhone", "ar"),
      "من فضلك أدخل رقم هاتف مصري صحيح."
    );
  });

  it("keeps the English phone validation and neighboring validation messages unchanged", () => {
    assert.equal(t("validation.phoneRequired", "en"), "Please enter your phone number.");
    assert.equal(
      t("validation.invalidEgyptianPhone", "en"),
      "Please enter a valid Egyptian phone number."
    );
    assert.equal(
      t("validation.orderNotesTooLong", "en"),
      "Order notes must not exceed 500 characters."
    );
    assert.equal(t("validation.nameRequired", "en"), "Please enter your full name.");
    assert.equal(
      t("validation.orderNotesTooLong", "ar"),
      "يجب ألا تزيد ملاحظات الطلب عن 500 حرف."
    );
    assert.equal(t("validation.nameRequired", "ar"), "من فضلك أدخل اسمك الكامل.");
  });

  it("keeps the effective Arabic locations translations unchanged", () => {
    const expectedLocations = {
      "locations.title": "فروعنا",
      "locations.openingHours": "مواعيد العمل",
      "locations.details": "القائمة والتفاصيل",
      "locations.weekdays1": "السبت - الأربعاء",
      "locations.weekdays2": "الخميس - الجمعة",
      "locations.cairo.city": "القاهرة",
      "locations.cairo.name": "فرع التجمع الخامس",
      "locations.cairo.address": "شارع التسعين الشمالي، التجمع الخامس\nالقاهرة، مصر",
      "locations.cairo.imageAlt": "فرع القاهرة",
      "locations.cairo.mapTitle": "خريطة فرع القاهرة",
      "locations.giza.city": "الجيزة",
      "locations.giza.name": "فرع الشيخ زايد",
      "locations.giza.address": "طريق المحور المركزي، الشيخ زايد\nالجيزة، مصر",
      "locations.giza.imageAlt": "فرع الجيزة",
      "locations.giza.mapTitle": "خريطة فرع الجيزة",
    };

    const actualLocations = Object.fromEntries(
      Object.keys(expectedLocations).map((key) => [key, t(key, "ar")])
    );

    assert.deepEqual(actualLocations, expectedLocations);
  });
});

describe("applyLanguage", () => {
  let fakeDocument;

  beforeEach(() => {
    fakeDocument = createFakeDocument();
    globalThis.document = fakeDocument;
  });

  afterEach(() => {
    delete globalThis.document;
  });

  it("applies Arabic: sets rtl direction and translates every supported attribute", () => {
    const result = applyLanguage("ar");

    assert.equal(result, "ar");
    assert.equal(fakeDocument.documentElement.lang, "ar");
    assert.equal(fakeDocument.documentElement.dir, "rtl");

    const { elements } = fakeDocument;

    assert.equal(elements.textElement.textContent, "الرئيسية");
    assert.equal(elements.placeholderElement.placeholder, "أدخل بريدك الإلكتروني");
    assert.equal(elements.ariaElement.attributes["aria-label"], "السلة");
    assert.equal(elements.altElement.attributes.alt, "خلفية القهوة");
    assert.equal(elements.titleAttributeElement.attributes.title, "خريطة فرع القاهرة");
    assert.equal(elements.titleElement.textContent, "Coffee Shop  | الرئيسية");
    assert.equal(elements.missingKeyElement.textContent, "missing.translation.key");
  });

  it("applies English: sets ltr direction and translates every supported attribute", () => {
    const result = applyLanguage("en");

    assert.equal(result, "en");
    assert.equal(fakeDocument.documentElement.lang, "en");
    assert.equal(fakeDocument.documentElement.dir, "ltr");

    const { elements } = fakeDocument;

    assert.equal(elements.textElement.textContent, "Home");
    assert.equal(elements.placeholderElement.placeholder, "Enter your email");
    assert.equal(elements.ariaElement.attributes["aria-label"], "Cart");
    assert.equal(elements.altElement.attributes.alt, "Coffee Background");
    assert.equal(elements.titleAttributeElement.attributes.title, "Cairo branch map");
    assert.equal(elements.titleElement.textContent, "Coffee Shop  | Home");
  });

  it("switches back from Arabic to English and normalizes unsupported languages to English", () => {
    applyLanguage("ar");
    assert.equal(fakeDocument.documentElement.dir, "rtl");

    const result = applyLanguage("fr");

    assert.equal(result, "en");
    assert.equal(fakeDocument.documentElement.lang, "en");
    assert.equal(fakeDocument.documentElement.dir, "ltr");
    assert.equal(fakeDocument.elements.textElement.textContent, "Home");
  });

  it("does not fail when the document has no translatable elements", () => {
    globalThis.document = {
      documentElement: { lang: "", dir: "" },
      querySelectorAll: () => [],
      querySelector: () => null,
    };

    assert.equal(applyLanguage("ar"), "ar");
    assert.equal(document.documentElement.dir, "rtl");
  });
});
