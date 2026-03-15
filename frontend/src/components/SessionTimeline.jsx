import { useState, useEffect, useRef } from 'react'
import './SessionTimeline.css'

function SessionTimeline({ isOpen, onToggle, events }) {
    const scrollRef = useRef(null)

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight
        }
    }, [events])

    return (
        <>
            <button 
                className={`timeline-toggle-btn ${isOpen ? 'active' : ''}`}
                onClick={onToggle}
                title="Session Activity"
            >
                ⏱️ <span className="timeline-btn-label">Replay</span>
            </button>

            <div className={`timeline-panel ${isOpen ? 'open' : ''}`}>
                <div className="timeline-header">
                    <h3>🕒 Session Replay</h3>
                    <button className="timeline-close-btn" onClick={onToggle}>&times;</button>
                </div>

                <div className="timeline-content" ref={scrollRef}>
                    <div className="timeline-track"></div>
                    {events.length === 0 ? (
                        <div className="timeline-empty">
                            <p>No activity recorded yet.</p>
                        </div>
                    ) : (
                        events.map((event, i) => (
                            <div key={i} className="timeline-item">
                                <div className="timeline-dot" style={{ backgroundColor: event.color }}></div>
                                <div className="timeline-time">{event.time}</div>
                                <div className="timeline-body">
                                    <span className="timeline-user" style={{ color: event.color }}>
                                        {event.user}
                                    </span>
                                    <span className="timeline-action">
                                        {event.type === 'join' && 'joined the room'}
                                        {event.type === 'file' && `switched to ${event.file}`}
                                        {event.type === 'run' && `executed ${event.lang} code`}
                                        {event.type === 'ai' && 'asked AI for help'}
                                        {event.type === 'edit' && 'made edits to the code'}
                                    </span>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                <div className="timeline-footer">
                    <p>Recording live collaborative session...</p>
                </div>
            </div>
        </>
    )
}

export default SessionTimeline
