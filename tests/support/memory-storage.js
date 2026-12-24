// In-memory Storage implementation used by unit tests so that Node never
// touches real browser storage.

export function createMemoryStorage() {
  const store = new Map();

  return {
    get length() {
      return store.size;
    },

    key(index) {
      return [...store.keys()][index] ?? null;
    },

    getItem(key) {
      const normalizedKey = String(key);

      return store.has(normalizedKey) ? store.get(normalizedKey) : null;
    },

    setItem(key, value) {
      store.set(String(key), String(value));
    },

    removeItem(key) {
      store.delete(String(key));
    },

    clear() {
      store.clear();
    },

    dump() {
      return Object.fromEntries(store);
    },
  };
}

export function installMemoryStorage() {
  const storage = createMemoryStorage();

  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    configurable: true,
    writable: true,
  });

  return storage;
}
