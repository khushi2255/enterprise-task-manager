import { Router } from "express";
import mongoose from "mongoose";
import { protect } from "../middleware/auth.js";
import User from "../models/User.js";
import Message from "../models/Message.js";

const router = Router();

router.use(protect);

// Get contacts with latest messages and unread counts
router.get("/contacts", async (req, res, next) => {
  try {
    const currentRole = String(req.user.role).toLowerCase().trim();

    const allowedRoles = {
      admin: ["manager", "employee"],
      manager: ["admin", "employee"],
      employee: ["admin", "manager"],
    };

    const contacts = await User.find({
      role: { $in: allowedRoles[currentRole] || [] },
      isActive: { $ne: false },
    })
      .select("name email role")
      .sort({ name: 1 });

    const contactsWithMessages = await Promise.all(
      contacts.map(async (contact) => {
        const conversation = {
          $or: [
            { sender: req.user._id, receiver: contact._id },
            { sender: contact._id, receiver: req.user._id },
          ],
        };

        const [latestMessage, unreadCount] = await Promise.all([
          Message.findOne(conversation).sort({ createdAt: -1 }),
          Message.countDocuments({
            sender: contact._id,
            receiver: req.user._id,
            isRead: false,
          }),
        ]);

        return {
          ...contact.toObject(),
          unreadCount,
          lastMessage: latestMessage?.content || "",
          lastMessageAt: latestMessage?.createdAt || null,
        };
      }),
    );

    res.json(contactsWithMessages);
  } catch (error) {
    next(error);
  }
});

// Get conversation history
router.get("/:userId", async (req, res, next) => {
  try {
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    const otherUser = await User.findOne({
      _id: userId,
      isActive: { $ne: false },
    });

    const allowedRoles = {
      admin: ["manager", "employee"],
      manager: ["admin", "employee"],
      employee: ["admin", "manager"],
    };

    if (!otherUser || !allowedRoles[req.user.role]?.includes(otherUser.role)) {
      return res.status(403).json({
        message: "Invalid conversation.",
      });
    }

    const messages = await Message.find({
      $or: [
        { sender: req.user._id, receiver: userId },
        { sender: userId, receiver: req.user._id },
      ],
    })
      .sort({ createdAt: 1 })
      .populate("sender", "name role")
      .populate("receiver", "name role");

    await Message.updateMany(
      {
        sender: userId,
        receiver: req.user._id,
        isRead: false,
      },
      { $set: { isRead: true } },
    );

    res.json(messages);
  } catch (error) {
    next(error);
  }
});

// Send a message
router.post("/", async (req, res, next) => {
  try {
    const { receiverId, content } = req.body;

    if (!mongoose.Types.ObjectId.isValid(receiverId)) {
      return res.status(400).json({ message: "Invalid receiver." });
    }

    if (
      typeof content !== "string" ||
      !content.trim() ||
      content.trim().length > 2000
    ) {
      return res.status(400).json({
        message: "Message must contain 1–2000 characters.",
      });
    }

    const receiver = await User.findOne({
      _id: receiverId,
      isActive: { $ne: false },
    });

    const allowedRoles = {
      admin: ["manager", "employee"],
      manager: ["admin", "employee"],
      employee: ["admin", "manager"],
    };

    if (!receiver || !allowedRoles[req.user.role]?.includes(receiver.role)) {
      return res.status(403).json({
        message: "You cannot message this user.",
      });
    }

    const message = await Message.create({
      sender: req.user._id,
      receiver: receiverId,
      content: content.trim(),
    });

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "name role")
      .populate("receiver", "name role");

    res.status(201).json(populatedMessage);
  } catch (error) {
    next(error);
  }
});

// Delete a message for everyone
router.delete("/:messageId", async (req, res, next) => {
  try {
    const { messageId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        message: "Invalid message ID.",
      });
    }

    const deletedMessage = await Message.findOneAndDelete({
      _id: messageId,
      sender: req.user._id,
    });

    if (!deletedMessage) {
      return res.status(404).json({
        message: "Message not found or you are not allowed to delete it.",
      });
    }

    res.json({
      message: "Message deleted successfully for everyone.",
      deletedMessageId: messageId,
    });
  } catch (error) {
    next(error);
  }
});
export default router;
