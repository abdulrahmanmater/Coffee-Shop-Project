

import {
    t,
    normalizeLanguage,
    getCurrentLanguage,
    getMessage
} from "./i18n.js";

import {
    CART_STORAGE_KEY,
    getCart
} from "./cart-storage.js";

import {
    COUPON_STORAGE_KEY,
    SHIPPING_COST,
    calculateDiscount
} from "./store-config.js";

import { formatPrice, escapeHTML } from "./format.js";

import { showError, clearError } from "./form-errors.js";

import {
    validateName,
    validateEmail,
    validatePhone
} from "./validation.js";

let isSubmitting = false;
const checkoutForm =
    document.getElementById(
        "checkoutForm"
    );

const firstNameInput =
    document.getElementById(
        "firstName"
    );

const lastNameInput =
    document.getElementById(
        "lastName"
    );

const companyInput =
    document.getElementById(
        "company"
    );

const countryInput =
    document.getElementById(
        "country"
    );

const streetAddressInput =
    document.getElementById(
        "streetAddress"
    );

const apartmentInput =
    document.getElementById(
        "apartment"
    );

const cityInput =
    document.getElementById(
        "city"
    );

const stateInput =
    document.getElementById(
        "state"
    );

const zipCodeInput =
    document.getElementById(
        "zipCode"
    );

const phoneInput =
    document.getElementById(
        "checkoutPhone"
    );

const emailInput =
    document.getElementById(
        "checkoutEmail"
    );

const orderNotesInput =
    document.getElementById(
        "orderNotes"
    );

const checkoutItemsContainer =
    document.getElementById(
        "checkoutItems"
    );

const checkoutSubtotalElement =
    document.getElementById(
        "checkoutSubtotal"
    );

const checkoutShippingElement =
    document.getElementById(
        "checkoutShipping"
    );

const checkoutTotalElement =
    document.getElementById(
        "checkoutTotal"
    );

const placeOrderButton =
    document.querySelector(
        ".checkout-submit-btn"
    );
if (
    !checkoutForm ||
    !firstNameInput ||
    !lastNameInput ||
    !companyInput ||
    !countryInput ||
    !streetAddressInput ||
    !apartmentInput ||
    !cityInput ||
    !stateInput ||
    !zipCodeInput ||
    !phoneInput ||
    !emailInput ||
    !orderNotesInput ||
    !checkoutItemsContainer ||
    !checkoutSubtotalElement ||
    !checkoutShippingElement ||
    !checkoutTotalElement ||
    !placeOrderButton
) {
    throw new Error(
        "Checkout page elements could not be found."
    );
}

function calculateSubtotal(
    cart
) {
    return cart.reduce(
        (
            total,
            item
        ) =>
            total +
            Number(
                item.unitPrice
            ) *
            Number(
                item.quantity
            ),
        0
    );
}

function calculateTotal(
    subtotal
) {
    return subtotal +
        SHIPPING_COST;
}

function renderEmptyOrder() {
    const language =
        getCurrentLanguage();

    localStorage.removeItem(
        COUPON_STORAGE_KEY
    );

    checkoutItemsContainer.innerHTML =
        `
            <div class="checkout-empty-order">
                <p class="checkout-empty-order-text">
                    ${escapeHTML(
                        t(
                            "checkout.emptyOrder",
                            language
                        )
                    )}
                </p>
                               <a
                    href="shop.html"
                    class="checkout-empty-order-link"
                >
                    ${escapeHTML(
                        t(
                            "checkout.continueShopping",
                            language
                        )
                    )}
                </a>
            </div>
        `;
    checkoutSubtotalElement.textContent =
        formatPrice(0);
    checkoutShippingElement.textContent =
        formatPrice(0);
    checkoutTotalElement.textContent =
        formatPrice(0);
    placeOrderButton.disabled =
        true;
}

function createCheckoutItem(
    item
) {
    const itemElement =
        document.createElement(
            "div"
        );
    itemElement.className =
        "checkout-summary-item";
    const details =
        document.createElement(
            "div"
        );
    details.className =
        "checkout-summary-details";
    const title =
        document.createElement(
            "span"
        );
    title.className =
        "checkout-summary-title";
    title.textContent =
        item.title;
    const variantText =
        [
            item.size,
            item.type
        ]
            .filter(
                value =>
                    value !== null &&
                    value !== undefined &&
                    value !== ""
            )
            .join(" · ");
    if (variantText) {
        const variant =
            document.createElement(
                "span"
            );
        variant.className =
            "checkout-summary-variant";
        variant.textContent =
            variantText;
        details.appendChild(
            variant
        );
    }
    const quantity =
        document.createElement(
            "span"
        );
    quantity.className =
        "checkout-summary-quantity";
    quantity.textContent =
        `×${Number(
            item.quantity
        )}`;
    title.appendChild(
        quantity
    );
    details.insertBefore(
        title,
        details.firstChild
    );
    const price =
        document.createElement(
            "span"
        );
    price.className =
        "checkout-summary-item-price";
    price.textContent =
        formatPrice(
            Number(
                item.unitPrice
            ) *
            Number(
                item.quantity
            )
        );
    itemElement.appendChild(
        details
    );
    itemElement.appendChild(
        price
    );
    return itemElement;
}

function renderOrder() {
    const cart =
        getCart();
    if (
        cart.length === 0
    ) {
        renderEmptyOrder();
        return;
    }
    checkoutItemsContainer.innerHTML =
        "";
    cart.forEach(
        item => {
            checkoutItemsContainer.appendChild(
                createCheckoutItem(
                    item
                )
            );
        }
    );
    const subtotal =
        calculateSubtotal(
            cart
        );

    const appliedCoupon =
        localStorage.getItem(COUPON_STORAGE_KEY);
    const discount = calculateDiscount(subtotal, appliedCoupon);

    const total = subtotal - discount + SHIPPING_COST;

    checkoutSubtotalElement.textContent =
        formatPrice(
            subtotal
        );

    const checkoutDiscountRow = document.getElementById("checkoutDiscountRow");
    const checkoutDiscount = document.getElementById("checkoutDiscount");
    if (checkoutDiscountRow && checkoutDiscount) {
        if (discount > 0) {
            checkoutDiscountRow.style.display = "flex";
            checkoutDiscount.textContent = "-" + formatPrice(discount);
        } else {
            checkoutDiscountRow.style.display = "none";
        }
    }

    checkoutShippingElement.textContent =
        formatPrice(
            SHIPPING_COST
        );
    checkoutTotalElement.textContent =
        formatPrice(
            total
        );
    placeOrderButton.disabled =
        false;
}

function validateCompany() {
    const value =
        companyInput.value.trim();
    if (!value) {
        clearError(
            companyInput
        );
        return true;
    }
    if (value.length > 100) {
        showError(
            companyInput,
            getMessage(
                "companyTooLong"
            )
        );
        return false;
    }
    clearError(
        companyInput
    );
    return true;
}

function validateRequiredText(
    input,
    requiredMessage,
    maxLengthMessage,
    maxLength
) {
    const value =
        input.value.trim();
    if (!value) {
        showError(
            input,
            getMessage(
                requiredMessage
            )
        );
        return false;
    }
    if (
        value.length >
        maxLength
    ) {
        showError(
            input,
            getMessage(
                maxLengthMessage
            )
        );
        return false;
    }
    clearError(input);
    return true;
}

function validateCountry() {
    if (
        !countryInput.value
    ) {
        showError(
            countryInput,
            getMessage(
                "countryRequired"
            )
        );
        return false;
    }
    clearError(
        countryInput
    );
    return true;
}

function validateState() {
    if (
        !stateInput.value
    ) {
        showError(
            stateInput,
            getMessage(
                "stateRequired"
            )
        );
        return false;
    }
    clearError(
        stateInput
    );
    return true;
}

function validateZipCode() {
    const value =
        zipCodeInput.value.trim();
    if (!value) {
        showError(
            zipCodeInput,
            getMessage(
                "zipCodeRequired"
            )
        );
        return false;
    }
    if (
        value.length < 3 ||
        value.length > 10
    ) {
        showError(
            zipCodeInput,
            getMessage(
                "invalidZipCode"
            )
        );
        return false;
    }
    if (
        !/^[A-Za-z0-9\s-]+$/.test(
            value
        )
    ) {
        showError(
            zipCodeInput,
            getMessage(
                "invalidZipCode"
            )
        );
        return false;
    }
    clearError(
        zipCodeInput
    );
    return true;
}

function validateApartment() {
    const value =
        apartmentInput.value.trim();
    if (!value) {
        clearError(
            apartmentInput
        );
        return true;
    }
    if (value.length > 100) {
        showError(
            apartmentInput,
            getMessage(
                "apartmentTooLong"
            )
        );
        return false;
    }
    clearError(
        apartmentInput
    );
    return true;
}

function validateOrderNotes() {
    const value =
        orderNotesInput.value.trim();
    if (!value) {
        clearError(
            orderNotesInput
        );
        return true;
    }
    if (value.length > 500) {
        showError(
            orderNotesInput,
            getMessage(
                "orderNotesTooLong"
            )
        );
        return false;
    }
    clearError(
        orderNotesInput
    );
    return true;
}

function validateCheckoutForm() {
    return (
        validateName(
            firstNameInput
        ) &&
        validateName(
            lastNameInput
        ) &&
        validateCompany() &&
        validateCountry() &&
        validateRequiredText(
            streetAddressInput,
            "streetAddressRequired",
            "streetAddressTooLong",
            200
        ) &&
        validateApartment() &&
        validateRequiredText(
            cityInput,
            "cityRequired",
            "cityTooLong",
            100
        ) &&
        validateState() &&
        validateZipCode() &&
        validatePhone(phoneInput) &&
        validateEmail(emailInput) &&
        validateOrderNotes()
    );
}

function normalizeFormValues() {
    firstNameInput.value =
        firstNameInput.value.trim();
    lastNameInput.value =
        lastNameInput.value.trim();
    companyInput.value =
        companyInput.value.trim();
    streetAddressInput.value =
        streetAddressInput.value.trim();
    apartmentInput.value =
        apartmentInput.value.trim();
    cityInput.value =
        cityInput.value.trim();
    zipCodeInput.value =
        zipCodeInput.value.trim();
    phoneInput.value =
        phoneInput.value.trim();
    emailInput.value =
        emailInput.value.trim();
    orderNotesInput.value =
        orderNotesInput.value.trim();
}

firstNameInput.addEventListener(
    "input",
    () =>
        validateName(
            firstNameInput
        )
);

lastNameInput.addEventListener(
    "input",
    () =>
        validateName(
            lastNameInput
        )
);

companyInput.addEventListener(
    "input",
    validateCompany
);

countryInput.addEventListener(
    "change",
    validateCountry
);

streetAddressInput.addEventListener(
    "input",
    () =>
        validateRequiredText(
            streetAddressInput,
            "streetAddressRequired",
            "streetAddressTooLong",
            200
        )
);

apartmentInput.addEventListener(
    "input",
    validateApartment
);

cityInput.addEventListener(
    "input",
    () =>
        validateRequiredText(
            cityInput,
            "cityRequired",
            "cityTooLong",
            100
        )
);

stateInput.addEventListener(
    "change",
    validateState
);

zipCodeInput.addEventListener(
    "input",
    validateZipCode
);

phoneInput.addEventListener(
    "input",
    () => validatePhone(phoneInput)
);

emailInput.addEventListener(
    "input",
    () => validateEmail(emailInput)
);

orderNotesInput.addEventListener(
    "input",
    validateOrderNotes
);

checkoutForm.addEventListener(
    "submit",
    event => {
        event.preventDefault();

        if (isSubmitting) {
            return;
        }

        const cart =
            getCart();

        if (
            cart.length === 0
        ) {
            renderEmptyOrder();
            return;
        }

        const isFormValid =
            validateCheckoutForm();

        if (!isFormValid) {
            const firstInvalidField =
                checkoutForm.querySelector(
                    ".is-invalid"
                );

            if (firstInvalidField) {
                firstInvalidField.focus();
            }

            return;
        }

        normalizeFormValues();

        const language =
            getCurrentLanguage();

        const completeOrder = () => {
            // Clear cart after successful order submission
            localStorage.removeItem(
                CART_STORAGE_KEY
            );

            localStorage.removeItem(
                COUPON_STORAGE_KEY
            );

            renderOrder();
        };

        const successTitle =
            t(
                "checkout.orderPlacedTitle",
                language
            );

        const successMessage =
            t(
                "checkout.orderPlacedMessage",
                language
            );

        isSubmitting = true;

        if (typeof Swal !== "undefined") {
            placeOrderButton.disabled =
                true;

            let dialog;

            try {
                dialog = Swal.fire({
                    icon: "success",

                    title: successTitle,

                    text: successMessage,

                    confirmButtonText: t(
                        "checkout.continue",
                        language
                    ),

                    confirmButtonColor:
                        "#c69a3a"
                });
            } catch {
                isSubmitting = false;

                placeOrderButton.disabled =
                    false;

                return;
            }

            Promise.resolve(dialog)
                .then(result => {
                    if (
                        result &&
                        result.isConfirmed ===
                        true
                    ) {
                        completeOrder();
                    } else {
                        placeOrderButton.disabled =
                            false;
                    }
                })
                .catch(() => {
                    placeOrderButton.disabled =
                        false;
                })
                .finally(() => {
                    isSubmitting = false;
                });
        } else {
            try {
                alert(
                    `${successTitle}\n\n${successMessage}`
                );

                completeOrder();
            } finally {
                isSubmitting = false;
            }
        }
    }
);

window.addEventListener(
    "storage",
    event => {
        if (
            event.key ===
            CART_STORAGE_KEY ||
            event.key ===
            COUPON_STORAGE_KEY
        ) {
            renderOrder();
        }
    }
);

renderOrder();