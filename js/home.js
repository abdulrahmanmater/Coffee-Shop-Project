document.addEventListener("DOMContentLoaded", function () {
    const train = document.getElementById("productTrain");
    const wrapper = document.getElementById("trainWrapper");

    if (!train || !wrapper) {
        return;
    }

    let isPermanentlyStopped = false;
    let isHovered = false;
    let scrollSpeed = 0.5;
    let animationId;
    let scrollPosition = 0;
    let lastDirectionIsRTL = null;

    const originalWidth = train.scrollWidth;

    train.innerHTML += train.innerHTML + train.innerHTML;

    function isRTL() {
        return window.getComputedStyle(wrapper).direction === "rtl";
    }

    function startTrain() {
        const directionIsRTL = isRTL();

        if (directionIsRTL !== lastDirectionIsRTL) {
            lastDirectionIsRTL = directionIsRTL;
            scrollPosition = 0;
            wrapper.scrollLeft = 0;
        }

        if (!isPermanentlyStopped && !isHovered) {
            if (directionIsRTL) {
                scrollPosition -= scrollSpeed;

                if (scrollPosition <= -originalWidth) {
                    scrollPosition = 0;
                }
            } else {
                scrollPosition += scrollSpeed;

                if (scrollPosition >= originalWidth) {
                    scrollPosition = 0;
                }
            }

            wrapper.scrollLeft = scrollPosition;
        }
        animationId = requestAnimationFrame(startTrain);
    }

    startTrain();

    const cards = train.querySelectorAll(".product-card-item");
    cards.forEach((card) => {
        card.addEventListener("mouseenter", function () {
            isHovered = true;
        });
        card.addEventListener("mouseleave", function () {
            if (!isPermanentlyStopped) {
                isHovered = false;
            }
        });
    });
});
