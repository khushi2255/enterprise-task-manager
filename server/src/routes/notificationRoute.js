import { Router } from "express";
import { protect } from "../middleware/auth.js";
import Notification from "../models/Notification.js";

const router = Router();

router.use(protect);

// Get notifications for logged-in user
router.get("/", async (req, res, next) => {
  try {
    const notifications = await Notification.find({
      recipient: req.user._id,
    })
      .sort({ createdAt: -1 })
      .limit(50);

    res.json(notifications);
  } catch (error) {
    next(error);
  }
});

// Mark one notification as read
router.patch("/:id/read", async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        recipient: req.user._id,
      },
      { isRead: true },
      { new: true },
    );

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found",
      });
    }

    res.json(notification);
  } catch (error) {
    next(error);
  }
});

// Mark all notifications as read
router.patch("/read-all", async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { isRead: true },
    );

    res.json({ message: "All notifications marked as read" });
  } catch (error) {
    next(error);
  }
});

// Delete all read notifications
router.delete("/read", async (req, res, next) => {
  try {
    const result = await Notification.deleteMany({
      recipient: req.user._id,
      isRead: true,
    });

    res.json({
      message: "Read notifications cleared successfully.",
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
