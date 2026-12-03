
const API_URL = "http://localhost:3000/api";

// Forms
const authTabs = document.querySelectorAll(".auth-tab");
const authForms = document.querySelectorAll(".auth-form");
const switchLinks = document.querySelectorAll(".switch-link");

const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");

// Show toast message
function showMessage(message) {
    alert(message);
}

// Switch between login and register
function showForm(formId) {

    authForms.forEach(function(form) {
        form.classList.toggle("active", form.id === formId);
    });

    authTabs.forEach(function(tab) {
        tab.classList.toggle(
            "active",
            tab.dataset.target === formId
        );
    });

}

// Tab buttons
authTabs.forEach(function(tab) {
    tab.addEventListener("click", function() {
        showForm(tab.dataset.target);
    });
});

// Links below forms
switchLinks.forEach(function(link) {
    link.addEventListener("click", function() {
        showForm(link.dataset.target);
    });
});

// Open register form through URL hash
if (window.location.hash === "#register") {
    showForm("register-form");
}

// Show password
document.querySelectorAll(".show-pass").forEach(function(box) {

    box.addEventListener("change", function() {

        const input = document.getElementById(box.dataset.target);

        if (input) {
            input.type = box.checked ? "text" : "password";
        }

    });

});

// =================================
// REGISTER
// =================================

if (registerForm) {

    registerForm.addEventListener("submit", async function(e) {

        e.preventDefault();

        const name = document.getElementById("reg-name").value.trim();
        const email = document.getElementById("reg-email").value.trim();
        const password = document.getElementById("reg-password").value;
        const confirm = document.getElementById("reg-confirm").value;
        const terms = document.getElementById("reg-terms");

        if (name.length < 2) {
            showMessage("Please enter your full name.");
            return;
        }

        if (password.length < 6) {
            showMessage("Password must be at least 6 characters.");
            return;
        }

        if (password !== confirm) {
            showMessage("Passwords do not match.");
            return;
        }

        if (!terms.checked) {
            showMessage("Please agree to the Terms and Conditions.");
            return;
        }

        const submitButton = registerForm.querySelector(
            'button[type="submit"]'
        );

        submitButton.disabled = true;

        try {

            const response = await fetch(API_URL + "/register", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    name: name,
                    email: email,
                    password: password
                })

            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Registration failed.");
            }

            showMessage("Registration successful! You can now log in.");

            registerForm.reset();

            showForm("login-form");

        } catch (error) {

            console.error("Registration error:", error);

            showMessage(error.message);

        } finally {

            submitButton.disabled = false;

        }

    });

}

// =================================
// LOGIN
// =================================

if (loginForm) {

    loginForm.addEventListener("submit", async function(e) {

        e.preventDefault();

        const email = document.getElementById("login-email").value.trim();
        const password = document.getElementById("login-password").value;

        if (!email || !password) {
            showMessage("Please enter your email and password.");
            return;
        }

        const submitButton = loginForm.querySelector(
            'button[type="submit"]'
        );

        submitButton.disabled = true;

        try {

            const response = await fetch(API_URL + "/login", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email: email,
                    password: password
                })

            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Login failed.");
            }

            // Save login information
            sessionStorage.setItem("authToken", data.token);

            sessionStorage.setItem(
                "currentUser",
                JSON.stringify(data.user)
            );

            showMessage(data.message);

            // Redirect according to role
            if (data.user.role === "admin") {

                window.location.href = "admin.html";

            } else {

                window.location.href = "index.html";

            }

        } catch (error) {

            console.error("Login error:", error);

            showMessage(error.message);

        } finally {

            submitButton.disabled = false;

        }

    });

}
