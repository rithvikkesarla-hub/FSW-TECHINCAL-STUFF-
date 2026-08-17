# Minimal AI Chatbot

A minimal AI chatbot built with **FastAPI**, **LangChain**, and the **Groq API**, featuring a vanilla HTML/CSS/JavaScript frontend. Developed as part of a technical recruitment assignment.

## Features
- **Accept & display messages**: Clean chat interface for sending and receiving messages.
- **Groq & LangChain Integration**: Uses the `groq/compound-mini` model via the Groq API, abstracted through LangChain.
- **Streaming Responses** ⭐: Real-time typing effect using Server-Sent Events (SSE).
- **Conversation Memory** ⭐: Maintains full conversation context for the duration of the active session.
- **Clear Chat** ⭐: Reset the conversation at any time with a single click.
- **Custom System Prompt** ⭐: The assistant is initialized with a configurable system prompt.

## Tech Stack
- **Backend**: Python, FastAPI, LangChain, LangChain-Groq
- **Frontend**: HTML, CSS, JavaScript (vanilla)
- **LLM Provider**: Groq API
- **Streaming**: Server-Sent Events (SSE) via `sse-starlette`

## Prerequisites
- Python 3.12+
- A [Groq API Key](https://console.groq.com/)

## Setup

1. **Create a virtual environment** (recommended):
   ```bash
   python -m venv venv
   venv\Scripts\activate  # On Windows
   ```

2. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

3. **Configure Environment Variables**:
   Create a `.env` file in the project root:
   ```bash
   cp .env.example .env
   ```
   Open `.env` and add your Groq API key:
   ```
   GROQ_API_KEY=your_groq_api_key_here
   ```

## Running the Application

1. Start the FastAPI server:
   ```bash
   py -3.12 -m uvicorn backend.main:app --reload
   ```

2. Open your browser and navigate to:
   ```
   http://localhost:8000
   ```

## Project Structure
```
.
├── backend/
│   └── main.py        # FastAPI server — endpoints, LangChain & Groq logic, SSE streaming
├── frontend/
│   ├── index.html     # Chat UI
│   └── script.js      # Client-side logic — input handling, DOM updates, SSE streaming
├── .env               # Environment variables (not committed)
├── .env.example       # Example env file
├── requirements.txt   # Python dependencies
└── README.md
```

## Architecture Overview

- The frontend sends a `POST /api/chat` request with the user's message.
- The FastAPI backend appends the message to the `conversation_history` list (as a LangChain `HumanMessage`).
- LangChain's `ChatGroq` sends the full history to the Groq API and streams back the response.
- The response is streamed to the browser token-by-token via SSE and rendered in real time.
- Once complete, the AI response is saved to `conversation_history` as an `AIMessage`, maintaining context for future turns.
