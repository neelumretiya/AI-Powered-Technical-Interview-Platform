const mongoose = require("mongoose");
const dotenv = require("dotenv");

// Load environment variables from .env file
dotenv.config();

const MONGODB_URL = process.env.MONGODB_URL;

exports.connect = async () => {
    try {
        if (!MONGODB_URL) {
            console.warn("MONGODB_URL is not set in .env - database connection skipped");
            return;
        }
        await mongoose.connect(MONGODB_URL, {
           
        });
        console.log("DB Connection Success");
    } catch (err) {
        console.error("DB Connection Failed");
        console.error(err);
        // Don't exit, let the server continue
        console.warn("Continuing without database connection...");
    }
};
