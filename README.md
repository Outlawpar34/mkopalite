# MkopaLite: AI Financial Assistant

Hackathon prototype for the informal economy in Kenya.

## Features
- **SMS to Transaction**: Extract structured data (amount, type, category) from unstructured messages.
- **AI Analytics**: Automatically compute cashflow and credit scores.
- **Low-Trust Credit Scoring**: Built-in logic to evaluate consistency and frequency of informal trade.

## Tech Stack
- **Frontend**: React + Tailwind + Motion
- **Backend**: Node.js + Express (Replaced FastAPI for AI Studio compatibility)
- **AI**: Google Gemini 3 Flash
- **Database**: Firebase Firestore

## Run Instructions (Local)

### Prerequisites
- Node.js (v18+)
- Firebase Project
- Google Gemini API Key

### Backend Setup
1. `npm install`
2. Create `.env` and add:
   ```
   GEMINI_API_KEY=your_key_here
   ```
3. Initialize Firebase Admin SDK with valid credentials.
4. Run: `npm run dev`

### Frontend Setup
1. The frontend is served by the backend in this unified build.
2. Visit `http://localhost:3000`

## AI Prompting Logic

### 1. Extraction Prompt
- **System**: "You are a financial assistant extracting transaction data... Return strict JSON only."
- **Input**: Message (e.g., "Sold shoes 3500")
- **Schema**: `{ amount, type, category, summary }`

### 2. Analytics Prompt
- **System**: "Analyze the transactions and provide total_income, total_expense, profit, credit_score, and insights."
- **Input**: JSON list of transactions.
- **Logic**: Evaluates frequency and control to generate a 0-100 score.
