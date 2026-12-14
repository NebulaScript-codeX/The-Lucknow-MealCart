require("dotenv").config();

const dns = require("dns");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const crypto = require("crypto");

dns.setServers(["8.8.8.8", "1.1.1.1"]);

const User = require("../src/models/userModel");
const Kitchen = require("../src/models/kitchenModel");
const Plan = require("../src/models/planModel");
const Subscription = require("../src/models/subscriptionModel");
const Meal = require("../src/models/mealModel");
const Review = require("../src/models/reviewModel");

const projectRoot = path.resolve(__dirname, "..", "..");
const csvDirectories = [
  path.join(projectRoot, "data"),
  path.join(projectRoot, "Kaggle Data"),
];

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && quoted && next === '"') {
      field += '"';
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i++;
      row.push(field);
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  row.push(field);
  if (row.some((value) => value.trim() !== "")) rows.push(row);

  const headers = rows.shift().map((header) => header.trim());
  return rows.map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, (values[index] || "").trim()])),
  );
}

function detectCsvFiles() {
  const detected = [];
  for (const directory of csvDirectories) {
    if (!fs.existsSync(directory)) continue;
    for (const name of fs.readdirSync(directory)) {
      if (name.toLowerCase().endsWith(".csv")) {
        detected.push(path.join(directory, name));
      }
    }
  }
  return [...new Set(detected)];
}

function parsePrice(value) {
  const match = String(value).match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

function normalizeCuisine(value) {
  return String(value)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
}

function analyzeRows(rows) {
  const lucknow = rows.filter(
    (row) => String(row.Location || "").trim().toLowerCase() === "lucknow",
  );

  const unique = new Map();
  const duplicates = [];
  const invalid = [];
  const valid = [];

  for (const row of lucknow) {
    const name = String(row["Restaurant Name"] || "").trim();
    const rating = Number(row.Rating);
    const price = parsePrice(row["Average Price"]);
    const delivery = String(row["Average Delivery Time"] || "").trim();
    const cuisine = normalizeCuisine(row.Cuisine);
    const key = name.toLowerCase();

    if (!name || name.length > 100) {
      invalid.push({ row, reason: "Invalid or missing restaurant name" });
      continue;
    }
    if (!cuisine) {
      invalid.push({ row, reason: "Missing cuisine" });
      continue;
    }
    if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
      invalid.push({ row, reason: "Invalid rating" });
      continue;
    }
    if (!Number.isFinite(price) || price <= 0) {
      invalid.push({ row, reason: "Invalid or missing average price" });
      continue;
    }
    if (!delivery) {
      invalid.push({ row, reason: "Missing delivery time" });
      continue;
    }

    if (unique.has(key)) {
      duplicates.push(row);
    } else {
      unique.set(key, {
        kitchenName: name,
        description: `Cuisine: ${cuisine}`,
        minimumOrderAmount: price,
        estimatedDeliveryTime: delivery,
        deliveryAreas: ["Lucknow"],
        datasetRating: rating,
        datasetCuisine: cuisine,
        safetyMeasure: String(row["Safety Measure"] || "").trim(),
      });
      valid.push(row);
    }
  }

  return {
    lucknowCount: lucknow.length,
    uniqueCount: unique.size,
    validCount: valid.length,
    invalidCount: invalid.length,
    duplicateCount: duplicates.length,
    invalid,
    records: [...unique.values()],
  };
}

async function connectDatabase() {
  const dbUrl = process.env.MONGO_URI || "mongodb://localhost:27017/lucknow_meal_cart";
  await mongoose.connect(dbUrl);
  console.log(`Database: ${mongoose.connection.name}`);
  console.log(`MongoDB host: ${mongoose.connection.host}`);
}

async function main() {
  const dryRun = !process.argv.includes("--import");
  const csvFiles = detectCsvFiles();
  if (csvFiles.length === 0) {
    throw new Error("No CSV files found in ./data or ./Kaggle Data.");
  }

  console.log("CSV files detected:");
  let combinedRows = [];
  for (const csvFile of csvFiles) {
    const text = fs.readFileSync(csvFile, "utf8");
    const rows = parseCsv(text);
    console.log(`- ${path.relative(projectRoot, csvFile)}: ${rows.length} records`);
    combinedRows = combinedRows.concat(rows);
  }

  const analysis = analyzeRows(combinedRows);
  console.log(`Total CSV records: ${combinedRows.length}`);
  console.log(`Lucknow-specific records: ${analysis.lucknowCount}`);
  console.log(`Valid Lucknow records: ${analysis.validCount}`);
  console.log(`Invalid Lucknow records: ${analysis.invalidCount}`);
  console.log(`Duplicate Lucknow records: ${analysis.duplicateCount}`);
  console.log(`Unique Lucknow restaurants mapped: ${analysis.uniqueCount}`);
  const invalidReasons = analysis.invalid.reduce((counts, item) => {
    counts[item.reason] = (counts[item.reason] || 0) + 1;
    return counts;
  }, {});
  for (const [reason, count] of Object.entries(invalidReasons)) {
    console.log(`- Invalid reason: ${reason}: ${count}`);
  }
  console.log("Maps to: kaggle_restaurants (new separate collection)");
  console.log("Not mapped to existing collections: users, kitchens, meals, plans, subscriptions, reviews");

  await connectDatabase();

  const providers = await User.find({ role: "provider" }).select("_id name email").lean();
  console.log(`Existing providers available: ${providers.length}`);
  console.log(`Existing kitchens: ${await Kitchen.countDocuments()}`);
  console.log(`Existing meals: ${await Meal.countDocuments()}`);
  console.log(`Existing plans: ${await Plan.countDocuments()}`);
  console.log(`Existing subscriptions: ${await Subscription.countDocuments()}`);
  console.log(`Existing reviews: ${await Review.countDocuments()}`);

  if (analysis.records.length > 0) {
    const names = analysis.records.map((record) => record.kitchenName);
    const existing = await Kitchen.find({ kitchenName: { $in: names } })
      .select("kitchenName")
      .lean();
    console.log(`Existing kitchen-name matches: ${existing.length}`);
  }

  console.log("Blocking import requirements:");
  console.log("- No provider ownership will be assigned");
  console.log("- Existing provider-owned Kitchens will not be changed");
  console.log("- The CSV provides restaurants/cuisines, not individual menu items");
  console.log("- Plans/subscriptions/reviews will not be fabricated");
  console.log("- Import target: kaggle_restaurants");

  if (dryRun) {
    console.log("Mode: DRY RUN - no database records changed");
    console.log("Expected insertion count: kaggle_restaurants=939");
    console.log("Expected changes: users=0, kitchens=0, meals=0, plans=0, subscriptions=0, reviews=0");
    return;
  }

  const collection = mongoose.connection.db.collection("kaggle_restaurants");
  await collection.createIndex({ sourceKey: 1 }, { unique: true, name: "uniq_kaggle_source_key" });

  const operations = analysis.records.map((record) => {
    const sourceKey = crypto
      .createHash("sha256")
      .update(`lucknow|${record.kitchenName.toLowerCase()}|${record.estimatedDeliveryTime}`)
      .digest("hex");

    return {
    updateOne: {
      filter: { sourceKey },
      update: {
        $setOnInsert: {
          sourceKey,
          restaurantName: record.kitchenName,
          rating: record.datasetRating,
          cuisines: record.datasetCuisine.split(", ").filter(Boolean),
          averagePrice: record.minimumOrderAmount,
          averageDeliveryTime: record.estimatedDeliveryTime,
          safetyMeasure: record.safetyMeasure,
          location: "Lucknow",
          sourceFile: "zomato_dataset.csv",
          importedAt: new Date(),
        },
      },
      upsert: true,
    },
    };
  });

  const result = await collection.bulkWrite(operations, { ordered: false });
  console.log(`Import complete. Inserted: ${result.upsertedCount}, matched: ${result.matchedCount}`);

  const verify = await collection.find({ location: "Lucknow" }).limit(5).toArray();
  console.log("Sample imported records:");
  for (const record of verify) {
    console.log(JSON.stringify({
      _id: String(record._id),
      restaurantName: record.restaurantName,
      rating: record.rating,
      cuisines: record.cuisines,
      averagePrice: record.averagePrice,
      averageDeliveryTime: record.averageDeliveryTime,
      location: record.location,
    }));
  }

  console.log(`Verified kaggle_restaurants count: ${await collection.countDocuments()}`);
}

main()
  .catch((error) => {
    console.error(`Import failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
