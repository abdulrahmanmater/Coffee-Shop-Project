import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  getCurrentUser,
  getUsers,
  isAuthenticated,
  loginUser,
  logout,
  registerUser,
  updateCurrentUser,
} from "../../js/auth.js";
import { installMemoryStorage } from "../support/memory-storage.js";

const USERS_KEY = "coffee_shop_users";
const SESSION_KEY = "coffee_shop_current_user";

let storage;

beforeEach(() => {
  storage = installMemoryStorage();
});

function registerTestUser(overrides = {}) {
  return registerUser({
    name: "Test User",
    email: "test.user@example.com",
    password: "password123",
    ...overrides,
  });
}

function expectAuthError(callback, message) {
  assert.throws(callback, (error) => {
    assert.equal(error.message, message);
    return true;
  });
}

describe("registerUser", () => {
  it("creates a user with trimmed name, normalized email, and default preferences", () => {
    const user = registerTestUser({
      name: "  Test User  ",
      email: "  Test.User@Example.COM ",
    });

    assert.equal(typeof user.id, "string");
    assert.ok(user.id.length > 0);
    assert.equal(user.name, "Test User");
    assert.equal(user.email, "test.user@example.com");
    assert.equal(user.avatar, null);
    assert.deepEqual(user.preferences, { theme: "dark", language: "en" });
    assert.equal("password" in user, false);

    const storedUsers = JSON.parse(storage.getItem(USERS_KEY));
    assert.equal(storedUsers.length, 1);
    assert.equal(storedUsers[0].email, "test.user@example.com");
    assert.equal(storedUsers[0].password, "password123");
    assert.equal(storedUsers[0].id, user.id);
  });

  it("rejects missing or blank names", () => {
    expectAuthError(() => registerTestUser({ name: "" }), "NAME_REQUIRED");
    expectAuthError(() => registerTestUser({ name: "   " }), "NAME_REQUIRED");
    expectAuthError(() => registerTestUser({ name: undefined }), "NAME_REQUIRED");
  });

  it("rejects missing or blank emails", () => {
    expectAuthError(() => registerTestUser({ email: "" }), "EMAIL_REQUIRED");
    expectAuthError(() => registerTestUser({ email: "  " }), "EMAIL_REQUIRED");
    expectAuthError(() => registerTestUser({ email: undefined }), "EMAIL_REQUIRED");
  });

  it("rejects missing or empty passwords", () => {
    expectAuthError(() => registerTestUser({ password: "" }), "PASSWORD_REQUIRED");
    expectAuthError(() => registerTestUser({ password: undefined }), "PASSWORD_REQUIRED");
  });

  it("rejects duplicate emails regardless of case and surrounding whitespace", () => {
    registerTestUser();

    expectAuthError(
      () => registerTestUser({ name: "Other User", email: "  TEST.USER@example.com " }),
      "EMAIL_EXISTS",
    );

    assert.equal(getUsers().length, 1);
  });

  it("does not create a session on registration", () => {
    registerTestUser();

    assert.equal(storage.getItem(SESSION_KEY), null);
    assert.equal(isAuthenticated(), false);
    assert.equal(getCurrentUser(), null);
  });
});

describe("loginUser", () => {
  it("creates a session for valid credentials and returns the safe user", () => {
    const registered = registerTestUser();

    const user = loginUser("  TEST.USER@example.com ", "password123");

    assert.deepEqual(user, registered);
    assert.equal("password" in user, false);
    assert.deepEqual(JSON.parse(storage.getItem(SESSION_KEY)), { userId: registered.id });
    assert.equal(isAuthenticated(), true);
    assert.deepEqual(getCurrentUser(), registered);
  });

  it("rejects unknown emails and wrong passwords without creating a session", () => {
    registerTestUser();

    expectAuthError(() => loginUser("nobody@example.com", "password123"), "INVALID_CREDENTIALS");
    expectAuthError(() => loginUser("test.user@example.com", "wrong-password"), "INVALID_CREDENTIALS");
    expectAuthError(() => loginUser("test.user@example.com", ""), "INVALID_CREDENTIALS");

    assert.equal(storage.getItem(SESSION_KEY), null);
    assert.equal(isAuthenticated(), false);
  });

  it("keeps sessions isolated between multiple users", () => {
    const first = registerTestUser();
    const second = registerTestUser({ name: "Second User", email: "second@example.com" });

    loginUser(first.email, "password123");
    assert.equal(getCurrentUser().id, first.id);

    loginUser(second.email, "password123");
    assert.equal(getCurrentUser().id, second.id);
    assert.equal(getCurrentUser().name, "Second User");
  });
});

describe("getUsers", () => {
  it("returns an empty array when storage is empty, corrupt, or not an array", () => {
    assert.deepEqual(getUsers(), []);

    storage.setItem(USERS_KEY, "{broken");
    assert.deepEqual(getUsers(), []);

    storage.setItem(USERS_KEY, JSON.stringify({ email: "a@b.c" }));
    assert.deepEqual(getUsers(), []);
  });

  it("filters out malformed user records", () => {
    storage.setItem(
      USERS_KEY,
      JSON.stringify([
        null,
        "user",
        { id: "1", name: "No Email", password: "x" },
        { id: "2", email: "no-name@example.com", password: "x" },
        { id: "3", email: "no-password@example.com", name: "No Password" },
        { id: null, email: "no-id@example.com", name: "No Id", password: "x" },
        { id: "4", email: "valid@example.com", name: "Valid User", password: "x" },
      ]),
    );

    const users = getUsers();

    assert.equal(users.length, 1);
    assert.equal(users[0].email, "valid@example.com");
  });
});

describe("session handling", () => {
  it("returns null for missing, corrupted, or stale sessions", () => {
    const user = registerTestUser();

    assert.equal(getCurrentUser(), null);

    storage.setItem(SESSION_KEY, "{broken");
    assert.equal(getCurrentUser(), null);
    assert.equal(isAuthenticated(), false);

    storage.setItem(SESSION_KEY, JSON.stringify({ userId: "does-not-exist" }));
    assert.equal(getCurrentUser(), null);
    assert.equal(isAuthenticated(), false);

    storage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id }));
    assert.equal(getCurrentUser().id, user.id);

    storage.setItem(USERS_KEY, "{broken");
    assert.equal(getCurrentUser(), null);
    assert.equal(isAuthenticated(), false);
  });

  it("logout removes only the session and keeps registered users", () => {
    registerTestUser();
    loginUser("test.user@example.com", "password123");

    logout();

    assert.equal(storage.getItem(SESSION_KEY), null);
    assert.equal(isAuthenticated(), false);
    assert.equal(getCurrentUser(), null);
    assert.equal(getUsers().length, 1);
  });
});

describe("updateCurrentUser", () => {
  it("throws NOT_AUTHENTICATED when nobody is logged in", () => {
    expectAuthError(() => updateCurrentUser({ name: "New Name" }), "NOT_AUTHENTICATED");
  });

  it("updates the current user's name, avatar, and normalized preferences", () => {
    registerTestUser();
    loginUser("test.user@example.com", "password123");

    const updated = updateCurrentUser({
      name: "  Updated Name  ",
      avatar: "data:image/png;base64,abc",
      preferences: { theme: "light", language: "ar" },
    });

    assert.equal(updated.name, "Updated Name");
    assert.equal(updated.avatar, "data:image/png;base64,abc");
    assert.deepEqual(updated.preferences, { theme: "light", language: "ar" });
    assert.equal("password" in updated, false);

    const stored = JSON.parse(storage.getItem(USERS_KEY));
    assert.equal(stored[0].name, "Updated Name");
    assert.equal(stored[0].avatar, "data:image/png;base64,abc");
    assert.deepEqual(stored[0].preferences, { theme: "light", language: "ar" });
    assert.equal(stored[0].password, "password123");
    assert.deepEqual(getCurrentUser(), updated);
  });

  it("normalizes unsupported preference values and allows clearing the avatar", () => {
    registerTestUser();
    loginUser("test.user@example.com", "password123");

    updateCurrentUser({ avatar: "data:image/png;base64,abc" });

    const updated = updateCurrentUser({
      avatar: null,
      preferences: { theme: "neon", language: "fr" },
    });

    assert.equal(updated.avatar, null);
    assert.deepEqual(updated.preferences, { theme: "dark", language: "en" });
  });

  it("rejects blank names and leaves the stored user unchanged", () => {
    const registered = registerTestUser();
    loginUser("test.user@example.com", "password123");

    expectAuthError(() => updateCurrentUser({ name: "   " }), "NAME_REQUIRED");

    const stored = JSON.parse(storage.getItem(USERS_KEY));
    assert.equal(stored[0].name, registered.name);
  });

  it("only updates the current user among multiple accounts", () => {
    const first = registerTestUser();
    const second = registerTestUser({ name: "Second User", email: "second@example.com" });

    loginUser(second.email, "password123");
    updateCurrentUser({ name: "Second Renamed", preferences: { theme: "light", language: "ar" } });

    const stored = JSON.parse(storage.getItem(USERS_KEY));
    const firstStored = stored.find((user) => user.id === first.id);
    const secondStored = stored.find((user) => user.id === second.id);

    assert.equal(firstStored.name, first.name);
    assert.deepEqual(firstStored.preferences, { theme: "dark", language: "en" });
    assert.equal(secondStored.name, "Second Renamed");
    assert.deepEqual(secondStored.preferences, { theme: "light", language: "ar" });
  });
});
