const express = require("express");
const router = express.Router();
const productController = require("../controllers/productController");

// Products are added from the menu (npm run add-menu); here people only add stock
router.get("/", productController.getAllProducts);
router.patch("/:id/stock", productController.addStock);

module.exports = router;
