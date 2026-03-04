const express = require("express");
const { v4: uuidv4 } = require("uuid");
const { pool } = require("../db");

const router = express.Router();

const calculateProgress = (createdAt, dueDate, dueTime, status) => {
  if (status === "done") return 100;

  const now = new Date();
  const created = new Date(createdAt);
  const due = new Date(dueDate);

  // If task has due time, parse it (format: "HH:MM AM/PM")
  if (dueTime) {
    const timeParts = dueTime.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (timeParts) {
      let hours = parseInt(timeParts[1]);
      const minutes = parseInt(timeParts[2]);
      const period = timeParts[3].toUpperCase();

      if (period === "PM" && hours !== 12) hours += 12;
      if (period === "AM" && hours === 12) hours = 0;

      due.setHours(hours, minutes, 0, 0);
    }
  }

  // Calculate progress as percentage of time elapsed
  const totalTime = due.getTime() - created.getTime();
  const elapsedTime = now.getTime() - created.getTime();

  if (totalTime <= 0) return 100; // Due date has passed

  const progress = Math.floor((elapsedTime / totalTime) * 100);
  return Math.min(100, Math.max(0, progress)); // Clamp between 0-100
};

const serializeTask = (row) => ({
  id: row.id,
  userId: row.user_id,
  title: row.title,
  description: row.description || "",
  priority: row.priority,
  status: row.status,
  dueDate: row.due_date,
  dueTime: row.due_time || undefined,
  category: row.category || undefined,
  tags: row.tags || [],
  listId: row.list_id || undefined,
  collaborators: row.collaborators || [],
  attachments: row.attachments || [],
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  completedAt: row.completed_at || undefined,
  progress: calculateProgress(
    row.created_at,
    row.due_date,
    row.due_time,
    row.status,
  ),
});

router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT *
      FROM tasks
      WHERE user_id = $1
         OR (collaborators IS NOT NULL AND collaborators @> $2::jsonb)
      ORDER BY created_at DESC;
      `,
      [req.user.id, JSON.stringify([req.user.id])],
    );

    return res.json({ tasks: result.rows.map(serializeTask) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load tasks" });
  }
});

router.post("/", async (req, res) => {
  const {
    title,
    description,
    priority,
    status,
    dueDate,
    dueTime,
    category,
    tags,
    listId,
    collaborators,
    attachments,
  } = req.body || {};

  if (!title || !priority || !status || !dueDate) {
    return res.status(400).json({ message: "Missing required task fields" });
  }

  try {
    const result = await pool.query(
      `
      INSERT INTO tasks (
        id,
        user_id,
        title,
        description,
        priority,
        status,
        due_date,
        due_time,
        category,
        tags,
        list_id,
        collaborators,
        attachments
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
      RETURNING *;
      `,
      [
        uuidv4(),
        req.user.id,
        title,
        description || "",
        priority,
        status,
        new Date(dueDate),
        dueTime || null,
        category || null,
        tags || null,
        listId || null,
        collaborators ? JSON.stringify(collaborators) : JSON.stringify([]),
        attachments ? JSON.stringify(attachments) : JSON.stringify([]),
      ],
    );

    return res.status(201).json({ task: serializeTask(result.rows[0]) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to create task" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const existingResult = await pool.query(
      "SELECT * FROM tasks WHERE id = $1",
      [req.params.id],
    );

    if (existingResult.rows.length === 0) {
      return res.status(404).json({ message: "Task not found" });
    }

    const existing = existingResult.rows[0];
    if (existing.user_id !== req.user.id) {
      return res.status(403).json({ message: "Not allowed" });
    }

    const updates = req.body || {};

    const result = await pool.query(
      `
      UPDATE tasks
      SET title = $1,
          description = $2,
          priority = $3,
          status = $4,
          due_date = $5,
          due_time = $6,
          category = $7,
          tags = $8,
          list_id = $9,
          collaborators = $10,
          attachments = $11,
          completed_at = $12,
          updated_at = now()
      WHERE id = $13
      RETURNING *;
      `,
      [
        updates.title ?? existing.title,
        updates.description ?? existing.description,
        updates.priority ?? existing.priority,
        updates.status ?? existing.status,
        updates.dueDate ? new Date(updates.dueDate) : existing.due_date,
        updates.dueTime ?? existing.due_time,
        updates.category ?? existing.category,
        updates.tags ?? existing.tags,
        updates.listId ?? existing.list_id,
        updates.collaborators
          ? JSON.stringify(updates.collaborators)
          : existing.collaborators,
        updates.attachments
          ? JSON.stringify(updates.attachments)
          : existing.attachments,
        updates.completedAt
          ? new Date(updates.completedAt)
          : existing.completed_at,
        req.params.id,
      ],
    );

    return res.json({ task: serializeTask(result.rows[0]) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to update task" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const existingResult = await pool.query(
      "SELECT user_id FROM tasks WHERE id = $1",
      [req.params.id],
    );

    if (existingResult.rows.length === 0) {
      return res.status(404).json({ message: "Task not found" });
    }

    const existing = existingResult.rows[0];
    if (existing.user_id !== req.user.id) {
      return res.status(403).json({ message: "Not allowed" });
    }

    await pool.query("DELETE FROM tasks WHERE id = $1", [req.params.id]);
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ message: "Failed to delete task" });
  }
});

module.exports = router;
