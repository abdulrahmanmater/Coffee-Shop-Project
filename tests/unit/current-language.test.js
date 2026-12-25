import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { getCurrentUser } from "../../js/auth.js";
import { getCurrentLanguage } from "../../js/current-language.js";
import { normalizeLanguage } from "../../js/i18n.js";
import { installMemoryStorage } from "../support/memory-storage.js";

const USERS_STORAGE_KEY = "coffee_shop_users";
const CURRENT_USER_STORAGE_KEY = "coffee_shop_current_user";

function makeUser(overrides = {}) {
  return {
    id: "user-1",
    name: "Test User",
    email: "user@example.com",
    password: "Password1!",
    preferences: { language: "en", theme: "dark" },
    ...overrides,
  };
}

describe("getCurrentLanguage (user-preference-first)", () => {
  let storage;
  let hadOwnDocument;
  let originalDocument;

  beforeEach(() => {
    storage = installMemoryStorage();
    hadOwnDocument = Object.hasOwn(globalThis, "document");
    originalDocument = globalThis.document;
    globalThis.document = { documentElement: { lang: "en" } };
  });

  afterEach(() => {
    if (hadOwnDocument) {
      globalThis.document = originalDocument;
    } else {
      delete globalThis.document;
    }
    delete globalThis.localStorage;
  });

  function setDomLanguage(lang) {
    globalThis.document.documentElement.lang = lang;
  }

  function seedUsers(users) {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  }

  function seedSession(session) {
    localStorage.setItem(
      CURRENT_USER_STORAGE_KEY,
      JSON.stringify(session)
    );
  }

  function seedAuthenticatedUser(userOverrides = {}) {
    const user = makeUser(userOverrides);
    seedUsers([user]);
    seedSession({ userId: user.id });
    return user;
  }

  describe("preference precedence", () => {
    it("prefers a saved Arabic preference over an English DOM language", () => {
      setDomLanguage("en");
      seedAuthenticatedUser({
        preferences: { language: "ar", theme: "dark" },
      });

      const currentUser = getCurrentUser();
      assert.ok(currentUser);
      assert.equal(currentUser.preferences.language, "ar");
      assert.equal(normalizeLanguage("ar"), "ar");
      assert.equal(getCurrentLanguage(), "ar");
    });

    it("prefers a saved English preference over an Arabic DOM language", () => {
      setDomLanguage("ar");
      seedAuthenticatedUser({
        preferences: { language: "en", theme: "dark" },
      });

      const currentUser = getCurrentUser();
      assert.ok(currentUser);
      assert.equal(currentUser.preferences.language, "en");
      assert.equal(normalizeLanguage("en"), "en");
      assert.equal(getCurrentLanguage(), "en");
    });
  });

  describe("authenticated preference normalization with DOM lang 'ar'", () => {
    const cases = [
      {
        name: "preferences is missing",
        prepareUser(user) {
          delete user.preferences;
          return user;
        },
      },
      {
        name: "preferences is null",
        overrides: { preferences: null },
      },
      {
        name: "preferences.language is missing",
        overrides: { preferences: { theme: "light" } },
      },
      {
        name: "preferences.language is null",
        overrides: { preferences: { language: null } },
      },
      {
        name: "preferences.language is unsupported 'fr'",
        overrides: { preferences: { language: "fr" } },
      },
      {
        name: "preferences.language is case-mismatched 'AR'",
        overrides: { preferences: { language: "AR" } },
      },
      {
        name: "preferences.language is non-string 123",
        overrides: { preferences: { language: 123 } },
      },
    ];

    for (const testCase of cases) {
      it(`normalizes to 'en' when ${testCase.name}`, () => {
        setDomLanguage("ar");
        const user = makeUser(testCase.overrides ?? {});
        if (testCase.prepareUser) {
          testCase.prepareUser(user);
        }
        seedUsers([user]);
        seedSession({ userId: user.id });

        const currentUser = getCurrentUser();
        assert.ok(currentUser, "expected a valid authenticated user");
        assert.equal(currentUser.preferences.language, "en");
        assert.equal(getCurrentLanguage(), "en");
        assert.equal(
          getCurrentLanguage(),
          normalizeLanguage(currentUser.preferences.language)
        );
      });
    }
  });

  describe("DOM fallback when there is no valid current user", () => {
    it("uses DOM 'ar' when no session exists", () => {
      setDomLanguage("ar");
      assert.equal(getCurrentUser(), null);
      assert.equal(getCurrentLanguage(), "ar");
    });

    it("uses DOM 'en' when no session exists", () => {
      setDomLanguage("en");
      assert.equal(getCurrentUser(), null);
      assert.equal(getCurrentLanguage(), "en");
    });

    it("uses the DOM language when a session exists but users storage is missing", () => {
      seedSession({ userId: "user-1" });

      for (const domLang of ["ar", "en"]) {
        setDomLanguage(domLang);
        assert.equal(getCurrentUser(), null);
        assert.equal(getCurrentLanguage(), domLang);
      }
    });

    it("uses the DOM language when the session references a stale user ID", () => {
      seedUsers([
        makeUser({ id: "user-1", preferences: { language: "ar" } }),
      ]);
      seedSession({ userId: "missing-user" });

      for (const domLang of ["en", "ar"]) {
        setDomLanguage(domLang);
        assert.equal(getCurrentUser(), null);
        assert.equal(getCurrentLanguage(), domLang);
      }
    });

    it("uses DOM 'ar' without throwing when session JSON is corrupt", () => {
      setDomLanguage("ar");
      seedUsers([makeUser()]);
      localStorage.setItem(CURRENT_USER_STORAGE_KEY, "{not-valid-json");

      assert.equal(getCurrentUser(), null);
      assert.doesNotThrow(() => getCurrentLanguage());
      assert.equal(getCurrentLanguage(), "ar");
    });

    it("uses DOM 'ar' without throwing when users JSON is corrupt", () => {
      setDomLanguage("ar");
      localStorage.setItem(USERS_STORAGE_KEY, "[not-valid-json");
      seedSession({ userId: "user-1" });

      assert.equal(getCurrentUser(), null);
      assert.doesNotThrow(() => getCurrentLanguage());
      assert.equal(getCurrentLanguage(), "ar");
    });

    it("uses DOM 'ar' without throwing when users JSON is not an array", () => {
      setDomLanguage("ar");
      seedUsers({ "user-1": makeUser() });
      seedSession({ userId: "user-1" });

      assert.equal(getCurrentUser(), null);
      assert.doesNotThrow(() => getCurrentLanguage());
      assert.equal(getCurrentLanguage(), "ar");
    });

    it("uses DOM 'ar' when the session has no userId property", () => {
      setDomLanguage("ar");
      seedUsers([makeUser({ preferences: { language: "en" } })]);
      seedSession({});

      assert.equal(getCurrentUser(), null);
      assert.equal(getCurrentLanguage(), "ar");
    });

    it("uses DOM 'ar' when the session userId is an empty string", () => {
      setDomLanguage("ar");
      seedUsers([makeUser({ preferences: { language: "en" } })]);
      seedSession({ userId: "" });

      assert.equal(getCurrentUser(), null);
      assert.equal(getCurrentLanguage(), "ar");
    });

    it("uses the DOM language when getUsers() filters out an invalid user record", () => {
      setDomLanguage("en");
      seedUsers([
        makeUser({
          password: 123456,
          preferences: { language: "ar" },
        }),
      ]);
      seedSession({ userId: "user-1" });

      assert.equal(getCurrentUser(), null);
      assert.equal(getCurrentLanguage(), "en");
    });
  });

  describe("DOM fallback language normalization (no valid user)", () => {
    const cases = [
      { domLang: "ar", expected: "ar" },
      { domLang: "en", expected: "en" },
      { domLang: "ar-EG", expected: "en" },
      { domLang: "fr", expected: "en" },
      { domLang: "", expected: "en" },
    ];

    for (const { domLang, expected } of cases) {
      it(`normalizes DOM lang ${JSON.stringify(domLang)} to '${expected}'`, () => {
        setDomLanguage(domLang);
        assert.equal(getCurrentUser(), null);
        assert.equal(getCurrentLanguage(), expected);
        assert.equal(getCurrentLanguage(), normalizeLanguage(domLang));
      });
    }
  });

  describe("storage immutability", () => {
    it("does not write to or mutate stored entries when resolving language", () => {
      setDomLanguage("en");
      const user = seedAuthenticatedUser({
        preferences: { language: "ar", theme: "light" },
      });
      localStorage.setItem("coffee-shop-coupon", "mai20");

      const beforeDump = storage.dump();
      const beforeLength = storage.length;

      for (let index = 0; index < 3; index += 1) {
        assert.equal(getCurrentLanguage(), "ar");
      }

      assert.deepEqual(storage.dump(), beforeDump);
      assert.equal(storage.length, beforeLength);
      assert.equal(
        storage.getItem(USERS_STORAGE_KEY),
        beforeDump[USERS_STORAGE_KEY]
      );
      assert.equal(
        storage.getItem(CURRENT_USER_STORAGE_KEY),
        beforeDump[CURRENT_USER_STORAGE_KEY]
      );
      assert.deepEqual(
        JSON.parse(storage.getItem(USERS_STORAGE_KEY))[0],
        user
      );
    });

    it("does not rewrite corrupt stored values during DOM fallback", () => {
      setDomLanguage("ar");
      localStorage.setItem(CURRENT_USER_STORAGE_KEY, "{broken");
      localStorage.setItem(USERS_STORAGE_KEY, "{also-broken");

      const beforeDump = storage.dump();

      assert.equal(getCurrentLanguage(), "ar");
      assert.deepEqual(storage.dump(), beforeDump);
    });
  });
});
