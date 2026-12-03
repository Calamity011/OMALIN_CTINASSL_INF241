
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
require("dotenv").config();

// Correct model paths
const User = require("./models/users");
const Product = require("./models/products");

const app = express();

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI;
const JWT_SECRET = process.env.JWT_SECRET;

// Middleware
app.use(cors());
app.use(express.json());

// Check required environment variables
if (!MONGO_URI || !JWT_SECRET) {
    console.error("Missing MONGO_URI or JWT_SECRET in .env");
    process.exit(1);
}

// Test API
app.get("/", (req, res) => {
    res.json({
        message: "UrbanTrends MongoDB API is running!",
        database: mongoose.connection.readyState === 1
            ? "Connected"
            : "Disconnected"
    });
});

// =================================
// AUTHENTICATION MIDDLEWARE
// =================================

function authenticateToken(req, res, next) {

    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Authentication required."
        });
    }

    const token = authHeader.split(" ")[1];

    try {

        const decoded = jwt.verify(token, JWT_SECRET);

        req.user = decoded;

        next();

    } catch (error) {

        return res.status(401).json({
            message: "Invalid or expired token."
        });

    }
}

// Admin-only middleware
function requireAdmin(req, res, next) {

    if (!req.user || req.user.role !== "admin") {
        return res.status(403).json({
            message: "Admin access required."
        });
    }

    next();
}

// =================================
// REGISTER
// =================================

app.post("/api/register", async (req, res) => {

    try {

        const { name, email, password } = req.body;

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                message: "Please complete all fields."
            });
        }

        if (name.trim().length < 2) {
            return res.status(400).json({
                message: "Name must contain at least 2 characters."
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                message: "Password must be at least 6 characters."
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        const existingUser = await User.findOne({
            email: cleanEmail
        });

        if (existingUser) {
            return res.status(409).json({
                message: "Email is already registered."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = new User({
            name: name.trim(),
            email: cleanEmail,
            password: hashedPassword,
            role: "customer"
        });

        await newUser.save();

        res.status(201).json({
            message: "Registration successful!",
            user: {
                id: newUser._id,
                name: newUser.name,
                email: newUser.email,
                role: newUser.role
            }
        });

    } catch (error) {

        console.error("Registration error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Email is already registered."
            });
        }

        res.status(500).json({
            message: "Server error during registration."
        });

    }

});

// =================================
// LOGIN
// =================================

app.post("/api/login", async (req, res) => {

    try {

        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: "Please enter your email and password."
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        const user = await User.findOne({
            email: cleanEmail
        }).select("+password");

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const token = jwt.sign(
            {
                id: user._id.toString(),
                email: user.email,
                role: user.role
            },
            JWT_SECRET,
            {
                expiresIn: "2h"
            }
        );

        res.status(200).json({
            message: "Login successful!",
            token: token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {

        console.error("Login error:", error);

        res.status(500).json({
            message: "Server error during login."
        });

    }

});

// =================================
// CURRENT USER
// =================================

app.get(
    "/api/me",
    authenticateToken,
    async (req, res) => {

        try {

            const user = await User.findById(req.user.id)
                .select("name email role");

            if (!user) {
                return res.status(404).json({
                    message: "User not found."
                });
            }

            res.json({ user });

        } catch (error) {

            console.error(error);

            res.status(500).json({
                message: "Unable to retrieve user."
            });

        }

    }
);

// =================================
// GET PRODUCTS
// =================================

app.get("/api/products", async (req, res) => {

    try {

        const products = await Product.find().sort({
            createdAt: -1
        });

        res.json({
            products: products
        });

    } catch (error) {

        console.error("Product retrieval error:", error);

        res.status(500).json({
            message: "Unable to retrieve products."
        });

    }

});

// =================================
// ADMIN DASHBOARD STATISTICS
// =================================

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
                        totalStock: {
                            $sum: "$stock"
                        }
                    }
                }
            ]);

            const totalStock = stockResult.length > 0
                ? stockResult[0].totalStock
                : 0;

            res.json({
                totalProducts,
                totalUsers,
                totalStock
            });

        } catch (error) {

            console.error("Dashboard error:", error);

            res.status(500).json({
                message: "Unable to retrieve dashboard statistics."
            });

        }

    }
);

// =================================
// ADMIN GET ALL PRODUCTS
// =================================

app.get(
    "/api/admin/products",
    authenticateToken,
    requireAdmin,
    async (req, res) => {

        try {

            const products = await Product.find().sort({
                createdAt: -1
            });

            res.json({ products });

        } catch (error) {

            console.error(error);

            res.status(500).json({
                message: "Unable to retrieve products."
            });

        }

    }
);

// =================================
// ADMIN ADD PRODUCT
// =================================

app.post(
    "/api/admin/products",
    authenticateToken,
    requireAdmin,
    async (req, res) => {

        try {

            const {
                name,
                price,
                category,
                image,
                sections,
                description,
                stock
            } = req.body;

            if (
                typeof name !== "string" ||
                !name.trim() ||
                !["men", "women", "outerwear"].includes(category) ||
                typeof image !== "string" ||
                !image.trim() ||
                !Array.isArray(sections) ||
                !Number.isFinite(Number(price)) ||
                Number(price) < 0 ||
                !Number.isInteger(Number(stock)) ||
                Number(stock) < 0
            ) {
                return res.status(400).json({
                    message: "Please provide valid product information."
                });
            }

            const allowedSections = [
                "new", "best", "street", "basics", "sale"
            ];

            if (!sections.every(section =>
                allowedSections.includes(section)
            )) {
                return res.status(400).json({
                    message: "Invalid product section."
                });
            }

            const product = new Product({
                name: name.trim(),
                price: Number(price),
                category,
                image: image.trim(),
                sections,
                description: description || "",
                stock: Number(stock)
            });

            await product.save();

            res.status(201).json({
                message: "Product added successfully!",
                product
            });

        } catch (error) {

            console.error(error);

            res.status(500).json({
                message: "Unable to add product."
            });

        }

    }
);

// =================================
// ADMIN UPDATE PRODUCT
// =================================

app.put(
    "/api/admin/products/:id",
    authenticateToken,
    requireAdmin,
    async (req, res) => {

        try {

            const {
                name,
                price,
                category,
                image,
                sections,
                description,
                stock
            } = req.body;

            if (
                typeof name !== "string" ||
                !name.trim() ||
                !["men", "women", "outerwear"].includes(category) ||
                typeof image !== "string" ||
                !image.trim() ||
                !Array.isArray(sections) ||
                !Number.isFinite(Number(price)) ||
                Number(price) < 0 ||
                !Number.isInteger(Number(stock)) ||
                Number(stock) < 0
            ) {
                return res.status(400).json({
                    message: "Invalid product information."
                });
            }

            const allowedSections = [
                "new", "best", "street", "basics", "sale"
            ];

            if (!sections.every(section =>
                allowedSections.includes(section)
            )) {
                return res.status(400).json({
                    message: "Invalid product section."
                });
            }

            const product = await Product.findByIdAndUpdate(
                req.params.id,
                {
                    name: name.trim(),
                    price: Number(price),
                    category,
                    image: image.trim(),
                    sections,
                    description: description || "",
                    stock: Number(stock)
                },
                {
                    new: true,
                    runValidators: true
                }
            );

            if (!product) {
                return res.status(404).json({
                    message: "Product not found."
                });
            }

            res.json({
                message: "Product updated successfully!",
                product
            });

        } catch (error) {

            console.error(error);

            res.status(500).json({
                message: "Unable to update product."
            });

        }

    }
);

// =================================
// ADMIN DELETE PRODUCT
// =================================

app.delete(
    "/api/admin/products/:id",
    authenticateToken,
    requireAdmin,
    async (req, res) => {

        try {

            const product = await Product.findByIdAndDelete(
                req.params.id
            );

            if (!product) {
                return res.status(404).json({
                    message: "Product not found."
                });
            }

            res.json({
                message: "Product deleted successfully!"
            });

        } catch (error) {

            console.error(error);

            res.status(500).json({
                message: "Unable to delete product."
            });

        }

    }
);

// =================================
// CREATE ADMIN ACCOUNT IF NEEDED
// =================================

async function createAdminAccount() {

    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminEmail || !adminPassword) {
        throw new Error("ADMIN_EMAIL or ADMIN_PASSWORD is missing.");
    }

    if (adminPassword.length < 8) {
        throw new Error("Admin password must have at least 8 characters.");
    }

    const cleanEmail = adminEmail.trim().toLowerCase();

    let admin = await User.findOne({
        email: cleanEmail
    });

    if (!admin) {

        const hashedPassword = await bcrypt.hash(
            adminPassword,
            10
        );

        admin = new User({
            name: "UrbanTrends Administrator",
            email: cleanEmail,
            password: hashedPassword,
            role: "admin"
        });

        await admin.save();

        console.log("Admin account created successfully!");

    } else {

        if (admin.role !== "admin") {
            admin.role = "admin";
            await admin.save();
        }

        console.log("Admin account already exists.");

    }

}

// =================================
// START SERVER
// =================================

async function startServer() {

    try {

        console.log("Connecting to MongoDB...");

        await mongoose.connect(MONGO_URI, {
            serverSelectionTimeoutMS: 10000
        });

        console.log("MongoDB connected successfully!");

        await createAdminAccount();

        app.listen(PORT, () => {

            console.log("--------------------------------");
            console.log("UrbanTrends Backend is running!");
            console.log("Server: http://localhost:" + PORT);
            console.log("MongoDB: Connected");
            console.log("--------------------------------");

        });

    } catch (error) {

        console.error("Backend startup failed:", error.message);

        process.exit(1);

    }

}

startServer();
