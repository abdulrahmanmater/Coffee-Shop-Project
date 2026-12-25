import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { clearFieldError, showFieldError } from "../../js/field-errors.js";

function createFakeElement({ className = "", style = {}, attributes = {} } = {}) {
  const classes = new Set();

  const element = {
    textContent: "",
    style: { ...style },
    attributes: { ...attributes },
    attributeMutations: [],
    setAttributeCalls: [],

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

    setAttribute(name, value) {
      element.setAttributeCalls.push({ name, value: String(value) });
      element.attributeMutations.push(name);
      element.attributes[name] = String(value);
    },

    getAttribute(name) {
      return Object.hasOwn(element.attributes, name)
        ? element.attributes[name]
        : null;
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

  element.className = className;

  return element;
}

function snapshot(element) {
  return {
    textContent: element.textContent,
    style: { ...element.style },
    attributes: { ...element.attributes },
    className: element.className,
    attributeMutations: [...element.attributeMutations],
    setAttributeCalls: [...element.setAttributeCalls],
  };
}

describe("field-errors helpers", () => {
  let hadOwnDocument;
  let originalDocument;
  let documentCalls;

  beforeEach(() => {
    hadOwnDocument = Object.hasOwn(globalThis, "document");
    originalDocument = globalThis.document;
    documentCalls = [];
    globalThis.document = {
      getElementById(id) {
        documentCalls.push({ method: "getElementById", id });
        return null;
      },
      querySelector(selector) {
        documentCalls.push({ method: "querySelector", selector });
        return null;
      },
      createElement(tagName) {
        documentCalls.push({ method: "createElement", tagName });
        return createFakeElement();
      },
    };
  });

  afterEach(() => {
    if (hadOwnDocument) {
      globalThis.document = originalDocument;
    } else {
      delete globalThis.document;
    }
  });

  it("updates an existing error element's exact textContent, display, and input class on show", () => {
    const input = createFakeElement({ className: "form-control" });
    const errorElement = createFakeElement({
      className: "invalid-feedback",
      style: { display: "none" },
    });
    errorElement.textContent = "previous message";

    const result = showFieldError(input, errorElement, "Email is required.");

    assert.equal(result, undefined);
    assert.equal(input.classList.contains("is-invalid"), true);
    assert.equal(errorElement.textContent, "Email is required.");
    assert.equal(errorElement.style.display, "block");
    assert.equal(errorElement.className, "invalid-feedback");
  });

  it("keeps HTML-like messages as literal textContent", () => {
    const input = createFakeElement({ className: "form-control" });
    const errorElement = createFakeElement({
      className: "invalid-feedback",
      style: { display: "none" },
    });
    const message = '<img src=x onerror="alert(1)"> & <b>bad</b>';

    showFieldError(input, errorElement, message);

    assert.equal(errorElement.textContent, message);
    assert.equal(errorElement.style.display, "block");
    assert.equal(documentCalls.some(call => call.method === "createElement"), false);
  });

  it("empties textContent, sets display to none, and removes is-invalid on clear", () => {
    const input = createFakeElement({ className: "form-control" });
    const errorElement = createFakeElement({
      className: "invalid-feedback",
      style: { display: "none" },
    });

    showFieldError(input, errorElement, "Password is too short.");
    const result = clearFieldError(input, errorElement);

    assert.equal(result, undefined);
    assert.equal(input.classList.contains("is-invalid"), false);
    assert.equal(errorElement.textContent, "");
    assert.equal(errorElement.style.display, "none");
  });

  it("preserves existing input classes and error-element classes across show and clear", () => {
    const input = createFakeElement({ className: "form-control is-valid" });
    const errorElement = createFakeElement({
      className: "invalid-feedback custom-error",
      style: { display: "none" },
    });

    showFieldError(input, errorElement, "Name is required.");
    assert.equal(input.classList.contains("form-control"), true);
    assert.equal(input.classList.contains("is-valid"), true);
    assert.equal(input.classList.contains("is-invalid"), true);
    assert.equal(errorElement.className, "invalid-feedback custom-error");

    clearFieldError(input, errorElement);
    assert.equal(input.classList.contains("form-control"), true);
    assert.equal(input.classList.contains("is-valid"), true);
    assert.equal(input.classList.contains("is-invalid"), false);
    assert.equal(errorElement.className, "invalid-feedback custom-error");
  });

  it("matches original null/missing argument TypeError and partial-mutation order", () => {
    const showInput = createFakeElement({ className: "form-control" });
    assert.throws(() => showFieldError(showInput, null, "msg"), TypeError);
    assert.equal(showInput.classList.contains("is-invalid"), true);

    const clearInput = createFakeElement({ className: "form-control is-invalid" });
    assert.throws(() => clearFieldError(clearInput, undefined), TypeError);
    assert.equal(clearInput.classList.contains("is-invalid"), false);

    const untouchedError = createFakeElement({
      className: "invalid-feedback",
      style: { display: "block" },
    });
    untouchedError.textContent = "keep me";
    const beforeNullInput = snapshot(untouchedError);
    assert.throws(() => showFieldError(null, untouchedError, "new"), TypeError);
    assert.deepEqual(snapshot(untouchedError), beforeNullInput);

    assert.throws(() => clearFieldError(undefined, untouchedError), TypeError);
    assert.deepEqual(snapshot(untouchedError), beforeNullInput);

    assert.throws(() => showFieldError(), TypeError);
    assert.throws(() => clearFieldError(), TypeError);
  });

  it("leaves existing attributes and non-display inline styles unchanged", () => {
    const input = createFakeElement({
      className: "form-control",
      attributes: {
        id: "email",
        type: "email",
        "aria-label": "Email address",
        "aria-describedby": "emailError",
      },
      style: { backgroundColor: "white" },
    });
    const errorElement = createFakeElement({
      className: "invalid-feedback",
      style: { display: "none", marginTop: "0.5rem", color: "red" },
      attributes: { "data-field": "email" },
    });

    const inputAttrsBefore = { ...input.attributes };
    const inputStyleBefore = { ...input.style };
    const errorAttrsBefore = { ...errorElement.attributes };

    showFieldError(input, errorElement, "Invalid email");
    assert.deepEqual(input.attributes, inputAttrsBefore);
    assert.deepEqual(input.style, inputStyleBefore);
    assert.equal(Object.hasOwn(input.attributes, "aria-invalid"), false);
    assert.equal(input.setAttributeCalls.length, 0);
    assert.equal(errorElement.style.display, "block");
    assert.equal(errorElement.style.marginTop, "0.5rem");
    assert.equal(errorElement.style.color, "red");
    assert.deepEqual(errorElement.attributes, errorAttrsBefore);
    assert.equal(errorElement.setAttributeCalls.length, 0);

    clearFieldError(input, errorElement);
    assert.deepEqual(input.attributes, inputAttrsBefore);
    assert.deepEqual(input.style, inputStyleBefore);
    assert.equal(errorElement.style.display, "none");
    assert.equal(errorElement.style.marginTop, "0.5rem");
    assert.equal(errorElement.style.color, "red");
    assert.deepEqual(errorElement.attributes, errorAttrsBefore);
    assert.equal(input.attributeMutations.length, 0);
    assert.equal(errorElement.attributeMutations.length, 0);
  });

  it("leaves unrelated fields and general form-message elements untouched", () => {
    const targetInput = createFakeElement({ className: "form-control" });
    const targetError = createFakeElement({
      className: "invalid-feedback",
      style: { display: "none" },
    });

    const otherInput = createFakeElement({ className: "form-control is-invalid" });
    const otherError = createFakeElement({
      className: "invalid-feedback",
      style: { display: "block" },
    });
    otherError.textContent = "Other field error";

    const formMessage = createFakeElement({ className: "auth-message auth-message-error" });
    formMessage.textContent = "Invalid email or password.";
    formMessage.attributes.role = "alert";
    formMessage.attributes["aria-live"] = "polite";

    const otherInputBefore = snapshot(otherInput);
    const otherErrorBefore = snapshot(otherError);
    const formBefore = snapshot(formMessage);

    showFieldError(targetInput, targetError, "Target error");
    clearFieldError(targetInput, targetError);

    assert.deepEqual(snapshot(otherInput), otherInputBefore);
    assert.deepEqual(snapshot(otherError), otherErrorBefore);
    assert.deepEqual(snapshot(formMessage), formBefore);
  });

  it("performs no DOM lookups or element creation", () => {
    const input = createFakeElement({ className: "form-control" });
    const errorElement = createFakeElement({
      className: "invalid-feedback",
      style: { display: "none" },
    });

    showFieldError(input, errorElement, "Message");
    clearFieldError(input, errorElement);

    assert.deepEqual(documentCalls, []);
  });
});
