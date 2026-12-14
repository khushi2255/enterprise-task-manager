import { Router } from "express";
import { body, validationResult } from "express-validator";
import mongoose from "mongoose";
import Task from "../models/Task.js";
import Project from "../models/Project.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import Activity from "../models/Activity.js";
import { protect, allowRoles } from "../middleware/auth.js";

const router = Router();
router.use(protect);

router.get("/", async (req, res, next) => {
  try {
    const filter = {};

    if (req.user.role === "employee") {
      filter.assignee = req.user._id;
    } else if (req.query.mine === "true") {
      filter.assignee = req.user._id;
    }

    if (req.query.project) filter.project = req.query.project;
    if (req.query.status) filter.status = req.query.status;
    const tasks = await Task.find(filter)
      .populate("project", "name")
      .populate("assignee", "name email")
      .populate("createdBy", "name")
      .sort({ createdAt: -1 });
    res.json(tasks);
  } catch (error) {
    next(error);
  }
});

router.post(
  "/",
  allowRoles("admin", "manager"),
  [
    body("title").trim().notEmpty().withMessage("Task title is required."),
    body("project").notEmpty().withMessage("Select a project."),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty())
        return res.status(400).json({ message: errors.array()[0].msg });
      if (!mongoose.isValidObjectId(req.body.project))
        return res.status(400).json({ message: "Invalid project." });
      const project = await Project.findById(req.body.project);
      if (!project)
        return res.status(404).json({ message: "Project not found." });
      let assignee = null;
      if (req.body.assignee) {
        if (!mongoose.isValidObjectId(req.body.assignee))
          return res.status(400).json({ message: "Invalid assignee." });
        assignee = await User.findById(req.body.assignee);
        if (!assignee)
          return res.status(404).json({ message: "Assignee not found." });
      }
      const task = await Task.create({
        title: req.body.title,
        description: req.body.description || "",
        project: project._id,
        assignee: assignee?._id || null,
        priority: req.body.priority || "Medium",
        dueDate: req.body.dueDate || null,
        createdBy: req.user._id,
      });

      await Activity.create({
        user: req.user._id,
        action: "Created a task",
        details: `Created task "${task.title}"`,
        entityType: "Task",
        entityId: task._id,
      });

      if (assignee) {
        const assignmentMessage = `The task "${task.title}" has been assigned to ${assignee.name} by ${req.user.name}.`;

        const managers = await User.find({
          role: { $in: ["admin", "manager"] },
        }).select("_id");

        const recipientIds = new Set([
          ...managers.map((manager) => manager._id.toString()),
          assignee._id.toString(),
        ]);

        await Notification.insertMany(
          [...recipientIds].map((recipientId) => ({
            recipient: recipientId,
            title: "Task Assigned",
            message: assignmentMessage,
            type: "Task Assigned",
            relatedTask: task._id,
          })),
        );
      }

      res
        .status(201)
        .json(await task.populate(["project", "assignee", "createdBy"]));
    } catch (error) {
      next(error);
    }
  },
);

router.patch("/:id", async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({ message: "Task not found." });
    }

    const isManager = ["admin", "manager"].includes(req.user.role);
    const isAssignee = task.assignee?.toString() === req.user._id.toString();

    if (!isManager && !isAssignee) {
      return res.status(403).json({
        message: "You cannot update this task.",
      });
    }

    const previousStatus = task.status;
    const previousAssignee = task.assignee?.toString();

    if (isManager) {
      const allowedFields = [
        "title",
        "description",
        "status",
        "priority",
        "dueDate",
        "assignee",
      ];

      for (const key of allowedFields) {
        if (req.body[key] !== undefined) {
          task[key] = req.body[key];
        }
      }
    } else {
      if (Object.keys(req.body).some((key) => key !== "status")) {
        return res.status(403).json({
          message: "Employees can only update task status.",
        });
      }

      if (!["Todo", "In Progress", "Done"].includes(req.body.status)) {
        return res.status(400).json({
          message: "Invalid task status.",
        });
      }

      task.status = req.body.status;
    }

    await task.save();

    // Automatically mark deadline notifications as read when task is completed
    if (task.status === "Done") {
      await Notification.updateMany(
        {
          relatedTask: task._id,
          type: { $in: ["Deadline Approaching", "Task Overdue"] },
          isRead: false,
        },
        {
          $set: { isRead: true },
        },
      );
    }

    if (previousStatus !== task.status) {
      await Activity.create({
        user: req.user._id,
        action: "Updated task status",
        details: `Changed "${task.title}" from ${previousStatus} to ${task.status}`,
        entityType: "Task",
        entityId: task._id,
      });
    }

    const newAssignee = task.assignee?.toString();

    if (task.status === "Done" && previousStatus !== "Done") {
      const completedBy = await User.findById(req.user._id).select("name");

      await Notification.create({
        recipient: task.createdBy,
        title: "Task Completed",
        message: `The task "${task.title}" has been completed by ${
          completedBy?.name || req.user.name || "a team member"
        }.`,
        type: "Task Completed",
        relatedTask: task._id,
      });
    }

    if (newAssignee && newAssignee !== previousAssignee) {
      const assignedUser = await User.findById(task.assignee).select("name");

      if (assignedUser) {
        const assignmentMessage = `The task "${task.title}" has been assigned to ${assignedUser.name} by ${req.user.name}.`;

        const managers = await User.find({
          role: { $in: ["admin", "manager"] },
        }).select("_id");

        const recipientIds = new Set([
          ...managers.map((manager) => manager._id.toString()),
          assignedUser._id.toString(),
        ]);

        await Notification.insertMany(
          [...recipientIds].map((recipientId) => ({
            recipient: recipientId,
            title: "Task Assigned",
            message: assignmentMessage,
            type: "Task Assigned",
            relatedTask: task._id,
          })),
        );
      }
    }

    res.json(await task.populate(["project", "assignee", "createdBy"]));
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    const previousAssignee = task?.assignee?.toString();
    if (!task) return res.status(404).json({ message: "Task not found." });
    if (!["admin", "manager"].includes(req.user.role)) {
      return res.status(403).json({
        message: "Only admins and managers can delete tasks.",
      });
    }
    await task.deleteOne();
    await Activity.create({
      user: req.user._id,
      action: "Deleted a task",
      details: `Deleted task "${task.title}"`,
      entityType: "Task",
      entityId: task._id,
    });
    res.json({ message: "Task deleted." });
  } catch (error) {
    next(error);
  }
});
export default router;
