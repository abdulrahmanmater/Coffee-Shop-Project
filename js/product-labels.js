import { t } from "./i18n.js";

export function getCategoryName(
    category,
    language
) {
    const translationKey =
        `shop.categoryNames.${category}`;

    const translatedCategory =
        t(
            translationKey,
            language
        );

    if (
        translatedCategory !==
        translationKey
    ) {
        return translatedCategory;
    }

    return category
        .replaceAll(
            "-",
            " "
        )
        .replace(
            /\b\w/g,
            letter =>
                letter.toUpperCase()
        );
}
