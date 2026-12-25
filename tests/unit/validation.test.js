import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { t } from "../../js/i18n.js";
import {
  validateEmail,
  validateName,
  validatePhone,
} from "../../js/validation.js";
import { installMemoryStorage } from "../support/memory-storage.js";

function relink(parent) {
  for (const child of parent.children) {
    child.parentNode = parent;
  }
  for (let index = 0; index < parent.children.length; index += 1) {
    parent.children[index].nextElementSibling =
      parent.children[index + 1] ?? null;
  }
}

function createFakeElement(tagName = "input") {
  const classes = new Set();

  const element = {
    tagName: String(tagName).toUpperCase(),
    classList: {
      add(...tokens) {
        for (const token of tokens) classes.add(token);
      },
      remove(...tokens) {
        for (const token of tokens) classes.delete(token);
      },
      contains(token) {
        return classes.has(token);
      },
    },
    className: "",
    textContent: "",
    nextElementSibling: null,
    parentNode: null,
    attributes: {},
    setAttributeCalls: [],
    insertAdjacentCalls: [],

    setAttribute(name, value) {
      element.setAttributeCalls.push({ name, value: String(value) });
      element.attributes[name] = String(value);
    },

    getAttribute(name) {
      return Object.hasOwn(element.attributes, name)
        ? element.attributes[name]
        : null;
    },

    insertAdjacentElement(position, inserted) {
      element.insertAdjacentCalls.push(position);
      if (position !== "afterend" || !element.parentNode) {
        return null;
      }
      const siblings = element.parentNode.children;
      const index = siblings.indexOf(element);
      if (index === -1) {
        return null;
      }
      if (inserted.parentNode) {
        inserted.remove();
      }
      const insertIndex = siblings.indexOf(element);
      siblings.splice(insertIndex + 1, 0, inserted);
      relink(element.parentNode);
      return inserted;
    },

    remove() {
      if (!element.parentNode) {
        return;
      }
      const parent = element.parentNode;
      const index = parent.children.indexOf(element);
      if (index !== -1) {
        parent.children.splice(index, 1);
      }
      element.parentNode = null;
      element.nextElementSibling = null;
      relink(parent);
    },
  };

  Object.defineProperty(element, "className", {
    get() {
      return [...classes].join(" ");
    },
    set(value) {
      classes.clear();
      for (const token of String(value).split(/\s+/).filter(Boolean)) {
        classes.add(token);
      }
    },
  });

  return element;
}

function createParent(...children) {
  const parent = { children: [...children] };
  relink(parent);
  return parent;
}

describe("validation helpers", () => {
  let hadOwnDocument;
  let originalDocument;
  let createdElements;
  let storage;

  beforeEach(() => {
    hadOwnDocument = Object.hasOwn(globalThis, "document");
    originalDocument = globalThis.document;
    createdElements = [];
    storage = installMemoryStorage();
    setLang("en");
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
    globalThis.document = {
      documentElement: { lang },
      createElement(tagName) {
        const element = createFakeElement(tagName);
        createdElements.push(element);
        return element;
      },
    };
  }

  function createInput(value) {
    const input = createFakeElement("input");
    input.value = value;
    createParent(input);
    return input;
  }

  function errorMessageOf(input) {
    return input.nextElementSibling
      ? input.nextElementSibling.textContent
      : null;
  }

  describe("validateName", () => {
    it("rejects empty and whitespace-only input with nameRequired", () => {
      for (const value of ["", "   "]) {
        const input = createInput(value);

        assert.equal(validateName(input), false);
        assert.equal(input.classList.contains("is-invalid"), true);
        assert.equal(
          errorMessageOf(input),
          "Please enter your full name."
        );
      }
    });

    it("enforces minimum and maximum length boundaries", () => {
      const oneChar = createInput("A");
      assert.equal(validateName(oneChar), false);
      assert.equal(
        errorMessageOf(oneChar),
        "Your name must be at least 2 characters."
      );

      const minValid = createInput("Al");
      assert.equal(validateName(minValid), true);
      assert.equal(minValid.classList.contains("is-invalid"), false);
      assert.equal(minValid.nextElementSibling, null);

      const maxValid = createInput("A".repeat(50));
      assert.equal(validateName(maxValid), true);
      assert.equal(maxValid.classList.contains("is-invalid"), false);

      const overMax = createInput("A".repeat(51));
      assert.equal(validateName(overMax), false);
      assert.equal(
        errorMessageOf(overMax),
        "Your name must not exceed 50 characters."
      );
    });

    it("accepts Arabic and Latin letters and allowed separators", () => {
      for (const value of [
        "محمد",
        "John",
        "Jean-Luc O'Brien",
        "  Mary  ",
      ]) {
        const input = createInput(value);

        assert.equal(validateName(input), true, `value=${JSON.stringify(value)}`);
        assert.equal(input.classList.contains("is-invalid"), false);
        assert.equal(input.nextElementSibling, null);
      }
    });

    it("rejects invalid characters with invalidName", () => {
      for (const value of ["John123", "John@Doe", "John_Doe", "John."]) {
        const input = createInput(value);

        assert.equal(validateName(input), false, `value=${JSON.stringify(value)}`);
        assert.equal(
          errorMessageOf(input),
          "Your name contains invalid characters."
        );
      }
    });

    it("resolves English and Arabic messages for every rule", () => {
      const cases = [
        ["", "nameRequired"],
        ["A", "nameTooShort"],
        ["A".repeat(51), "nameTooLong"],
        ["John1", "invalidName"],
      ];

      for (const lang of ["en", "ar"]) {
        setLang(lang);

        for (const [value, key] of cases) {
          const expected = t(`validation.${key}`, lang);
          assert.notEqual(expected, `validation.${key}`);
          const input = createInput(value);

          assert.equal(validateName(input), false);
          assert.equal(
            errorMessageOf(input),
            expected,
            `lang=${lang} key=${key}`
          );
        }
      }
    });
  });

  describe("validateEmail", () => {
    it("rejects empty and whitespace-only input with emailRequired", () => {
      for (const value of ["", "   "]) {
        const input = createInput(value);

        assert.equal(validateEmail(input), false);
        assert.equal(input.classList.contains("is-invalid"), true);
        assert.equal(
          errorMessageOf(input),
          "Please enter your email address."
        );
      }
    });

    it("accepts valid email formats", () => {
      for (const value of [
        "user@example.com",
        "first.last+tag@sub.example.co.uk",
        "  user@example.com  ",
      ]) {
        const input = createInput(value);

        assert.equal(validateEmail(input), true, `value=${JSON.stringify(value)}`);
        assert.equal(input.classList.contains("is-invalid"), false);
        assert.equal(input.nextElementSibling, null);
      }
    });

    it("rejects invalid formats and internal whitespace with invalidEmail", () => {
      for (const value of [
        "user@",
        "@example.com",
        "user@example",
        "user@.com",
        "user name@example.com",
        "user@exa mple.com",
        "user@@example.com",
      ]) {
        const input = createInput(value);

        assert.equal(validateEmail(input), false, `value=${JSON.stringify(value)}`);
        assert.equal(
          errorMessageOf(input),
          "Please enter a valid email address."
        );
      }
    });

    it("enforces the 100-character maximum before the format check", () => {
      const maxValid = createInput("a".repeat(88) + "@example.com");
      assert.equal(maxValid.value.length, 100);
      assert.equal(validateEmail(maxValid), true);
      assert.equal(maxValid.classList.contains("is-invalid"), false);

      const overMax = createInput("a".repeat(89) + "@example.com");
      assert.equal(overMax.value.length, 101);
      assert.equal(validateEmail(overMax), false);
      assert.equal(
        errorMessageOf(overMax),
        "Your email address must not exceed 100 characters."
      );

      const overMaxInvalidFormat = createInput("a".repeat(100) + "@");
      assert.equal(overMaxInvalidFormat.value.length, 101);
      assert.equal(validateEmail(overMaxInvalidFormat), false);
      assert.equal(
        errorMessageOf(overMaxInvalidFormat),
        "Your email address must not exceed 100 characters."
      );
    });

    it("resolves English and Arabic messages for every rule", () => {
      const cases = [
        ["", "emailRequired"],
        ["a".repeat(101), "emailTooLong"],
        ["user@example", "invalidEmail"],
      ];

      for (const lang of ["en", "ar"]) {
        setLang(lang);

        for (const [value, key] of cases) {
          const expected = t(`validation.${key}`, lang);
          assert.notEqual(expected, `validation.${key}`);
          const input = createInput(value);

          assert.equal(validateEmail(input), false);
          assert.equal(
            errorMessageOf(input),
            expected,
            `lang=${lang} key=${key}`
          );
        }
      }
    });
  });

  describe("validatePhone", () => {
    it("rejects empty and whitespace-only input with phoneRequired", () => {
      for (const value of ["", "   "]) {
        const input = createInput(value);

        assert.equal(validatePhone(input), false);
        assert.equal(input.classList.contains("is-invalid"), true);
        assert.equal(
          errorMessageOf(input),
          "Please enter your phone number."
        );
      }
    });

    it("accepts valid Egyptian mobile numbers with 01 and +20 prefixes", () => {
      for (const value of [
        "01012345678",
        "01112345678",
        "01212345678",
        "01512345678",
        "+201012345678",
        "+201112345678",
      ]) {
        const input = createInput(value);

        assert.equal(validatePhone(input), true, `value=${JSON.stringify(value)}`);
        assert.equal(input.classList.contains("is-invalid"), false);
        assert.equal(input.nextElementSibling, null);
      }
    });

    it("accepts spaces and hyphens as separators", () => {
      for (const value of [
        "010 1234 5678",
        "010-1234-5678",
        "+20 101 234 5678",
        " 010-1234-5678 ",
      ]) {
        const input = createInput(value);

        assert.equal(validatePhone(input), true, `value=${JSON.stringify(value)}`);
        assert.equal(input.classList.contains("is-invalid"), false);
      }
    });

    it("rejects invalid prefixes, lengths, and characters", () => {
      for (const value of [
        "02012345678",
        "0101234567",
        "010123456789",
        "0101234567a",
        "010.1234.5678",
        "010+12345678",
        "٠١٠١٢٣٤٥٦٧٨",
      ]) {
        const input = createInput(value);

        assert.equal(validatePhone(input), false, `value=${JSON.stringify(value)}`);
        assert.equal(
          errorMessageOf(input),
          "Please enter a valid Egyptian phone number."
        );
      }
    });

    it("resolves English and Arabic messages for every rule", () => {
      const cases = [
        ["", "phoneRequired"],
        ["02012345678", "invalidEgyptianPhone"],
      ];

      for (const lang of ["en", "ar"]) {
        setLang(lang);

        for (const [value, key] of cases) {
          const expected = t(`validation.${key}`, lang);
          assert.notEqual(expected, `validation.${key}`);
          const input = createInput(value);

          assert.equal(validatePhone(input), false);
          assert.equal(
            errorMessageOf(input),
            expected,
            `lang=${lang} key=${key}`
          );
        }
      }
    });
  });

  describe("shared behavior", () => {
    it("valid input calls clearError and removes the previous error state", () => {
      const cases = [
        [validateName, "", "Jane"],
        [validateEmail, "", "user@example.com"],
        [validatePhone, "", "01012345678"],
      ];

      for (const [validate, invalidValue, validValue] of cases) {
        const input = createInput(invalidValue);

        assert.equal(validate(input), false);
        assert.equal(input.classList.contains("is-invalid"), true);
        assert.equal(input.nextElementSibling.tagName, "DIV");

        input.value = validValue;
        assert.equal(validate(input), true);
        assert.equal(input.classList.contains("is-invalid"), false);
        assert.equal(input.nextElementSibling, null);
        assert.deepEqual(input.parentNode.children, [input]);
      }
    });

    it("invalid input shows one exact .validation-error and does not stack", () => {
      const input = createInput("user@example");

      validateEmail(input);
      const firstError = input.nextElementSibling;
      input.value = "";
      validateEmail(input);
      const secondError = input.nextElementSibling;

      assert.equal(firstError.className, "validation-error");
      assert.equal(firstError.tagName, "DIV");
      assert.equal(firstError.textContent, "Please enter a valid email address.");
      assert.equal(secondError.className, "validation-error");
      assert.equal(secondError.tagName, "DIV");
      assert.equal(secondError.textContent, "Please enter your email address.");
      assert.equal(secondError.parentNode, input.parentNode);
      assert.deepEqual(input.parentNode.children, [input, secondError]);
      assert.equal(firstError.parentNode, null);
    });

    it("does not access or modify localStorage", () => {
      storage.setItem("seed-key", "seed-value");
      const before = storage.dump();
      const calls = [];
      const originalStorage = globalThis.localStorage;
      const spyStorage = {
        get length() {
          calls.push("length");
          return originalStorage.length;
        },
        key(index) {
          calls.push("key");
          return originalStorage.key(index);
        },
        getItem(key) {
          calls.push("getItem");
          return originalStorage.getItem(key);
        },
        setItem(key, value) {
          calls.push("setItem");
          originalStorage.setItem(key, value);
        },
        removeItem(key) {
          calls.push("removeItem");
          originalStorage.removeItem(key);
        },
        clear() {
          calls.push("clear");
          originalStorage.clear();
        },
      };

      Object.defineProperty(globalThis, "localStorage", {
        value: spyStorage,
        configurable: true,
        writable: true,
      });

      for (const lang of ["en", "ar"]) {
        setLang(lang);
        validateName(createInput("John"));
        validateName(createInput(""));
        validateEmail(createInput("user@example.com"));
        validateEmail(createInput(""));
        validatePhone(createInput("01012345678"));
        validatePhone(createInput(""));
      }

      assert.deepEqual(calls, []);
      assert.deepEqual(storage.dump(), before);
      assert.equal(storage.getItem("seed-key"), "seed-value");
    });

    it("preserves the existing exception contract for invalid inputs", () => {
      for (const validate of [validateName, validateEmail, validatePhone]) {
        assert.throws(() => validate(null), TypeError);
        assert.throws(() => validate(undefined), TypeError);
        assert.throws(() => validate({}), TypeError);
        assert.throws(() => validate({ value: 42 }), TypeError);
        assert.throws(() => validate({ value: null }), TypeError);
        assert.throws(() => validate(), TypeError);
      }

      assert.equal(createInput("").value, "");
    });

    it("does not mutate input attributes and only toggles is-invalid", () => {
      const input = createInput("John1");
      input.setAttribute("id", "name");
      input.setAttribute("type", "text");
      const attributesBefore = structuredClone(input.attributes);
      const setAttributeCallsBefore = input.setAttributeCalls.length;

      validateName(input);

      assert.equal(input.classList.contains("is-invalid"), true);
      assert.deepEqual(input.attributes, attributesBefore);
      assert.equal(input.setAttributeCalls.length, setAttributeCallsBefore);

      input.value = "John";
      validateName(input);

      assert.equal(input.classList.contains("is-invalid"), false);
      assert.deepEqual(input.attributes, attributesBefore);
      assert.equal(input.setAttributeCalls.length, setAttributeCallsBefore);
    });

    it("resolves exact Arabic and English dictionary messages", () => {
      setLang("en");
      const enInput = createInput("");
      validateName(enInput);
      assert.equal(errorMessageOf(enInput), "Please enter your full name.");

      setLang("ar");
      const arName = createInput("");
      validateName(arName);
      assert.equal(errorMessageOf(arName), "من فضلك أدخل اسمك الكامل.");

      const arEmail = createInput("");
      validateEmail(arEmail);
      assert.equal(errorMessageOf(arEmail), "من فضلك أدخل بريدك الإلكتروني.");

      const arPhone = createInput("");
      validatePhone(arPhone);
      assert.equal(errorMessageOf(arPhone), "من فضلك أدخل رقم هاتفك.");

      const arInvalidEmail = createInput("user@example");
      validateEmail(arInvalidEmail);
      assert.equal(
        errorMessageOf(arInvalidEmail),
        "من فضلك أدخل بريدًا إلكترونيًا صحيحًا."
      );

      const arInvalidPhone = createInput("02012345678");
      validatePhone(arInvalidPhone);
      assert.equal(
        errorMessageOf(arInvalidPhone),
        "من فضلك أدخل رقم هاتف مصري صحيح."
      );
    });
  });
});
