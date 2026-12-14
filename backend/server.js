const dotenv = require("dotenv");

// Load Environment Variables FIRST
dotenv.config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");

// Import DB Connection Function
const connectToDB = require("./src/config/connectToDB");

// Import Routes
const authRoutes = require("./src/routes/authRoutes");
const kitchenRoutes = require("./src/routes/kitchenRoutes");
const kaggleRestaurantRoutes = require("./src/routes/kaggleRestaurantRoutes");
const mealRoutes = require("./src/routes/mealRoutes");
const orderRoutes = require("./src/routes/orderRoutes");
const planRoutes = require("./src/routes/planRoutes");
const cartRoutes = require("./src/routes/cartRoutes");
const favoriteRoutes = require("./src/routes/favoriteRoutes");
const reviewRoutes = require("./src/routes/reviewRoutes");
const notificationRoutes = require("./src/routes/notificationRoutes");
const adminRoutes = require("./src/routes/adminRoutes");
const homeRoutes = require("./src/routes/homeRoutes");
const contactRoutes = require("./src/routes/contactRoutes");
const providerRoutes = require("./src/routes/providerRoutes");
const customerDashboardRoutes = require("./src/routes/customerDashboardRoutes");

// Create Express App
const app = express();

// Connect Database
connectToDB();

// Middleware
app.use(express.json());
app.use(cookieParser());

// CORS
const allowedOrigins = new Set([
  process.env.FRONTEND_URL,
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://the-lucknow-mealcart-frontend.onrender.com",
].filter(Boolean));

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }

      return callback(new Error(`CORS origin rejected: ${origin}`));
    },
    credentials: true,
  }),
);

// Static Folder for Uploaded Images
// Production-safe absolute path
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Health Check
app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Server Is Running Perfectly...",
  });
});

// Routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/kitchen", kitchenRoutes);
app.use("/api/v1/kaggle-restaurants", kaggleRestaurantRoutes);
app.use("/api/v1/meal", mealRoutes);
app.use("/api/v1/order", orderRoutes);
app.use("/api/v1/plan", planRoutes);
app.use("/api/v1/cart", cartRoutes);
app.use("/api/v1/favorite", favoriteRoutes);
app.use("/api/v1/review", reviewRoutes);
app.use("/api/v1/notification", notificationRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/home", homeRoutes);
app.use("/api/v1/contact", contactRoutes);
app.use("/api/v1/provider", providerRoutes);
app.use("/api/v1/customer", customerDashboardRoutes);

// Start Server
const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`Server Started On Port ${PORT}`);
  console.log(`Health Check: /health`);
});
