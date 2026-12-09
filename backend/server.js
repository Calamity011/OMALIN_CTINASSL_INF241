const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const User = require("./models/users");
const Product = require("./models/products");

const app = express();

const PORT = Number(process.env.PORT) || 3000;
const MONGO_URI = process.env.MONGO_URI;
const JWT_SECRET = process.env.JWT_SECRET;

const allowedCategories = ["men", "women", "outerwear"];
const allowedSections = ["new", "best", "street", "basics", "sale"];

if (!MONGO_URI || !JWT_SECRET ||
    JWT_SECRET === "YOUR_RANDOM_SECRET_HERE" ||
    JWT_SECRET.length < 32) {
    console.error(
        "ERROR: Configure a strong JWT_SECRET and MONGO_URI in backend/.env."
    );
    process.exit(1);
}

app.use(cors({
    origin(origin, callback) {
        // Allow tools such as local scripts without an Origin header.
        if (!origin) return callback(null, true);

        // Allow local development servers only.
        const localOrigin =
            origin === "null" ||
            /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

        if (localOrigin) {
            return callback(null, true);
        }

        return callback(new Error("Origin not allowed by CORS."));
    }
}));

app.use(express.json({ limit: "1mb" }));

app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
});

function sendError(res, status, message) {
    return res.status(status).json({ message });
}

function isValidId(id) {
    return mongoose.isValidObjectId(id);
}

function productIsSoldOut(product) {
    return Boolean(product.isSoldOut) ||
        Number(product.stock) <= 0;
}

function formatProduct(product) {
    const item = product.toObject();

    item.isSoldOut = productIsSoldOut(product);

    return item;
}

function validateProduct(data) {
    if (!data || typeof data !== "object") {
        return false;
    }

    const {
        name,
        price,
        category,
        image,
        sections,
        stock,
        description,
        isSoldOut
    } = data;

    if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        name.trim().length > 150
    ) {
        return false;
    }

    if (
        price === "" ||
        price === null ||
        !Number.isFinite(Number(price)) ||
        Number(price) < 0
    ) {
        return false;
    }

    if (!allowedCategories.includes(category)) {
        return false;
    }

    if (
        typeof image !== "string" ||
        !image.trim() ||
        image.length > 2000
    ) {
        return false;
    }

    if (
        !Array.isArray(sections) ||
        !sections.every(section =>
            allowedSections.includes(section)
        )
    ) {
        return false;
    }

    if (
        stock === "" ||
        stock === null ||
        !Number.isInteger(Number(stock)) ||
        Number(stock) < 0
    ) {
        return false;
    }

    if (
        description !== undefined &&
        typeof description !== "string"
    ) {
        return false;
    }

    if (
        isSoldOut !== undefined &&
        typeof isSoldOut !== "boolean"
    ) {
        return false;
    }

    return true;
}

function getProductFields(data) {
    return {
        name: data.name.trim(),
        price: Number(data.price),
        category: data.category,
        image: data.image.trim(),
        sections: [...new Set(data.sections)],
        description: (data.description || "").trim(),
        stock: Number(data.stock),
        isSoldOut: data.isSoldOut === true
    };
}

function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return sendError(res, 401, "Authentication required.");
    }

    const token = authHeader.slice(7).trim();

    if (!token) {
        return sendError(res, 401, "Authentication required.");
    }

    try {
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch (error) {
        return sendError(res, 401, "Invalid or expired login session.");
    }
}

async function requireAdmin(req, res, next) {
    try {
        const user = await User.findById(req.user.id)
            .select("role");

        if (!user) {
            return sendError(res, 401, "Account no longer exists.");
        }

        if (user.role !== "admin") {
            return sendError(res, 403, "Administrator access required.");
        }

        next();
    } catch (error) {
        console.error("Admin authorization error:", error);
        return sendError(res, 500, "Unable to verify administrator access.");
    }
}

app.get("/", (req, res) => {
    res.json({
        message: "UrbanTrends API is running.",
        database:
            mongoose.connection.readyState === 1
                ? "Connected"
                : "Disconnected"
    });
});

app.post("/api/register", async (req, res) => {
    try {
        const { name, email, password } = req.body || {};

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return sendError(res, 400, "Please complete all fields.");
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (cleanName.length < 2 || cleanName.length > 100) {
            return sendError(res, 400, "Please enter a valid name.");
        }

        if (
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
            cleanEmail.length > 254
        ) {
            return sendError(res, 400, "Please enter a valid email address.");
        }

        if (password.length < 6 || password.length > 128) {
            return sendError(
                res,
                400,
                "Password must contain 6 to 128 characters."
            );
        }

        const existingUser = await User.findOne({
            email: cleanEmail
        });

        if (existingUser) {
            return sendError(res, 409, "Email is already registered.");
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await User.create({
            name: cleanName,
            email: cleanEmail,
            password: hashedPassword,
            role: "customer"
        });

        return res.status(201).json({
            message: "Registration successful!",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        if (error.code === 11000) {
            return sendError(res, 409, "Email is already registered.");
        }

        console.error("Registration error:", error);
        return sendError(res, 500, "Server error during registration.");
    }
});

app.post("/api/login", async (req, res) => {
    try {
        const { email, password } = req.body || {};

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return sendError(
                res,
                400,
                "Please enter your email and password."
            );
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase()
        }).select("+password");

        if (!user) {
            return sendError(res, 401, "Invalid email or password.");
        }

        const passwordMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatch) {
            return sendError(res, 401, "Invalid email or password.");
        }

        const token = jwt.sign(
            { id: user._id.toString() },
            JWT_SECRET,
            { expiresIn: "2h" }
        );

        return res.json({
            message: "Login successful!",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Login error:", error);
        return sendError(res, 500, "Server error during login.");
    }
});

app.get("/api/me", authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.id)
            .select("name email role");

        if (!user) {
            return sendError(res, 404, "User not found.");
        }

        return res.json({ user });

    } catch (error) {
        console.error("Current user error:", error);
        return sendError(res, 500, "Unable to retrieve account.");
    }
});

app.delete("/api/me", authenticateToken, async (req, res) => {
    try {
        const { password } = req.body || {};

        if (typeof password !== "string" || !password) {
            return sendError(res, 400, "Enter your current password.");
        }

        const user = await User.findById(req.user.id)
            .select("+password");

        if (!user) {
            return sendError(res, 404, "Account not found.");
        }

        if (user.role === "admin") {
            return sendError(
                res,
                403,
                "Administrator accounts cannot be deleted here."
            );
        }

        const passwordMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatch) {
            return sendError(res, 401, "Incorrect password.");
        }

        await User.findByIdAndDelete(user._id);

        return res.json({
            message: "Your account has been permanently deleted."
        });

    } catch (error) {
        console.error("Account deletion error:", error);
        return sendError(res, 500, "Unable to delete account.");
    }
});

app.get("/api/products", async (req, res) => {
    try {
        const products = await Product.find().sort({
            createdAt: -1
        });

        return res.json({
            products: products.map(formatProduct)
        });

    } catch (error) {
        console.error("Public products error:", error);
        return sendError(res, 500, "Unable to retrieve products.");
    }
});

app.post("/api/products/:id/availability", async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return sendError(res, 400, "Invalid product ID.");
        }

        const product = await Product.findById(req.params.id);

        if (!product) {
            return sendError(res, 404, "Product not found.");
        }

        if (productIsSoldOut(product)) {
            return res.status(409).json({
                soldOut: true,
                message: "Sorry! This product is SOLD OUT."
            });
        }

        return res.json({
            soldOut: false,
            message: "Product is available.",
            product: formatProduct(product)
        });

    } catch (error) {
        console.error("Availability error:", error);
        return sendError(res, 500, "Unable to check product availability.");
    }
});

app.get(
    "/api/admin/stats",
    authenticateToken,
    requireAdmin,
    async (req, res) => {
        try {
            const totalProducts = await Product.countDocuments();

            const totalUsers = await User.countDocuments({
                role: "customer"
            });

            const stockResult = await Product.aggregate([
                {
                    $group: {
                        _id: null,
                        totalStock: { $sum: "$stock" }
                    }
                }
            ]);

            const totalStock = stockResult.length
                ? stockResult[0].totalStock
                : 0;

            return res.json({
                totalProducts,
                totalUsers,
                totalStock
            });

        } catch (error) {
            console.error("Statistics error:", error);
            return sendError(
                res,
                500,
                "Unable to retrieve dashboard statistics."
            );
        }
    }
);

app.get(
    "/api/admin/products",
    authenticateToken,
    requireAdmin,
    async (req, res) => {
        try {
            const products = await Product.find().sort({
                createdAt: -1
            });

            return res.json({
                products: products.map(formatProduct)
            });

        } catch (error) {
            console.error("Admin products error:", error);
            return sendError(res, 500, "Unable to retrieve products.");
        }
    }
);

app.post(
    "/api/admin/products",
    authenticateToken,
    requireAdmin,
    async (req, res) => {
        try {
            if (!validateProduct(req.body)) {
                return sendError(
                    res,
                    400,
                    "Please provide valid product information."
                );
            }

            const product = await Product.create(
                getProductFields(req.body)
            );

            return res.status(201).json({
                message: "Product added successfully!",
                product: formatProduct(product)
            });

        } catch (error) {
            console.error("Add product error:", error);
            return sendError(res, 500, "Unable to add product.");
        }
    }
);

app.put(
    "/api/admin/products/:id",
    authenticateToken,
    requireAdmin,
    async (req, res) => {
        try {
            if (!isValidId(req.params.id)) {
                return sendError(res, 400, "Invalid product ID.");
            }

            if (!validateProduct(req.body)) {
                return sendError(
                    res,
                    400,
                    "Invalid product information."
                );
            }

            const product = await Product.findByIdAndUpdate(
                req.params.id,
                { $set: getProductFields(req.body) },
                {
                    new: true,
                    runValidators: true
                }
            );

            if (!product) {
                return sendError(res, 404, "Product not found.");
            }

            return res.json({
                message: "Product updated successfully!",
                product: formatProduct(product)
            });

        } catch (error) {
            console.error("Update product error:", error);
            return sendError(res, 500, "Unable to update product.");
        }
    }
);

app.delete(
    "/api/admin/products/:id",
    authenticateToken,
    requireAdmin,
    async (req, res) => {
        try {
            if (!isValidId(req.params.id)) {
                return sendError(res, 400, "Invalid product ID.");
            }

            const product = await Product.findByIdAndDelete(
                req.params.id
            );

            if (!product) {
                return sendError(res, 404, "Product not found.");
            }

            return res.json({
                message: "Product deleted successfully!"
            });

        } catch (error) {
            console.error("Delete product error:", error);
            return sendError(res, 500, "Unable to delete product.");
        }
    }
);

async function createAdminAccount() {
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (
        !adminEmail ||
        !adminPassword ||
        adminPassword === "YOUR_STRONG_ADMIN_PASSWORD"
    ) {
        throw new Error(
            "Set ADMIN_EMAIL and a real ADMIN_PASSWORD in backend/.env."
        );
    }

    if (adminPassword.length < 12) {
        throw new Error(
            "Use an administrator password of at least 12 characters."
        );
    }

    const cleanEmail = adminEmail.trim().toLowerCase();

    let admin = await User.findOne({
        email: cleanEmail
    }).select("+password");

    if (admin) {
        if (admin.role !== "admin") {
            throw new Error(
                "The configured administrator email already belongs to a customer. Use a separate admin email. The customer account was not promoted."
            );
        }

        console.log("Administrator account already exists.");
        return;
    }

    const hashedPassword = await bcrypt.hash(adminPassword, 12);

    admin = await User.create({
        name: "UrbanTrends Administrator",
        email: cleanEmail,
        password: hashedPassword,
        role: "admin"
    });

    console.log("Administrator account created successfully.");
}

app.use((req, res) => {
    return sendError(res, 404, "API endpoint not found.");
});

app.use((error, req, res, next) => {
    console.error("Unexpected server error:", error.message);

    if (res.headersSent) {
        return next(error);
    }

    if (error.message === "Origin not allowed by CORS.") {
        return sendError(res, 403, "This website origin is not allowed.");
    }

    if (error instanceof SyntaxError && error.status === 400) {
        return sendError(res, 400, "Invalid JSON request body.");
    }

    return sendError(res, 500, "Internal server error.");
});

async function startServer() {
    try {
        console.log("Connecting to MongoDB...");

        await mongoose.connect(MONGO_URI, {
            serverSelectionTimeoutMS: 10000
        });

        console.log("MongoDB connected successfully.");

        await createAdminAccount();

        app.listen(PORT, "127.0.0.1", () => {
            console.log("--------------------------------");
            console.log("UrbanTrends Backend is running!");
            console.log("Server: http://localhost:" + PORT);
            console.log("MongoDB: Connected");
            console.log("--------------------------------");
        });

    } catch (error) {
        console.error("Backend startup failed:", error.message);
        await mongoose.disconnect().catch(() => {});
        process.exit(1);
    }
}

startServer();
