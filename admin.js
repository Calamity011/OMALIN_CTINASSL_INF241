
const API_URL = "http://localhost:3000/api";

const token = sessionStorage.getItem("authToken");

const productTableBody = document.getElementById(
    "product-table-body"
);

const productForm = document.getElementById("product-form");

const formSection = document.getElementById(
    "product-form-section"
);

const adminMessage = document.getElementById("admin-message");

let products = [];

// =================================
// HTML ESCAPING
// =================================

function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, function(char) {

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
// API REQUEST
// =================================

async function apiRequest(url, options = {}) {

    const response = await fetch(API_URL + url, {

        ...options,

        headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + token,
            ...(options.headers || {})
        }

    });

    const data = await response.json();

    if (!response.ok) {

        throw new Error(data.message || "Request failed.");

    }

    return data;

}

// =================================
// CHECK ADMIN ACCESS
// =================================

async function checkAdmin() {

    if (!token) {

        window.location.href = "login.html";

        return false;

    }

    try {

        const data = await apiRequest("/me");

        if (data.user.role !== "admin") {

            alert("You do not have administrator access.");

            window.location.href = "index.html";

            return false;

        }

        document.getElementById("admin-name").textContent =
            data.user.name;

        return true;

    } catch (error) {

        console.error(error);

        sessionStorage.removeItem("authToken");
        sessionStorage.removeItem("currentUser");

        window.location.href = "login.html";

        return false;

    }

}

// =================================
// LOAD DASHBOARD STATISTICS
// =================================

async function loadStatistics() {

    try {

        const data = await apiRequest("/admin/stats");

        document.getElementById("total-products").textContent =
            data.totalProducts;

        document.getElementById("total-users").textContent =
            data.totalUsers;

        document.getElementById("total-stock").textContent =
            data.totalStock;

    } catch (error) {

        console.error(error);

        showMessage(error.message);

    }

}

// =================================
// LOAD PRODUCTS
// =================================

async function loadProducts() {

    try {

        const data = await apiRequest("/admin/products");

        products = data.products;

        displayProducts(products);

    } catch (error) {

        console.error(error);

        productTableBody.innerHTML = `
            <tr>
                <td colspan="5">${escapeHTML(error.message)}</td>
            </tr>
        `;

    }

}

// =================================
// DISPLAY PRODUCTS
// =================================

function displayProducts(list) {

    if (list.length === 0) {

        productTableBody.innerHTML = `
            <tr>
                <td colspan="5">No products found.</td>
            </tr>
        `;

        return;

    }

    productTableBody.innerHTML = list.map(function(product) {

        return `

            <tr>

                <td>
                    <div class="admin-product">

                        <img
                            src="${escapeHTML(product.image)}"
                            alt="${escapeHTML(product.name)}"
                        >

                        <span>${escapeHTML(product.name)}</span>

                    </div>
                </td>

                <td>${escapeHTML(product.category)}</td>

                <td>$${Number(product.price).toFixed(2)}</td>

                <td>${Number(product.stock)}</td>

                <td>

                    <button
                        class="edit-product"
                        data-id="${escapeHTML(product._id)}"
                    >
                        Edit
                    </button>

                    <button
                        class="delete-product"
                        data-id="${escapeHTML(product._id)}"
                    >
                        Delete
                    </button>

                </td>

            </tr>

        `;

    }).join("");

}

// =================================
// SEARCH PRODUCTS
// =================================

document.getElementById("search-product")
    .addEventListener("input", function() {

        const search = this.value.toLowerCase();

        const filteredProducts = products.filter(function(product) {

            return product.name.toLowerCase().includes(search) ||
                   product.category.toLowerCase().includes(search);

        });

        displayProducts(filteredProducts);

    });

// =================================
// SHOW PRODUCT FORM
// =================================

document.getElementById("add-product-btn")
    .addEventListener("click", function() {

        resetForm();

        document.getElementById("form-title").textContent =
            "Add New Product";

        formSection.hidden = false;

        formSection.scrollIntoView({
            behavior: "smooth"
        });

    });

// =================================
// RESET FORM
// =================================

function resetForm() {

    productForm.reset();

    document.getElementById("product-id").value = "";

}

// =================================
// CANCEL FORM
// =================================

document.getElementById("cancel-form-btn")
    .addEventListener("click", function() {

        formSection.hidden = true;

        resetForm();

    });

// =================================
// ADD OR UPDATE PRODUCT
// =================================

productForm.addEventListener("submit", async function(e) {

    e.preventDefault();

    const id = document.getElementById("product-id").value;

    const sections = Array.from(
        document.querySelectorAll('input[name="sections"]:checked')
    ).map(function(box) {
        return box.value;
    });

    const productData = {

        name: document.getElementById("product-name").value.trim(),

        price: Number(
            document.getElementById("product-price").value
        ),

        category: document.getElementById("product-category").value,

        stock: Number(
            document.getElementById("product-stock").value
        ),

        image: document.getElementById("product-image").value.trim(),

        description: document.getElementById(
            "product-description"
        ).value.trim(),

        sections: sections

    };

    try {

        if (id) {

            await apiRequest("/admin/products/" + id, {

                method: "PUT",

                body: JSON.stringify(productData)

            });

            showMessage("Product updated successfully!");

        } else {

            await apiRequest("/admin/products", {

                method: "POST",

                body: JSON.stringify(productData)

            });

            showMessage("Product added successfully!");

        }

        formSection.hidden = true;

        resetForm();

        await loadProducts();

        await loadStatistics();

    } catch (error) {

        console.error(error);

        showMessage(error.message);

    }

});

// =================================
// EDIT PRODUCT
// =================================

productTableBody.addEventListener("click", function(e) {

    if (e.target.classList.contains("edit-product")) {

        const id = e.target.dataset.id;

        const product = products.find(function(item) {

            return item._id === id;

        });

        if (!product) return;

        resetForm();

        document.getElementById("form-title").textContent =
            "Edit Product";

        document.getElementById("product-id").value =
            product._id;

        document.getElementById("product-name").value =
            product.name;

        document.getElementById("product-price").value =
            product.price;

        document.getElementById("product-category").value =
            product.category;

        document.getElementById("product-stock").value =
            product.stock;

        document.getElementById("product-image").value =
            product.image;

        document.getElementById("product-description").value =
            product.description || "";

        document.querySelectorAll('input[name="sections"]')
            .forEach(function(box) {

                box.checked = product.sections.includes(box.value);

            });

        formSection.hidden = false;

        formSection.scrollIntoView({
            behavior: "smooth"
        });

    }

});

// =================================
// DELETE PRODUCT
// =================================

productTableBody.addEventListener("click", async function(e) {

    if (e.target.classList.contains("delete-product")) {

        const id = e.target.dataset.id;

        const confirmDelete = confirm(
            "Are you sure you want to delete this product?"
        );

        if (!confirmDelete) return;

        try {

            const data = await apiRequest(
                "/admin/products/" + id,
                {
                    method: "DELETE"
                }
            );

            showMessage(data.message);

            await loadProducts();

            await loadStatistics();

        } catch (error) {

            console.error(error);

            showMessage(error.message);

        }

    }

});

// =================================
// DISPLAY MESSAGE
// =================================

function showMessage(message) {

    adminMessage.textContent = message;

}

// =================================
// LOGOUT
// =================================

document.getElementById("logout-btn")
    .addEventListener("click", function() {

        sessionStorage.removeItem("authToken");

        sessionStorage.removeItem("currentUser");

        window.location.href = "login.html";

    });

// =================================
// START DASHBOARD
// =================================

async function startDashboard() {

    const authorized = await checkAdmin();

    if (!authorized) return;

    await loadStatistics();

    await loadProducts();

}

startDashboard();
