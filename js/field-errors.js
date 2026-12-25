export function showFieldError(
    input,
    errorElement,
    message
) {
    input.classList.add(
        "is-invalid"
    );

    errorElement.textContent =
        message;

    errorElement.style.display =
        "block";
}

export function clearFieldError(
    input,
    errorElement
) {
    input.classList.remove(
        "is-invalid"
    );

    errorElement.textContent =
        "";

    errorElement.style.display =
        "none";
}
