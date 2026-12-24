import { test, expect } from "@playwright/test";

import {
  CART_KEY,
  COUPON_KEY,
  ESPRESSO_250_WHOLE,
  HOUSE_BLEND_250_GROUND,
  HOUSE_BLEND_250_WHOLE,
  addProductFromUi,
  captureNextDialog,
  makeCartItem,
  readStoredJson,
  readStoredValue,
  seedStorage,
  waitForShell,
} from "./helpers.js";

test.describe("product page cart integration", () => {
  test("adds a product with the selected variant and shows it in the cart", async ({
    page,
  }) => {
    await page.goto("/product.html?id=1");
    await expect(page.locator("#add-to-cart")).toBeDisabled();
    await expect(page.locator("#add-to-cart")).toHaveText("Select Options");

    await page.locator('button[data-size="250g"]').click();
    await page.locator('button[data-type="whole-bean"]').click();

    await expect(page.locator("#product-price")).toHaveText("$19.00");
    await expect(page.locator("#add-to-cart")).toBeEnabled();

    await page.locator("#add-to-cart").click();
    await expect(page.locator("#add-to-cart")).toHaveText("Added to Cart ✓");

    expect(await readStoredJson(page, CART_KEY)).toEqual([
      { ...HOUSE_BLEND_250_WHOLE, quantity: 1, totalPrice: 19 },
    ]);

    await page.goto("/cart.html");
    await waitForShell(page);

    await expect(page.locator(".cart-product-name")).toHaveText("House Blend");
    await expect(page.locator(".cart-product-variant")).toContainText("250g");
    await expect(page.locator(".cart-product-variant")).toContainText("whole-bean");
    await expect(page.locator(".cart-qty-input")).toHaveValue("1");
    await expect(page.locator(".cart-subtotal")).toHaveText("$19.00");
    await expect(page.locator("#cartSubtotal")).toHaveText("$19.00");
    await expect(page.locator("#cartTotal")).toHaveText("$19.00");

    await page.reload();
    await expect(page.locator(".cart-product-name")).toHaveText("House Blend");
    await expect(page.locator(".cart-subtotal")).toHaveText("$19.00");
  });

  test("merges identical variants and keeps different variants as separate rows", async ({
    page,
  }) => {
    await addProductFromUi(page, {
      productId: 1,
      size: "250g",
      type: "whole-bean",
    });

    let cart = await readStoredJson(page, CART_KEY);

    expect(cart).toHaveLength(1);
    expect(cart[0].quantity).toBe(1);

    // Adding the same variant again merges into the existing row.
    await page.locator("#add-to-cart").click();

    cart = await readStoredJson(page, CART_KEY);

    expect(cart).toHaveLength(1);
    expect(cart[0].quantity).toBe(2);
    expect(cart[0].totalPrice).toBe(38);

    // Adding a different variant of the same product creates a second row.
    await addProductFromUi(page, {
      productId: 1,
      size: "250g",
      type: "ground",
    });

    cart = await readStoredJson(page, CART_KEY);

    expect(cart).toHaveLength(2);
    expect(cart).toEqual([
      { ...HOUSE_BLEND_250_WHOLE, quantity: 2, totalPrice: 38 },
      { ...HOUSE_BLEND_250_GROUND, quantity: 1, totalPrice: 20 },
    ]);

    await page.goto("/cart.html");
    await expect(page.locator(".cart-product-name")).toHaveCount(2);
    await expect(page.locator("#cartSubtotal")).toHaveText("$58.00");
  });

  test("caps merged quantities at 99", async ({ page }) => {
    await addProductFromUi(page, {
      productId: 1,
      size: "250g",
      type: "whole-bean",
      quantity: 99,
    });

    await page.locator("#add-to-cart").click();

    const cart = await readStoredJson(page, CART_KEY);

    expect(cart).toHaveLength(1);
    expect(cart[0].quantity).toBe(99);
    expect(cart[0].totalPrice).toBe(19 * 99);
  });

  test("quantity controls clamp values between 1 and 99", async ({ page }) => {
    await page.goto("/product.html?id=1");
    await page.locator('button[data-size="250g"]').click();
    await page.locator('button[data-type="whole-bean"]').click();

    const quantityInput = page.locator("#quantity-input");
    const decreaseButton = page.locator("#decrease-quantity");

    await expect(quantityInput).toHaveValue("1");
    await expect(decreaseButton).toBeDisabled();

    await page.locator("#increase-quantity").click();
    await expect(quantityInput).toHaveValue("2");

    await decreaseButton.click();
    await expect(quantityInput).toHaveValue("1");

    await quantityInput.fill("150");
    await quantityInput.blur();
    await expect(quantityInput).toHaveValue("99");

    await quantityInput.fill("0");
    await quantityInput.blur();
    await expect(quantityInput).toHaveValue("1");

    await quantityInput.fill("2.5");
    await quantityInput.blur();
    await expect(quantityInput).toHaveValue("1");
  });
});

test.describe("cart page", () => {
  test("updates quantities, recalculates totals, and rejects invalid quantities", async ({
    page,
  }) => {
    await seedStorage(page, {
      [CART_KEY]: [makeCartItem(HOUSE_BLEND_250_WHOLE, 1)],
    });
    await page.goto("/cart.html");

    const quantityInput = page.locator(".cart-qty-input");

    await quantityInput.fill("3");
    await quantityInput.press("Tab");

    await expect(quantityInput).toHaveValue("3");
    await expect(page.locator(".cart-subtotal")).toHaveText("$57.00");
    await expect(page.locator("#cartSubtotal")).toHaveText("$57.00");
    await expect(page.locator("#cartTotal")).toHaveText("$57.00");

    let cart = await readStoredJson(page, CART_KEY);

    expect(cart[0].quantity).toBe(3);
    expect(cart[0].totalPrice).toBe(57);

    // Values above 99 are rejected and the stored quantity is restored.
    await quantityInput.fill("500");
    await quantityInput.press("Tab");
    await expect(quantityInput).toHaveValue("3");

    // Zero and negative values are rejected as well.
    await quantityInput.fill("0");
    await quantityInput.press("Tab");
    await expect(quantityInput).toHaveValue("3");

    cart = await readStoredJson(page, CART_KEY);
    expect(cart[0].quantity).toBe(3);

    await quantityInput.fill("2");
    await quantityInput.press("Tab");
    await expect(page.locator("#cartSubtotal")).toHaveText("$38.00");
    await expect(page.locator("#cartTotal")).toHaveText("$38.00");
  });

  test("removing the last item shows the empty state and clears the coupon", async ({
    page,
  }) => {
    await seedStorage(page, {
      [CART_KEY]: [makeCartItem(HOUSE_BLEND_250_WHOLE, 2)],
      [COUPON_KEY]: "mai20",
    });
    await page.goto("/cart.html");

    await expect(page.locator("#discountRow")).toBeVisible();
    await expect(page.locator("#cartDiscount")).toHaveText("-$7.60");
    await expect(page.locator("#cartTotal")).toHaveText("$30.40");

    await page.locator(".btn-remove").click();

    await expect(page.locator(".cart-empty-state")).toBeVisible();
    await expect(page.locator(".cart-empty-text")).toHaveText("Your cart is empty.");
    await expect(page.locator("#cartSubtotal")).toHaveText("$0.00");
    await expect(page.locator("#cartTotal")).toHaveText("$0.00");
    await expect(page.locator("#discountRow")).toBeHidden();
    expect(await readStoredJson(page, CART_KEY)).toEqual([]);
    expect(await readStoredValue(page, COUPON_KEY)).toBeNull();
  });

  test("applies a valid coupon case-insensitively and persists the discount", async ({
    page,
  }) => {
    await seedStorage(page, {
      [CART_KEY]: [makeCartItem(HOUSE_BLEND_250_WHOLE, 2)],
    });
    await page.goto("/cart.html");

    await expect(page.locator("#discountRow")).toBeHidden();
    await expect(page.locator("#cartTotal")).toHaveText("$38.00");

    const dialog = captureNextDialog(page);

    await page.locator("#couponInput").fill("MAI20");
    await page.locator("#applyCouponBtn").click();

    await expect
      .poll(() => dialog.message)
      .toBe("Coupon applied successfully! 20% discount added.");

    await expect(page.locator("#discountRow")).toBeVisible();
    await expect(page.locator("#cartDiscount")).toHaveText("-$7.60");
    await expect(page.locator("#cartSubtotal")).toHaveText("$38.00");
    await expect(page.locator("#cartTotal")).toHaveText("$30.40");
    expect(await readStoredValue(page, COUPON_KEY)).toBe("mai20");

    await page.reload();
    await expect(page.locator("#discountRow")).toBeVisible();
    await expect(page.locator("#cartDiscount")).toHaveText("-$7.60");
    await expect(page.locator("#cartTotal")).toHaveText("$30.40");
  });

  test("rejects an invalid coupon and removes a previously applied coupon", async ({
    page,
  }) => {
    await seedStorage(page, {
      [CART_KEY]: [makeCartItem(HOUSE_BLEND_250_WHOLE, 1)],
      [COUPON_KEY]: "mai20",
    });
    await page.goto("/cart.html");

    await expect(page.locator("#discountRow")).toBeVisible();
    await expect(page.locator("#cartTotal")).toHaveText("$15.20");

    const dialog = captureNextDialog(page);

    await page.locator("#couponInput").fill("SAVE50");
    await page.locator("#applyCouponBtn").click();

    await expect.poll(() => dialog.message).toBe("Invalid coupon code.");
    await expect(page.locator("#discountRow")).toBeHidden();
    await expect(page.locator("#cartTotal")).toHaveText("$19.00");
    expect(await readStoredValue(page, COUPON_KEY)).toBeNull();
  });

  test("rejects applying a coupon to an empty cart", async ({ page }) => {
    await seedStorage(page, {
      [COUPON_KEY]: "mai20",
    });
    await page.goto("/cart.html");

    // Rendering an empty cart clears any stale coupon.
    await expect(page.locator(".cart-empty-state")).toBeVisible();
    expect(await readStoredValue(page, COUPON_KEY)).toBeNull();
    await expect(page.locator("#discountRow")).toBeHidden();

    const dialog = captureNextDialog(page);

    await page.locator("#couponInput").fill("mai20");
    await page.locator("#applyCouponBtn").click();

    await expect.poll(() => dialog.message).toBe("Your cart is empty.");
    await expect(page.locator("#discountRow")).toBeHidden();
    await expect(page.locator("#cartTotal")).toHaveText("$0.00");
    expect(await readStoredValue(page, COUPON_KEY)).toBeNull();
  });

  test("recovers from corrupt cart data and normalizes mixed valid/invalid entries", async ({
    page,
  }) => {
    await seedStorage(page, {
      [CART_KEY]: "{not valid json",
    });
    await page.goto("/cart.html");

    await expect(page.locator(".cart-empty-state")).toBeVisible();
    await expect(page.locator("#cartSubtotal")).toHaveText("$0.00");

    await seedStorage(page, {
      [CART_KEY]: JSON.stringify([
        {
          ...makeCartItem(HOUSE_BLEND_250_WHOLE, 500),
          totalPrice: 1,
        },
        { ...makeCartItem(ESPRESSO_250_WHOLE, 1), productId: 999 },
        null,
      ]),
    });
    await page.goto("/cart.html");

    await expect(page.locator(".cart-product-name")).toHaveCount(1);
    await expect(page.locator(".cart-qty-input")).toHaveValue("99");
    await expect(page.locator(".cart-subtotal")).toHaveText("$1881.00");
    await expect(page.locator("#cartTotal")).toHaveText("$1881.00");

    const cart = await readStoredJson(page, CART_KEY);

    expect(cart).toEqual([
      {
        ...HOUSE_BLEND_250_WHOLE,
        quantity: 99,
        totalPrice: 19 * 99,
      },
    ]);
  });
});
