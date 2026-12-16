const Product = require("../models/Product");
const {
  AppError,
  asyncHandler,
  assertValidObjectId,
  parsePagination,
} = require("../utils/validation");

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

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseOptionalPrice(rawValue, paramName) {
  if (rawValue === undefined || rawValue === "") {
    return undefined;
  }
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num < 0) {
    throw new AppError(`${paramName} must be a non-negative number`, 400);
  }
  return num;
}

function buildProductFilter(query) {
  const filter = {};

  if (query.category) {
    filter.category = query.category.trim();
  }

  const minPrice = parseOptionalPrice(query.minPrice, "minPrice");
  const maxPrice = parseOptionalPrice(query.maxPrice, "maxPrice");
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw new AppError("minPrice cannot be greater than maxPrice", 400);
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) filter.price.$gte = minPrice;
    if (maxPrice !== undefined) filter.price.$lte = maxPrice;
  }

  if (query.inStock === "true") {
    filter.stock = { $gt: 0 };
  }

  if (query.search && query.search.trim().length > 0) {
    const pattern = new RegExp(escapeRegex(query.search.trim()), "i");
    filter.$or = [{ productName: pattern }, { description: pattern }];
  }

  return filter;
}

/**
 * GET /api/products - Retrieve all products (with optional filters).
 */
const getAllProducts = asyncHandler(async (req, res) => {
  const filter = buildProductFilter(req.query);
  const pagination = parsePagination(req.query);

  let query = Product.find(filter).sort({ createdAt: -1 });
  if (pagination) {
    query = query.skip(pagination.skip).limit(pagination.limit);
  }

  const products = await query;
  const response = {
    success: true,
    count: products.length,
    data: products,
  };

  if (pagination) {
    const total = await Product.countDocuments(filter);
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
