import { useState, useRef, useEffect, useCallback } from 'react'
import './AIPanel.css'

const QUICK_ACTIONS = [
    { icon: '💡', label: 'Explain Code', prompt: 'Explain this code in detail, line by line:' },
    { icon: '🐛', label: 'Fix Bugs', prompt: 'Find and fix any bugs in this code. Show the corrected version:' },
    { icon: '⚡', label: 'Optimize', prompt: 'Optimize this code for better performance and readability:' },
    { icon: '🧪', label: 'Unit Tests', prompt: 'Write comprehensive unit tests for this code:' },
    { icon: '📝', label: 'Add Comments', prompt: 'Add clear, helpful comments to this code:' },
    { icon: '♻️', label: 'Refactor', prompt: 'Refactor this code to follow best practices and clean code principles:' },
]

function AIPanel({ isOpen, onToggle, getCode, getSelection, language, activeFile }) {
    const [messages, setMessages] = useState([
        {
            role: 'assistant',
            content: '👋 Hi Aruna, Nagesh, and Mithuna! I\'m your AI coding assistant. I can help you:\n\n• **Explain** code logic\n• **Fix** bugs and errors\n• **Optimize** performance\n• **Generate** unit tests\n• **Refactor** code structure\n\nPaste code or use a quick action to get started!',
        },
    ])
    const [input, setInput] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const [apiKey, setApiKey] = useState(() => localStorage.getItem('groq_api_key') || import.meta.env.VITE_GROQ_API_KEY || '')
    const [showSettings, setShowSettings] = useState(false)
    const messagesEndRef = useRef(null)
    const inputRef = useRef(null)

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages])

    useEffect(() => {
        if (isOpen && inputRef.current) {
            inputRef.current.focus()
        }
    }, [isOpen])

    const saveApiKey = useCallback((key) => {
        setApiKey(key)
        localStorage.setItem('groq_api_key', key)
        setShowSettings(false)
    }, [])

    const sendToAI = useCallback(async (userMessage) => {
        if (!apiKey) {
            setShowSettings(true)
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: '⚠️ Please set your **Groq API key** first. You can get one for free at [console.groq.com](https://console.groq.com).\n\nClick the ⚙️ icon to add your key.',
            }])
            return
        }

        const newMessages = [...messages, { role: 'user', content: userMessage }]
        setMessages(newMessages)
        setIsLoading(true)

        try {
            const apiMessages = newMessages
                .filter(m => m.role !== 'system' || m.content)
                .slice(-10)
                .map(m => ({ role: m.role, content: m.content }))

            // Add system context
            apiMessages.unshift({
                role: 'system',
                content: `You are an expert coding assistant integrated into a collaborative code editor called CodeSync. The user is currently working in ${language}. Be concise, helpful, and always provide code examples when relevant. Format responses with markdown. When showing code, use fenced code blocks with the language.`,
            })

            const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`,
                },
                body: JSON.stringify({
                    model: 'llama-3.3-70b-versatile',
                    messages: apiMessages,
                    temperature: 0.4,
                    max_tokens: 2048,
                    stream: false,
                }),
            })

            if (!response.ok) {
                const err = await response.json().catch(() => ({}))
                throw new Error(err.error?.message || `API error: ${response.status}`)
            }

            const data = await response.json()
            const aiReply = data.choices?.[0]?.message?.content || 'No response received.'

            setMessages(prev => [...prev, { role: 'assistant', content: aiReply }])
        } catch (err) {
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: `❌ Error: ${err.message}\n\nMake sure your API key is valid.`,
            }])
        } finally {
            setIsLoading(false)
        }
    }, [apiKey, messages, language])

    const handleSend = useCallback((e) => {
        e.preventDefault()
        const text = input.trim()
        if (!text || isLoading) return
        setInput('')
        sendToAI(text)
    }, [input, isLoading, sendToAI])

    const handleQuickAction = useCallback((action) => {
        const selection = getSelection?.() || ''
        const fullCode = getCode?.() || ''
        const codeToProcess = selection || fullCode
        
        if (!codeToProcess.trim()) {
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: '⚠️ No code found or selected. Write some code first, then try again!',
            }])
            return
        }

        const contextInfo = selection ? 'selected code' : 'entire file'
        const prompt = `${action.prompt}\n\nFile: \`${activeFile}\` (${contextInfo})\n\n\`\`\`${language}\n${codeToProcess}\n\`\`\``
        sendToAI(prompt)
    }, [getCode, getSelection, language, activeFile, sendToAI])

    const clearChat = useCallback(() => {
        setMessages([{
            role: 'assistant',
            content: '🧹 Chat cleared! How can I help you?',
        }])
    }, [])

    // Simple markdown renderer
    const renderContent = (content) => {
        // Split by code blocks
        const parts = content.split(/(```[\s\S]*?```)/g)
        return parts.map((part, i) => {
            if (part.startsWith('```')) {
                const match = part.match(/```(\w*)\n?([\s\S]*?)```/)
                if (match) {
                    const lang = match[1] || 'text'
                    const code = match[2].trim()
                    return (
                        <div key={i} className="ai-code-block">
                            <div className="ai-code-header">
                                <span className="ai-code-lang">{lang}</span>
                                <button
                                    className="ai-copy-btn"
                                    onClick={() => navigator.clipboard.writeText(code)}
                                    title="Copy code"
                                >
                                    📋 Copy
                                </button>
                            </div>
                            <pre className="ai-code-content"><code>{code}</code></pre>
                        </div>
                    )
                }
            }
            // Handle inline markdown formatting
            const html = part
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/\*(.*?)\*/g, '<em>$1</em>')
                .replace(/`(.*?)`/g, '<code class="ai-inline-code">$1</code>')
                .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
                .replace(/\n/g, '<br/>')
            return <span key={i} dangerouslySetInnerHTML={{ __html: html }} />
        })
    }

    return (
        <>
            {/* Toggle Button */}
            <button
                className={`ai-toggle-btn ${isOpen ? 'active' : ''}`}
                onClick={onToggle}
                title="AI Assistant"
                id="ai-toggle"
            >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2a4 4 0 0 1 4 4v1a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-1l-2 5H11l-2-5H8a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2V6a4 4 0 0 1 4-4z" />
                    <circle cx="10" cy="9" r="1" fill="currentColor" />
                    <circle cx="14" cy="9" r="1" fill="currentColor" />
                </svg>
                <span className="ai-btn-label">AI</span>
            </button>

            {/* AI Panel */}
            <div className={`ai-panel ${isOpen ? 'open' : ''}`}>
                <div className="ai-panel-header">
                    <div className="ai-header-left">
                        <span className="ai-header-icon">🤖</span>
                        <h3>AI Assistant</h3>
                        <span className="ai-model-badge">Llama 3.3</span>
                    </div>
                    <div className="ai-header-right">
                        <button
                            className="ai-header-btn"
                            onClick={clearChat}
                            title="Clear chat"
                        >
                            🗑️
                        </button>
                        <button
                            className="ai-header-btn"
                            onClick={() => setShowSettings(!showSettings)}
                            title="Settings"
                        >
                            ⚙️
                        </button>
                        <button className="ai-header-btn" onClick={onToggle}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Settings Panel */}
                {showSettings && (
                    <div className="ai-settings">
                        <div className="ai-settings-inner">
                            <label>Groq API Key</label>
                            <p className="ai-settings-hint">
                                Get a free key at <a href="https://console.groq.com" target="_blank" rel="noopener noreferrer">console.groq.com</a>
                            </p>
                            <div className="ai-key-input-row">
                                <input
                                    type="password"
                                    className="ai-key-input"
                                    placeholder="gsk_..."
                                    defaultValue={apiKey}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') saveApiKey(e.target.value)
                                    }}
                                    id="ai-api-key-input"
                                />
                                <button
                                    className="ai-save-key-btn"
                                    onClick={(e) => {
                                        const input = e.target.closest('.ai-key-input-row').querySelector('input')
                                        saveApiKey(input.value)
                                    }}
                                >
                                    Save
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Quick Actions */}
                <div className="ai-quick-actions">
                    {QUICK_ACTIONS.map((action, i) => (
                        <button
                            key={i}
                            className="ai-action-btn"
                            onClick={() => handleQuickAction(action)}
                            disabled={isLoading}
                            title={action.label}
                        >
                            <span>{action.icon}</span>
                            <span>{action.label}</span>
                        </button>
                    ))}
                </div>

                {/* Messages */}
                <div className="ai-messages">
                    {messages.map((msg, i) => (
                        <div key={i} className={`ai-message ${msg.role}`}>
                            <div className="ai-message-avatar">
                                {msg.role === 'user' ? '👤' : '🤖'}
                            </div>
                            <div className="ai-message-content">
                                {renderContent(msg.content)}
                            </div>
                        </div>
                    ))}
                    {isLoading && (
                        <div className="ai-message assistant">
                            <div className="ai-message-avatar">🤖</div>
                            <div className="ai-message-content">
                                <div className="ai-typing-indicator">
                                    <span></span><span></span><span></span>
                                </div>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <form className="ai-input-area" onSubmit={handleSend}>
                    <input
                        ref={inputRef}
                        type="text"
                        className="ai-input"
                        placeholder={isLoading ? 'AI is thinking...' : 'Ask AI anything...'}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        disabled={isLoading}
                        id="ai-chat-input"
                    />
                    <button
                        type="submit"
                        className="ai-send-btn"
                        disabled={!input.trim() || isLoading}
                        id="ai-send-btn"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="22" y1="2" x2="11" y2="13" />
                            <polygon points="22 2 15 22 11 13 2 9 22 2" />
                        </svg>
                    </button>
                </form>
            </div>
        </>
    )
}

export default AIPanel
