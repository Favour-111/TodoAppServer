const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require("uuid");
const { pool } = require("../db");
const { authMiddleware } = require("../middleware/auth");

const router = express.Router();

const defaultPreferences = {
  theme: "auto",
  language: "en",
  notifications: {
    enabled: true,
    oneDayBefore: true,
    onDueDate: true,
    customTime: null,
  },
};

const serializeUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  avatar: row.avatar || undefined,
  preferences: row.preferences,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const issueToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET || "dev_secret", {
    expiresIn: "360d",
  });

router.post("/signup", async (req, res) => {
  const { name, email, password } = req.body || {};

  if (!name || !email || !password) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  try {
    const existing = await pool.query("SELECT id FROM users WHERE email = $1", [
      email.toLowerCase(),
    ]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ message: "User already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const userId = uuidv4();

    const userResult = await pool.query(
      `
      INSERT INTO users (id, name, email, password_hash, preferences)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *;
      `,
      [userId, name, email.toLowerCase(), passwordHash, defaultPreferences],
    );

    const defaultLists = [
      { name: "Work", color: "#6C63FF", icon: "briefcase-outline" },
      { name: "Personal", color: "#FF6B9D", icon: "person-outline" },
      { name: "Shopping", color: "#FFB800", icon: "cart-outline" },
    ];

    for (const list of defaultLists) {
      await pool.query(
        `
        INSERT INTO lists (id, user_id, name, color, icon)
        VALUES ($1, $2, $3, $4, $5);
        `,
        [uuidv4(), userId, list.name, list.color, list.icon],
      );
    }

    const token = issueToken(userId);
    return res.status(201).json({
      token,
      user: serializeUser(userResult.rows[0]),
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to create user" });
  }
});

router.post("/signin", async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  try {
    const result = await pool.query("SELECT * FROM users WHERE email = $1", [
      email.toLowerCase(),
    ]);
    if (result.rows.length === 0) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const user = result.rows[0];
    const matches = await bcrypt.compare(password, user.password_hash);
    if (!matches) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = issueToken(user.id);
    return res.json({ token, user: serializeUser(user) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to sign in" });
  }
});

router.get("/me", authMiddleware, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM users WHERE id = $1", [
      req.user.id,
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({ user: serializeUser(result.rows[0]) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load user" });
  }
});

router.patch("/me", authMiddleware, async (req, res) => {
  const { name, email, avatar, preferences } = req.body || {};

  try {
    const result = await pool.query("SELECT * FROM users WHERE id = $1", [
      req.user.id,
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const existingUser = result.rows[0];
    const nextEmail = email ? email.toLowerCase() : existingUser.email;

    if (email && email.toLowerCase() !== existingUser.email) {
      const emailCheck = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [email.toLowerCase()],
      );
      if (emailCheck.rows.length > 0) {
        return res.status(409).json({ message: "Email already in use" });
      }
    }

    const updatedPreferences = preferences || existingUser.preferences;

    const updateResult = await pool.query(
      `
      UPDATE users
      SET name = $1,
          email = $2,
          avatar = $3,
          preferences = $4,
          updated_at = now()
      WHERE id = $5
      RETURNING *;
      `,
      [
        name ?? existingUser.name,
        nextEmail,
        avatar ?? existingUser.avatar,
        updatedPreferences,
        req.user.id,
      ],
    );

    return res.json({ user: serializeUser(updateResult.rows[0]) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to update user" });
  }
});

// Search users by name or email
router.get("/search", authMiddleware, async (req, res) => {
  try {
    const { query } = req.query;

    if (!query || query.trim().length < 3) {
      return res.json({ users: [] });
    }

    const searchTerm = `${query.trim().toLowerCase()}%`;

    const result = await pool.query(
      `
      SELECT id, name, email, avatar
      FROM users
      WHERE (LOWER(name) LIKE $1 OR LOWER(email) LIKE $1)
        AND id != $2
      LIMIT 10
      `,
      [searchTerm, req.user.id],
    );

    const users = result.rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      avatar: row.avatar,
    }));

    return res.json({ users });
  } catch (error) {
    return res.status(500).json({ message: "Failed to search users" });
  }
});

module.exports = router;
