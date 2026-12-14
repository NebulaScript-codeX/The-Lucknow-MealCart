const express = require("express");
const { getKaggleRestaurants } = require("../controllers/kaggleRestaurantController");

const router = express.Router();

router.get("/", getKaggleRestaurants);

module.exports = router;
