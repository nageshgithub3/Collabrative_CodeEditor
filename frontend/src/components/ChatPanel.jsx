import { useState, useEffect, useRef, useCallback } from 'react'
import './ChatPanel.css'

const CHAT_WS_URL = (import.meta.env.VITE_WS_URL || 'ws://localhost:1234')

function ChatPanel({ roomId, username, isOpen, onToggle }) {
    const [messages, setMessages] = useState([])
    const [input, setInput] = useState('')
    const [unreadCount, setUnreadCount] = useState(0)
    const [wsConnected, setWsConnected] = useState(false)
    const messagesEndRef = useRef(null)
    const wsRef = useRef(null)
    const reconnectTimerRef = useRef(null)
    const isOpenRef = useRef(isOpen)

    // Keep isOpen ref in sync
    useEffect(() => {
        isOpenRef.current = isOpen
    }, [isOpen])

    // Connect to chat WebSocket
    useEffect(() => {
        if (!roomId || !username) return

        let isMounted = true

        function connectWs() {
            if (!isMounted) return

            const wsUrl = `${CHAT_WS_URL}/chat-${roomId}`

            try {
                const ws = new WebSocket(wsUrl)
                wsRef.current = ws

                ws.onopen = () => {
                    if (!isMounted) { ws.close(); return }
                    setWsConnected(true)
                    // Send join notification
                    ws.send(JSON.stringify({
                        type: 'system',
                        text: `${username} joined the chat`,
                        sender: 'System',
                        timestamp: Date.now(),
                    }))
                }

                ws.onmessage = (event) => {
                    // Only handle text (JSON) messages, ignore binary (Yjs)
                    if (typeof event.data !== 'string') return
                    try {
                        const msg = JSON.parse(event.data)
                        if (msg.type === 'chat' || msg.type === 'system') {
                            setMessages((prev) => [...prev, msg])
                            if (!isOpenRef.current) {
                                setUnreadCount((c) => c + 1)
                            }
                        }
                    } catch {
                        // Ignore non-JSON messages
                    }
                }

                ws.onclose = () => {
                    setWsConnected(false)
                    // Reconnect after 3 seconds
                    if (isMounted) {
                        reconnectTimerRef.current = setTimeout(connectWs, 3000)
                    }
                }

                ws.onerror = () => {
                    // Will trigger onclose
                }
            } catch {
                // Retry after delay
                if (isMounted) {
                    reconnectTimerRef.current = setTimeout(connectWs, 3000)
                }
            }
        }

        // Small delay to let the page stabilize before connecting
        const initTimer = setTimeout(connectWs, 500)

        return () => {
            isMounted = false
            clearTimeout(initTimer)
            if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current)
            if (wsRef.current) {
                try {
                    if (wsRef.current.readyState === WebSocket.OPEN) {
                        wsRef.current.send(JSON.stringify({
                            type: 'system',
                            text: `${username} left the chat`,
                            sender: 'System',
                            timestamp: Date.now(),
                        }))
                    }
                    wsRef.current.close()
                } catch { /* ignore */ }
            }
        }
    }, [roomId, username])

    // Clear unread when opened
    useEffect(() => {
        if (isOpen) setUnreadCount(0)
    }, [isOpen])

    // Scroll to bottom on new messages
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages])

    const sendMessage = useCallback((e) => {
        e.preventDefault()
        if (!input.trim() || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return

        const msg = {
            type: 'chat',
            text: input.trim(),
            sender: username,
            timestamp: Date.now(),
        }
        wsRef.current.send(JSON.stringify(msg))
        setMessages((prev) => [...prev, { ...msg, isOwn: true }])
        setInput('')
    }, [input, username])

    const formatTime = (ts) => {
        const d = new Date(ts)
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }

    return (
        <>
            {/* Toggle Button */}
            <button
                className={`chat-toggle-btn ${isOpen ? 'active' : ''}`}
                onClick={onToggle}
                title="Toggle Chat"
                id="chat-toggle"
            >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                {unreadCount > 0 && (
                    <span className="chat-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
                )}
            </button>

            {/* Chat Panel */}
            <div className={`chat-panel ${isOpen ? 'open' : ''}`}>
                <div className="chat-header">
                    <h3>💬 Team Chat</h3>
                    <div className="chat-header-info">
                        <span className={`chat-status-dot ${wsConnected ? 'online' : ''}`}></span>
                        <span className="chat-room-label">{roomId}</span>
                    </div>
                    <button className="chat-close-btn" onClick={onToggle}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                <div className="chat-messages">
                    {messages.length === 0 && (
                        <div className="chat-empty">
                            <span className="chat-empty-icon">💬</span>
                            <p>No messages yet</p>
                            <p className="chat-empty-hint">Start a conversation with your team!</p>
                        </div>
                    )}
                    {messages.map((msg, i) => (
                        <div
                            key={i}
                            className={`chat-message ${msg.type === 'system' ? 'system' : ''} ${msg.isOwn ? 'own' : ''}`}
                        >
                            {msg.type === 'system' ? (
                                <div className="system-message">
                                    <span>{msg.text}</span>
                                </div>
                            ) : (
                                <>
                                    <div className="message-header">
                                        <span className="message-sender">{msg.isOwn ? 'You' : msg.sender}</span>
                                        <span className="message-time">{formatTime(msg.timestamp)}</span>
                                    </div>
                                    <div className="message-text">{msg.text}</div>
                                </>
                            )}
                        </div>
                    ))}
                    <div ref={messagesEndRef} />
                </div>

                <form className="chat-input-area" onSubmit={sendMessage}>
                    <input
                        type="text"
                        className="chat-input"
                        placeholder={wsConnected ? "Type a message..." : "Connecting..."}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        disabled={!wsConnected}
                        id="chat-input"
                    />
                    <button type="submit" className="chat-send-btn" disabled={!input.trim() || !wsConnected} id="chat-send">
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

export default ChatPanel
