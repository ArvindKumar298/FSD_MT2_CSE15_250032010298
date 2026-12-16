require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../src/config/db");
const Product = require("../src/models/Product");

const SAMPLE_PRODUCTS = [
  {
    productName: "Wireless Mouse",
    category: "Electronics",
    price: 29.99,
    stock: 40,
    description: "Ergonomic 2.4GHz wireless optical mouse",
  },
  {
    productName: "Mechanical Keyboard",
    category: "Electronics",
    price: 79.99,
    stock: 25,
    description: "Compact RGB tactile mechanical keyboard",
  },
  {
    productName: "USB-C Hub",
    category: "Accessories",
    price: 39.5,
    stock: 30,
    description: "7-in-1 USB-C multiport adapter with HDMI",
  },
  {
    productName: "Aluminum Laptop Stand",
    category: "Accessories",
    price: 34.0,
    stock: 20,
    description: "Foldable ergonomic desk stand for laptops",
  },
  {
    productName: "Noise Cancelling Headphones",
    category: "Audio",
    price: 149.99,
    stock: 15,
    description: "Over-ear Bluetooth headphones with active noise cancellation",
  },
];

async function seedDatabase() {
  try {
    await connectDB();
    const shouldReset = process.argv.includes("--reset");

    if (shouldReset) {
      await Product.deleteMany({});
    }

    const existingCount = await Product.countDocuments();
    if (existingCount > 0) {
      console.log(`Seed skipped: ${existingCount} product(s) already exist. Pass --reset to replace.`);
      return;
    }

    const inserted = await Product.insertMany(SAMPLE_PRODUCTS);
    console.log(`Seeded ${inserted.length} sample products.`);
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedDatabase();
