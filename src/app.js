const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const productRoutes = require("./routes/productRoutes");
const cartRoutes = require("./routes/cartRoutes");
const orderRoutes = require("./routes/orderRoutes");
const requestLogger = require("./middleware/requestLogger");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");

const app = express();

app.use(cors());
app.use(express.json());
app.use(requestLogger);

app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "E-Commerce Management System REST API is running",
    endpoints: {
      health: "/api/health",
      products: "/api/products",
      cart: "/api/cart",
      orders: "/api/orders",
    },
  });
});

app.get("/api/health", (_req, res) => {
  const dbStates = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  const dbStatus = dbStates[mongoose.connection.readyState] || "unknown";

  res.status(200).json({
    success: true,
    status: "ok",
    database: dbStatus,
    uptimeSeconds: Math.round(process.uptime()),
  });
});

app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
