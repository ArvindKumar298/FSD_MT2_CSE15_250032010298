const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const app = require("../src/app");
const Product = require("../src/models/Product");
const Cart = require("../src/models/Cart");
const Order = require("../src/models/Order");

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017/ecommerce_db_test";

let server;
let baseUrl;

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const body = await response.json();
  return { status: response.status, body };
}

describe("E-Commerce Management System REST API", () => {
  before(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await Promise.all([
      Product.deleteMany({}),
      Cart.deleteMany({}),
      Order.deleteMany({}),
    ]);

    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await Promise.all([
      Product.deleteMany({}),
      Cart.deleteMany({}),
      Order.deleteMany({}),
    ]);
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("Module 1: performs full CRUD on /api/products with validation", async () => {
    // Validation error on missing fields
    const invalidRes = await request("/api/products", {
      method: "POST",
      body: JSON.stringify({ productName: "Incomplete" }),
    });
    assert.equal(invalidRes.status, 400);
    assert.equal(invalidRes.body.success, false);

    // Create product
    const createRes = await request("/api/products", {
      method: "POST",
      body: JSON.stringify({
        productName: "Mechanical Keyboard",
        category: "Electronics",
        price: 75.5,
        stock: 10,
        description: "RGB tactile mechanical keyboard",
      }),
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.success, true);
    const createdId = createRes.body.data._id;
    assert.ok(createdId);
    assert.ok(createRes.body.data.createdAt);

    // Retrieve all products
    const listRes = await request("/api/products");
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.count, 1);

    // Retrieve by ID
    const getRes = await request(`/api/products/${createdId}`);
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.data.productName, "Mechanical Keyboard");

    // Invalid ID format
    const badIdRes = await request("/api/products/not-an-id");
    assert.equal(badIdRes.status, 400);

    // Update product
    const updateRes = await request(`/api/products/${createdId}`, {
      method: "PUT",
      body: JSON.stringify({ price: 80, stock: 12 }),
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.price, 80);
    assert.equal(updateRes.body.data.stock, 12);

    // Delete product
    const deleteRes = await request(`/api/products/${createdId}`, {
      method: "DELETE",
    });
    assert.equal(deleteRes.status, 200);

    // Verify deleted
    const afterDeleteRes = await request(`/api/products/${createdId}`);
    assert.equal(afterDeleteRes.status, 404);
  });

  it("Module 2: manages shopping cart with existence, quantity, and stock checks", async () => {
    const prodRes = await request("/api/products", {
      method: "POST",
      body: JSON.stringify({
        productName: "USB-C Hub",
        category: "Accessories",
        price: 40,
        stock: 5,
        description: "7-in-1 USB-C adapter",
      }),
    });
    const productId = prodRes.body.data._id;
    const fakeId = new mongoose.Types.ObjectId().toString();

    // Non-existent product
    const missingProdRes = await request("/api/cart", {
      method: "POST",
      body: JSON.stringify({ userName: "alice", productId: fakeId, quantity: 1 }),
    });
    assert.equal(missingProdRes.status, 404);

    // Quantity <= 0
    const zeroQtyRes = await request("/api/cart", {
      method: "POST",
      body: JSON.stringify({ userName: "alice", productId, quantity: 0 }),
    });
    assert.equal(zeroQtyRes.status, 400);

    // Exceeds available stock
    const overStockRes = await request("/api/cart", {
      method: "POST",
      body: JSON.stringify({ userName: "alice", productId, quantity: 6 }),
    });
    assert.equal(overStockRes.status, 400);

    // Add to cart
    const addRes = await request("/api/cart", {
      method: "POST",
      body: JSON.stringify({ userName: "alice", productId, quantity: 2 }),
    });
    assert.equal(addRes.status, 201);
    assert.equal(addRes.body.data.productId.productName, "USB-C Hub");
    const cartItemId = addRes.body.data._id;

    // Retrieve user's cart
    const getCartRes = await request("/api/cart/alice");
    assert.equal(getCartRes.status, 200);
    assert.equal(getCartRes.body.count, 1);
    assert.equal(getCartRes.body.totalAmount, 80);

    // Update cart quantity (invalid <= 0)
    const badUpdateRes = await request(`/api/cart/${cartItemId}`, {
      method: "PUT",
      body: JSON.stringify({ quantity: -1 }),
    });
    assert.equal(badUpdateRes.status, 400);

    // Update cart quantity (exceeding stock)
    const overUpdateRes = await request(`/api/cart/${cartItemId}`, {
      method: "PUT",
      body: JSON.stringify({ quantity: 10 }),
    });
    assert.equal(overUpdateRes.status, 400);

    // Update cart quantity (valid)
    const goodUpdateRes = await request(`/api/cart/${cartItemId}`, {
      method: "PUT",
      body: JSON.stringify({ quantity: 4 }),
    });
    assert.equal(goodUpdateRes.status, 200);
    assert.equal(goodUpdateRes.body.data.quantity, 4);

    // Remove item from cart
    const delCartRes = await request(`/api/cart/${cartItemId}`, {
      method: "DELETE",
    });
    assert.equal(delCartRes.status, 200);

    const emptyCartRes = await request("/api/cart/alice");
    assert.equal(emptyCartRes.body.count, 0);
  });

  it("Module 3: places orders, calculates total, reduces stock, and updates status", async () => {
    const p1 = (
      await request("/api/products", {
        method: "POST",
        body: JSON.stringify({
          productName: "Laptop Stand",
          category: "Accessories",
          price: 30,
          stock: 5,
          description: "Aluminum laptop stand",
        }),
      })
    ).body.data;

    const p2 = (
      await request("/api/products", {
        method: "POST",
        body: JSON.stringify({
          productName: "Webcam HD",
          category: "Electronics",
          price: 50,
          stock: 3,
          description: "1080p webcam",
        }),
      })
    ).body.data;

    // Insufficient stock check
    const failOrderRes = await request("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        userName: "bob",
        products: [{ productId: p2._id, quantity: 4 }],
      }),
    });
    assert.equal(failOrderRes.status, 400);

    // Place order with explicit products
    const orderRes = await request("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        userName: "bob",
        products: [
          { productId: p1._id, quantity: 2 },
          { productId: p2._id, quantity: 1 },
        ],
      }),
    });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.body.data.orderStatus, "Placed");
    assert.equal(orderRes.body.data.totalAmount, 2 * 30 + 1 * 50);
    const orderId = orderRes.body.data._id;

    // Verify stock was reduced
    const p1After = (await request(`/api/products/${p1._id}`)).body.data;
    const p2After = (await request(`/api/products/${p2._id}`)).body.data;
    assert.equal(p1After.stock, 3);
    assert.equal(p2After.stock, 2);

    // Retrieve all orders
    const allOrdersRes = await request("/api/orders");
    assert.equal(allOrdersRes.status, 200);
    assert.ok(allOrdersRes.body.count >= 1);

    // Retrieve order by ID
    const singleOrderRes = await request(`/api/orders/${orderId}`);
    assert.equal(singleOrderRes.status, 200);
    assert.equal(singleOrderRes.body.data._id, orderId);

    // Invalid status update
    const badStatusRes = await request(`/api/orders/${orderId}/status`, {
      method: "PUT",
      body: JSON.stringify({ orderStatus: "Cancelled" }),
    });
    assert.equal(badStatusRes.status, 400);

    // Update status to Shipped
    const shipRes = await request(`/api/orders/${orderId}/status`, {
      method: "PUT",
      body: JSON.stringify({ orderStatus: "Shipped" }),
    });
    assert.equal(shipRes.status, 200);
    assert.equal(shipRes.body.data.orderStatus, "Shipped");

    // Update status to Delivered
    const deliverRes = await request(`/api/orders/${orderId}/status`, {
      method: "PUT",
      body: JSON.stringify({ orderStatus: "Delivered" }),
    });
    assert.equal(deliverRes.status, 200);
    assert.equal(deliverRes.body.data.orderStatus, "Delivered");

    // Place order from cart
    await request("/api/cart", {
      method: "POST",
      body: JSON.stringify({ userName: "carol", productId: p1._id, quantity: 1 }),
    });
    const cartOrderRes = await request("/api/orders", {
      method: "POST",
      body: JSON.stringify({ userName: "carol" }),
    });
    assert.equal(cartOrderRes.status, 201);
    assert.equal(cartOrderRes.body.data.totalAmount, 30);
    assert.equal(cartOrderRes.body.data.orderStatus, "Placed");

    const carolCartAfter = await request("/api/cart/carol");
    assert.equal(carolCartAfter.body.count, 0);
  });

  it("Health, product query filtering, and error handlers work as expected", async () => {
    // Health endpoint
    const healthRes = await request("/api/health");
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.body.status, "ok");
    assert.equal(healthRes.body.database, "connected");

    // Seed products with varying categories, prices, and stock
    await request("/api/products", {
      method: "POST",
      body: JSON.stringify({
        productName: "Budget Earphones",
        category: "Audio",
        price: 15,
        stock: 0,
        description: "Wired in-ear headphones",
      }),
    });
    await request("/api/products", {
      method: "POST",
      body: JSON.stringify({
        productName: "Studio Headphones",
        category: "Audio",
        price: 120,
        stock: 8,
        description: "Over-ear monitoring headphones",
      }),
    });

    const filteredRes = await request(
      "/api/products?category=Audio&minPrice=50&maxPrice=150&inStock=true&search=studio"
    );
    assert.equal(filteredRes.status, 200);
    assert.equal(filteredRes.body.count, 1);
    assert.equal(filteredRes.body.data[0].productName, "Studio Headphones");

    const invalidPriceRange = await request("/api/products?minPrice=200&maxPrice=50");
    assert.equal(invalidPriceRange.status, 400);

    // Unknown route returns 404
    const notFoundRes = await request("/api/unknown-endpoint");
    assert.equal(notFoundRes.status, 404);
    assert.equal(notFoundRes.body.success, false);

    // Malformed JSON returns 400
    const badJsonResponse = await fetch(`${baseUrl}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{ invalid-json",
    });
    assert.equal(badJsonResponse.status, 400);
  });

  it("Supports pagination on products/orders and clearing a user's cart", async () => {
    // Paginated products
    const pagedProducts = await request("/api/products?page=1&limit=2");
    assert.equal(pagedProducts.status, 200);
    assert.equal(pagedProducts.body.count, 2);
    assert.equal(pagedProducts.body.pagination.page, 1);
    assert.equal(pagedProducts.body.pagination.limit, 2);
    assert.ok(pagedProducts.body.pagination.total >= 2);

    // Invalid pagination parameter
    const invalidPage = await request("/api/products?page=0");
    assert.equal(invalidPage.status, 400);

    // Paginated orders
    const pagedOrders = await request("/api/orders?page=1&limit=1");
    assert.equal(pagedOrders.status, 200);
    assert.equal(pagedOrders.body.count, 1);
    assert.equal(pagedOrders.body.pagination.limit, 1);

    // Clear user cart
    const product = pagedProducts.body.data.find((p) => p.stock > 0);
    assert.ok(product);

    await request("/api/cart", {
      method: "POST",
      body: JSON.stringify({
        userName: "dave",
        productId: product._id,
        quantity: 1,
      }),
    });

    const clearRes = await request("/api/cart/user/dave", { method: "DELETE" });
    assert.equal(clearRes.status, 200);
    assert.equal(clearRes.body.deletedCount, 1);

    const daveCart = await request("/api/cart/dave");
    assert.equal(daveCart.body.count, 0);
  });
});
