
const API_URL = "http://localhost:3000/api";

let products = [];
let currentCategory = "all";
let cartItems = 0;

const cartCount = document.getElementById("cart-count");
const toast = document.getElementById("toast");
const sortSelect = document.getElementById("sort-select");
const catButtons = document.querySelectorAll(".cat-btn");

const menuBtn = document.getElementById("menu-btn");
const closeBtn = document.getElementById("close-btn");
const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("overlay");

// =================================
// LOAD PRODUCTS FROM MONGODB
// =================================

async function loadProducts() {

    try {

        const response = await fetch(API_URL + "/products");

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load products.");
        }

        products = data.products || [];

        renderProducts();

    } catch (error) {

        console.error("Product loading error:", error);

        document.querySelectorAll(".product-grid").forEach(function(grid) {

            grid.innerHTML =
                '<p class="empty-msg">Unable to load products. Please try again.</p>';

        });

    }

}

// =================================
// DISPLAY PRODUCTS
// =================================

function renderProducts() {

    document.querySelectorAll(".product-grid").forEach(function(grid) {

        const sectionKey = grid.dataset.section;

        let list = products.filter(function(product) {

            const belongsToSection =
                Array.isArray(product.sections) &&
                product.sections.includes(sectionKey);

            const belongsToCategory =
                currentCategory === "all" ||
                product.category === currentCategory;

            return belongsToSection && belongsToCategory;

        });

        // Sort products
        if (sortSelect && sortSelect.value === "low") {

            list.sort(function(a, b) {
                return a.price - b.price;
            });

        }

        if (sortSelect && sortSelect.value === "high") {

            list.sort(function(a, b) {
                return b.price - a.price;
            });

        }

        if (list.length === 0) {

            grid.innerHTML =
                '<p class="empty-msg">No items in this category.</p>';

            return;

        }

        grid.innerHTML = list.map(function(product) {

            return `
                <div class="card">

                    <img
                        src="${escapeHTML(product.image)}"
                        alt="${escapeHTML(product.name)}"
                        onerror="this.src='https://placehold.co/500x500?text=No+Image'"
                    >

                    <div class="card-info">

                        <h3>${escapeHTML(product.name)}</h3>

                        <p class="price">$${Number(product.price).toFixed(2)}</p>

                        <button
                            class="add-btn"
                            data-name="${escapeHTML(product.name)}"
                        >
                            Add to Cart
                        </button>

                    </div>

                </div>
            `;

        }).join("");

    });

}

// Escape text before inserting it into HTML
function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, function(char) {

        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[char];

    });

}

// =================================
// CATEGORY FILTER
// =================================

catButtons.forEach(function(button) {

    button.addEventListener("click", function() {

        catButtons.forEach(function(btn) {
            btn.classList.remove("active");
        });

        button.classList.add("active");

        currentCategory = button.dataset.cat;

        renderProducts();

    });

});

// =================================
// SORT PRODUCTS
// =================================

if (sortSelect) {

    sortSelect.addEventListener("change", function() {
        renderProducts();
    });

}

// =================================
// SIDEBAR
// =================================

function openMenu() {

    if (sidebar && overlay) {

        sidebar.classList.add("open");
        overlay.classList.add("show");

    }

}

function closeMenu() {

    if (sidebar && overlay) {

        sidebar.classList.remove("open");
        overlay.classList.remove("show");

    }

}

if (menuBtn) {
    menuBtn.addEventListener("click", openMenu);
}

if (closeBtn) {
    closeBtn.addEventListener("click", closeMenu);
}

if (overlay) {
    overlay.addEventListener("click", closeMenu);
}

if (sidebar) {

    sidebar.querySelectorAll("a").forEach(function(link) {
        link.addEventListener("click", closeMenu);
    });

}

// =================================
// ADD TO CART
// =================================

document.addEventListener("click", function(e) {

    if (e.target.classList.contains("add-btn")) {

        cartItems++;

        if (cartCount) {
            cartCount.textContent = cartItems;
        }

        showToast(e.target.dataset.name + " added to cart!");

    }

});

// =================================
// TOAST MESSAGE
// =================================

let toastTimer;

function showToast(message) {

    if (!toast) return;

    toast.textContent = message;

    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(function() {

        toast.classList.remove("show");

    }, 2000);

}

// =================================
// START WEBSITE
// =================================

loadProducts();
