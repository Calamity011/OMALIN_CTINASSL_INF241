
const mongoose = require("mongoose");
require("dotenv").config();

const Product = require("./models/products");

const products = [
    // NEW ARRIVALS
    {
        name: "Red Flow Dress",
        price: 168,
        category: "women",
        image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=500",
        sections: ["new"],
        stock: 20
    },
    {
        name: "Yellow Jogger Set",
        price: 118,
        category: "women",
        image: "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=500",
        sections: ["new"],
        stock: 20
    },
    {
        name: "Utility Overshirt",
        price: 142,
        category: "men",
        image: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=500",
        sections: ["new"],
        stock: 20
    },
    {
        name: "Linen Blazer",
        price: 158,
        category: "outerwear",
        image: "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=500",
        sections: ["new"],
        stock: 20
    },

    // BEST SELLERS
    {
        name: "Essential Tank",
        price: 54,
        category: "women",
        image: "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=500",
        sections: ["best"],
        stock: 20
    },
    {
        name: "Perfect Weight Tee",
        price: 58,
        category: "men",
        image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=500",
        sections: ["best"],
        stock: 20
    },
    {
        name: "Everyday Denim",
        price: 128,
        category: "men",
        image: "https://images.unsplash.com/photo-1542272604-787c3835535d?w=500",
        sections: ["best"],
        stock: 20
    },
    {
        name: "Classic Sneakers",
        price: 98,
        category: "women",
        image: "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=500",
        sections: ["best"],
        stock: 20
    },

    // STREETWEAR
    {
        name: "Oversized Hoodie",
        price: 85,
        category: "men",
        image: "https://images.unsplash.com/photo-1523205771623-e0faa4d2813d?w=500",
        sections: ["street"],
        stock: 20
    },
    {
        name: "Leather Biker Jacket",
        price: 220,
        category: "outerwear",
        image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=500",
        sections: ["street"],
        stock: 20
    },
    {
        name: "Graphic Tee",
        price: 45,
        category: "men",
        image: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=500",
        sections: ["street"],
        stock: 20
    },

    // BASICS
    {
        name: "Plain White Tee",
        price: 25,
        category: "men",
        image: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=500",
        sections: ["basics"],
        stock: 20
    },
    {
        name: "Cotton Shirt",
        price: 49,
        category: "men",
        image: "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=500",
        sections: ["basics"],
        stock: 20
    },
    {
        name: "Soft Knit Top",
        price: 39,
        category: "women",
        image: "https://images.unsplash.com/photo-1445205170230-053b83016050?w=500",
        sections: ["basics"],
        stock: 20
    },
    {
        name: "Daily Jeans",
        price: 72,
        category: "women",
        image: "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=500",
        sections: ["basics"],
        stock: 20
    },

    // SALE ITEMS
    {
        name: "Winter Parka",
        price: 99,
        category: "outerwear",
        image: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=500",
        sections: ["sale"],
        stock: 20
    },
    {
        name: "Running Shoes",
        price: 65,
        category: "men",
        image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500",
        sections: ["sale"],
        stock: 20
    },
    {
        name: "Summer Dress",
        price: 55,
        category: "women",
        image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=500",
        sections: ["sale"],
        stock: 20
    }
];

async function seedProducts() {
    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI is missing from backend/.env");
    }

    try {
        await mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 10000
        });

        console.log("Connected to MongoDB.");

        let inserted = 0;
        let skipped = 0;

        for (const product of products) {
            const result = await Product.updateOne(
                { name: product.name },
                {
                    $setOnInsert: product
                },
                { upsert: true }
            );

            if (result.upsertedCount > 0) {
                inserted++;
                console.log("Inserted:", product.name);
            } else {
                skipped++;
                console.log("Preserved existing product:", product.name);
            }
        }

        console.log("--------------------------------");
        console.log("Product seeding completed.");
        console.log("New products inserted:", inserted);
        console.log("Existing products preserved:", skipped);
        console.log("--------------------------------");

    } catch (error) {
        console.error("Product seeding error:", error);
        process.exitCode = 1;

    } finally {
        await mongoose.disconnect();
    }
}

seedProducts();
