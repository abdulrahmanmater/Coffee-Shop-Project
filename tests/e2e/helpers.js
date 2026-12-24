import { expect } from "@playwright/test";

export const CART_KEY = "coffee-shop-cart";
export const COUPON_KEY = "coffee-shop-coupon";
export const USERS_KEY = "coffee_shop_users";
export const SESSION_KEY = "coffee_shop_current_user";

export const TEST_USER = {
  id: "test-user-1",
  name: "Test User",
  email: "test.user@example.com",
  password: "password123",
  avatar: null,
  preferences: {
    theme: "dark",
    language: "en",
  },
};

export const HOUSE_BLEND_250_WHOLE = {
  productId: 1,
  title: "House Blend",
  image: "images/products/1.jpg",
  size: "250g",
  type: "whole-bean",
  unitPrice: 19,
};

export const HOUSE_BLEND_250_GROUND = {
  ...HOUSE_BLEND_250_WHOLE,
  type: "ground",
  unitPrice: 20,
};

export const ESPRESSO_250_WHOLE = {
  productId: 2,
  title: "Espresso Roast",
  image: "images/products/2.jpg",
  size: "250g",
  type: "whole-bean",
  unitPrice: 15,
};

export function makeCartItem(base, quantity = 1) {
  return {
    ...base,
    quantity,
    totalPrice: base.unitPrice * quantity,
  };
}

export function makeUser(overrides = {}) {
  const { preferences = {}, ...rest } = overrides;

  return {
    ...TEST_USER,
    ...rest,
    preferences: {
      ...TEST_USER.preferences,
      ...preferences,
    },
  };
}

// Navigates to a blank same-origin page, seeds localStorage, and leaves the
// browser on that page. Tests then navigate to the page under test so the
// seeded data is present on its first load (and is never re-applied on reload).
export async function seedStorage(page, entries) {
  await page.goto("/tests/support/seed.html");

  await page.evaluate((storageEntries) => {
    for (const [key, value] of Object.entries(storageEntries)) {
      localStorage.setItem(
        key,
        typeof value === "string" ? value : JSON.stringify(value),
      );
    }
  }, entries);
}

export async function readStoredJson(page, key) {
  const raw = await page.evaluate(
    (storageKey) => localStorage.getItem(storageKey),
    key,
  );

  return raw === null ? null : JSON.parse(raw);
}

export async function readStoredValue(page, key) {
  return page.evaluate(
    (storageKey) => localStorage.getItem(storageKey),
    key,
  );
}

export function trackPageProblems(page, baseURL) {
  const problems = {
    consoleErrors: [],
    pageErrors: [],
    failedLocalRequests: [],
    badLocalResponses: [],
  };

  page.on("console", (message) => {
    if (message.type() === "error") {
      problems.consoleErrors.push(message.text());
    }
  });

  page.on("pageerror", (error) => {
    problems.pageErrors.push(error.message);
  });

  page.on("requestfailed", (request) => {
    const url = request.url();

    if (url.startsWith(baseURL)) {
      problems.failedLocalRequests.push(
        `${request.method()} ${url} ${request.failure()?.errorText ?? ""}`.trim(),
      );
    }
  });

  page.on("response", (response) => {
    const url = response.url();

    if (url.startsWith(baseURL) && response.status() >= 400) {
      problems.badLocalResponses.push(`${response.status()} ${url}`);
    }
  });

  return problems;
}

export function expectNoPageProblems(problems) {
  expect(problems.pageErrors, "uncaught page errors").toEqual([]);
  expect(problems.consoleErrors, "console errors").toEqual([]);
  expect(problems.failedLocalRequests, "failed local requests").toEqual([]);
  expect(problems.badLocalResponses, "local HTTP error responses").toEqual([]);
}

export async function waitForShell(page) {
  await expect(page.locator("#navbar .navbar-collapse")).toBeAttached();
  await expect(page.locator("#footer .footer")).toBeAttached();
}

export function captureNextDialog(page) {
  const state = { message: null };

  page.once("dialog", async (dialog) => {
    state.message = dialog.message();
    await dialog.accept();
  });

  return state;
}

export async function addProductFromUi(
  page,
  { productId, size, type, quantity = 1 },
) {
  await page.goto(`/product.html?id=${productId}`);

  const sizeButton = page.locator(`button[data-size="${size}"]`);
  const typeButton = page.locator(`button[data-type="${type}"]`);

  if ((await sizeButton.count()) > 0) {
    await sizeButton.click();
  }

  if ((await typeButton.count()) > 0) {
    await typeButton.click();
  }

  if (quantity !== 1) {
    const quantityInput = page.locator("#quantity-input");

    await quantityInput.fill(String(quantity));
    await quantityInput.blur();
  }

  const addButton = page.locator("#add-to-cart");

  await expect(addButton).toBeEnabled();
  await addButton.click();
}
