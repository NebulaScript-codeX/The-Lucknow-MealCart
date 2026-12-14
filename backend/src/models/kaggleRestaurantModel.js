const mongoose = require("mongoose");

const kaggleRestaurantSchema = new mongoose.Schema(
  {
    sourceKey: {
      type: String,
      select: false,
    },
    restaurantName: {
      type: String,
      required: true,
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
      required: true,
    },
    cuisines: {
      type: [String],
      default: [],
    },
    averagePrice: {
      type: Number,
      min: 0,
      required: true,
    },
    averageDeliveryTime: {
      type: String,
      required: true,
    },
    safetyMeasure: {
      type: String,
      default: "",
    },
    location: {
      type: String,
      required: true,
    },
    sourceFile: {
      type: String,
      select: false,
    },
    importedAt: {
      type: Date,
      select: false,
    },
  },
  {
    collection: "kaggle_restaurants",
    strict: true,
    versionKey: false,
  },
);

module.exports = mongoose.model(
  "KaggleRestaurant",
  kaggleRestaurantSchema,
  "kaggle_restaurants",
);
