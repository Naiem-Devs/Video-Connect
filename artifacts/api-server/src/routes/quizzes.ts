import { Router } from "express";
import { db } from "@workspace/db";
import { quizzesTable, quizAttemptsTable, classMaterialsTable, classesTable, aiConfigsTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";
import fs from "fs";
import path from "path";

const router = Router();

const UPLOAD_DIR = path.join(process.cwd(), "uploads");

interface QuizQuestion {
  id: number;
  text: string;
  options: string[];
  correctOption: number;
  triggerAtSeconds?: number;
}

function quizToResponse(quiz: typeof quizzesTable.$inferSelect) {
  return {
    id: quiz.id,
    classId: quiz.classId,
    title: quiz.title,
    type: quiz.type,
    questions: (quiz.questions as QuizQuestion[]) || [],
    triggerAtSeconds: quiz.triggerAtSeconds,
    createdAt: quiz.createdAt,
  };
}

async function callAI(prompt: string): Promise<string> {
  const [config] = await db.select().from(aiConfigsTable).where(eq(aiConfigsTable.isActive, true)).limit(1);
  if (!config || !config.apiKey) {
    throw new Error("No active AI configuration found");
  }
  const isGroq = config.provider === "groq";
  const apiUrl = isGroq
    ? "https://api.groq.com/openai/v1/chat/completions"
    : "https://openrouter.ai/api/v1/chat/completions";

  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${config.apiKey}`,
      ...(isGroq ? {} : { "HTTP-Referer": "https://classcall.app", "X-Title": "ClassCall" }),
    },
    body: JSON.stringify({
      model: config.model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`AI API error: ${err}`);
  }
  const data = await response.json() as any;
  return data.choices[0]?.message?.content ?? "";
}

async function generateQuestionsFromText(text: string, count: number, classId: number): Promise<QuizQuestion[]> {
  const prompt = `Generate ${count} multiple-choice quiz questions from the following educational content. 
Return ONLY a JSON array with no markdown, no explanation. Each question must have: id (number), text (string), options (array of 4 strings), correctOption (0-based index of correct answer).

Content:
${text.substring(0, 3000)}

Return format: [{"id":1,"text":"...","options":["a","b","c","d"],"correctOption":0},...]`;

  const response = await callAI(prompt);
  // Extract JSON from response
  const jsonMatch = response.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error("Could not parse AI response");
  const questions: QuizQuestion[] = JSON.parse(jsonMatch[0]);
  return questions.slice(0, count).map((q, i) => ({ ...q, id: i + 1 }));
}

// GET /api/classes/:classId/quizzes
router.get("/classes/:classId/quizzes", requireAuth, async (req, res) => {
  try {
    const quizzes = await db.select().from(quizzesTable).where(eq(quizzesTable.classId, Number(req.params.classId)));
    res.json(quizzes.map(quizToResponse));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/classes/:classId/quizzes
router.post("/classes/:classId/quizzes", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const { title, type = "premade", questions = [], triggerAtSeconds } = req.body;
    if (!title) {
      res.status(400).json({ error: "Title is required" });
      return;
    }
    const [quiz] = await db.insert(quizzesTable).values({
      classId,
      title,
      type,
      questions: questions as any,
      triggerAtSeconds,
    }).returning();
    res.status(201).json(quizToResponse(quiz));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/quizzes/:quizId
router.get("/quizzes/:quizId", requireAuth, async (req, res) => {
  try {
    const [quiz] = await db.select().from(quizzesTable).where(eq(quizzesTable.id, Number(req.params.quizId))).limit(1);
    if (!quiz) {
      res.status(404).json({ error: "Quiz not found" });
      return;
    }
    res.json(quizToResponse(quiz));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /api/quizzes/:quizId
router.patch("/quizzes/:quizId", requireAuth, async (req, res) => {
  try {
    const quizId = Number(req.params.quizId);
    const { title, questions, triggerAtSeconds } = req.body;
    const updates: Partial<typeof quizzesTable.$inferInsert> = {};
    if (title !== undefined) updates.title = title;
    if (questions !== undefined) updates.questions = questions;
    if (triggerAtSeconds !== undefined) updates.triggerAtSeconds = triggerAtSeconds;
    const [updated] = await db.update(quizzesTable).set(updates).where(eq(quizzesTable.id, quizId)).returning();
    res.json(quizToResponse(updated));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /api/quizzes/:quizId
router.delete("/quizzes/:quizId", requireAuth, async (req, res) => {
  try {
    await db.delete(quizzesTable).where(eq(quizzesTable.id, Number(req.params.quizId)));
    res.json({ success: true, message: "Quiz deleted" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/quizzes/:quizId/generate
router.post("/quizzes/:quizId/generate", requireAuth, async (req, res) => {
  try {
    const quizId = Number(req.params.quizId);
    const { materialId, questionCount = 5 } = req.body;
    const [material] = await db.select().from(classMaterialsTable).where(eq(classMaterialsTable.id, materialId)).limit(1);
    if (!material) {
      res.status(404).json({ error: "Material not found" });
      return;
    }
    const filename = material.fileUrl.replace("/api/uploads/", "");
    const filePath = path.join(UPLOAD_DIR, filename);
    let text = "";
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath);
      text = content.toString("utf-8", 0, Math.min(content.length, 10000));
    } else {
      text = `Material: ${material.filename}`;
    }
    const questions = await generateQuestionsFromText(text, questionCount, 0);
    const [updated] = await db.update(quizzesTable).set({ questions: questions as any }).where(eq(quizzesTable.id, quizId)).returning();
    res.json(quizToResponse(updated));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: String(err) });
  }
});

// POST /api/classes/:classId/quizzes/generate-live
router.post("/classes/:classId/quizzes/generate-live", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const { transcript, questionCount = 3 } = req.body;
    const questions = await generateQuestionsFromText(transcript, questionCount, classId);
    const [quiz] = await db.insert(quizzesTable).values({
      classId,
      title: `Live Quiz - ${new Date().toLocaleTimeString()}`,
      type: "live",
      questions: questions as any,
    }).returning();
    res.json(quizToResponse(quiz));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: String(err) });
  }
});

// POST /api/quizzes/:quizId/attempts
router.post("/quizzes/:quizId/attempts", requireAuth, async (req, res) => {
  try {
    const quizId = Number(req.params.quizId);
    const { answers } = req.body;
    const [quiz] = await db.select().from(quizzesTable).where(eq(quizzesTable.id, quizId)).limit(1);
    if (!quiz) {
      res.status(404).json({ error: "Quiz not found" });
      return;
    }
    const questions = (quiz.questions as QuizQuestion[]) || [];
    let score = 0;
    const scoredAnswers = (answers as { questionId: number; selectedOption: number }[]).map(a => {
      const q = questions.find(q => q.id === a.questionId);
      const correct = q ? q.correctOption === a.selectedOption : false;
      if (correct) score++;
      return { ...a, correct };
    });
    const totalQuestions = questions.length;
    const [attempt] = await db.insert(quizAttemptsTable).values({
      quizId,
      userId: req.user!.userId,
      answers: scoredAnswers as any,
      score,
      totalQuestions,
    }).returning();
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.userId)).limit(1);
    res.status(201).json({
      id: attempt.id,
      quizId: attempt.quizId,
      userId: attempt.userId,
      userName: user?.name ?? "",
      answers: scoredAnswers,
      score,
      totalQuestions,
      percentage: totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0,
      submittedAt: attempt.submittedAt,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/classes/:classId/quiz-attempts
router.get("/classes/:classId/quiz-attempts", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const quizzes = await db.select().from(quizzesTable).where(eq(quizzesTable.classId, classId));
    const quizIds = quizzes.map(q => q.id);
    if (quizIds.length === 0) {
      res.json([]);
      return;
    }
    const attempts = await db
      .select({
        id: quizAttemptsTable.id,
        quizId: quizAttemptsTable.quizId,
        userId: quizAttemptsTable.userId,
        userName: usersTable.name,
        answers: quizAttemptsTable.answers,
        score: quizAttemptsTable.score,
        totalQuestions: quizAttemptsTable.totalQuestions,
        submittedAt: quizAttemptsTable.submittedAt,
      })
      .from(quizAttemptsTable)
      .innerJoin(usersTable, eq(quizAttemptsTable.userId, usersTable.id))
      .where(eq(quizAttemptsTable.quizId, quizIds[0]));
    
    res.json(attempts.map(a => ({
      ...a,
      percentage: a.totalQuestions > 0 ? Math.round((a.score / a.totalQuestions) * 100) : 0,
    })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
