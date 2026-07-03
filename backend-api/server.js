const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const { Pool } = require("pg");
require("dotenv").config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }, // Real-time client alerts flexibility (Requirement T-4)
});

app.use(cors());
app.use(express.json());

// PostgreSQL DB connection pooling configuration
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_DATABASE,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

// Test API baseline route
app.get("/api/health", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");
    res.json({ status: "Online", db_time: result.rows[0].now });
  } catch (err) {
    res.status(500).json({ error: "DB Connection Error: " + err.message });
  }
});

// WebSocket Live Monitoring Hub Connection Gateway
io.on("connection", (socket) => {
  console.log(`Device connected: ${socket.id}`);

  socket.on("disconnect", () => {
    console.log(`Device disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running smoothly on port ${PORT}`);
});
