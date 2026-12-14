import { Router } from "express";
import { protect } from "../middleware/auth.js";
import Project from "../models/Project.js";
import Task from "../models/Task.js";
import User from "../models/User.js";

const router = Router();

router.get("/", protect, async (req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const [
      projects,
      tasks,
      todo,
      doing,
      done,
      overdue,
      employees,
      employeePerformance,
    ] = await Promise.all([
      Project.countDocuments(),
      Task.countDocuments(),
      Task.countDocuments({ status: "Todo" }),
      Task.countDocuments({ status: "In Progress" }),
      Task.countDocuments({ status: "Done" }),
      Task.countDocuments({
        status: { $ne: "Done" },
        dueDate: { $lt: startOfToday },
      }),
      User.countDocuments({ role: "employee" }),
      Task.aggregate([
        {
          $group: {
            _id: "$assignee",
            totalTasks: { $sum: 1 },
            completedTasks: {
              $sum: {
                $cond: [{ $eq: ["$status", "Done"] }, 1, 0],
              },
            },
            pendingTasks: {
              $sum: {
                $cond: [{ $eq: ["$status", "Todo"] }, 1, 0],
              },
            },
            inProgressTasks: {
              $sum: {
                $cond: [{ $eq: ["$status", "In Progress"] }, 1, 0],
              },
            },
            overdueTasks: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ["$status", "Done"] },
                      { $lt: ["$dueDate", startOfToday] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
        {
          $lookup: {
            from: "users",
            localField: "_id",
            foreignField: "_id",
            as: "employee",
          },
        },
        { $unwind: "$employee" },
        {
          $project: {
            _id: 0,
            employeeName: "$employee.name",
            email: "$employee.email",
            totalTasks: 1,
            completedTasks: 1,
            pendingTasks: 1,
            inProgressTasks: 1,
            overdueTasks: 1,
            completionPercentage: {
              $multiply: [{ $divide: ["$completedTasks", "$totalTasks"] }, 100],
            },
          },
        },
      ]),
    ]);

    res.json({
      projects,
      tasks,
      todo,
      doing,
      done,
      overdue,
      employees,
      employeePerformance,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
