// Cart Storage

import { products } from "../data/products.data.js";

export const CART_STORAGE_KEY = "coffee-shop-cart";

export const MAX_QUANTITY = 99;

const productsById = new Map(
  products.map((product) => [product.id, product])
);

function toFiniteNumber(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "string" && value.trim() !== "") {
    const number = Number(value);

    return Number.isFinite(number) ? number : null;
  }

  return null;
}

function isSupportedVariant(product, size, type) {
  return product.variants.some(
    (variant) => variant.size === size && variant.type === type
  );
}

function normalizeCartItem(item) {
  if (
    item === null ||
    typeof item !== "object" ||
    Array.isArray(item)
  ) {
    return null;
  }

  const productId = toFiniteNumber(item.productId);

  if (
    productId === null ||
    !Number.isInteger(productId) ||
    productId <= 0
  ) {
    return null;
  }

  const product = productsById.get(productId);

  if (!product) {
    return null;
  }

  if (
    typeof item.title !== "string" ||
    item.title.trim() === ""
  ) {
    return null;
  }

  if (
    typeof item.image !== "string" ||
    item.image.trim() === ""
  ) {
    return null;
  }

  if (
    typeof item.size !== "string" ||
    typeof item.type !== "string"
  ) {
    return null;
  }

  if (!isSupportedVariant(product, item.size, item.type)) {
    return null;
  }

  const quantity = toFiniteNumber(item.quantity);

  if (
    quantity === null ||
    !Number.isInteger(quantity) ||
    quantity < 1
  ) {
    return null;
  }

  const unitPrice = toFiniteNumber(item.unitPrice);

  if (unitPrice === null || unitPrice < 0) {
    return null;
  }

  const normalizedQuantity = Math.min(MAX_QUANTITY, quantity);

  return {
    productId,
    title: item.title,
    image: item.image,
    size: item.size,
    type: item.type,
    quantity: normalizedQuantity,
    unitPrice,
    totalPrice: unitPrice * normalizedQuantity
  };
}

export function normalizeCart(cart) {
  if (!Array.isArray(cart)) {
    return [];
  }

  return cart
    .map(normalizeCartItem)
    .filter((item) => item !== null);
}

export function saveCart(cart) {
  const normalizedCart = normalizeCart(cart);

  try {
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify(normalizedCart)
    );
  } catch {
    // Storage unavailable; keep in-memory result.
  }

  return normalizedCart;
}

export function getCart() {
  try {
    const storedCart = localStorage.getItem(CART_STORAGE_KEY);

    if (!storedCart) {
      return [];
    }

    const parsedCart = JSON.parse(storedCart);

    if (!Array.isArray(parsedCart)) {
      return [];
    }

    const normalizedCart = normalizeCart(parsedCart);

    if (
      JSON.stringify(normalizedCart) !== JSON.stringify(parsedCart)
    ) {
      saveCart(normalizedCart);
    }

    return normalizedCart;
  } catch {
    return [];
  }
}
