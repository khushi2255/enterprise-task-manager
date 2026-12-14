import { Router } from "express";
import Activity from "../models/Activity.js";
import { protect, allowRoles } from "../middleware/auth.js";

const router = Router();

router.use(protect);
router.use(allowRoles("admin", "manager"));

router.get("/", async (req, res, next) => {
  try {
    const activities = await Activity.find()
      .populate("user", "name email role")
      .sort({ createdAt: -1 })
      .limit(100);

    res.json(activities);
  } catch (error) {
    next(error);
  }
});

export default router;

// admins and managers can view the latest 100 activities