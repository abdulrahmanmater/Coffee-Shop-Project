// Shop Page

import { products } from "../data/products.data.js";

import {
    getCurrentUser,
} from "./auth.js";

import {
    t,
    normalizeLanguage,
} from "./i18n.js";


const productsSection =
    document.querySelector(
        ".products-section"
    );

const categoriesFilter =
    document.querySelector(
        "#categories-filter"
    );

const filterForm =
    document.querySelector(
        "#filter-form"
    );

const resetFiltersButton =
    document.querySelector(
        "#reset-filters"
    );

const minPriceInput =
    document.querySelector(
        "#min-price"
    );

const maxPriceInput =
    document.querySelector(
        "#max-price"
    );

const filterError =
    document.querySelector(
        "#filter-error"
    );

const sortSelect =
    document.querySelector(
        "#sort-select"
    );

const orderSelect =
    document.querySelector(
        "#order-select"
    );

const resultsCount =
    document.querySelector(
        "#results-count"
    );

const pagination =
    document.querySelector(
        "#pagination"
    );


const PRODUCTS_PER_PAGE = 12;


const SORT_OPTIONS = [
    "price",
    "latest",
    "rating",
];


const ORDER_OPTIONS = [
    "asc",
    "desc",
];


const categories = [
    ...new Set(
        products.map(
            product =>
                product.category
        )
    ),
].sort();


// Get Current Language

function getCurrentLanguage() {
    const currentUser =
        getCurrentUser();

    return normalizeLanguage(
        currentUser?.preferences
            ?.language ??
        document.documentElement.lang
    );
}


// Get Category Name

function getCategoryName(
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


// Get Product Price Range

function getProductPriceRange(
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


// Get Number Parameter

function getNumberParameter(
    params,
    name
) {
    const value =
        params.get(name);

    if (
        value === null ||
        value.trim() === ""
    ) {
        return null;
    }

    const number =
        Number(value);

    return (
        Number.isFinite(
            number
        ) &&
        number >= 0
    )
        ? number
        : null;
}


// Get State From URL

function getStateFromURL() {
    const params =
        new URLSearchParams(
            window.location.search
        );

    const page =
        Number(
            params.get("page")
        );

    const sort =
        params.get("sort");

    const order =
        params.get("order");

    return {
        categories: [
            ...new Set(
                params
                    .getAll(
                        "category"
                    )
                    .filter(
                        category =>
                            categories.includes(
                                category
                            )
                    )
            ),
        ],

        minPrice:
            getNumberParameter(
                params,
                "minPrice"
            ),

        maxPrice:
            getNumberParameter(
                params,
                "maxPrice"
            ),

        sort:
            SORT_OPTIONS.includes(
                sort
            )
                ? sort
                : "latest",

        order:
            ORDER_OPTIONS.includes(
                order
            )
                ? order
                : "desc",

        page:
            Number.isInteger(
                page
            ) &&
                page > 0
                ? page
                : 1,
    };
}


// Update URL

function updateURL(
    state,
    replace = false
) {
    const params =
        new URLSearchParams();

    [
        ...new Set(
            state.categories
        ),
    ].forEach(
        category => {
            params.append(
                "category",
                category
            );
        }
    );

    if (
        state.minPrice !== null
    ) {
        params.set(
            "minPrice",
            state.minPrice
        );
    }

    if (
        state.maxPrice !== null
    ) {
        params.set(
            "maxPrice",
            state.maxPrice
        );
    }

    params.set(
        "sort",
        state.sort
    );

    params.set(
        "order",
        state.order
    );

    if (
        state.page > 1
    ) {
        params.set(
            "page",
            state.page
        );
    }

    const queryString =
        params.toString();

    const url =
        queryString
            ? `${window.location.pathname}?${queryString}`
            : window.location.pathname;

    const method =
        replace
            ? "replaceState"
            : "pushState";

    window.history[method](
        {},
        "",
        url
    );
}


// Navigate To State

function navigateToState(
    state
) {
    updateURL(state);

    renderShop();
}


// Render Categories

function renderCategories() {
    const language =
        getCurrentLanguage();

    categoriesFilter.innerHTML =
        categories
            .map(
                category => {
                    const categoryName =
                        getCategoryName(
                            category,
                            language
                        );

                    return `
                        <div class="form-check">
                            <input
                                class="form-check-input category-checkbox"
                                type="checkbox"
                                value="${category}"
                                id="category-${category}"
                            >

                            <label
                                class="form-check-label"
                                for="category-${category}"
                            >
                                ${categoryName}
                            </label>
                        </div>
                    `;
                }
            )
            .join("");
}


// Sync Filter Controls

function syncFilterControls(
    state
) {
    document
        .querySelectorAll(
            ".category-checkbox"
        )
        .forEach(
            checkbox => {
                checkbox.checked =
                    state.categories.includes(
                        checkbox.value
                    );
            }
        );

    minPriceInput.value =
        state.minPrice ?? "";

    maxPriceInput.value =
        state.maxPrice ?? "";

    sortSelect.value =
        state.sort;

    orderSelect.value =
        state.order;
}


// Filter Products

function filterProducts(
    state
) {
    return products.filter(
        product => {
            const categoryMatch =
                state.categories.length ===
                0 ||
                state.categories.includes(
                    product.category
                );

            const priceRange =
                getProductPriceRange(
                    product
                );

            if (
                state.minPrice ===
                null &&
                state.maxPrice ===
                null
            ) {
                return categoryMatch;
            }

            if (!priceRange) {
                return false;
            }

            const priceMatch =
                (
                    state.minPrice ===
                    null ||
                    priceRange.max >=
                    state.minPrice
                ) &&
                (
                    state.maxPrice ===
                    null ||
                    priceRange.min <=
                    state.maxPrice
                );

            return (
                categoryMatch &&
                priceMatch
            );
        }
    );
}


// Sort Products

function sortProducts(
    productList,
    sort,
    order
) {
    const sortedProducts =
        [...productList];

    const direction =
        order === "asc"
            ? 1
            : -1;

    sortedProducts.sort(
        (a, b) => {
            let difference = 0;

            switch (sort) {
                case "price": {
                    const priceA =
                        getProductPriceRange(
                            a
                        );

                    const priceB =
                        getProductPriceRange(
                            b
                        );

                    const minPriceA =
                        priceA?.min ??
                        Number.POSITIVE_INFINITY;

                    const minPriceB =
                        priceB?.min ??
                        Number.POSITIVE_INFINITY;

                    difference =
                        minPriceA -
                        minPriceB;

                    break;
                }

                case "latest":
                    difference =
                        a.id -
                        b.id;

                    break;

                case "rating":
                    difference =
                        Number(
                            a.rating
                        ) -
                        Number(
                            b.rating
                        );

                    break;
            }

            if (
                difference === 0
            ) {
                difference =
                    a.id -
                    b.id;
            }

            return (
                difference *
                direction
            );
        }
    );

    return sortedProducts;
}


// Format Price

function formatPrice(
    priceRange,
    language
) {
    if (!priceRange) {
        return t(
            "shop.priceUnavailable",
            language
        );
    }

    if (
        priceRange.min ===
        priceRange.max
    ) {
        return `$${priceRange.min.toFixed(
            2
        )}`;
    }

    return (
        `$${priceRange.min.toFixed(
            2
        )} ` +
        `– $${priceRange.max.toFixed(
            2
        )}`
    );
}


// Create Product Card

function createProductCard(
    product
) {
    const language =
        getCurrentLanguage();

    const productColumn =
        document.createElement(
            "div"
        );

    productColumn.className =
        "col-12 col-sm-6 col-lg-4 col-xl-3 " +
        "animate__animated animate__fadeInUp";

    const link =
        document.createElement(
            "a"
        );

    // Product Link

    link.href =
        `product.html?id=${product.id}`;

    link.className =
        "product-link";

    const priceRange =
        getProductPriceRange(
            product
        );

    const categoryName =
        getCategoryName(
            product.category,
            language
        );

    const ratingLabel =
        t(
            "shop.ratingAria",
            language
        ).replace(
            "{rating}",
            product.rating
        );

    link.innerHTML = `
        <article class="card product-card">

            <div
                class="
                    ratio
                    ratio-1x1
                    product-image-wrapper
                    overflow-hidden
                "
            >
                <img
                    src="${product.src}"
                    alt="${product.title}"
                    class="product-image"
                >
            </div>

            <div
                class="
                    card-body
                    d-flex
                    flex-column
                "
            >

                <span class="product-category">
                    ${categoryName}
                </span>

                <h2 class="product-title">
                    ${product.title}
                </h2>

                <div
                    class="
                        d-flex
                        justify-content-between
                        align-items-center
                        gap-2
                        mt-auto
                    "
                >

                    <span class="product-price">
                        ${formatPrice(
        priceRange,
        language
    )}
                    </span>

                    <span
                        class="product-rating"
                        aria-label="${ratingLabel}"
                    >
                        ★ ${product.rating}
                    </span>

                </div>

            </div>

        </article>
    `;

    productColumn.appendChild(
        link
    );

    return productColumn;
}


// Render Products

function renderProducts(
    productList,
    currentPage
) {
    const language =
        getCurrentLanguage();

    productsSection.innerHTML =
        "";

    const startIndex =
        (currentPage - 1) *
        PRODUCTS_PER_PAGE;

    const endIndex =
        startIndex +
        PRODUCTS_PER_PAGE;

    const productsToShow =
        productList.slice(
            startIndex,
            endIndex
        );

    if (
        productsToShow.length ===
        0
    ) {
        productsSection.innerHTML = `
            <div class="col-12">
                <div
                    class="
                        empty-state
                        animate__animated
                        animate__fadeIn
                    "
                >
                    <h2>
                        ${t(
            "shop.noProductsFoundTitle",
            language
        )}
                    </h2>

                    <p>
                        ${t(
            "shop.noProductsFoundDescription",
            language
        )}
                    </p>
                </div>
            </div>
        `;

        return;
    }

    productsToShow.forEach(
        (
            product,
            index
        ) => {
            const productCard =
                createProductCard(
                    product
                );

            productCard.style.animationDelay =
                `${index * 50}ms`;

            productsSection.appendChild(
                productCard
            );
        }
    );
}


// Render Results Count

function renderResultsCount(
    totalProducts,
    currentPage
) {
    const language =
        getCurrentLanguage();

    if (
        totalProducts === 0
    ) {
        resultsCount.textContent =
            t(
                "shop.noProductsFoundCount",
                language
            );

        return;
    }

    const start =
        (currentPage - 1) *
        PRODUCTS_PER_PAGE +
        1;

    const end =
        Math.min(
            currentPage *
            PRODUCTS_PER_PAGE,
            totalProducts
        );

    resultsCount.textContent =
        t(
            "shop.showingProducts",
            language
        )
            .replace(
                "{start}",
                start
            )
            .replace(
                "{end}",
                end
            )
            .replace(
                "{total}",
                totalProducts
            );
}


// Create Pagination Button

function createPaginationButton(
    page,
    currentPage,
    label
) {
    const pageItem =
        document.createElement(
            "li"
        );

    const isActive =
        page === currentPage;

    pageItem.className =
        `page-item ${isActive
            ? "active"
            : ""
        }`;

    pageItem.innerHTML = `
        <button
            class="page-link"
            type="button"
            data-page="${page}"
            ${isActive
            ? 'aria-current="page"'
            : ""
        }
        >
            ${label}
        </button>
    `;

    return pageItem;
}


// Render Pagination

function renderPagination(
    totalProducts,
    currentPage
) {
    const language =
        getCurrentLanguage();

    pagination.innerHTML =
        "";

    const totalPages =
        Math.ceil(
            totalProducts /
            PRODUCTS_PER_PAGE
        );

    if (
        totalPages <= 1
    ) {
        return;
    }

    const previousPage =
        Math.max(
            1,
            currentPage - 1
        );

    const nextPage =
        Math.min(
            totalPages,
            currentPage + 1
        );

    const previousItem =
        createPaginationButton(
            previousPage,
            currentPage,
            t(
                "shop.previous",
                language
            )
        );

    if (
        currentPage === 1
    ) {
        previousItem.classList.add(
            "disabled"
        );

        previousItem.querySelector(
            "button"
        ).disabled = true;
    }

    pagination.appendChild(
        previousItem
    );

    const pages =
        new Set();

    if (
        totalPages <= 7
    ) {
        for (
            let page = 1;
            page <= totalPages;
            page++
        ) {
            pages.add(page);
        }
    } else {
        pages.add(1);
        pages.add(2);

        pages.add(
            totalPages - 1
        );

        pages.add(
            totalPages
        );

        for (
            let page =
                currentPage - 1;
            page <=
            currentPage + 1;
            page++
        ) {
            if (
                page > 0 &&
                page <= totalPages
            ) {
                pages.add(page);
            }
        }
    }

    const sortedPages =
        [...pages].sort(
            (a, b) => a - b
        );

    let previousNumber =
        null;

    sortedPages.forEach(
        page => {
            if (
                previousNumber !==
                null &&
                page -
                previousNumber >
                1
            ) {
                const dots =
                    document.createElement(
                        "li"
                    );

                dots.className =
                    "page-item";

                dots.innerHTML = `
                    <span
                        class="pagination-dots"
                    >
                        ...
                    </span>
                `;

                pagination.appendChild(
                    dots
                );
            }

            pagination.appendChild(
                createPaginationButton(
                    page,
                    currentPage,
                    page
                )
            );

            previousNumber =
                page;
        }
    );

    const nextItem =
        createPaginationButton(
            nextPage,
            currentPage,
            t(
                "shop.next",
                language
            )
        );

    if (
        currentPage ===
        totalPages
    ) {
        nextItem.classList.add(
            "disabled"
        );

        nextItem.querySelector(
            "button"
        ).disabled = true;
    }

    pagination.appendChild(
        nextItem
    );
}


// Render Shop

function renderShop() {
    const language =
        getCurrentLanguage();

    const state =
        getStateFromURL();

    syncFilterControls(
        state
    );

    filterError.classList.add(
        "d-none"
    );

    filterError.textContent =
        "";

    if (
        state.minPrice !== null &&
        state.maxPrice !== null &&
        state.minPrice >
        state.maxPrice
    ) {
        productsSection.innerHTML =
            "";

        filterError.textContent =
            t(
                "shop.invalidPriceRange",
                language
            );

        filterError.classList.remove(
            "d-none"
        );

        resultsCount.textContent =
            t(
                "shop.invalidPriceRange",
                language
            );

        pagination.innerHTML =
            "";

        return;
    }

    const filteredProducts =
        filterProducts(
            state
        );

    const sortedProducts =
        sortProducts(
            filteredProducts,
            state.sort,
            state.order
        );

    const totalPages =
        Math.ceil(
            sortedProducts.length /
            PRODUCTS_PER_PAGE
        );

    let currentPage =
        state.page;

    if (
        totalPages > 0 &&
        currentPage >
        totalPages
    ) {
        currentPage =
            totalPages;

        updateURL(
            {
                ...state,
                page:
                    currentPage,
            },
            true
        );
    }

    if (
        sortedProducts.length ===
        0
    ) {
        currentPage = 1;

        if (
            state.page !== 1
        ) {
            updateURL(
                {
                    ...state,
                    page: 1,
                },
                true
            );
        }
    }

    renderProducts(
        sortedProducts,
        currentPage
    );

    renderResultsCount(
        sortedProducts.length,
        currentPage
    );

    renderPagination(
        sortedProducts.length,
        currentPage
    );
}


// Filter Form

filterForm.addEventListener(
    "submit",
    event => {
        event.preventDefault();

        const selectedCategories =
            [
                ...document.querySelectorAll(
                    ".category-checkbox:checked"
                ),
            ].map(
                checkbox =>
                    checkbox.value
            );

        const minPrice =
            minPriceInput.value.trim() ===
                ""
                ? null
                : Number(
                    minPriceInput.value
                );

        const maxPrice =
            maxPriceInput.value.trim() ===
                ""
                ? null
                : Number(
                    maxPriceInput.value
                );

        const language =
            getCurrentLanguage();

        if (
            (
                minPrice !== null &&
                (
                    !Number.isFinite(
                        minPrice
                    ) ||
                    minPrice < 0
                )
            ) ||
            (
                maxPrice !== null &&
                (
                    !Number.isFinite(
                        maxPrice
                    ) ||
                    maxPrice < 0
                )
            )
        ) {
            filterError.textContent =
                t(
                    "shop.invalidPrices",
                    language
                );

            filterError.classList.remove(
                "d-none"
            );

            return;
        }

        if (
            minPrice !== null &&
            maxPrice !== null &&
            minPrice > maxPrice
        ) {
            filterError.textContent =
                t(
                    "shop.invalidPriceRange",
                    language
                );

            filterError.classList.remove(
                "d-none"
            );

            return;
        }

        navigateToState({
            categories:
                selectedCategories,

            minPrice,

            maxPrice,

            sort:
                sortSelect.value,

            order:
                orderSelect.value,

            page: 1,
        });
    }
);


// Sort Products

sortSelect.addEventListener(
    "change",
    () => {
        const state =
            getStateFromURL();

        navigateToState({
            ...state,

            sort:
                sortSelect.value,

            page: 1,
        });
    }
);


// Sort Order

orderSelect.addEventListener(
    "change",
    () => {
        const state =
            getStateFromURL();

        navigateToState({
            ...state,

            order:
                orderSelect.value,

            page: 1,
        });
    }
);


// Reset Filters

resetFiltersButton.addEventListener(
    "click",
    () => {
        navigateToState({
            categories: [],

            minPrice: null,

            maxPrice: null,

            sort: "latest",

            order: "desc",

            page: 1,
        });
    }
);


// Pagination

pagination.addEventListener(
    "click",
    event => {
        const button =
            event.target.closest(
                "[data-page]"
            );

        if (
            !button ||
            button.disabled
        ) {
            return;
        }

        const page =
            Number(
                button.dataset.page
            );

        if (
            !Number.isInteger(
                page
            ) ||
            page < 1
        ) {
            return;
        }

        const state =
            getStateFromURL();

        navigateToState({
            ...state,
            page,
        });
    }
);


// Browser Navigation

window.addEventListener(
    "popstate",
    renderShop
);


// Watch Language Changes

const languageObserver =
    new MutationObserver(
        mutations => {
            const languageChanged =
                mutations.some(
                    mutation =>
                        mutation.attributeName ===
                        "lang"
                );

            if (
                !languageChanged
            ) {
                return;
            }

            renderCategories();

            renderShop();
        }
    );

languageObserver.observe(
    document.documentElement,
    {
        attributes: true,

        attributeFilter: [
            "lang",
        ],
    }
);


// Initialize

renderCategories();

renderShop();
