import dotenv from "dotenv";
dotenv.config();
import app from "./app.js";
import mongoose from "mongoose";
import { checkDeadlineReminders } from "./services/deadlineReminder.js";

const PORT = process.env.PORT || 5000;
if (!process.env.MONGO_URI) {
  console.error(
    "Missing MONGO_URI. Create server/.env using server/.env.example.",
  );
  process.exit(1);
}
if (!process.env.JWT_SECRET) {
  console.error("Missing JWT_SECRET in server/.env.");
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");

  // Run deadline reminder check immediately
  await checkDeadlineReminders();

  // Check deadlines every hour
  setInterval(
    () => {
      checkDeadlineReminders();
    },
    60 * 60 * 1000,
  );

  app.listen(PORT, () =>
    console.log(`API running at http://localhost:${PORT}`),
  );
} catch (error) {
  console.error("Could not connect to MongoDB:", error.message);
  process.exit(1);
}
