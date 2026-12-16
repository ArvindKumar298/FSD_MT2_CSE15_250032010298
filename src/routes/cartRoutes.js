const express = require("express");
const {
  addToCart,
  getCartByUser,
  updateCartQuantity,
  removeFromCart,
  clearUserCart,
} = require("../controllers/cartController");

const router = express.Router();

router.post("/", addToCart);
router.get("/:userName", getCartByUser);
router.put("/:id", updateCartQuantity);
router.delete("/user/:userName", clearUserCart);
router.delete("/:id", removeFromCart);

module.exports = router;
