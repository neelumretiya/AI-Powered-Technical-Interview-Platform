const express = require("express");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");

// Configure environment variables FIRST before requiring anything else that uses them
dotenv.config({ path: path.join(__dirname, ".env") });

// Now require modules that depend on environment variables
const database = require("./config/database.js");

// Initialize express
const app = express();
app.use(cookieParser()); // ✅ add this

// Use PORT from environment or default to 4000
const PORT = process.env.PORT || 4000;

//cors
app.use(
  cors({
    origin: [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
    ],
    credentials: true,
  })
);

// Middleware
app.use(express.json());

// Import routes
const user = require("./routes/routes.js");

// Route middleware
app.use("/api/v1", user);

// Home route
app.get("/", (req, res) => {
  return res.json({
    success: true,
    message: "Server Started Successfully",
  });
});

// Start the server
app.listen(PORT, () => {
  console.log(`App is listening at port ${PORT}`);
});

// Connect to database using the connect method
database.connect();
