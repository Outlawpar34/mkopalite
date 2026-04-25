import express from "express";
import "dotenv/config";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import cors from "cors";
import admin from "firebase-admin";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import firebaseConfig from "./firebase-applet-config.json" assert { type: "json" };

// Initialize Firebase Admin
if (!admin.apps.length) {
  admin.initializeApp({
    projectId: firebaseConfig.projectId
  });
}

const db = admin.firestore(firebaseConfig.firestoreDatabaseId);

import { GoogleGenAI, Type } from "@google/genai";

const geminiApiKey = process.env.GEMINI_API_KEY;
if (!geminiApiKey) {
  console.warn("GEMINI_API_KEY is not defined in backend.");
}
const genAI = new GoogleGenAI(geminiApiKey || "");

async function extractTransaction(message: string) {
  const model = genAI.getGenerativeModel({ 
    model: "gemini-1.5-flash", 
    systemInstruction: "You are a financial assistant extracting transaction data from SMS or chat messages. Return strict JSON only. No markdown. No explanation."
  });

  const response = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: `Extract transaction details from this message: "${message}"` }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          amount: { type: Type.NUMBER, description: "The amount of money" },
          type: { type: Type.STRING, enum: ["income", "expense"], description: "Whether it's income or expense" },
          category: { 
            type: Type.STRING, 
            enum: ["stock", "transport", "rent", "utilities", "personal", "savings", "loan", "other"],
            description: "The budget category"
          },
          summary: { type: Type.STRING, description: "A brief 2-3 word summary of the transaction" }
        },
        required: ["amount", "type", "category"]
      }
    }
  });

  return JSON.parse(response.response.text() || "{}");
}

async function generateAnalytics(transactions: any[]) {
  const model = genAI.getGenerativeModel({ 
    model: "gemini-1.5-flash",
    systemInstruction: `
        Analyze the transactions and provide:
        1. total_income
        2. total_expense
        3. profit
        4. credit_score (0-100 based on consistency, frequency, and control)
        5. insights (1-2 sentences)
        Return strict JSON only.
      `
  });

  const response = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: `Analyze these transactions: ${JSON.stringify(transactions)}` }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          total_income: { type: Type.NUMBER },
          total_expense: { type: Type.NUMBER },
          profit: { type: Type.NUMBER },
          credit_score: { type: Type.NUMBER },
          insights: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["total_income", "total_expense", "profit", "credit_score", "insights"]
      }
    }
  });

  return JSON.parse(response.response.text() || "{}");
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // API Routes
  
  // GET /api/transactions/:userId
  app.get("/api/transactions/:userId", async (req, res) => {
    const { userId } = req.params;
    try {
      const snapshot = await db.collection("users").doc(userId).collection("transactions")
        .orderBy("date", "desc")
        .get();
      
      const transactions = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      res.json(transactions);
    } catch (error) {
      console.error("Error fetching transactions:", error);
      res.status(500).json({ error: "Failed to fetch transactions" });
    }
  });

  // POST /api/transactions
  app.post("/api/transactions", async (req, res) => {
    const { userId, transaction } = req.body;
    if (!userId || !transaction) {
      return res.status(400).json({ error: "Missing userId or transaction data" });
    }

    try {
      const docRef = await db.collection("users").doc(userId).collection("transactions").add({
        ...transaction,
        date: new Date().toISOString()
      });
      
      res.json({ id: docRef.id, message: "Transaction added successfully" });
    } catch (error) {
      console.error("Error adding transaction:", error);
      res.status(500).json({ error: "Failed to add transaction" });
    }
  });

  // POST /api/ingest
  app.post("/api/ingest", async (req, res) => {
    const { userId, message } = req.body;
    if (!userId || !message) {
      return res.status(400).json({ error: "Missing userId or message" });
    }

    try {
      const extracted = await extractTransaction(message);
      const docRef = await db.collection("users").doc(userId).collection("transactions").add({
        ...extracted,
        message,
        date: new Date().toISOString()
      });
      res.json({ id: docRef.id, transaction: extracted });
    } catch (error) {
      console.error("Error in /api/ingest:", error);
      res.status(500).json({ error: "Failed to ingest transaction" });
    }
  });

  // GET /api/analytics/:userId
  app.get("/api/analytics/:userId", async (req, res) => {
    const { userId } = req.params;
    try {
      const snapshot = await db.collection("users").doc(userId).collection("transactions").get();
      const transactions = snapshot.docs.map(doc => doc.data());
      
      if (transactions.length === 0) {
        return res.json({ total_income: 0, total_expense: 0, profit: 0, credit_score: 0, insights: ["No transactions yet."] });
      }

      const analytics = await generateAnalytics(transactions);
      res.json(analytics);
    } catch (error) {
      console.error("Error fetching analytics:", error);
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });

  // Vite integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
