const Cart = require("../models/Cart");
const Product = require("../models/Product");
const {
  AppError,
  asyncHandler,
  assertValidObjectId,
  assertNonEmptyString,
  assertPositiveInteger,
} = require("../utils/validation");

/**
 * POST /api/cart - Add a product to cart.
 */
const addToCart = asyncHandler(async (req, res) => {
  const userName = assertNonEmptyString(req.body.userName, "userName");
  const { productId } = req.body;
  assertValidObjectId(productId, "productId");
  const quantity = assertPositiveInteger(req.body.quantity, "quantity");

  const product = await Product.findById(productId);
  if (!product) {
    throw new AppError("Product not found", 404);
  }

  const existingItem = await Cart.findOne({ userName, productId });
  const targetQuantity = existingItem ? existingItem.quantity + quantity : quantity;

  if (product.stock < targetQuantity) {
    throw new AppError(
      `Insufficient stock for ${product.productName}. Available: ${product.stock}, requested: ${targetQuantity}`,
      400
    );
  }

  let cartItem;
  let statusCode = 201;
  if (existingItem) {
    existingItem.quantity = targetQuantity;
    cartItem = await existingItem.save();
    statusCode = 200;
  } else {
    cartItem = await Cart.create({ userName, productId, quantity });
  }

  await cartItem.populate("productId");

  res.status(statusCode).json({
    success: true,
    message: existingItem ? "Cart item quantity updated" : "Product added to cart",
    data: cartItem,
  });
});

/**
 * GET /api/cart/:userName - Retrieve cart items of a user.
 */
const getCartByUser = asyncHandler(async (req, res) => {
  const userName = assertNonEmptyString(req.params.userName, "userName");

  const cartItems = await Cart.find({ userName })
    .populate("productId")
    .sort({ addedAt: -1 });

  const totalAmount = cartItems.reduce((sum, item) => {
    const price = item.productId ? item.productId.price : 0;
    return sum + price * item.quantity;
  }, 0);

  res.status(200).json({
    success: true,
    userName,
    count: cartItems.length,
    totalAmount: Math.round(totalAmount * 100) / 100,
    data: cartItems,
  });
});

/**
 * PUT /api/cart/:id - Update product quantity in cart.
 */
const updateCartQuantity = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidObjectId(id, "cart item ID");
  const quantity = assertPositiveInteger(req.body.quantity, "quantity");

  const cartItem = await Cart.findById(id);
  if (!cartItem) {
    throw new AppError("Cart item not found", 404);
  }

  const product = await Product.findById(cartItem.productId);
  if (!product) {
    throw new AppError("Referenced product no longer exists", 404);
  }

  if (product.stock < quantity) {
    throw new AppError(
      `Insufficient stock for ${product.productName}. Available: ${product.stock}, requested: ${quantity}`,
      400
    );
  }

  cartItem.quantity = quantity;
  await cartItem.save();
  await cartItem.populate("productId");

  res.status(200).json({
    success: true,
    message: "Cart item updated successfully",
    data: cartItem,
  });
});

/**
 * DELETE /api/cart/:id - Remove an item from cart.
 */
const removeFromCart = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidObjectId(id, "cart item ID");

  const deletedItem = await Cart.findByIdAndDelete(id);
  if (!deletedItem) {
    throw new AppError("Cart item not found", 404);
  }

  res.status(200).json({
    success: true,
    message: "Item removed from cart successfully",
    data: deletedItem,
  });
});

/**
 * DELETE /api/cart/user/:userName - Clear all cart items for a user.
 */
const clearUserCart = asyncHandler(async (req, res) => {
  const userName = assertNonEmptyString(req.params.userName, "userName");
  const result = await Cart.deleteMany({ userName });

  res.status(200).json({
    success: true,
    message: "User cart cleared successfully",
    deletedCount: result.deletedCount,
  });
});

module.exports = {
  addToCart,
  getCartByUser,
  updateCartQuantity,
  removeFromCart,
  clearUserCart,
};
