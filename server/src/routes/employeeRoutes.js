import { Router } from "express";
import User from "../models/User.js";
import { protect, allowRoles } from "../middleware/auth.js";

const router = Router();

// Only Admin and Manager can view employees
router.get(
  "/",
  protect,
  allowRoles("admin", "manager"),
  async (req, res, next) => {
    try {
      const employees = await User.find({ role: "employee" })
        .select("name email role isActive createdAt")
        .sort({ createdAt: -1 });

      res.json(employees);
    } catch (error) {
      next(error);
    }
  },
);

// Deactivate an employee
router.patch(
  "/:id/deactivate",
  protect,
  allowRoles("admin", "manager"),
  async (req, res, next) => {
    try {
      const employee = await User.findOneAndUpdate(
        { _id: req.params.id, role: "employee" },
        { $set: { isActive: false } },
        { new: true },
      ).select("-password");

      if (!employee) {
        return res.status(404).json({
          message: "Employee not found.",
        });
      }

      res.json({
        message: "Employee deactivated successfully.",
        employee,
      });
    } catch (error) {
      next(error);
    }
  },
);

// Reactivate an employee
router.patch(
  "/:id/activate",
  protect,
  allowRoles("admin", "manager"),
  async (req, res, next) => {
    try {
      const employee = await User.findOneAndUpdate(
        { _id: req.params.id, role: "employee" },
        { $set: { isActive: true } },
        { new: true },
      ).select("-password");

      if (!employee) {
        return res.status(404).json({
          message: "Employee not found.",
        });
      }

      res.json({
        message: "Employee activated successfully.",
        employee,
      });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
