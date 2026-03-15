import './CursorPresence.css'

function CursorPresence({ users, currentUser }) {
    // Show up to 5 avatars, then show the overflow count
    const maxVisible = 5
    const visibleUsers = users.slice(0, maxVisible)
    const overflowCount = users.length - maxVisible

    return (
        <div className="cursor-presence" id="cursor-presence">
            <div className="presence-avatars">
                {visibleUsers.map((user) => (
                    <div
                        key={user.clientId}
                        className={`presence-avatar ${user.isCurrentUser ? 'current-user' : ''} ${user.isTyping ? 'is-typing' : ''}`}
                        style={{
                            backgroundColor: user.color,
                            borderColor: user.isCurrentUser ? '#fff' : user.color,
                        }}
                        title={`${user.name}${user.isCurrentUser ? ' (You)' : ''}`}
                    >
                        <span className="avatar-initial">
                            {user.name ? user.name.charAt(0).toUpperCase() : '?'}
                        </span>
                        {/* Online indicator */}
                        <span className="presence-online-dot"></span>
                        {/* Typing indicator */}
                        {user.isTyping && (
                            <div className="typing-indicator">
                                <span></span>
                                <span></span>
                                <span></span>
                            </div>
                        )}
                        {/* Hover tooltip with name */}
                        <div className="presence-tooltip">
                            <span className="tooltip-name">{user.name}</span>
                            <span className="tooltip-status">
                                {user.isTyping ? 'Typing...' : (user.isCurrentUser ? 'You' : 'Online')}
                            </span>
                        </div>
                    </div>
                ))}
                {overflowCount > 0 && (
                    <div className="presence-avatar overflow-avatar" title={`${overflowCount} more users`}>
                        <span className="avatar-initial">+{overflowCount}</span>
                    </div>
                )}
            </div>
            {users.length > 0 && (
                <span className="presence-count">{users.length}</span>
            )}
        </div>
    )
}

export default CursorPresence
