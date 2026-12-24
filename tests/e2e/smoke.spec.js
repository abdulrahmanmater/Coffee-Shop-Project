import { test, expect } from "@playwright/test";

import {
  SESSION_KEY,
  USERS_KEY,
  expectNoPageProblems,
  makeUser,
  seedStorage,
  trackPageProblems,
  waitForShell,
} from "./helpers.js";

const PUBLIC_PAGES = [
  { name: "home", path: "/index.html", ready: "a.shop-btn" },
  { name: "shop", path: "/shop.html", ready: ".product-card" },
  { name: "product", path: "/product.html?id=1", ready: ".product-details-title" },
  { name: "cart", path: "/cart.html", ready: ".cart-empty-state" },
  { name: "checkout", path: "/checkout.html", ready: ".checkout-empty-order" },
  { name: "about", path: "/about.html", ready: ".team-card" },
  { name: "journal", path: "/journal.html", ready: ".article-card" },
  { name: "article", path: "/article.html?id=2", ready: ".article-details-wrapper" },
  { name: "faq", path: "/FAQ.html", ready: ".accordion-item" },
  { name: "book a table", path: "/bookATable.html", ready: "#bookingForm" },
  { name: "locations", path: "/locations.html", ready: ".location-card" },
  { name: "contact", path: "/contact.html", ready: "main" },
  { name: "sign in", path: "/sign-in.html", ready: "#signInForm" },
  { name: "sign up", path: "/sign-up.html", ready: "#signUpForm" },
];

const RESPONSIVE_PAGES = [
  "/index.html",
  "/shop.html",
  "/product.html?id=1",
  "/cart.html",
  "/checkout.html",
  "/about.html",
  "/journal.html",
  "/FAQ.html",
  "/bookATable.html",
  "/locations.html",
  "/contact.html",
  "/sign-in.html",
  "/sign-up.html",
];

for (const target of PUBLIC_PAGES) {
  test(`smoke: ${target.name} page loads without errors`, async ({
    page,
    baseURL,
  }) => {
    const problems = trackPageProblems(page, baseURL);

    const response = await page.goto(target.path);

    expect(response.status()).toBe(200);
    await expect(page.locator(target.ready).first()).toBeVisible();
    await waitForShell(page);

    const title = await page.title();

    expect(title.trim().length).toBeGreaterThan(0);
    expect(title).not.toMatch(/^[a-z][a-zA-Z]*(\.[a-zA-Z]+)+$/);
    expectNoPageProblems(problems);
  });
}

test("smoke: account page loads for a signed-in user", async ({
  page,
  baseURL,
}) => {
  const user = makeUser();

  await seedStorage(page, {
    [USERS_KEY]: [user],
    [SESSION_KEY]: { userId: user.id },
  });

  const problems = trackPageProblems(page, baseURL);
  const response = await page.goto("/account.html");

  expect(response.status()).toBe(200);
  await expect(page.locator("#accountForm")).toBeVisible();
  await expect(page.locator("#name")).toHaveValue("Test User");
  await waitForShell(page);
  expectNoPageProblems(problems);
});

test("smoke: navbar navigation reaches shop, product details, cart, and FAQ", async ({
  page,
}) => {
  await page.goto("/index.html");
  await waitForShell(page);

  await page.locator('#navbar a[href="shop.html"]').click();
  await expect(page).toHaveURL(/\/shop\.html$/);
  await expect(page.locator(".product-card")).toHaveCount(12);

  await page.locator("a.product-link").first().click();
  await expect(page).toHaveURL(/\/product\.html\?id=\d+$/);
  await expect(page.locator(".product-details-title")).toBeVisible();
  await expect(page.locator("#add-to-cart")).toBeAttached();

  await page.locator('#navbar a[href="cart.html"]').click();
  await expect(page).toHaveURL(/\/cart\.html$/);
  await expect(page.locator(".cart-empty-state")).toBeVisible();

  await page.locator('#footer a[href="FAQ.html"]').click();
  await expect(page).toHaveURL(/\/FAQ\.html$/);
  await expect(page.locator(".accordion-item").first()).toBeVisible();
});

for (const viewport of [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 375, height: 812 },
]) {
  test(`smoke: ${viewport.name} viewport has no horizontal overflow on main pages`, async ({
    page,
  }) => {
    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height,
    });

    const overflows = [];

    for (const path of RESPONSIVE_PAGES) {
      await page.goto(path);
      await waitForShell(page);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );

      if (overflow > 1) {
        overflows.push(`${path}: ${overflow}px`);
      }
    }

    expect(overflows).toEqual([]);
  });
}

test("smoke: Arabic mode loads main pages with RTL direction and no errors", async ({
  page,
  baseURL,
}) => {
  const user = makeUser({ preferences: { language: "ar" } });

  await seedStorage(page, {
    [USERS_KEY]: [user],
    [SESSION_KEY]: { userId: user.id },
  });

  const problems = trackPageProblems(page, baseURL);

  const pages = [
    { path: "/index.html", ready: "a.shop-btn" },
    { path: "/shop.html", ready: ".product-card" },
    { path: "/product.html?id=1", ready: ".product-details-title" },
    { path: "/cart.html", ready: ".cart-empty-state" },
    { path: "/checkout.html", ready: ".checkout-empty-order" },
    { path: "/account.html", ready: "#accountForm" },
  ];

  for (const target of pages) {
    const response = await page.goto(target.path);

    expect(response.status(), target.path).toBe(200);
    await expect(page.locator(target.ready).first()).toBeVisible();
    await waitForShell(page);

    const state = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
    }));

    expect(state, target.path).toEqual({ lang: "ar", dir: "rtl" });
  }

  expectNoPageProblems(problems);
});
