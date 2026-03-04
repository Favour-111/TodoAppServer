const express = require("express");
const { v4: uuidv4 } = require("uuid");
const { pool } = require("../db");

const router = express.Router();

const serializeList = (row) => ({
  id: row.id,
  userId: row.user_id,
  name: row.name,
  color: row.color,
  icon: row.icon,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM lists WHERE user_id = $1 ORDER BY created_at ASC",
      [req.user.id],
    );
    return res.json({ lists: result.rows.map(serializeList) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load lists" });
  }
});

router.post("/", async (req, res) => {
  const { name, color, icon } = req.body || {};

  if (!name || !color || !icon) {
    return res.status(400).json({ message: "Missing list fields" });
  }

  try {
    const result = await pool.query(
      `
      INSERT INTO lists (id, user_id, name, color, icon)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *;
      `,
      [uuidv4(), req.user.id, name, color, icon],
    );

    return res.status(201).json({ list: serializeList(result.rows[0]) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to create list" });
  }
});

router.put("/:id", async (req, res) => {
  const { name, color, icon } = req.body || {};

  try {
    const existing = await pool.query(
      "SELECT * FROM lists WHERE id = $1 AND user_id = $2",
      [req.params.id, req.user.id],
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ message: "List not found" });
    }

    const current = existing.rows[0];
    const result = await pool.query(
      `
      UPDATE lists
      SET name = $1,
          color = $2,
          icon = $3,
          updated_at = now()
      WHERE id = $4
      RETURNING *;
      `,
      [
        name ?? current.name,
        color ?? current.color,
        icon ?? current.icon,
        req.params.id,
      ],
    );

    return res.json({ list: serializeList(result.rows[0]) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to update list" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const listResult = await pool.query(
      "SELECT id FROM lists WHERE id = $1 AND user_id = $2",
      [req.params.id, req.user.id],
    );
    if (listResult.rows.length === 0) {
      return res.status(404).json({ message: "List not found" });
    }

    await pool.query("DELETE FROM tasks WHERE list_id = $1 AND user_id = $2", [
      req.params.id,
      req.user.id,
    ]);
    await pool.query("DELETE FROM lists WHERE id = $1 AND user_id = $2", [
      req.params.id,
      req.user.id,
    ]);

    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ message: "Failed to delete list" });
  }
});

module.exports = router;
