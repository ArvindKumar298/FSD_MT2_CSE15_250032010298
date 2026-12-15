const mongoose = require("mongoose");

const cartSchema = new mongoose.Schema(
  {
    userName: {
      type: String,
      required: [true, "userName is required"],
      trim: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "productId is required"],
    },
    quantity: {
      type: Number,
      required: [true, "quantity is required"],
      min: [1, "quantity must be greater than zero"],
      validate: {
        validator: Number.isInteger,
        message: "quantity must be an integer",
      },
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

cartSchema.index({ userName: 1, productId: 1 }, { unique: true });

module.exports = mongoose.model("Cart", cartSchema);
