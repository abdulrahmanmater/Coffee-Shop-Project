export function showError(input, message) {
    clearError(input);

    input.classList.add(
        "is-invalid"
    );

    const error =
        document.createElement("div");

    error.className =
        "validation-error";

    error.textContent =
        message;

    input.insertAdjacentElement(
        "afterend",
        error
    );
}

export function clearError(input) {
    input.classList.remove(
        "is-invalid"
    );

    const existingError =
        input.nextElementSibling;

    if (
        existingError &&
        existingError.classList.contains(
            "validation-error"
        )
    ) {
        existingError.remove();
    }
}
