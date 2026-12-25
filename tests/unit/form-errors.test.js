import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { clearError, showError } from "../../js/form-errors.js";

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

describe("form-errors helpers", () => {
  let hadOwnDocument;
  let originalDocument;
  let createdElements;

  beforeEach(() => {
    createdElements = [];
    hadOwnDocument = Object.hasOwn(globalThis, "document");
    originalDocument = globalThis.document;
    globalThis.document = {
      createElement(tagName) {
        const element = createFakeElement(tagName);
        createdElements.push(element);
        return element;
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

  it("showError adds is-invalid, inserts one div.validation-error immediately after the input, and sets exact textContent", () => {
    const label = createFakeElement("label");
    const input = createFakeElement("input");
    const trailing = createFakeElement("span");
    const parent = createParent(label, input, trailing);

    const result = showError(input, "Full name is required.");

    assert.equal(result, undefined);
    assert.equal(input.classList.contains("is-invalid"), true);
    assert.equal(createdElements.length, 1);
    const error = input.nextElementSibling;
    assert.equal(error, createdElements[0]);
    assert.equal(error.tagName, "DIV");
    assert.equal(error.className, "validation-error");
    assert.equal(error.textContent, "Full name is required.");
    assert.deepEqual(parent.children, [label, input, error, trailing]);
    assert.equal(error.nextElementSibling, trailing);
    assert.deepEqual(input.insertAdjacentCalls, ["afterend"]);
  });

  it("keeps HTML-like messages as literal textContent without creating markup", () => {
    const input = createFakeElement("input");
    const parent = createParent(input);
    const message = '<img src=x onerror="alert(1)"> & <b>bold</b> &amp;';

    showError(input, message);

    const error = input.nextElementSibling;
    assert.equal(error.textContent, message);
    assert.equal(error.tagName, "DIV");
    assert.deepEqual(parent.children, [input, error]);
  });

  it("repeated showError calls replace the previous adjacent validation error instead of stacking", () => {
    const input = createFakeElement("input");
    const trailing = createFakeElement("span");
    const parent = createParent(input, trailing);

    showError(input, "First error");
    const firstError = input.nextElementSibling;
    showError(input, "Second error");
    const secondError = input.nextElementSibling;
    showError(input, "Third error");

    const errorDivs = parent.children.filter(
      (el) => el.tagName === "DIV" && el.classList.contains("validation-error")
    );
    assert.equal(errorDivs.length, 1);
    assert.equal(input.nextElementSibling, errorDivs[0]);
    assert.equal(errorDivs[0].textContent, "Third error");
    assert.equal(firstError.parentNode, null);
    assert.equal(secondError.parentNode, null);
    assert.deepEqual(input.insertAdjacentCalls, ["afterend", "afterend", "afterend"]);
  });

  it("clearError removes is-invalid and the adjacent .validation-error", () => {
    const input = createFakeElement("input");
    const trailing = createFakeElement("span");
    const parent = createParent(input, trailing);
    showError(input, "Required");
    const error = input.nextElementSibling;
    assert.equal(input.classList.contains("is-invalid"), true);

    clearError(input);

    assert.equal(input.classList.contains("is-invalid"), false);
    assert.equal(error.parentNode, null);
    assert.deepEqual(parent.children, [input, trailing]);
    assert.equal(input.nextElementSibling, trailing);
  });

  it("clearError preserves a non-matching next sibling", () => {
    for (const className of ["help-text", "validation-error-extra"]) {
      const input = createFakeElement("input");
      input.classList.add("is-invalid");
      const sibling = createFakeElement("div");
      sibling.className = className;
      const parent = createParent(input, sibling);

      clearError(input);

      assert.equal(input.classList.contains("is-invalid"), false);
      assert.equal(sibling.parentNode, parent);
      assert.deepEqual(parent.children, [input, sibling]);
      assert.equal(input.nextElementSibling, sibling);
    }
  });

  it("clearError handles a null nextElementSibling without throwing", () => {
    const input = createFakeElement("input");
    input.classList.add("is-invalid");
    createParent(input);
    assert.equal(input.nextElementSibling, null);

    assert.doesNotThrow(() => clearError(input));
    assert.equal(input.classList.contains("is-invalid"), false);
    assert.equal(input.nextElementSibling, null);
  });

  it("neither helper changes input or error-element attributes", () => {
    const input = createFakeElement("input");
    input.setAttribute("id", "name");
    input.setAttribute("type", "text");
    input.setAttribute("aria-required", "true");
    createParent(input);

    const beforeInputAttributes = structuredClone(input.attributes);
    const beforeSetAttributeCallCount = input.setAttributeCalls.length;

    showError(input, "Required");
    const error = input.nextElementSibling;

    assert.deepEqual(input.attributes, beforeInputAttributes);
    assert.equal(input.setAttributeCalls.length, beforeSetAttributeCallCount);
    assert.deepEqual(error.attributes, {});
    assert.equal(error.getAttribute("id"), null);
    assert.equal(error.getAttribute("aria-invalid"), null);

    clearError(input);

    assert.deepEqual(input.attributes, beforeInputAttributes);
    assert.equal(input.setAttributeCalls.length, beforeSetAttributeCallCount);
    assert.deepEqual(error.attributes, {});
  });
});
