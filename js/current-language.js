import { getCurrentUser } from "./auth.js";
import { normalizeLanguage } from "./i18n.js";

export function getCurrentLanguage() {
  const currentUser = getCurrentUser();

  return normalizeLanguage(
    currentUser?.preferences?.language ??
    document.documentElement.lang
  );
}
