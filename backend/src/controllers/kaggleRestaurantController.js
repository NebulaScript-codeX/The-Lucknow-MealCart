const KaggleRestaurant = require("../models/kaggleRestaurantModel");

const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 100;
const MAX_SKIP = Number.MAX_SAFE_INTEGER;

class QueryValidationError extends Error {}

function readQueryString(value, name) {
  if (value === undefined) return "";
  if (typeof value !== "string") {
    throw new QueryValidationError(`${name} must be a single string value.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > 100) {
    throw new QueryValidationError(`${name} must not exceed 100 characters.`);
  }
  return trimmed;
}

function readPositiveInteger(
  value,
  name,
  defaultValue,
  maximum = Number.MAX_SAFE_INTEGER,
) {
  if (value === undefined) return defaultValue;
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    throw new QueryValidationError(`${name} must be a positive integer.`);
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new QueryValidationError(`${name} must be between 1 and ${maximum}.`);
  }
  return parsed;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function getKaggleRestaurants(req, res) {
  try {
    const page = readPositiveInteger(req.query.page, "page", 1);
    const limit = readPositiveInteger(req.query.limit, "limit", DEFAULT_LIMIT, MAX_LIMIT);
    const search = readQueryString(req.query.search, "search");
    const name = readQueryString(req.query.name, "name");
    const cuisine = readQueryString(req.query.cuisine, "cuisine");
    const location = readQueryString(req.query.location, "location");
    const sort = readQueryString(req.query.sort, "sort");

    if (sort && !["rating_asc", "rating_desc"].includes(sort)) {
      throw new QueryValidationError("sort must be rating_asc or rating_desc.");
    }

    const skip = (page - 1) * limit;
    if (!Number.isSafeInteger(skip) || skip > MAX_SKIP - limit) {
      throw new QueryValidationError("page and limit combination is too large.");
    }

    const filters = [];
    if (search) {
      const searchRegex = new RegExp(escapeRegex(search), "i");
      filters.push({
        $or: [{ restaurantName: searchRegex }, { cuisines: searchRegex }],
      });
    }
    if (name) {
      filters.push({
        restaurantName: new RegExp(escapeRegex(name), "i"),
      });
    }
    if (cuisine) {
      filters.push({
        cuisines: new RegExp(escapeRegex(cuisine), "i"),
      });
    }
    if (location) {
      filters.push({
        location: new RegExp(`^${escapeRegex(location)}$`, "i"),
      });
    }

    const query = filters.length > 1 ? { $and: filters } : filters[0] || {};
    const sortOrder =
      sort === "rating_asc"
        ? { rating: 1, restaurantName: 1 }
        : sort === "rating_desc"
          ? { rating: -1, restaurantName: 1 }
          : { restaurantName: 1 };

    const projection =
      "restaurantName rating cuisines averagePrice averageDeliveryTime safetyMeasure location";
    const [totalRecords, restaurants] = await Promise.all([
      KaggleRestaurant.countDocuments(query),
      KaggleRestaurant.find(query)
        .select(projection)
        .sort(sortOrder)
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      data: restaurants,
      pagination: {
        page,
        limit,
        totalRecords,
        totalPages: Math.ceil(totalRecords / limit),
      },
    });
  } catch (error) {
    if (error instanceof QueryValidationError) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Kaggle Restaurants Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load restaurant listings.",
    });
  }
}

module.exports = { getKaggleRestaurants };
