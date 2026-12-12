const express = require("express");
const router = express.Router();
const restaurantController = require("../controllers/restaurantController");

router.get("/tables", restaurantController.getTables);
router.post("/tables", restaurantController.createTable);
router.patch("/tables/:id", restaurantController.updateTableStatus);

router.get("/orders", restaurantController.getOrders);
router.post("/orders", restaurantController.createOrder);
router.patch("/orders/:id", restaurantController.updateOrderStatus);
router.post("/orders/:id/checkout", restaurantController.checkoutOrder);

router.get("/reports", restaurantController.getReports);

module.exports = router;
