import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { body, validationResult } from "express-validator";
import User from "../models/User.js";
import { protect, allowRoles } from "../middleware/auth.js";

const router = Router();
const issueToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "2d" });
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty())
    return res.status(400).json({ message: errors.array()[0].msg });
  next();
};

router.post(
  "/register",
  [
    body("name").trim().notEmpty().withMessage("Name is required."),
    body("email").isEmail().withMessage("Enter a valid email."),
    body("password")
      .isLength({ min: 8 })
      .withMessage("Password must contain at least 8 characters."),
  ],
  validate,
  async (req, res, next) => {
    try {
      const name = req.body.name.trim();
      const email = req.body.email.toLowerCase().trim();
      if (await User.findOne({ email }))
        return res
          .status(409)
          .json({ message: "Email is already registered." });
      const count = await User.countDocuments();
      const password = await bcrypt.hash(req.body.password, 12);
      const user = await User.create({
        name,
        email,
        password,
        role: count === 0 ? "admin" : "employee",
      });
      res.status(201).json({
        token: issueToken(user._id),
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

// Admin-only Manager creation
router.post(
  "/create-manager",
  protect,
  allowRoles("admin"),
  [
    body("name").trim().notEmpty().withMessage("Name is required."),
    body("email").isEmail().withMessage("Enter a valid email."),
    body("password")
      .isLength({ min: 8 })
      .withMessage("Password must contain at least 8 characters."),
  ],
  validate,
  async (req, res, next) => {
    try {
      const name = req.body.name.trim();
      const email = req.body.email.toLowerCase().trim();

      const existingUser = await User.findOne({ email });

      if (existingUser) {
        return res.status(409).json({
          message: "Email is already registered.",
        });
      }

      const password = await bcrypt.hash(req.body.password, 12);

      const manager = await User.create({
        name,
        email,
        password,
        role: "manager",
      });

      res.status(201).json({
        message: "Manager created successfully.",
        user: {
          id: manager._id,
          name: manager.name,
          email: manager.email,
          role: manager.role,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/login",
  [
    body("email").isEmail().withMessage("Enter a valid email."),
    body("password").notEmpty().withMessage("Password is required."),
  ],
  validate,
  async (req, res, next) => {
    try {
      const user = await User.findOne({
        email: req.body.email.toLowerCase().trim(),
      });
      if (!user || !(await bcrypt.compare(req.body.password, user.password))) {
        return res
          .status(401)
          .json({ message: "Incorrect email or password." });
      }

      if (user.isActive === false) {
        return res.status(403).json({
          message:
            "Your account has been deactivated. Please contact the administrator.",
        });
      }

      res.json({
        token: issueToken(user._id),
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

router.get("/me", protect, (req, res) => res.json({ user: req.user }));
export default router;
