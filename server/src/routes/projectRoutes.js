import Task from "../models/Task.js";
import { Router } from "express";
import { body, validationResult } from "express-validator";
import Project from "../models/Project.js";
import Activity from "../models/Activity.js";
import { protect, allowRoles } from "../middleware/auth.js";

const router = Router();
router.use(protect);

router.get("/", async (_req, res, next) => {
  try {
    res.json(
      await Project.find()
        .populate("createdBy", "name email")
        .sort({ createdAt: -1 }),
    );
  } catch (error) {
    next(error);
  }
});

router.post(
  "/",
  allowRoles("admin", "manager"),
  [body("name").trim().notEmpty().withMessage("Project name is required.")],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);

      if (!errors.isEmpty()) {
        return res.status(400).json({
          message: errors.array()[0].msg,
        });
      }

      const projectName = req.body.name.trim();

      // Check whether the project name already exists
      const existingProject = await Project.findOne({
        name: {
          $regex: `^${projectName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          $options: "i",
        },
      });

      if (existingProject) {
        return res.status(409).json({
          message: "A project with this name already exists.",
        });
      }

      const project = await Project.create({
        name: projectName,
        description: req.body.description || "",
        deadline: req.body.deadline || null,
        createdBy: req.user._id,
      });

      await Activity.create({
        user: req.user._id,
        action: "Created a project",
        details: `Created project "${project.name}"`,
        entityType: "Project",
        entityId: project._id,
      });

      res.status(201).json(project);
    } catch (error) {
      next(error);
    }
  },
);

router.patch("/:id", allowRoles("admin", "manager"), async (req, res, next) => {
  try {
    const allowed = {};
    for (const key of ["name", "description", "status", "deadline"])
      if (req.body[key] !== undefined) allowed[key] = req.body[key];
    const project = await Project.findByIdAndUpdate(req.params.id, allowed, {
      new: true,
      runValidators: true,
    });
    if (!project)
      return res.status(404).json({ message: "Project not found." });
    await Activity.create({
      user: req.user._id,
      action: "Updated a project",
      details: `Updated project "${project.name}"`,
      entityType: "Project",
      entityId: project._id,
    });
    res.json(project);
  } catch (error) {
    next(error);
  }
});

router.delete(
  "/:id",
  allowRoles("admin", "manager"),
  async (req, res, next) => {
    try {
      const project = await Project.findById(req.params.id);

      if (!project) {
        return res.status(404).json({
          message: "Project not found.",
        });
      }

      const existingTasks = await Task.exists({
        project: project._id,
      });

      if (existingTasks) {
        return res.status(409).json({
          message: "Cannot delete a project that contains tasks.",
        });
      }

      await Project.findByIdAndDelete(req.params.id);

      await Activity.create({
        user: req.user._id,
        action: "Deleted a project",
        details: `Deleted project "${project.name}"`,
        entityType: "Project",
        entityId: project._id,
      });

      res.json({ message: "Project deleted successfully." });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
