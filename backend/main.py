import os
import json
from pathlib import Path
from fastapi import FastAPI
from fastapi.responses import HTMLResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from dotenv import load_dotenv

from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"

app = FastAPI()

# Mount static files so we can serve script.js and style.css
app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")

# Global conversation history for simplicity
conversation_history = [
    SystemMessage(content="You are a helpful, concise AI assistant.")
]

# Initialize ChatGroq (it will automatically use the GROQ_API_KEY env var)
# We instantiate it lazily or handle missing key gracefully.
try:
    # groq/compound-mini is a fast and capable model on Groq
    llm = ChatGroq(model="groq/compound-mini", temperature=0.7)
except Exception:
    llm = None

class ChatRequest(BaseModel):
    message: str

@app.get("/")
async def get_index():
    """Serve the main index.html file."""
    index_path = FRONTEND_DIR / "index.html"
    if not index_path.exists():
        return HTMLResponse("index.html not found", status_code=404)
    with open(index_path, "r", encoding="utf-8") as f:
        return HTMLResponse(f.read())

@app.post("/api/clear")
async def clear_chat():
    """Clear the conversation history."""
    global conversation_history
    conversation_history = [
        SystemMessage(content="You are a helpful, concise AI assistant.")
    ]
    return {"status": "success"}

@app.post("/api/chat")
async def chat(request: ChatRequest):
    """Handle chat messages and stream responses using Server-Sent Events (SSE)."""
    global conversation_history
    
    if not os.environ.get("GROQ_API_KEY"):
        async def mock_generate():
            yield f"data: {json.dumps({'error': 'GROQ_API_KEY is not configured in .env'})}\n\n"
            yield "data: [DONE]\n\n"
        return StreamingResponse(mock_generate(), media_type="text/event-stream")

    if llm is None:
         # Try to instantiate again just in case key was set late
         try:
             llm_instance = ChatGroq(model="groq/compound-mini", temperature=0.7)
         except Exception as e:
             async def mock_generate_err():
                yield f"data: {json.dumps({'error': f'Failed to initialize Groq client: {str(e)}'})}\n\n"
                yield "data: [DONE]\n\n"
             return StreamingResponse(mock_generate_err(), media_type="text/event-stream")
    else:
         llm_instance = llm

    # Append user's message to history
    user_message = HumanMessage(content=request.message)
    conversation_history.append(user_message)
    
    async def generate():
        response_content = ""
        try:
            # Stream the response from Groq
            async for chunk in llm_instance.astream(conversation_history):
                if chunk.content:
                    response_content += chunk.content
                    # Send chunk in SSE format
                    yield f"data: {json.dumps({'content': chunk.content})}\n\n"
            
            # Save the full AI response to history once finished
            conversation_history.append(AIMessage(content=response_content))
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"
        
        # Signal the end of the stream
        yield "data: [DONE]\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")
