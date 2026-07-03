const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const { Pool } = require("pg");
require("dotenv").config();

// நம்ம எழுதின Content Filter Middleware-ஐ இங்க வரவழைக்கிறோம்
const contentFilter = require("./middleware/filter"); 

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

/**
 * 🔒 Content Filtering API Route (Requirement I-1, I-2)
 * ஆண்ட்ராய்டு டேப்லெட்ல இருந்து வெப்சைட் ஓபன் பண்ணும்போது இந்த API-க்கு தான் ரெக்வஸ்ட் வரும்.
 */
app.post("/api/validate-url", contentFilter, (req, res) => {
  // ஒருவேளை Middleware-ஐ தாண்டி இங்க வந்துட்டா, அந்த URL பாதுகாப்பானதுன்னு அர்த்தம்!
  res.json({ status: "ALLOWED", message: "URL is safe to browse." });
});


// 🌐 WebSocket Live Monitoring Hub Connection Gateway
io.on('connection', (socket) => {
    console.log(`Device connected: ${socket.id}`);

    // 1. Device Register Trigger (Android tablets logging via serial number)
    socket.on('register_device', (data) => {
        socket.join("classroom_fleet");
        console.log(`Device ${data.serialNumber} registered to classroom network.`);
    });

    // 2. Teacher Command: Freeze Screen (Requirement T-5, T-7)
    socket.on('teacher_lock_cmd', (data) => {
        // Broadcast lock command directly to all android tablets
        io.to("classroom_fleet").emit('force_lock_screen', { locked: data.isLocked });
        console.log(`Classroom screen freeze state pushed: ${data.isLocked}`);
    });

    // 3. In-App Block Alert Receiver (Requirement T-4)
    socket.on('block_violation_alert', (data) => {
        // Teacher dashboard-க்கு உடனே ரெட் அலர்ட் மெசேஜ் அனுப்புறோம்
        io.emit('teacher_dashboard_warning', {
            studentId: data.studentId,
            attemptedUrl: data.attemptedUrl,
            timestamp: new Date()
        });
    });

    socket.on('disconnect', () => {
        console.log(`Device disconnected: ${socket.id}`);
    });
});

// போர்ட் நம்பர் செட்டப் மற்றும் சர்வர் துவக்கம்
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`Server running smoothly on port ${PORT}`);
});