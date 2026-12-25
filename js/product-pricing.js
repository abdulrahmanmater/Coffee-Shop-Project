export function getProductPriceRange(
    product
) {
    if (
        !Array.isArray(
            product.variants
        ) ||
        product.variants.length === 0
    ) {
        return null;
    }

    const prices =
        product.variants
            .map(
                variant =>
                    Number(
                        variant.price
                    )
            )
            .filter(
                price =>
                    Number.isFinite(
                        price
                    )
            );

    if (
        prices.length === 0
    ) {
        return null;
    }

    return {
        min: Math.min(
            ...prices
        ),

        max: Math.max(
            ...prices
        ),
    };
}
