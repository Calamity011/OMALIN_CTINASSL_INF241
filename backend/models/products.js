
const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({

    name: {
        type: String,
        required: true,
        trim: true
    },

    price: {
        type: Number,
        required: true,
        min: 0
    },

    category: {
        type: String,
        required: true,
        enum: ["men", "women", "outerwear"]
    },

    image: {
        type: String,
        required: true
    },

    sections: {
        type: [String],
        enum: ["new", "best", "street", "basics", "sale"],
        default: []
    },

    description: {
        type: String,
        default: ""
    },

    stock: {
        type: Number,
        default: 0,
        min: 0
    }

}, {
    timestamps: true
});

const Product = mongoose.model("Product", productSchema);

module.exports = Product;
