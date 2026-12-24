import { test, expect } from "@playwright/test";

import {
  SESSION_KEY,
  USERS_KEY,
  makeUser,
  readStoredJson,
  seedStorage,
  waitForShell,
} from "./helpers.js";

async function seedUserWithPreferences(page, preferences, overrides = {}) {
  const user = makeUser({ ...overrides, preferences });

  await seedStorage(page, {
    [USERS_KEY]: [user],
    [SESSION_KEY]: { userId: user.id },
  });

  return user;
}

async function getDocumentState(page) {
  return page.evaluate(() => ({
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    theme: document.documentElement.dataset.theme,
  }));
}

async function getNormalizedTitle(page) {
  return (await page.title()).replace(/\s+/g, " ").trim();
}

async function getCssVariable(page, name) {
  return page.evaluate(
    (variableName) =>
      getComputedStyle(document.documentElement)
        .getPropertyValue(variableName)
        .trim(),
    name,
  );
}

test.describe("default language and theme", () => {
  test("a guest sees English, LTR direction, and the dark theme", async ({
    page,
  }) => {
    await page.goto("/index.html");
    await waitForShell(page);

    expect(await getDocumentState(page)).toEqual({
      lang: "en",
      dir: "ltr",
      theme: "dark",
    });
    expect(await getNormalizedTitle(page)).toBe("Coffee Shop | Home");
    expect(await getCssVariable(page, "--coffee-bg")).toBe("#0a0a09");

    await expect(page.locator('[data-i18n="home.heroTitleLine1"]')).toHaveText(
      "Flavors from",
    );
    await expect(page.locator('#navbar .nav-link[href="index.html"]')).toContainText(
      "Home",
    );
    await expect(page.locator("#navbarAccountText")).toHaveText("Sign In");
  });

  test("unsupported stored preferences normalize to English and dark", async ({
    page,
  }) => {
    await seedUserWithPreferences(page, { theme: "neon", language: "fr" });
    await page.goto("/index.html");
    await waitForShell(page);

    expect(await getDocumentState(page)).toEqual({
      lang: "en",
      dir: "ltr",
      theme: "dark",
    });
    expect(await getNormalizedTitle(page)).toBe("Coffee Shop | Home");
  });
});

test.describe("Arabic mode", () => {
  test("applies RTL direction and translates the home page and navbar", async ({
    page,
  }) => {
    await seedUserWithPreferences(page, { language: "ar", theme: "dark" });
    await page.goto("/index.html");
    await waitForShell(page);

    expect(await getDocumentState(page)).toEqual({
      lang: "ar",
      dir: "rtl",
      theme: "dark",
    });
    expect(await getNormalizedTitle(page)).toBe("Coffee Shop | الرئيسية");

    await expect(page.locator('[data-i18n="home.heroTitleLine1"]')).toHaveText(
      "نكهات",
    );
    await expect(page.locator('#navbar .nav-link[href="index.html"]')).toContainText(
      "الرئيسية",
    );
    await expect(page.locator('#navbar .nav-link[href="shop.html"]')).toContainText(
      "المتجر",
    );
    // Signed-in users see their first name; the aria-label is translated.
    await expect(page.locator("#navbarAccountText")).toHaveText("Test");
    await expect(page.locator("#navbarAccountLink")).toHaveAttribute(
      "aria-label",
      "حسابي",
    );
  });

  test("translates dynamically rendered content on shop, product, cart, checkout, and account pages", async ({
    page,
  }) => {
    await seedUserWithPreferences(page, { language: "ar", theme: "dark" });

    await page.goto("/shop.html");
    await expect(page.locator(".product-card").first()).toBeVisible();
    await waitForShell(page);
    await expect(page.locator('label[for="category-coffee"]')).toHaveText("قهوة");
    await expect(page.locator("#results-count")).toHaveText(
      "عرض 1–12 من أصل 18 منتجًا",
    );
    await expect(page.locator('[data-i18n="shop.title"]')).toHaveText("المتجر");

    await page.goto("/product.html?id=1");
    await expect(page.locator(".product-details-title")).toHaveText("House Blend");
    await waitForShell(page);
    await expect(page.locator("#add-to-cart")).toHaveText("اختر الخيارات");
    await page.locator('button[data-size="250g"]').click();
    await page.locator('button[data-type="whole-bean"]').click();
    await expect(page.locator("#product-price")).toHaveText("$19.00");
    await expect(page.locator("#add-to-cart")).toHaveText("أضف إلى السلة");

    await page.goto("/cart.html");
    await expect(page.locator(".cart-empty-text")).toHaveText("السلة فارغة.");
    await waitForShell(page);
    await expect(page.locator('[data-i18n="cart.title"]')).toHaveText("السلة");
    expect(await getDocumentState(page)).toEqual({
      lang: "ar",
      dir: "rtl",
      theme: "dark",
    });

    await page.goto("/checkout.html");
    await expect(page.locator(".checkout-empty-order-text")).toHaveText(
      "السلة فارغة.",
    );
    await expect(page.locator(".checkout-submit-btn")).toHaveText("إتمام الطلب");
    expect(await getDocumentState(page)).toEqual({
      lang: "ar",
      dir: "rtl",
      theme: "dark",
    });

    await page.goto("/account.html");
    await expect(page.locator("#accountForm")).toBeVisible();
    await waitForShell(page);
    expect(await getNormalizedTitle(page)).toBe("Coffee Shop | حسابي");
    expect(await getDocumentState(page)).toEqual({
      lang: "ar",
      dir: "rtl",
      theme: "dark",
    });
    await expect(page.locator('[data-i18n="account.title"]')).toHaveText("حسابي");
  });
});

test.describe("preference persistence through account settings", () => {
  test("saving the Arabic language persists across pages and reloads", async ({
    page,
  }) => {
    await seedUserWithPreferences(page, { language: "en", theme: "dark" });
    await page.goto("/account.html");
    await expect(page.locator("#accountForm")).toBeVisible();

    await page.locator("#languageSelect").selectOption("ar");

    await expect
      .poll(() => getDocumentState(page))
      .toEqual({ lang: "ar", dir: "rtl", theme: "dark" });

    await page.locator("#saveAccountButton").click();
    await expect(page.locator("#accountMessage")).toHaveText(
      "تم تحديث حسابك بنجاح.",
    );

    const users = await readStoredJson(page, USERS_KEY);

    expect(users[0].preferences).toEqual({ theme: "dark", language: "ar" });

    await page.goto("/index.html");
    await waitForShell(page);
    expect(await getDocumentState(page)).toEqual({
      lang: "ar",
      dir: "rtl",
      theme: "dark",
    });
    expect(await getNormalizedTitle(page)).toBe("Coffee Shop | الرئيسية");

    await page.reload();
    await waitForShell(page);
    expect(await getDocumentState(page)).toEqual({
      lang: "ar",
      dir: "rtl",
      theme: "dark",
    });
    await expect(page.locator('[data-i18n="home.heroTitleLine1"]')).toHaveText(
      "نكهات",
    );
  });

  test("saving the light theme persists across pages and reloads", async ({
    page,
  }) => {
    await seedUserWithPreferences(page, { language: "en", theme: "dark" });
    await page.goto("/account.html");
    await expect(page.locator("#accountForm")).toBeVisible();

    await page.locator("#themeSelect").selectOption("light");

    await expect
      .poll(() => getDocumentState(page))
      .toEqual({ lang: "en", dir: "ltr", theme: "light" });
    expect(await getCssVariable(page, "--coffee-bg")).toBe("#f4efe6");

    await page.locator("#saveAccountButton").click();
    await expect(page.locator("#accountMessage")).toHaveText(
      "Your account has been updated successfully.",
    );

    const users = await readStoredJson(page, USERS_KEY);

    expect(users[0].preferences).toEqual({ theme: "light", language: "en" });

    await page.goto("/index.html");
    await waitForShell(page);
    expect(await getDocumentState(page)).toEqual({
      lang: "en",
      dir: "ltr",
      theme: "light",
    });
    expect(await getCssVariable(page, "--coffee-bg")).toBe("#f4efe6");

    await page.reload();
    await waitForShell(page);
    expect(await getDocumentState(page)).toEqual({
      lang: "en",
      dir: "ltr",
      theme: "light",
    });
    expect(await getCssVariable(page, "--coffee-bg")).toBe("#f4efe6");
  });
});
