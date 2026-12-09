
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
        min: 0,
        validate: {
            validator: Number.isInteger,
            message: "Stock must be a whole number."
        }
    },

    // Admin can manually mark a product as sold out.
    isSoldOut: {
        type: Boolean,
        default: false
    }

}, {
    timestamps: true
});

const Product = mongoose.model("Product", productSchema);

module.exports = Product;
