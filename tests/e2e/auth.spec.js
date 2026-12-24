import { test, expect } from "@playwright/test";

import {
  CART_KEY,
  SESSION_KEY,
  USERS_KEY,
  makeUser,
  readStoredJson,
  readStoredValue,
  seedStorage,
  waitForShell,
} from "./helpers.js";

async function seedSignedInUser(page, user = makeUser()) {
  await seedStorage(page, {
    [USERS_KEY]: [user],
    [SESSION_KEY]: { userId: user.id },
  });

  return user;
}

test.describe("sign up", () => {
  test("creates an account, signs the user in, and redirects to the account page", async ({
    page,
  }) => {
    await page.goto("/sign-up.html");

    await page.locator("#name").fill("Test User");
    await page.locator("#email").fill("New.User@Example.com");
    await page.locator("#password").fill("password123");
    await page.locator("#confirmPassword").fill("password123");
    await page.locator("#signUpButton").click();

    await expect(page).toHaveURL(/\/account\.html$/);
    await expect(page.locator("#name")).toHaveValue("Test User");
    await expect(page.locator("#email")).toHaveValue("new.user@example.com");

    const users = await readStoredJson(page, USERS_KEY);

    expect(users).toHaveLength(1);
    expect(users[0].name).toBe("Test User");
    expect(users[0].email).toBe("new.user@example.com");
    expect(users[0].password).toBe("password123");
    expect(users[0].preferences).toEqual({ theme: "dark", language: "en" });

    const session = await readStoredJson(page, SESSION_KEY);

    expect(session).toEqual({ userId: users[0].id });

    await waitForShell(page);
    await expect(page.locator("#navbarAccountText")).toHaveText("Test");
    await expect(page.locator("#navbarAccountLink")).toHaveAttribute(
      "href",
      "account.html",
    );
  });

  test("shows field errors for empty and invalid input without creating a user", async ({
    page,
  }) => {
    await page.goto("/sign-up.html");

    await page.locator("#signUpButton").click();

    await expect(page.locator("#nameError")).toBeVisible();
    await expect(page.locator("#nameError")).toHaveText(
      "Please enter your full name.",
    );
    await expect(page.locator("#emailError")).toBeVisible();
    await expect(page.locator("#emailError")).toHaveText(
      "Please enter your email address.",
    );
    await expect(page.locator("#passwordError")).toBeVisible();
    await expect(page.locator("#passwordError")).toHaveText(
      "Please enter a password.",
    );
    await expect(page.locator("#confirmPasswordError")).toBeVisible();
    await expect(page.locator("#confirmPasswordError")).toHaveText(
      "Please confirm your password.",
    );
    await expect(page).toHaveURL(/\/sign-up\.html$/);
    expect(await readStoredValue(page, USERS_KEY)).toBeNull();

    await page.locator("#name").fill("Test User");
    await page.locator("#email").fill("bad-email");
    await page.locator("#password").fill("short");
    await page.locator("#confirmPassword").fill("different");
    await page.locator("#signUpButton").click();

    await expect(page.locator("#emailError")).toHaveText(
      "Please enter a valid email address.",
    );
    await expect(page.locator("#passwordError")).toHaveText(
      "Password must be at least 8 characters.",
    );
    await expect(page.locator("#confirmPasswordError")).toHaveText(
      "Passwords do not match.",
    );
    expect(await readStoredValue(page, USERS_KEY)).toBeNull();
  });

  test("rejects duplicate emails case-insensitively", async ({ page }) => {
    await seedStorage(page, {
      [USERS_KEY]: [makeUser()],
    });
    await page.goto("/sign-up.html");

    await page.locator("#name").fill("Another User");
    await page.locator("#email").fill("TEST.USER@example.com");
    await page.locator("#password").fill("password123");
    await page.locator("#confirmPassword").fill("password123");
    await page.locator("#signUpButton").click();

    await expect(page.locator("#emailError")).toBeVisible();
    await expect(page.locator("#emailError")).toHaveText(
      "An account with this email already exists.",
    );
    await expect(page).toHaveURL(/\/sign-up\.html$/);

    const users = await readStoredJson(page, USERS_KEY);

    expect(users).toHaveLength(1);
    expect(await readStoredValue(page, SESSION_KEY)).toBeNull();
  });
});

test.describe("sign in", () => {
  test("signs in with valid credentials and redirects to the account page", async ({
    page,
  }) => {
    const user = makeUser();

    await seedStorage(page, {
      [USERS_KEY]: [user],
    });
    await page.goto("/sign-in.html");

    await page.locator("#email").fill("  TEST.USER@example.com ");
    await page.locator("#password").fill("password123");
    await page.locator("#signInButton").click();

    await expect(page).toHaveURL(/\/account\.html$/);
    await expect(page.locator("#name")).toHaveValue("Test User");
    await expect(page.locator("#email")).toHaveValue(user.email);
    expect(await readStoredJson(page, SESSION_KEY)).toEqual({ userId: user.id });

    await waitForShell(page);
    await expect(page.locator("#navbarAccountText")).toHaveText("Test");
  });

  test("shows an error for wrong credentials, clears the password, and creates no session", async ({
    page,
  }) => {
    await seedStorage(page, {
      [USERS_KEY]: [makeUser()],
    });
    await page.goto("/sign-in.html");

    await page.locator("#email").fill("test.user@example.com");
    await page.locator("#password").fill("wrong-password");
    await page.locator("#signInButton").click();

    await expect(page.locator("#formMessage")).toBeVisible();
    await expect(page.locator("#formMessage")).toHaveText(
      "The email or password is incorrect.",
    );
    await expect(page.locator("#password")).toHaveValue("");
    await expect(page).toHaveURL(/\/sign-in\.html$/);
    expect(await readStoredValue(page, SESSION_KEY)).toBeNull();
  });

  test("validates email and password fields before submitting", async ({
    page,
  }) => {
    await page.goto("/sign-in.html");

    await page.locator("#signInButton").click();

    await expect(page.locator("#emailError")).toBeVisible();
    await expect(page.locator("#emailError")).toHaveText(
      "Please enter your email address.",
    );
    await expect(page.locator("#passwordError")).toBeVisible();
    await expect(page.locator("#passwordError")).toHaveText(
      "Please enter a password.",
    );

    await page.locator("#email").fill("not-an-email");
    await page.locator("#password").fill("password123");
    await page.locator("#signInButton").click();

    await expect(page.locator("#emailError")).toHaveText(
      "Please enter a valid email address.",
    );
    await expect(page.locator("#formMessage")).toHaveText("");
    expect(await readStoredValue(page, SESSION_KEY)).toBeNull();
  });
});

test.describe("protected account page", () => {
  test("redirects guests to the sign-in page", async ({ page }) => {
    await page.goto("/account.html");

    await expect(page).toHaveURL(/\/sign-in\.html$/);
    await expect(page.locator("#accountForm")).toHaveCount(0);
  });

  test("redirects sessions that reference a missing user", async ({ page }) => {
    const user = makeUser();

    await seedStorage(page, {
      [USERS_KEY]: [user],
      [SESSION_KEY]: { userId: "missing-user-id" },
    });

    await page.goto("/account.html");

    await expect(page).toHaveURL(/\/sign-in\.html$/);
  });

  test("redirects when stored user data is corrupt", async ({ page }) => {
    const user = makeUser();

    await seedStorage(page, {
      [USERS_KEY]: "{broken json",
      [SESSION_KEY]: { userId: user.id },
    });

    await page.goto("/account.html");

    await expect(page).toHaveURL(/\/sign-in\.html$/);
  });

  test("logout clears the session, keeps the account, and redirects to sign-in", async ({
    page,
  }) => {
    await seedSignedInUser(page);
    await page.goto("/account.html");
    await expect(page.locator("#name")).toHaveValue("Test User");

    await page.locator("#logoutButton").click();

    await expect(page).toHaveURL(/\/sign-in\.html$/);
    expect(await readStoredValue(page, SESSION_KEY)).toBeNull();
    expect(await readStoredJson(page, USERS_KEY)).toHaveLength(1);

    await page.goto("/account.html");
    await expect(page).toHaveURL(/\/sign-in\.html$/);
  });
});

test.describe("account settings", () => {
  test("saves name, theme, and language and persists them across reloads", async ({
    page,
  }) => {
    await seedSignedInUser(page);
    await page.goto("/account.html");
    await waitForShell(page);

    await page.locator("#name").fill("Updated Name");
    await page.locator("#themeSelect").selectOption("light");
    await page.locator("#languageSelect").selectOption("ar");

    // Preferences preview immediately, before saving.
    await expect
      .poll(() =>
        page.evaluate(() => ({
          theme: document.documentElement.dataset.theme,
          lang: document.documentElement.lang,
          dir: document.documentElement.dir,
        })),
      )
      .toEqual({ theme: "light", lang: "ar", dir: "rtl" });

    await page.locator("#saveAccountButton").click();

    await expect(page.locator("#accountMessage")).toBeVisible();
    await expect(page.locator("#accountMessage")).toHaveText(
      "تم تحديث حسابك بنجاح.",
    );

    const users = await readStoredJson(page, USERS_KEY);

    expect(users[0].name).toBe("Updated Name");
    expect(users[0].preferences).toEqual({ theme: "light", language: "ar" });

    await page.reload();

    await expect(page.locator("#name")).toHaveValue("Updated Name");
    await expect(page.locator("#themeSelect")).toHaveValue("light");
    await expect(page.locator("#languageSelect")).toHaveValue("ar");
    await expect
      .poll(() =>
        page.evaluate(() => ({
          theme: document.documentElement.dataset.theme,
          lang: document.documentElement.lang,
          dir: document.documentElement.dir,
        })),
      )
      .toEqual({ theme: "light", lang: "ar", dir: "rtl" });

    await waitForShell(page);
    await expect(page.locator("#navbarAccountText")).toHaveText("Updated");
  });

  test("does not persist a theme preview until the form is saved", async ({
    page,
  }) => {
    await seedSignedInUser(page);
    await page.goto("/account.html");

    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
      .toBe("dark");

    await page.locator("#themeSelect").selectOption("light");

    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
      .toBe("light");

    await page.reload();

    await expect(page.locator("#themeSelect")).toHaveValue("dark");
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
      .toBe("dark");
  });

  test("rejects empty or too-short names without changing stored data", async ({
    page,
  }) => {
    await seedSignedInUser(page);
    await page.goto("/account.html");

    await page.locator("#name").fill("");
    await page.locator("#saveAccountButton").click();

    await expect(page.locator("#nameError")).toBeVisible();
    await expect(page.locator("#nameError")).toHaveText(
      "Please enter your full name.",
    );

    await page.locator("#name").fill("A");
    await page.locator("#saveAccountButton").click();

    await expect(page.locator("#nameError")).toHaveText(
      "Your name must be at least 2 characters.",
    );

    const users = await readStoredJson(page, USERS_KEY);

    expect(users[0].name).toBe("Test User");
  });
});

test.describe("navbar account state", () => {
  test("shows Sign In for guests and the first name for signed-in users", async ({
    page,
  }) => {
    await page.goto("/index.html");
    await waitForShell(page);

    await expect(page.locator("#navbarAccountText")).toHaveText("Sign In");
    await expect(page.locator("#navbarAccountLink")).toHaveAttribute(
      "href",
      "sign-in.html",
    );
    await expect(page.locator("#navbarAccountLink")).toHaveAttribute(
      "aria-label",
      "Sign In",
    );

    await seedSignedInUser(page);
    await page.goto("/index.html");
    await waitForShell(page);

    await expect(page.locator("#navbarAccountText")).toHaveText("Test");
    await expect(page.locator("#navbarAccountLink")).toHaveAttribute(
      "href",
      "account.html",
    );
    await expect(page.locator("#navbarAccountLink")).toHaveAttribute(
      "aria-label",
      "My Account",
    );
  });

  test("falls back to My Account when a signed-in user has a blank name in storage", async ({
    page,
  }) => {
    const user = makeUser({ name: "   " });

    await seedSignedInUser(page, user);
    await page.goto("/index.html");
    await waitForShell(page);

    await expect(page.locator("#navbarAccountText")).toHaveText("My Account");
  });
});
