import { getMessage } from "./i18n.js";

import { showError, clearError } from "./form-errors.js";


export function validateName(input) {
    const value =
        input.value.trim();

    if (!value) {
        showError(
            input,
            getMessage("nameRequired")
        );

        return false;
    }

    if (value.length < 2) {
        showError(
            input,
            getMessage("nameTooShort")
        );

        return false;
    }

    if (value.length > 50) {
        showError(
            input,
            getMessage("nameTooLong")
        );

        return false;
    }

    // Validate that the value contains only letters, spaces, apostrophes, or hyphens.
    // \p{L} supports letters from all languages, including Arabic.
    // The + requires at least one character, while ^ and $ ensure the entire value matches.
    if (
        !/^[\p{L}\s'-]+$/u.test(
            value
        )
    ) {
        showError(
            input,
            getMessage("invalidName")
        );
        return false;
    }
    clearError(input);
    return true;
}


export function validateEmail(input) {
    const value =
        input.value.trim();

    if (!value) {
        showError(
            input,
            getMessage("emailRequired")
        );

        return false;
    }

    if (value.length > 100) {
        showError(
            input,
            getMessage("emailTooLong")
        );

        return false;
    }

    const emailPattern =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
        !emailPattern.test(value)
    ) {
        showError(
            input,
            getMessage("invalidEmail")
        );

        return false;
    }

    clearError(input);

    return true;
}


export function validatePhone(input) {
    const value =
        input.value.trim();

    if (!value) {
        showError(
            input,
            getMessage(
                "phoneRequired"
            )
        );

        return false;
    }

    const normalizedValue =
        value.replace(
            /[\s-]/g,
            ""
        );

    const egyptianPhonePattern =
        /^(?:01[0125]\d{8}|\+201[0125]\d{8})$/;

    if (
        !egyptianPhonePattern.test(
            normalizedValue
        )
    ) {
        showError(
            input,
            getMessage(
                "invalidEgyptianPhone"
            )
        );

        return false;
    }

    clearError(input);

    return true;
}
