const Cart = require("../models/Cart");
const Order = require("../models/Order");
const Product = require("../models/Product");
const {
  AppError,
  asyncHandler,
  assertValidObjectId,
  assertNonEmptyString,
  assertPositiveInteger,
  parsePagination,
} = require("../utils/validation");

const ALLOWED_STATUS_UPDATES = ["Shipped", "Delivered"];

/**
 * Merge duplicate product entries in an order request by summing quantities.
 */
function aggregateRequestedItems(rawProducts) {
  if (!Array.isArray(rawProducts) || rawProducts.length === 0) {
    throw new AppError("products must be a non-empty array", 400);
  }

  const qtyByProductId = new Map();
  for (const item of rawProducts) {
    assertValidObjectId(item?.productId, "productId");
    const quantity = assertPositiveInteger(item?.quantity, "quantity");
    const key = String(item.productId);
    qtyByProductId.set(key, (qtyByProductId.get(key) || 0) + quantity);
  }

  return Array.from(qtyByProductId.entries()).map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

/**
 * Roll back stock decrements if a later step in order placement fails.
 */
async function rollbackStock(decrementedItems) {
  await Promise.all(
    decrementedItems.map((item) =>
      Product.findByIdAndUpdate(item.productId, {
        $inc: { stock: item.quantity },
      })
    )
  );
}

/**
 * POST /api/orders - Place a new order.
 * Accepts either explicit `products: [{ productId, quantity }]` or places
 * the order from the user's current shopping cart when `products` is omitted.
 */
const placeOrder = asyncHandler(async (req, res) => {
  const userName = assertNonEmptyString(req.body.userName, "userName");

  let requestedItems;
  let orderedFromCart = false;

  if (req.body.products !== undefined) {
    requestedItems = aggregateRequestedItems(req.body.products);
  } else {
    const cartItems = await Cart.find({ userName });
    if (cartItems.length === 0) {
      throw new AppError(
        "Shopping cart is empty and no products were provided",
        400
      );
    }
    requestedItems = cartItems.map((item) => ({
      productId: String(item.productId),
      quantity: item.quantity,
    }));
    orderedFromCart = true;
  }

  const productIds = requestedItems.map((item) => item.productId);
  const products = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  const orderProducts = [];
  let totalAmount = 0;

  for (const item of requestedItems) {
    const product = productMap.get(item.productId);
    if (!product) {
      throw new AppError(`Product not found: ${item.productId}`, 404);
    }
    if (product.stock < item.quantity) {
      throw new AppError(
        `Insufficient stock for ${product.productName}. Available: ${product.stock}, requested: ${item.quantity}`,
        400
      );
    }

    const subtotal = Math.round(product.price * item.quantity * 100) / 100;
    totalAmount += subtotal;

    orderProducts.push({
      productId: product._id,
      productName: product.productName,
      price: product.price,
      quantity: item.quantity,
      subtotal,
    });
  }

  totalAmount = Math.round(totalAmount * 100) / 100;

  // Atomically decrement stock and roll back if any concurrent update fails.
  const decremented = [];
  try {
    for (const item of orderProducts) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.productId, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } },
        { returnDocument: "after" }
      );
      if (!updated) {
        throw new AppError(
          `Insufficient stock for ${item.productName} during order placement`,
          409
        );
      }
      decremented.push({ productId: item.productId, quantity: item.quantity });
    }

    const order = await Order.create({
      userName,
      products: orderProducts,
      totalAmount,
      orderStatus: "Placed",
    });

    if (orderedFromCart) {
      await Cart.deleteMany({ userName });
    }

    res.status(201).json({
      success: true,
      message: "Order placed successfully",
      data: order,
    });
  } catch (err) {
    if (decremented.length > 0) {
      await rollbackStock(decremented);
    }
    throw err;
  }
});

/**
 * GET /api/orders - Retrieve all orders.
 */
const getAllOrders = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.userName) {
    filter.userName = req.query.userName.trim();
  }
  if (req.query.orderStatus) {
    filter.orderStatus = req.query.orderStatus.trim();
  }

  const pagination = parsePagination(req.query);
  let query = Order.find(filter)
    .populate("products.productId", "productName category price stock")
    .sort({ orderDate: -1 });

  if (pagination) {
    query = query.skip(pagination.skip).limit(pagination.limit);
  }

  const orders = await query;
  const response = {
    success: true,
    count: orders.length,
    data: orders,
  };

  if (pagination) {
    const total = await Order.countDocuments(filter);
    response.pagination = {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  res.status(200).json(response);
});

/**
 * GET /api/orders/:id - Retrieve order by ID.
 */
const getOrderById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidObjectId(id, "order ID");

  const order = await Order.findById(id).populate(
    "products.productId",
    "productName category price stock"
  );
  if (!order) {
    throw new AppError("Order not found", 404);
  }

  res.status(200).json({
    success: true,
    data: order,
  });
});

/**
 * PUT /api/orders/:id/status - Update order status (Shipped or Delivered).
 */
const updateOrderStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidObjectId(id, "order ID");

  const nextStatus = req.body.orderStatus ?? req.body.status;
  if (!ALLOWED_STATUS_UPDATES.includes(nextStatus)) {
    throw new AppError(
      `Invalid orderStatus. Allowed status updates: ${ALLOWED_STATUS_UPDATES.join(", ")}`,
      400
    );
  }

  const order = await Order.findById(id);
  if (!order) {
    throw new AppError("Order not found", 404);
  }

  if (order.orderStatus === "Delivered" && nextStatus === "Shipped") {
    throw new AppError("Delivered orders cannot be reverted to Shipped", 400);
  }

  order.orderStatus = nextStatus;
  await order.save();

  res.status(200).json({
    success: true,
    message: "Order status updated successfully",
    data: order,
  });
});

module.exports = {
  placeOrder,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
};
