// Store Configuration

export const COUPON_STORAGE_KEY = "coffee-shop-coupon";

export const VALID_COUPONS = [
  "mai20",
  "jack20",
  "sale20"
];

export const DISCOUNT_RATE = 0.2;

// Added only at checkout; the cart page displays subtotal minus discount.
export const SHIPPING_COST = 5;

export function isValidCoupon(code) {
  return VALID_COUPONS.includes(code);
}

export function calculateDiscount(subtotal, couponCode) {
  if (isValidCoupon(couponCode) && subtotal > 0) {
    return subtotal * DISCOUNT_RATE;
  }

  return 0;
}
