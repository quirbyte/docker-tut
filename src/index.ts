import express, { Request, Response } from "express";
import pg from "pg";
import os from "os";

const { Pool } = pg;
const app = express();
app.use(express.json());

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://postgres:postgres@localhost:5432/postgres",
});

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err);
});

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
}

app.get("/", (req: Request, res: Response) => {
  res.send("Hello from Soumyadip running on OS:" + os.hostname());
});

app.get("/hi",(req:Request,res:Response)=>{
  res.send("Hi from Soumyadip testing Azure Container registry through CI/CD")
})

app.get("/health", async (req: Request, res: Response) => {
  try {
    await pool.query("SELECT 1");
    res.status(200).json({ status: "ok", db: "connected" });
  } catch (err) {
    console.error("Health check DB error:", err);
    res.status(500).json({ status: "error", db: "disconnected" });
  }
});

app.post("/notes", async (req: Request, res: Response) => {
  const { title } = req.body as { title?: string };
  if (!title || !title.trim()) {
    return res.status(400).json({ error: "title is required" });
  }

  try {
    const result = await pool.query(
      "INSERT INTO notes (title) VALUES ($1) RETURNING id, title, created_at",
      [title.trim()]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("INSERT failed:", err);
    res.status(500).json({ error: "Failed to insert note" });
  }
});

app.get("/notes", async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      "SELECT id, title, created_at FROM notes ORDER BY id DESC"
    );
    res.json(result.rows);
  } catch (err) {
    console.error("SELECT failed:", err);
    res.status(500).json({ error: "Failed to fetch notes" });
  }
});

app.patch("/notes/:id", async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { title } = req.body as { title?: string };

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Invalid id" });
  }
  if (!title || !title.trim()) {
    return res.status(400).json({ error: "title is required" });
  }

  try {
    const result = await pool.query(
      "UPDATE notes SET title = $1 WHERE id = $2 RETURNING id, title, created_at",
      [title.trim(), id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Note not found" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error("UPDATE failed:", err);
    res.status(500).json({ error: "Failed to update note" });
  }
});

app.delete("/notes/:id", async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Invalid id" });
  }

  try {
    const result = await pool.query("DELETE FROM notes WHERE id = $1", [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Note not found" });
    }
    res.status(204).send();
  } catch (err) {
    console.error("DELETE failed:", err);
    res.status(500).json({ error: "Failed to delete note" });
  }
});

initDb()
  .then(() => {
    app.listen(3000, () => {
      console.log("App is running on http://localhost:3000");
    });
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });