const mongoose = require("mongoose");

const orderProductSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "productId is required"],
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: [0, "price cannot be negative"],
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, "quantity must be greater than zero"],
      validate: {
        validator: Number.isInteger,
        message: "quantity must be an integer",
      },
    },
    subtotal: {
      type: Number,
      required: true,
      min: [0, "subtotal cannot be negative"],
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    userName: {
      type: String,
      required: [true, "userName is required"],
      trim: true,
    },
    products: {
      type: [orderProductSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "Order must contain at least one product",
      },
    },
    totalAmount: {
      type: Number,
      required: true,
      min: [0, "totalAmount cannot be negative"],
    },
    orderStatus: {
      type: String,
      enum: ["Placed", "Shipped", "Delivered"],
      default: "Placed",
    },
    orderDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

module.exports = mongoose.model("Order", orderSchema);
