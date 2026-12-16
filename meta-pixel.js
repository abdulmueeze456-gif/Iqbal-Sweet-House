/* Meta Pixel for the public Iqbal Sweet House storefront. */
(function (window, document) {
    "use strict";

    const pixelId = "1157715173722525";
    const viewedProducts = new Set();

    if (!window.__iqbalMetaPixelInstalled) {
        window.__iqbalMetaPixelInstalled = true;
        if (!window.fbq) {
            (function (f, b, e, v, n, t, s) {
                if (f.fbq) return;
                n = f.fbq = function () {
                    n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
                };
                if (!f._fbq) f._fbq = n;
                n.push = n;
                n.loaded = true;
                n.version = "2.0";
                n.queue = [];
                t = b.createElement(e);
                t.async = true;
                t.src = v;
                s = b.getElementsByTagName(e)[0];
                s.parentNode.insertBefore(t, s);
            })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
        }
        window.fbq("init", pixelId);
        window.fbq("track", "PageView");
    }

    function send(eventName, payload, options) {
        if (typeof window.fbq !== "function") return false;
        try {
            window.fbq("track", eventName, payload, options);
            return true;
        } catch (error) {
            return false;
        }
    }

    function normalizeItem(item) {
        const normalized = {
            item_name: String(item.name || item.item_name || "Product"),
            quantity: Math.max(1, Number(item.quantity) || 1),
            item_price: Math.max(0, Number(item.price ?? item.item_price) || 0)
        };
        const variant = item.weight ?? item.variant;
        if (variant !== undefined && variant !== null && variant !== "") {
            normalized.item_variant = String(variant) + (typeof variant === "number" ? " KG" : "");
        }
        return normalized;
    }

    function itemValue(items) {
        return items.reduce((sum, item) => sum + item.item_price * item.quantity, 0);
    }

    window.trackMetaViewContent = function (name, value, currency) {
        const productName = String(name || "").trim();
        if (!productName || viewedProducts.has(productName.toLowerCase())) return false;
        viewedProducts.add(productName.toLowerCase());
        return send("ViewContent", {
            content_name: productName,
            content_type: "product",
            value: Math.max(0, Number(value) || 0),
            currency: currency || "PKR"
        });
    };

    window.trackMetaAddToCart = function (name, unitPrice, quantity, variant) {
        const items = [normalizeItem({ name: name, price: unitPrice, quantity: quantity, weight: variant })];
        return send("AddToCart", {
            content_name: items[0].item_name,
            content_type: "product",
            contents: items,
            num_items: items[0].quantity,
            value: itemValue(items),
            currency: "PKR"
        });
    };

    window.trackMetaInitiateCheckout = function (items) {
        const contents = Array.isArray(items) ? items.map(normalizeItem) : [];
        return send("InitiateCheckout", {
            content_type: "product",
            content_name: contents.map(item => item.item_name).join(", "),
            contents: contents,
            num_items: contents.reduce((sum, item) => sum + item.quantity, 0),
            value: itemValue(contents),
            currency: "PKR"
        });
    };

    const purchaseEventsInMemory = new Set();
    window.trackMetaPurchase = function (orderId, value, purchasedItems) {
        const eventId = String(orderId || "").trim();
        const orderValue = Number(value);
        if (!eventId || !Number.isFinite(orderValue) || orderValue < 0) return false;

        const storageKey = "iqbalMetaPurchase:" + eventId;
        try {
            if (window.localStorage.getItem(storageKey) === "1") return false;
            window.localStorage.setItem(storageKey, "1");
        } catch (error) {
            if (purchaseEventsInMemory.has(eventId)) return false;
            purchaseEventsInMemory.add(eventId);
        }

        const items = Array.isArray(purchasedItems) ? purchasedItems.map(normalizeItem) : [];
        const tracked = send("Purchase", {
            content_type: "product",
            content_name: items.map(item => item.item_name).join(", "),
            contents: items,
            num_items: items.reduce((sum, item) => sum + item.quantity, 0),
            value: orderValue,
            currency: "PKR"
        }, { eventID: eventId });

        if (!tracked) {
            purchaseEventsInMemory.delete(eventId);
            try {
                window.localStorage.removeItem(storageKey);
            } catch (error) {
                // In-memory protection remains for this page session.
            }
        }
        return tracked;
    };

    function observeProductCards() {
        const cards = Array.from(document.querySelectorAll(".product-card"));
        const reportCard = function (card) {
            const title = card.querySelector(".product-info h3, h3");
            const priceNode = card.querySelector(".product-info h4, .product-info strong, strong");
            if (!title || !priceNode) return;
            const match = priceNode.textContent.match(/Rs\.?\s*([\d,]+)/i);
            if (!match) return;
            window.trackMetaViewContent(title.textContent, Number(match[1].replace(/,/g, "")), "PKR");
        };

        if ("IntersectionObserver" in window) {
            const observer = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
                        reportCard(entry.target);
                        observer.unobserve(entry.target);
                    }
                });
            }, { threshold: 0.5 });
            cards.forEach(card => observer.observe(card));
        } else {
            const scanVisibleCards = function () {
                cards.forEach(function (card) {
                    const rect = card.getBoundingClientRect();
                    if (rect.bottom > 0 && rect.top < window.innerHeight) reportCard(card);
                });
            };
            window.addEventListener("scroll", scanVisibleCards, { passive: true });
            window.addEventListener("resize", scanVisibleCards);
            scanVisibleCards();
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", observeProductCards, { once: true });
    } else {
        observeProductCards();
    }
})(window, document);
