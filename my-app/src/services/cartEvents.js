export const CART_COUNT_CHANGED = "cartCountChanged";

export const getStoredCartCount = () => {
    const count = Number(localStorage.getItem("cart_count") || 0);
    return Number.isNaN(count) ? 0 : count;
};

export const setStoredCartCount = (count) => {
    const safeCount = Math.max(0, Number(count) || 0);

    localStorage.setItem("cart_count", String(safeCount));

    window.dispatchEvent(
        new CustomEvent(CART_COUNT_CHANGED, {
            detail: { count: safeCount },
        })
    );
};

export const increaseCartCount = (quantity = 1) => {
    const current = getStoredCartCount();
    const next = current + Number(quantity || 1);

    setStoredCartCount(next);
};

export const clearStoredCartCount = () => {
    localStorage.setItem("cart_count", "0");

    window.dispatchEvent(
        new CustomEvent(CART_COUNT_CHANGED, {
            detail: { count: 0 },
        })
    );
};