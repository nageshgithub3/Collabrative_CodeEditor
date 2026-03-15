import { useState, useCallback, useEffect, useRef } from 'react'
import { History, Plus } from 'lucide-react'
import './VersionHistory.css'

function VersionHistory({ isOpen, onToggle, versions, onRestore, onSnapshot }) {
    const [selectedVersion, setSelectedVersion] = useState(null)
    const [commitMessage, setCommitMessage] = useState('')
    const listRef = useRef(null)

    const handleCommit = () => {
        if (!commitMessage.trim()) return
        onSnapshot(commitMessage)
        setCommitMessage('')
    }

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') handleCommit()
    }

    const handleVersionClick = useCallback((version) => {
        setSelectedVersion(version.id)
    }, [])

    const handleRestore = useCallback(() => {
        if (selectedVersion) {
            const version = versions.find(v => v.id === selectedVersion)
            if (version) {
                onRestore(version)
                setSelectedVersion(null)
            }
        }
    }, [selectedVersion, versions, onRestore])

    return (
        <div className={`history-panel ${isOpen ? 'open' : ''}`}>
                <div className="history-header">
                    <div className="history-header-left">
                        <History size={18} />
                        <h3>Source Control</h3>
                    </div>
                    <button className="history-action-btn" onClick={onToggle}>
                        <Plus size={18} style={{ transform: 'rotate(45deg)' }} />
                    </button>
                </div>

                <div className="commit-form">
                    <input 
                        type="text" 
                        placeholder="Commit message (Ctrl + Enter)" 
                        value={commitMessage}
                        onChange={(e) => setCommitMessage(e.target.value)}
                        onKeyDown={handleKeyDown}
                        className="commit-input"
                    />
                    <button className="commit-btn" onClick={handleCommit} disabled={!commitMessage.trim()}>
                        Commit to History
                    </button>
                </div>

                <div className="history-list" ref={listRef}>
                    <div className="history-section-title">RECENT COMMITS</div>
                    {(!versions || versions.length === 0) ? (
                        <div className="history-empty">
                            <p>No commits yet</p>
                            <p className="history-empty-hint">Type a message and press enter to commit changes.</p>
                        </div>
                    ) : (
                        <div className="history-timeline">
                            {versions.map((version, i) => {
                                const isSelected = selectedVersion === version.id
                                return (
                                    <div
                                        key={version.id}
                                        className={`history-item ${isSelected ? 'selected' : ''}`}
                                        onClick={() => handleVersionClick(version)}
                                    >
                                        <div className="history-timeline-dot">
                                            <div className="timeline-dot" />
                                            {i < versions.length - 1 && <div className="timeline-line" />}
                                        </div>
                                        <div className="history-item-content">
                                            <div className="history-item-header">
                                                <span className="history-message">
                                                    {version.message || 'Untitled Commit'}
                                                </span>
                                            </div>
                                            <div className="history-item-meta">
                                                <span className="history-time">{new Date(version.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                                <span className="history-author">@{version.author || 'system'}</span>
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>

                {selectedVersion && (
                    <div className="history-restore-bar">
                        <button className="history-restore-btn" onClick={handleRestore}>
                            Reset current file to this commit
                        </button>
                    </div>
                )}
            </div>
    )
}

export default VersionHistory
