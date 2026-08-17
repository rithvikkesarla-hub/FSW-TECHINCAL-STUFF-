document.addEventListener("DOMContentLoaded", () => {
    const chatForm = document.getElementById("chat-form");
    const messageInput = document.getElementById("message-input");
    const emptyState = document.getElementById("empty-state");
    const messagesContainer = document.getElementById("messages");
    const chatContainer = document.getElementById("chat-container");
    const clearChatBtn = document.getElementById("clear-chat-btn");
    const sendBtn = document.getElementById("send-btn");

    // Auto-resize textarea
    messageInput.addEventListener("input", function() {
        this.style.height = "auto";
        this.style.height = (this.scrollHeight) + "px";
        if(this.scrollHeight > 150) {
            this.style.overflowY = "auto";
        } else {
            this.style.overflowY = "hidden";
        }
    });

    // Handle form submission via Enter key
    messageInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (messageInput.value.trim() !== '') {
                chatForm.dispatchEvent(new Event('submit'));
            }
        }
    });

    chatForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const text = messageInput.value.trim();
        if (!text) return;

        // Hide empty state, show chat
        emptyState.classList.add("hidden");
        messagesContainer.classList.remove("hidden");
        clearChatBtn.classList.remove("hidden");
        clearChatBtn.classList.add("flex");

        // Clear input
        messageInput.value = "";
        messageInput.style.height = "44px";
        
        // Append user message
        appendUserMessage(text);
        
        // Create an empty AI message container for streaming
        const aiMessageContent = appendAILoadingMessage();
        
        // Scroll to bottom
        scrollToBottom();

        // Disable input while processing
        messageInput.disabled = true;
        sendBtn.disabled = true;

        try {
            // Send request to backend
            const response = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: text })
            });

            if (!response.ok) throw new Error("Network response was not ok");

            // Setup SSE reader
            const reader = response.body.getReader();
            const decoder = new TextDecoder("utf-8");
            
            // Remove loading animation since we are receiving data
            aiMessageContent.innerHTML = "";

            let done = false;
            let aiText = "";

            while (!done) {
                const { value, done: readerDone } = await reader.read();
                done = readerDone;
                if (value) {
                    const chunk = decoder.decode(value, { stream: true });
                    const lines = chunk.split('\n');
                    
                    for (const line of lines) {
                        if (line.startsWith('data: ')) {
                            const dataStr = line.substring(6).trim();
                            if (dataStr === '[DONE]') {
                                done = true;
                                break;
                            }
                            try {
                                const data = JSON.parse(dataStr);
                                if (data.error) {
                                    aiText += `<div class="text-error font-semibold">${data.error}</div>`;
                                } else if (data.content) {
                                    // For simplicity, just appending text. 
                                    // A real app would use a Markdown parser (like marked.js) here.
                                    // We replace newlines with <br> for basic formatting.
                                    const formattedContent = data.content.replace(/\n/g, '<br>');
                                    aiText += formattedContent;
                                }
                                aiMessageContent.innerHTML = `<p class="font-body-md text-body-md">${aiText}</p>`;
                                scrollToBottom();
                            } catch (err) {
                                console.error("Error parsing stream chunk", err, dataStr);
                            }
                        }
                    }
                }
            }
        } catch (error) {
            console.error("Error:", error);
            aiMessageContent.innerHTML = `<p class="text-error font-semibold">An error occurred while communicating with the server.</p>`;
        } finally {
            messageInput.disabled = false;
            sendBtn.disabled = false;
            messageInput.focus();
            scrollToBottom();
        }
    });

    clearChatBtn.addEventListener("click", async () => {
        try {
            await fetch("/api/clear", { method: "POST" });
            
            // Reset UI
            messagesContainer.innerHTML = "";
            messagesContainer.classList.add("hidden");
            emptyState.classList.remove("hidden");
            clearChatBtn.classList.add("hidden");
            clearChatBtn.classList.remove("flex");
        } catch (err) {
            console.error("Failed to clear chat", err);
        }
    });

    function appendUserMessage(text) {
        // Escape HTML
        const safeText = text.replace(/</g, "&lt;").replace(/>/g, "&gt;");
        
        const msgDiv = document.createElement("div");
        msgDiv.className = "flex justify-end w-full group";
        msgDiv.innerHTML = `
            <div class="max-w-[85%] md:max-w-[75%] bg-on-surface text-surface-container-lowest rounded-2xl rounded-tr-sm px-4 py-3 shadow-sm relative">
                <p class="whitespace-pre-wrap font-body-md text-body-md">${safeText}</p>
            </div>
        `;
        messagesContainer.appendChild(msgDiv);
    }

    function appendAILoadingMessage() {
        const msgDiv = document.createElement("div");
        msgDiv.className = "flex w-full gap-4 group";
        
        // AI Avatar
        const avatar = document.createElement("div");
        avatar.className = "flex-shrink-0 w-8 h-8 rounded bg-surface-container-high flex items-center justify-center mt-1 border border-outline-variant";
        avatar.innerHTML = `<span class="material-symbols-outlined text-on-surface-variant text-[18px]">smart_toy</span>`;
        
        // Content container
        const contentBox = document.createElement("div");
        contentBox.className = "w-full bg-surface-bright border border-outline-variant rounded-2xl rounded-tl-sm px-4 py-4 shadow-sm min-h-[44px]";
        
        // Loading animation (typing indicator)
        const loadingDiv = document.createElement("div");
        loadingDiv.className = "flex items-center gap-1 h-full";
        loadingDiv.innerHTML = `
            <div class="w-2 h-2 bg-on-surface-variant rounded-full animate-bounce"></div>
            <div class="w-2 h-2 bg-on-surface-variant rounded-full animate-bounce" style="animation-delay: 0.1s"></div>
            <div class="w-2 h-2 bg-on-surface-variant rounded-full animate-bounce" style="animation-delay: 0.2s"></div>
        `;
        
        // Wrap everything
        contentBox.appendChild(loadingDiv);
        msgDiv.appendChild(avatar);
        msgDiv.appendChild(contentBox);
        messagesContainer.appendChild(msgDiv);
        
        // Return the contentBox so we can replace the loading animation with text later
        return contentBox;
    }

    function scrollToBottom() {
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }
});
