import Task from "../models/Task.js";
import Notification from "../models/Notification.js";

export async function checkDeadlineReminders() {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const endOfTomorrow = new Date(tomorrow);
    endOfTomorrow.setHours(23, 59, 59, 999);

    const tasks = await Task.find({
      assignee: { $ne: null },
      status: { $ne: "Done" },
      dueDate: { $ne: null, $lte: endOfTomorrow },
    });

    for (const task of tasks) {
      const isOverdue = task.dueDate < today;

      const type = isOverdue ? "Task Overdue" : "Deadline Approaching";

      const title = isOverdue ? "Task Overdue" : "Deadline Approaching";

      const message = isOverdue
        ? `The task "${task.title}" is overdue. Please update its status.`
        : `The task "${task.title}" is due soon. Please complete it on time.`;

      const alreadyExists = await Notification.exists({
        recipient: task.assignee,
        relatedTask: task._id,
        type,
      });

      if (!alreadyExists) {
        await Notification.create({
          recipient: task.assignee,
          title,
          message,
          type,
          relatedTask: task._id,
        });
      }
    }

    console.log("Deadline reminders checked successfully.");
  } catch (error) {
    console.error("Deadline reminder error:", error.message);
  }
}
