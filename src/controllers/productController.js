const Product = require("../models/Product");
const { AppError, asyncHandler, assertValidObjectId } = require("../utils/validation");

const ALLOWED_PRODUCT_FIELDS = [
  "productName",
  "category",
  "price",
  "stock",
  "description",
];

function pickProductFields(body) {
  const payload = {};
  for (const field of ALLOWED_PRODUCT_FIELDS) {
    if (body[field] !== undefined) {
      payload[field] = body[field];
    }
  }
  return payload;
}

/**
 * POST /api/products - Add a new product.
 */
const createProduct = asyncHandler(async (req, res) => {
  const productData = pickProductFields(req.body);
  const product = await Product.create(productData);

  res.status(201).json({
    success: true,
    message: "Product created successfully",
    data: product,
  });
});

/**
 * GET /api/products - Retrieve all products.
 */
const getAllProducts = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.category) {
    filter.category = req.query.category.trim();
  }

  const products = await Product.find(filter).sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: products.length,
    data: products,
  });
});

/**
 * GET /api/products/:id - Retrieve product by ID.
 */
const getProductById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidObjectId(id, "product ID");

  const product = await Product.findById(id);
  if (!product) {
    throw new AppError("Product not found", 404);
  }

  res.status(200).json({
    success: true,
    data: product,
  });
});

/**
 * PUT /api/products/:id - Update product details.
 */
const updateProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidObjectId(id, "product ID");

  const updates = pickProductFields(req.body);
  if (Object.keys(updates).length === 0) {
    throw new AppError("At least one product field must be provided for update", 400);
  }

  const product = await Product.findByIdAndUpdate(id, updates, {
    returnDocument: "after",
    runValidators: true,
  });

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  res.status(200).json({
    success: true,
    message: "Product updated successfully",
    data: product,
  });
});

/**
 * DELETE /api/products/:id - Delete a product.
 */
const deleteProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidObjectId(id, "product ID");

  const product = await Product.findByIdAndDelete(id);
  if (!product) {
    throw new AppError("Product not found", 404);
  }

  res.status(200).json({
    success: true,
    message: "Product deleted successfully",
    data: product,
  });
});

module.exports = {
  createProduct,
  getAllProducts,
  getProductById,
  updateProduct,
  deleteProduct,
};
