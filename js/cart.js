// Cart Page

import {
  t,
  normalizeLanguage
} from "./i18n.js";

import {
  CART_STORAGE_KEY,
  MAX_QUANTITY,
  getCart,
  saveCart
} from "./cart-storage.js";

const VALID_COUPONS = [
  "mai20",
  "jack20",
  "sale20"
];

const cartItemsContainer = document.querySelector("#cartItems");

const cartSubtotalElement = document.querySelector("#cartSubtotal");

const cartTotalElement = document.querySelector("#cartTotal");

const discountRowElement = document.querySelector("#discountRow");
const cartDiscountElement = document.querySelector("#cartDiscount");
const couponInput = document.querySelector("#couponInput");
const applyCouponBtn = document.querySelector("#applyCouponBtn");

const COUPON_STORAGE_KEY = "coffee-shop-coupon";

// Get Current Language

function getCurrentLanguage() {
  return normalizeLanguage(
    document.documentElement.lang
  );
}

// Format Price

function formatPrice(price) {
  return `$${Number(price).toFixed(2)}`;
}

// Calculate Cart Total

function calculateCartTotal(cart) {
  return cart.reduce(
    (total, item) => total + Number(item.unitPrice) * Number(item.quantity),
    0,
  );
}

// Escape HTML

function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// Remove Cart Item

function removeCartItem(productId, size, type) {
  const cart = getCart();

  const updatedCart = cart.filter(
    (item) =>
      !(
        item.productId === productId &&
        item.size === size &&
        item.type === type
      ),
  );

  saveCart(updatedCart);

  renderCart();
}

// Update Cart Quantity

function updateCartQuantity(productId, size, type, quantity) {
  const cart = getCart();

  const item = cart.find(
    (cartItem) =>
      cartItem.productId === productId &&
      cartItem.size === size &&
      cartItem.type === type,
  );

  if (!item) {
    return;
  }

  const newQuantity = Number(quantity);

  if (!Number.isInteger(newQuantity) || newQuantity < 1 || newQuantity > MAX_QUANTITY) {
    renderCart();
    return;
  }

  item.quantity = newQuantity;

  item.totalPrice = item.unitPrice * item.quantity;

  saveCart(cart);

  renderCart();
}

// Create Cart Row

function createCartRow(item) {
  const row = document.createElement("tr");

  row.innerHTML = `
        <td>
            <button
                type="button"
                class="btn-remove"
                data-remove-product="${item.productId}"
                data-remove-size="${escapeHTML(item.size ?? "")}"
                data-remove-type="${escapeHTML(item.type ?? "")}"
                aria-label="Remove ${escapeHTML(item.title)}"
            >
                &times;
            </button>
        </td>

        <td>
            <div class="cart-product-info">

                <img
                    src="${escapeHTML(item.image)}"
                    alt="${escapeHTML(item.title)}"
                    class="cart-product-thumb"
                >

                <div>
                    <div class="cart-product-name">
                        ${escapeHTML(item.title)}
                    </div>

                    ${
                      item.size || item.type
                        ? `
                                <div class="cart-product-variant">
                                    ${item.size ? escapeHTML(item.size) : ""}

                                    ${item.size && item.type ? " · " : ""}

                                    ${item.type ? escapeHTML(item.type) : ""}
                                </div>
                            `
                        : ""
                    }

                </div>

            </div>
        </td>

        <td class="cart-price">
            ${formatPrice(item.unitPrice)}
        </td>

        <td>
            <input
                type="number"
                class="form-control cart-qty-input"
                value="${item.quantity}"
                min="1"
                max="99"
                step="1"
                data-quantity-product="${item.productId}"
                data-quantity-size="${escapeHTML(item.size ?? "")}"
                data-quantity-type="${escapeHTML(item.type ?? "")}"
                aria-label="Quantity"
            >
        </td>

        <td class="cart-subtotal">
            ${formatPrice(item.unitPrice * item.quantity)}
        </td>
    `;

  return row;
}

// Render Empty Cart

function renderEmptyCart() {
  const language = getCurrentLanguage();

  cartItemsContainer.innerHTML = `
        <tr>
            <td
                colspan="5"
                class="text-center py-5"
            >
                <div class="cart-empty-state">
                    <p class="cart-empty-text">
                        ${escapeHTML(t("cart.emptyCart", language))}
                    </p>

                    <a
                        href="shop.html"
                        class="checkout-btn"
                    >
                        ${escapeHTML(t("cart.continueShopping", language))}
                    </a>
                </div>
            </td>
        </tr>
    `;
}

// Render Cart

function renderCart() {
  if (!cartItemsContainer) {
    return;
  }

  const cart = getCart();

  if (cart.length === 0) {
    localStorage.removeItem(COUPON_STORAGE_KEY);

    renderEmptyCart();

    updateCartTotals([]);

    return;
  }

  cartItemsContainer.innerHTML = "";

  cart.forEach((item) => {
    cartItemsContainer.appendChild(createCartRow(item));
  });

  updateCartTotals(cart);
}

// Update Cart Totals

function updateCartTotals(cart) {
  const subtotal = calculateCartTotal(cart);

  let discount = 0;
  const appliedCoupon = localStorage.getItem(COUPON_STORAGE_KEY);
  if (
    VALID_COUPONS.includes(appliedCoupon) &&
    subtotal > 0
  ) {
    discount = subtotal * 0.2;
  }

  if (cartSubtotalElement) {
    cartSubtotalElement.textContent = formatPrice(subtotal);
  }

  if (discountRowElement && cartDiscountElement) {
    if (discount > 0) {
      discountRowElement.style.display = "flex";
      cartDiscountElement.textContent = "-" + formatPrice(discount);
    } else {
      discountRowElement.style.display = "none";
    }
  }

  if (cartTotalElement) {
    cartTotalElement.textContent = formatPrice(subtotal - discount);
  }
}

// Cart Events

function addCartEvents() {
  cartItemsContainer.addEventListener("click", (event) => {
    const removeButton = event.target.closest("[data-remove-product]");

    if (!removeButton) {
      return;
    }

    const productId = Number(removeButton.dataset.removeProduct);

    const size = removeButton.dataset.removeSize || null;

    const type = removeButton.dataset.removeType || null;

    removeCartItem(productId, size, type);
  });

  cartItemsContainer.addEventListener("change", (event) => {
    const quantityInput = event.target.closest("[data-quantity-product]");

    if (!quantityInput) {
      return;
    }

    const productId = Number(quantityInput.dataset.quantityProduct);

    const size = quantityInput.dataset.quantitySize || null;

    const type = quantityInput.dataset.quantityType || null;

    updateCartQuantity(productId, size, type, quantityInput.value);
  });

  if (applyCouponBtn && couponInput) {
    applyCouponBtn.addEventListener("click", () => {
      const language = getCurrentLanguage();
      const cart = getCart();

      if (cart.length === 0) {
        localStorage.removeItem(COUPON_STORAGE_KEY);
        updateCartTotals(cart);
        alert(t("cart.emptyCart", language));
        return;
      }

      const code = couponInput.value.trim().toLowerCase();

      if (VALID_COUPONS.includes(code)) {
        localStorage.setItem(COUPON_STORAGE_KEY, code);
        alert(t("cart.couponApplied", language));
      } else {
        localStorage.removeItem(COUPON_STORAGE_KEY);
        alert(t("cart.invalidCoupon", language));
      }
      updateCartTotals(cart);
    });
  }
}

// Listen For Cart Changes From Another Tab

window.addEventListener("storage", (event) => {
  if (
    event.key === CART_STORAGE_KEY ||
    event.key === COUPON_STORAGE_KEY
  ) {
    renderCart();
  }
});

// Initialize

addCartEvents();

renderCart();
