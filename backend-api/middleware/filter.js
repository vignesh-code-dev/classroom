const { Pool } = require("pg");
require("dotenv").config();

// PostgreSQL DB கனெக்ஷன் பூல் செட்டப்
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_DATABASE,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

// பிளாக் பண்ண வேண்டிய வெப்சைட் கீவேர்டுகள் (Requirement I-1)
const blockedKeywords = [
  "adult",
  "gambling",
  "facebook",
  "instagram",
  "tiktok",
  "bet",
  "casino",
  "violence",
];

const contentFilter = async (req, res, next) => {
  const { url_requested, student_id, device_serial } = req.body;

  if (!url_requested) {
    return res.status(400).json({ error: "No URL provided" });
  }

  const checkUrl = url_requested.toLowerCase();
  const isBlocked = blockedKeywords.some((keyword) =>
    checkUrl.includes(keyword),
  );

  if (isBlocked) {
    console.log(
      `⚠️ VIOLATION DETECTED: Student ${student_id} tried to open ${url_requested}`,
    );

    try {
      // 📝 செக்யூரிட்டி வைலேஷனை டேட்டாபேஸ்ல சேமிக்கிறோம் (Requirement I-7)
      const insertQuery = `
                INSERT INTO security_violations (student_id, device_serial, attempted_url)
                VALUES ($1, $2, $3)
            `;
      await pool.query(insertQuery, [student_id, device_serial, url_requested]);
      console.log(`💾 Successfully logged violation in PostgreSQL!`);

      // 🌐 டீச்சர் டேஷ்போர்டுக்கு உடனே வெப்சாக்கெட் வழியா அலர்ட் அனுப்புறோம் (Requirement T-4)
      if (req.app.get("socketio")) {
        req.app.get("socketio").emit("teacher_dashboard_warning", {
          studentId: student_id,
          deviceSerial: device_serial,
          attemptedUrl: url_requested,
          timestamp: new Date(),
        });
      }
    } catch (dbErr) {
      console.error("Failed to write audit log to DB:", dbErr.message);
    }

    // மாணவருக்கு 'Access Denied' மெசேஜ் அனுப்புறோம் (Requirement I-2)
    return res.status(403).json({
      status: "BLOCKED",
      message:
        "Access Denied. This security incident has been logged for teacher review.",
    });
  }

  next();
};

module.exports = contentFilter;
