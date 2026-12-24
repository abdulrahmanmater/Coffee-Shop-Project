import { test, expect } from "@playwright/test";

import {
  CART_KEY,
  COUPON_KEY,
  ESPRESSO_250_WHOLE,
  HOUSE_BLEND_250_WHOLE,
  captureNextDialog,
  makeCartItem,
  readStoredJson,
  readStoredValue,
  seedStorage,
  waitForShell,
} from "./helpers.js";

const ORDER_SUCCESS_TITLE = "Order Placed Successfully";
const ORDER_SUCCESS_MESSAGE =
  "Thank you for your order. We have received your request successfully.";

async function openCheckout(page, { items, coupon, rawCart } = {}) {
  const entries = {};

  if (rawCart !== undefined) {
    entries[CART_KEY] = rawCart;
  } else if (items !== undefined) {
    entries[CART_KEY] = items;
  }

  if (coupon !== undefined) {
    entries[COUPON_KEY] = coupon;
  }

  await seedStorage(page, entries);
  await page.goto("/checkout.html");
  await waitForShell(page);
}

async function fillValidCheckoutForm(page) {
  await page.locator("#firstName").fill("John");
  await page.locator("#lastName").fill("Doe");
  await page.locator("#country").selectOption("EG");
  await page.locator("#streetAddress").fill("12 Main Street");
  await page.locator("#city").fill("Cairo");
  await page.locator("#state").selectOption("cairo");
  await page.locator("#zipCode").fill("12345");
  await page.locator("#checkoutPhone").fill("01012345678");
  await page.locator("#checkoutEmail").fill("john@example.com");
}

test.describe("checkout page", () => {
  test("empty cart shows the empty order state, zero totals, and a disabled submit button", async ({
    page,
  }) => {
    await openCheckout(page, { coupon: "mai20" });

    await expect(page.locator(".checkout-empty-order")).toBeVisible();
    await expect(page.locator(".checkout-empty-order-text")).toHaveText(
      "Your cart is empty.",
    );
    await expect(
      page.locator('.checkout-empty-order-link[href="shop.html"]'),
    ).toBeVisible();
    await expect(page.locator("#checkoutSubtotal")).toHaveText("$0.00");
    await expect(page.locator("#checkoutShipping")).toHaveText("$0.00");
    await expect(page.locator("#checkoutTotal")).toHaveText("$0.00");
    await expect(page.locator(".checkout-submit-btn")).toBeDisabled();
    await expect(page.locator(".checkout-summary-item")).toHaveCount(0);

    // Stale coupons are cleared when the order is empty.
    expect(await readStoredValue(page, COUPON_KEY)).toBeNull();
  });

  test("renders order items, subtotal, shipping, and total without a coupon", async ({
    page,
  }) => {
    await openCheckout(page, {
      items: [
        makeCartItem(HOUSE_BLEND_250_WHOLE, 2),
        makeCartItem(ESPRESSO_250_WHOLE, 1),
      ],
    });

    const summaryItems = page.locator(".checkout-summary-item");

    await expect(summaryItems).toHaveCount(2);

    await expect(summaryItems.nth(0).locator(".checkout-summary-title")).toContainText(
      "House Blend",
    );
    await expect(summaryItems.nth(0).locator(".checkout-summary-quantity")).toHaveText(
      "×2",
    );
    await expect(
      summaryItems.nth(0).locator(".checkout-summary-item-price"),
    ).toHaveText("$38.00");

    await expect(summaryItems.nth(1).locator(".checkout-summary-title")).toContainText(
      "Espresso Roast",
    );
    await expect(summaryItems.nth(1).locator(".checkout-summary-quantity")).toHaveText(
      "×1",
    );
    await expect(
      summaryItems.nth(1).locator(".checkout-summary-item-price"),
    ).toHaveText("$15.00");

    await expect(page.locator("#checkoutSubtotal")).toHaveText("$53.00");
    await expect(page.locator("#checkoutShipping")).toHaveText("$5.00");
    await expect(page.locator("#checkoutDiscountRow")).toBeHidden();
    await expect(page.locator("#checkoutTotal")).toHaveText("$58.00");
    await expect(page.locator(".checkout-submit-btn")).toBeEnabled();
  });

  test("applies a valid coupon to the checkout totals", async ({ page }) => {
    await openCheckout(page, {
      items: [makeCartItem(HOUSE_BLEND_250_WHOLE, 2)],
      coupon: "mai20",
    });

    await expect(page.locator("#checkoutSubtotal")).toHaveText("$38.00");
    await expect(page.locator("#checkoutDiscountRow")).toBeVisible();
    await expect(page.locator("#checkoutDiscount")).toHaveText("-$7.60");
    await expect(page.locator("#checkoutShipping")).toHaveText("$5.00");
    await expect(page.locator("#checkoutTotal")).toHaveText("$35.40");
  });

  test("ignores an invalid stored coupon", async ({ page }) => {
    await openCheckout(page, {
      items: [makeCartItem(HOUSE_BLEND_250_WHOLE, 2)],
      coupon: "not-a-coupon",
    });

    await expect(page.locator("#checkoutDiscountRow")).toBeHidden();
    await expect(page.locator("#checkoutSubtotal")).toHaveText("$38.00");
    await expect(page.locator("#checkoutTotal")).toHaveText("$43.00");
  });

  test("ignores stale totalPrice values and drops malformed cart entries", async ({
    page,
  }) => {
    await openCheckout(page, {
      rawCart: JSON.stringify([
        {
          ...makeCartItem(HOUSE_BLEND_250_WHOLE, 2),
          totalPrice: 99999,
        },
        {
          ...makeCartItem(ESPRESSO_250_WHOLE, 1),
          productId: 999,
        },
        null,
      ]),
    });

    await expect(page.locator(".checkout-summary-item")).toHaveCount(1);
    await expect(page.locator("#checkoutSubtotal")).toHaveText("$38.00");
    await expect(page.locator("#checkoutTotal")).toHaveText("$43.00");

    const storedCart = await readStoredJson(page, CART_KEY);

    expect(storedCart).toEqual([
      {
        ...HOUSE_BLEND_250_WHOLE,
        quantity: 2,
        totalPrice: 38,
      },
    ]);
  });

  test("blocks submission when required fields are empty and keeps the cart", async ({
    page,
  }) => {
    await openCheckout(page, {
      items: [makeCartItem(HOUSE_BLEND_250_WHOLE, 1)],
    });

    await page.locator(".checkout-submit-btn").click();

    await expect(page.locator("#firstName")).toHaveClass(/is-invalid/);
    await expect(page.locator("#firstName")).toBeFocused();
    await expect(page.locator(".validation-error").first()).toHaveText(
      "Please enter your full name.",
    );
    await expect(page.locator(".swal2-popup")).toHaveCount(0);
    await expect(page.locator(".checkout-summary-item")).toHaveCount(1);
    expect(await readStoredJson(page, CART_KEY)).toHaveLength(1);
  });

  test("validates zip code, phone, and email formats before submitting", async ({
    page,
  }) => {
    await openCheckout(page, {
      items: [makeCartItem(HOUSE_BLEND_250_WHOLE, 1)],
    });

    await fillValidCheckoutForm(page);
    await page.locator("#zipCode").fill("12");
    await page.locator("#checkoutPhone").fill("12345");
    await page.locator("#checkoutEmail").fill("not-an-email");

    await page.locator(".checkout-submit-btn").click();

    await expect(page.locator("#zipCode")).toHaveClass(/is-invalid/);
    await expect(page.locator("#checkoutPhone")).toHaveClass(/is-invalid/);
    await expect(page.locator("#checkoutEmail")).toHaveClass(/is-invalid/);
    await expect(page.locator(".validation-error")).toHaveText([
      "Please enter a valid ZIP code.",
      "Please enter a valid Egyptian phone number.",
      "Please enter a valid email address.",
    ]);
    await expect(page.locator(".swal2-popup")).toHaveCount(0);
    expect(await readStoredJson(page, CART_KEY)).toHaveLength(1);
  });

  test("confirmed order clears the cart and coupon and shows the empty order state", async ({
    page,
  }) => {
    await openCheckout(page, {
      items: [makeCartItem(HOUSE_BLEND_250_WHOLE, 2)],
      coupon: "mai20",
    });

    await fillValidCheckoutForm(page);
    await page.locator(".checkout-submit-btn").click();

    await expect(page.locator(".swal2-popup")).toBeVisible();
    await expect(page.locator(".swal2-title")).toHaveText(ORDER_SUCCESS_TITLE);
    await expect(page.locator(".swal2-html-container")).toHaveText(
      ORDER_SUCCESS_MESSAGE,
    );
    await expect(page.locator(".swal2-confirm")).toHaveText("Continue");

    // Nothing is cleared until the user confirms.
    await expect(page.locator(".checkout-submit-btn")).toBeDisabled();
    expect(await readStoredJson(page, CART_KEY)).toHaveLength(1);
    expect(await readStoredValue(page, COUPON_KEY)).toBe("mai20");

    await page.locator(".swal2-confirm").click();

    await expect(page.locator(".checkout-empty-order")).toBeVisible();
    await expect(page.locator(".checkout-empty-order-text")).toHaveText(
      "Your cart is empty.",
    );
    await expect(page.locator(".checkout-summary-item")).toHaveCount(0);
    await expect(page.locator("#checkoutSubtotal")).toHaveText("$0.00");
    await expect(page.locator("#checkoutShipping")).toHaveText("$0.00");
    await expect(page.locator("#checkoutTotal")).toHaveText("$0.00");
    await expect(page.locator(".checkout-submit-btn")).toBeDisabled();
    expect(await readStoredValue(page, CART_KEY)).toBeNull();
    expect(await readStoredValue(page, COUPON_KEY)).toBeNull();
  });

  test("dismissing the confirmation with Escape keeps the cart and allows a retry", async ({
    page,
  }) => {
    await openCheckout(page, {
      items: [makeCartItem(HOUSE_BLEND_250_WHOLE, 2)],
    });

    await fillValidCheckoutForm(page);
    await page.locator(".checkout-submit-btn").click();
    await expect(page.locator(".swal2-popup")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.locator(".swal2-popup")).toBeHidden();

    await expect(page.locator(".checkout-submit-btn")).toBeEnabled();
    await expect(page.locator(".checkout-summary-item")).toHaveCount(1);
    expect(await readStoredJson(page, CART_KEY)).toHaveLength(1);

    // Retrying works and confirms the order.
    await page.locator(".checkout-submit-btn").click();
    await expect(page.locator(".swal2-popup")).toBeVisible();
    await page.locator(".swal2-confirm").click();
    await expect(page.locator(".checkout-empty-order")).toBeVisible();
    expect(await readStoredValue(page, CART_KEY)).toBeNull();
  });

  test("dismissing the confirmation by clicking the backdrop keeps the cart", async ({
    page,
  }) => {
    await openCheckout(page, {
      items: [makeCartItem(HOUSE_BLEND_250_WHOLE, 2)],
    });

    await fillValidCheckoutForm(page);
    await page.locator(".checkout-submit-btn").click();
    await expect(page.locator(".swal2-popup")).toBeVisible();

    await page.mouse.click(5, 5);
    await expect(page.locator(".swal2-popup")).toBeHidden();

    await expect(page.locator(".checkout-submit-btn")).toBeEnabled();
    await expect(page.locator(".checkout-summary-item")).toHaveCount(1);
    expect(await readStoredJson(page, CART_KEY)).toHaveLength(1);
  });

  test("rapid repeated submissions open only one confirmation dialog", async ({
    page,
  }) => {
    await openCheckout(page, {
      items: [makeCartItem(HOUSE_BLEND_250_WHOLE, 1)],
    });

    await fillValidCheckoutForm(page);

    await page.evaluate(() => {
      window.__swalCalls = 0;

      const originalFire = window.Swal.fire.bind(window.Swal);

      window.Swal.fire = (...args) => {
        window.__swalCalls += 1;
        return originalFire(...args);
      };
    });

    await page.evaluate(() => {
      const form = document.getElementById("checkoutForm");

      form.requestSubmit();
      form.requestSubmit();
    });

    await expect.poll(() => page.evaluate(() => window.__swalCalls)).toBe(1);
    await expect(page.locator(".swal2-popup")).toBeVisible();

    await page.locator(".swal2-confirm").click();
    await expect(page.locator(".checkout-empty-order")).toBeVisible();
    expect(await page.evaluate(() => window.__swalCalls)).toBe(1);
    expect(await readStoredValue(page, CART_KEY)).toBeNull();
  });

  test("a rejected confirmation promise keeps the cart and unlocks submission", async ({
    page,
  }) => {
    await openCheckout(page, {
      items: [makeCartItem(HOUSE_BLEND_250_WHOLE, 1)],
    });

    await fillValidCheckoutForm(page);

    await page.evaluate(() => {
      window.__rejectCalls = 0;
      window.__originalSwal = window.Swal;

      window.Swal = {
        fire: () => {
          window.__rejectCalls += 1;
          return Promise.reject(new Error("dialog failed"));
        },
      };
    });

    await page.locator(".checkout-submit-btn").click();

    await expect.poll(() => page.evaluate(() => window.__rejectCalls)).toBe(1);
    await expect(page.locator(".checkout-submit-btn")).toBeEnabled();
    await expect(page.locator(".checkout-summary-item")).toHaveCount(1);
    await expect(page.locator(".checkout-empty-order")).toHaveCount(0);
    expect(await readStoredJson(page, CART_KEY)).toHaveLength(1);

    // Restoring the real dialog lets the user retry successfully.
    await page.evaluate(() => {
      window.Swal = window.__originalSwal;
    });

    await page.locator(".checkout-submit-btn").click();
    await expect(page.locator(".swal2-popup")).toBeVisible();
    await page.locator(".swal2-confirm").click();
    await expect(page.locator(".checkout-empty-order")).toBeVisible();
    expect(await readStoredValue(page, CART_KEY)).toBeNull();
  });

  test("a synchronous dialog failure keeps the cart and unlocks submission", async ({
    page,
  }) => {
    await openCheckout(page, {
      items: [makeCartItem(HOUSE_BLEND_250_WHOLE, 1)],
    });

    await fillValidCheckoutForm(page);

    await page.evaluate(() => {
      window.__throwCalls = 0;

      window.Swal = {
        fire: () => {
          window.__throwCalls += 1;
          throw new Error("sync failure");
        },
      };
    });

    await page.locator(".checkout-submit-btn").click();

    await expect.poll(() => page.evaluate(() => window.__throwCalls)).toBe(1);
    await expect(page.locator(".checkout-submit-btn")).toBeEnabled();
    await expect(page.locator(".checkout-summary-item")).toHaveCount(1);
    await expect(page.locator(".checkout-empty-order")).toHaveCount(0);
    expect(await readStoredJson(page, CART_KEY)).toHaveLength(1);
  });

  test("falls back to an alert when SweetAlert2 is unavailable and completes the order", async ({
    page,
  }) => {
    await page.route("**/sweetalert2@11*", (route) => route.abort());

    await openCheckout(page, {
      items: [makeCartItem(HOUSE_BLEND_250_WHOLE, 1)],
      coupon: "mai20",
    });

    await fillValidCheckoutForm(page);

    const dialog = captureNextDialog(page);

    await page.locator(".checkout-submit-btn").click();

    await expect
      .poll(() => dialog.message)
      .toBe(`${ORDER_SUCCESS_TITLE}\n\n${ORDER_SUCCESS_MESSAGE}`);

    await expect(page.locator(".checkout-empty-order")).toBeVisible();
    expect(await readStoredValue(page, CART_KEY)).toBeNull();
    expect(await readStoredValue(page, COUPON_KEY)).toBeNull();
  });

  test("syncs coupon changes from another tab into the checkout summary", async ({
    page,
  }) => {
    await openCheckout(page, {
      items: [makeCartItem(HOUSE_BLEND_250_WHOLE, 2)],
    });

    await expect(page.locator("#checkoutTotal")).toHaveText("$43.00");

    const cartPage = await page.context().newPage();

    await cartPage.goto("/cart.html");
    await expect(cartPage.locator("#cartSubtotal")).toHaveText("$38.00");

    const dialog = captureNextDialog(cartPage);

    await cartPage.locator("#couponInput").fill("mai20");
    await cartPage.locator("#applyCouponBtn").click();

    await expect
      .poll(() => dialog.message)
      .toBe("Coupon applied successfully! 20% discount added.");

    await expect(page.locator("#checkoutDiscountRow")).toBeVisible();
    await expect(page.locator("#checkoutDiscount")).toHaveText("-$7.60");
    await expect(page.locator("#checkoutTotal")).toHaveText("$35.40");

    await cartPage.close();
  });
});
