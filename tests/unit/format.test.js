import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { escapeHTML, formatPrice } from "../../js/format.js";

describe("formatPrice", () => {
  it("formats numeric and decimal values to two decimal places", () => {
    assert.equal(formatPrice(19), "$19.00");
    assert.equal(formatPrice(7.6), "$7.60");
    assert.equal(formatPrice(19.999), "$20.00");
    assert.equal(formatPrice(1.005), "$1.00");
  });

  it("formats negative, zero, null, and non-numeric values exactly as Number().toFixed(2) does", () => {
    assert.equal(formatPrice(-10), "$-10.00");
    assert.equal(formatPrice(0), "$0.00");
    assert.equal(formatPrice(null), "$0.00");
    assert.equal(formatPrice(""), "$0.00");
    assert.equal(formatPrice(undefined), "$NaN");
    assert.equal(formatPrice("abc"), "$NaN");
  });
});

describe("escapeHTML", () => {
  it("escapes HTML tags, ampersands, double quotes, and apostrophes", () => {
    assert.equal(
      escapeHTML('<a href="x">Tom &amp; \'Jerry\'</a>'),
      "&lt;a href=&quot;x&quot;&gt;Tom &amp;amp; &#039;Jerry&#039;&lt;/a&gt;"
    );
    assert.equal(escapeHTML('"Hello" & \'world\''), "&quot;Hello&quot; &amp; &#039;world&#039;");
  });

  it("escapes ampersands first so existing entities are not double-decoded", () => {
    assert.equal(escapeHTML("&lt;"), "&amp;lt;");
    assert.equal(escapeHTML("&amp;"), "&amp;amp;");
  });

  it("neutralizes an injection-like string", () => {
    const input = `<img src=x onerror="alert('xss')">`;
    assert.equal(
      escapeHTML(input),
      "&lt;img src=x onerror=&quot;alert(&#039;xss&#039;)&quot;&gt;"
    );
  });

  it("preserves String(value) coercion for null, zero, and empty string", () => {
    assert.equal(escapeHTML(null), "null");
    assert.equal(escapeHTML(0), "0");
    assert.equal(escapeHTML(""), "");
  });
});
