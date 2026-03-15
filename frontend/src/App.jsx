import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { nanoid } from 'nanoid'
import LanguageSelector from './components/LanguageSelector'
import { X } from 'lucide-react'
import './App.css'

/* ===== Floating Particles Component ===== */
function FloatingParticles() {
  const particles = Array.from({ length: 20 }, (_, i) => ({
    id: i,
    size: Math.random() * 4 + 2,
    left: Math.random() * 100,
    delay: Math.random() * 15,
    duration: Math.random() * 10 + 15,
    opacity: Math.random() * 0.3 + 0.1,
  }))

  return (
    <div className="particles-container">
      {particles.map(p => (
        <div
          key={p.id}
          className="particle"
          style={{
            width: `${p.size}px`,
            height: `${p.size}px`,
            left: `${p.left}%`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            background: `rgba(99, 102, 241, ${p.opacity})`,
            boxShadow: `0 0 ${p.size * 2}px rgba(99, 102, 241, ${p.opacity})`,
          }}
        />
      ))}
    </div>
  )
}

/* ===== Code Preview Animation (Live Cursor Simulation) ===== */
function CodePreview() {
  const [visibleLines, setVisibleLines] = useState(0)
  const [activeCursor, setActiveCursor] = useState(0)

  const lines = [
    { indent: 0, text: 'function collaborate() {', color: '#c084fc' },
    { indent: 1, text: 'const team = await connect();', color: '#67e8f9' },
    { indent: 1, text: 'const doc = new SharedDoc();', color: '#67e8f9' },
    { indent: 1, text: '', color: '' },
    { indent: 1, text: '// Real-time sync magic ✨', color: '#6b7280' },
    { indent: 1, text: 'team.forEach(dev => {', color: '#f9a8d4' },
    { indent: 2, text: 'doc.bind(dev.editor);', color: '#86efac' },
    { indent: 2, text: 'dev.showCursor();', color: '#86efac' },
    { indent: 1, text: '});', color: '#f9a8d4' },
    { indent: 1, text: '', color: '' },
    { indent: 1, text: 'return doc.sync();', color: '#fde68a' },
    { indent: 0, text: '}', color: '#c084fc' },
  ]

  const cursors = [
    { name: 'Aruna', color: '#6366f1', line: 2 },
    { name: 'Mithuna', color: '#06b6d4', line: 7 },
    { name: 'Nagesh', color: '#ec4899', line: 11 },
  ]

  useEffect(() => {
    // Animate lines appearing one by one
    const lineTimer = setInterval(() => {
      setVisibleLines((v) => {
        if (v >= lines.length) { clearInterval(lineTimer); return v }
        return v + 1
      })
    }, 200)

    // Cycle through active cursors
    const cursorTimer = setInterval(() => {
      setActiveCursor((c) => (c + 1) % cursors.length)
    }, 2000)

    return () => {
      clearInterval(lineTimer)
      clearInterval(cursorTimer)
    }
  }, [])

  return (
    <div className="code-preview-container">
      <div className="code-preview-header">
        <div className="code-dots">
          <span className="dot red"></span>
          <span className="dot yellow"></span>
          <span className="dot green"></span>
        </div>
        <span className="code-filename">collaborate.js</span>
        <div className="code-preview-users">
          {cursors.map((c, i) => (
            <span key={i} className="code-user-dot" style={{ background: c.color }} title={c.name}>
              {c.name[0]}
            </span>
          ))}
        </div>
      </div>
      <div className="code-preview-body">
        {lines.slice(0, visibleLines).map((line, i) => (
          <div
            key={i}
            className="code-line visible"
            style={{ paddingLeft: `${line.indent * 24 + 16}px` }}
          >
            <span className="line-number">{i + 1}</span>
            <span style={{ color: line.color, fontFamily: 'var(--font-mono)' }}>
              {line.text}
            </span>
            {/* Show live cursor on specific lines */}
            {cursors.map((cursor, ci) => (
              cursor.line === i + 1 && (
                <span
                  key={ci}
                  className={`live-cursor ${activeCursor === ci ? 'active' : ''}`}
                  style={{ borderColor: cursor.color }}
                >
                  <span className="cursor-flag" style={{ background: cursor.color }}>
                    {cursor.name}
                  </span>
                </span>
              )
            ))}
          </div>
        ))}
      </div>
      {/* Activity indicator */}
      <div className="code-preview-activity">
        <span className="activity-dot" style={{ background: cursors[activeCursor]?.color }}></span>
        <span className="activity-text">{cursors[activeCursor]?.name} is typing...</span>
      </div>
    </div>
  )
}


/* ===== Feature Card Diamond Premium ===== */
function FeatureCard({ icon, title, description, delay }) {
  return (
    <div
      className="feature-diamond-wrapper"
      style={{ animationDelay: `${delay}s` }}
    >
      <div className="feature-diamond-inner">
        <div className="diamond-content">
          <div className="diamond-icon-container">
            <span className="diamond-icon">{icon}</span>
            <div className="diamond-icon-pulse"></div>
          </div>
          <h3 className="diamond-title">{title}</h3>
          <p className="diamond-desc">{description}</p>
        </div>
        <div className="diamond-glow-border"></div>
        <div className="diamond-glass-shimmer"></div>
      </div>
    </div>
  )
}

/* ===== Main App Component ===== */
function App() {
  const navigate = useNavigate()
  const [joinRoomId, setJoinRoomId] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showJoinModal, setShowJoinModal] = useState(false)
  const [isJoining, setIsJoining] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [customRoomId, setCustomRoomId] = useState('')
  const [startLanguage, setStartLanguage] = useState('javascript')
  const [recentRooms, setRecentRooms] = useState([])

  const saveToRecent = (roomId) => {
    let recent = JSON.parse(localStorage.getItem('codesync-recent-rooms') || '[]')
    recent = [roomId, ...recent.filter(r => r !== roomId)].slice(0, 5)
    setRecentRooms(recent)
    localStorage.setItem('codesync-recent-rooms', JSON.stringify(recent))
  }

  const deleteFromRecent = (e, roomId) => {
    e.stopPropagation()
    const updated = recentRooms.filter(r => r !== roomId)
    setRecentRooms(updated)
    localStorage.setItem('codesync-recent-rooms', JSON.stringify(updated))
  }

  const handleCreateRoom = () => {
    if (isJoining || !username.trim()) return
    setIsJoining(true)

    // Use custom room ID or generate one
    let roomId = customRoomId.trim()
    if (!roomId) {
      roomId = nanoid(10)
    } else {
      roomId = roomId.replace(/[^a-zA-Z0-9_-]/g, '-')
    }

    const name = username.trim()
    localStorage.setItem('username', name)
    
    let targetUrl = `/room/${roomId}?lang=${encodeURIComponent(startLanguage)}`
    if (password.trim()) {
      targetUrl += `&password=${encodeURIComponent(password.trim())}`
      localStorage.setItem(`room-pass-${roomId}`, password.trim())
    }
    saveToRecent(roomId)
    navigate(targetUrl)
  }

  const handleJoinRoom = (e) => {
    e.preventDefault()
    if (isJoining || !joinRoomId.trim()) return
    setIsJoining(true)

    // Save name if provided in the join modal
    const name = (username.trim() || `User-${nanoid(4)}`)
    setUsername(name)
    localStorage.setItem('username', name)

    // Extract room ID from full URL or just use the ID
    let roomId = joinRoomId.trim()
    if (roomId.includes('/room/')) {
       try {
         const urlObj = new URL(roomId)
         roomId = urlObj.pathname.split('/room/').pop()
         const urlPass = urlObj.searchParams.get('password')
         if (urlPass && !password) {
           setPassword(urlPass)
         }
       } catch (e) {
         roomId = roomId.split('/room/').pop()
       }
    }
    
    let targetUrl = `/room/${roomId}`
    if (password.trim()) {
      targetUrl += `?password=${encodeURIComponent(password.trim())}`
      localStorage.setItem(`room-pass-${roomId}`, password.trim())
    }
    saveToRecent(roomId)
    navigate(targetUrl)
  }

  useEffect(() => {
    try {
      const savedName = localStorage.getItem('username')
      if (savedName) setUsername(savedName)
      
      const rawRecent = localStorage.getItem('codesync-recent-rooms')
      if (rawRecent) {
        const recent = JSON.parse(rawRecent)
        if (Array.isArray(recent)) setRecentRooms(recent)
      }
    } catch (e) {
      console.error("Local storage error:", e)
    }
  }, [])

  const features = [
    {
      icon: '⚡',
      title: 'Real-Time Sync',
      description: 'Changes propagate in milliseconds using CRDT technology. No conflicts, ever.',
    },
    {
      icon: '🤖',
      title: 'AI Assistant',
      description: 'Built-in AI coding assistant to explain, fix, refactor, and generate code.',
    },
    {
      icon: '📁',
      title: 'File Explorer',
      description: 'VS Code-style file sidebar. Create, rename, and switch between multiple files.',
    },
    {
      icon: '👥',
      title: 'Live Cursors',
      description: 'See where your teammates are typing with color-coded animated cursors.',
    },
    {
      icon: '💬',
      title: 'Team Chat',
      description: 'Built-in chat panel to discuss code without leaving the editor.',
    },
    {
      icon: '▶️',
      title: 'Run Code',
      description: 'Execute your code directly in the browser. Supports 8+ languages.',
    },
    {
      icon: '📜',
      title: 'Version History',
      description: 'Time-travel through your code. Snapshot and restore any previous version.',
    },
    {
      icon: '🎨',
      title: '20+ Languages',
      description: 'Syntax highlighting for JS, Python, Java, C++, Go, Rust, PHP, SQL & more.',
    },
    {
      icon: '🔗',
      title: 'Room-Based',
      description: 'Create or join rooms instantly with a shareable link. No signup required.',
    },
  ]

  return (
    <div className="landing-page">
      <div className="bg-mesh" />
      <FloatingParticles />

      {/* ===== Navbar ===== */}
      <nav className="navbar">
        <div className="nav-content">
          <div className="nav-brand">
            <div className="brand-icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="url(#navGrad)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <defs>
                  <linearGradient id="navGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#818cf8" />
                    <stop offset="100%" stopColor="#06b6d4" />
                  </linearGradient>
                </defs>
                <polyline points="16 18 22 12 16 6" />
                <polyline points="8 6 2 12 8 18" />
                <line x1="14" y1="4" x2="10" y2="20" />
              </svg>
            </div>
            <span className="brand-name">
              Code<span className="gradient-text">Sync</span>
            </span>
          </div>
          <div className="nav-actions">
            <Link to="/docs" className="nav-link" title="Full Platform Documentation">Documentation</Link>
            <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="btn-icon" title="GitHub">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
            </a>
          </div>
        </div>
      </nav>

      {/* ===== Hero Section ===== */}
      <section className="hero-section">
        <div className="hero-content">
          <div className="hero-text">
            <div className="hero-badge">
              <span className="status-dot online"></span>
              <span>Real-Time Collaborative Editing</span>
            </div>
            <h1 className="hero-title">
              Code Together,
              <br />
              <span className="gradient-text">Build Faster</span>
            </h1>
            <p className="hero-subtitle">
              A powerful browser-based code editor that lets multiple developers
              edit the same file simultaneously. No setup, no conflicts — just
              seamless collaboration.
            </p>

            {/* Username Registration & Room Config */}
            <div className="username-section" style={{ maxWidth: '400px' }}>
              <input
                type="text"
                className="input-field"
                placeholder="Enter your name *"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={20}
                id="username-input"
              />
              
              <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                <input
                  type="text"
                  className="input-field"
                  placeholder="Custom Room Name"
                  value={customRoomId}
                  onChange={(e) => setCustomRoomId(e.target.value)}
                  style={{ flex: 1 }}
                  title="Make a memorable URL!"
                />
                <LanguageSelector 
                  value={startLanguage}
                  onChange={(e) => setStartLanguage(e.target.value)}
                />
              </div>

              <div style={{ position: 'relative', marginTop: '12px' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input-field"
                  style={{ paddingRight: '44px' }}
                  placeholder="Room Password *"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  id="password-input"
                  title="Set a password for the room"
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="hero-actions">
              <button className="btn-primary" onClick={handleCreateRoom} id="create-room-btn" disabled={!username.trim() || !password.trim() || isJoining}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                {isJoining ? 'Creating...' : 'Create Room'}
              </button>
              <button className="btn-secondary" onClick={() => setShowJoinModal(true)} id="join-room-btn">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <polyline points="10 17 15 12 10 7" />
                  <line x1="15" y1="12" x2="3" y2="12" />
                </svg>
                Join Room
              </button>
            </div>

            {recentRooms.length > 0 && (
              <div className="recent-rooms-section">
                <span className="recent-label">Recent Sessions:</span>
                <div className="recent-tags">
                  {recentRooms.map(rid => (
                    <div key={rid} className="recent-tag" onClick={() => { setJoinRoomId(rid); setShowJoinModal(true); }}>
                      <span className="tag-text">{rid}</span>
                      <button className="tag-delete" onClick={(e) => deleteFromRecent(e, rid)} title="Remove from list">
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Code Preview and Avatars */}
          <div className="hero-visual">
            <CodePreview />
            {/* Floating user avatars */}
            <div className="floating-avatars">
              <div className="avatar" style={{ background: '#6366f1', animationDelay: '0s' }}>A</div>
              <div className="avatar" style={{ background: '#06b6d4', animationDelay: '0.5s' }}>M</div>
              <div className="avatar" style={{ background: '#ec4899', animationDelay: '1s' }}>N</div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Features Section Diamond Premium ===== */}
      <section className="features-section-diamond" id="features">
        <div className="diamond-section-glow"></div>
        <div className="diamond-grid-pattern"></div>
        <div className="features-content">
          <div className="features-header-wrap">
            <div className="premium-label">PREMIUM FEATURES</div>
            <h2 className="section-title-premium">
              <span className="title-white">Everything you need for</span>
              <br />
              <span className="title-primary">seamless </span>
              <span className="title-accent">collaboration</span>
            </h2>
            <p className="section-subtitle-premium">
              <span className="subtitle-gradient">
                Built with state-of-the-art technologies to deliver a performance-first 
                coding experience for modern development teams.
              </span>
            </p>
          </div>
          <div className="features-diamond-grid">
            {features.map((feature, i) => (
              <FeatureCard key={i} {...feature} delay={i * 0.1} />
            ))}
          </div>
        </div>
      </section>

      {/* ===== How It Works Section ===== */}
      <section className="how-it-works-section">
        <div className="how-content">
          <h2 className="section-title">
            Get started in <span className="gradient-text">3 simple steps</span>
          </h2>
          <div className="steps-grid">
            <div className="step-card glass-card">
              <div className="step-number">1</div>
              <h3>Create a Room</h3>
              <p>Click "Create Room" to generate a unique collaboration space instantly.</p>
            </div>
            <div className="step-connector">
              <svg width="40" height="2" viewBox="0 0 40 2">
                <line x1="0" y1="1" x2="40" y2="1" stroke="var(--color-primary)" strokeWidth="2" strokeDasharray="4 4" />
              </svg>
            </div>
            <div className="step-card glass-card">
              <div className="step-number">2</div>
              <h3>Share the Link</h3>
              <p>Copy the room URL and share it with your teammates or students.</p>
            </div>
            <div className="step-connector">
              <svg width="40" height="2" viewBox="0 0 40 2">
                <line x1="0" y1="1" x2="40" y2="1" stroke="var(--color-primary)" strokeWidth="2" strokeDasharray="4 4" />
              </svg>
            </div>
            <div className="step-card glass-card">
              <div className="step-number">3</div>
              <h3>Code Together</h3>
              <p>Start typing — see live cursors and changes from all collaborators.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Tech Stack Section Premium ===== */}
      <section className="tech-section-premium">
        <div className="section-glow-bottom"></div>
        <div className="tech-content">
          <div className="tech-header">
            <h2 className="section-title-premium">
              <span className="title-white">Powered by </span>
              <span className="tech-title-gradient">modern tech</span>
            </h2>
            <div className="tech-accent-line"></div>
          </div>
          
          <div className="tech-hex-container">
            <div className="tech-hex-grid">
              {[
                { name: 'React', desc: 'UI Framework', icon: '⚛️' },
                { name: 'CodeMirror 6', desc: 'Editor Engine', icon: '📝' },
                { name: 'Yjs', desc: 'CRDT Sync', icon: '🔄' },
                { name: 'Node.js', desc: 'Runtime', icon: '🟢' },
                { name: 'Vanilla CSS', desc: 'Styling', icon: '🎨' },
                { name: 'WebSockets', desc: 'Live Stream', icon: '🌐' },
              ].map((tech, i) => (
                <div key={i} className="hex-wrapper">
                  <div className="hex-card">
                    <div className="hex-inner">
                      <div className="hex-icon-box">
                        <span className="hex-icon">{tech.icon}</span>
                      </div>
                      <div className="hex-text">
                        <span className="hex-name">{tech.name}</span>
                        <span className="hex-label">{tech.desc}</span>
                      </div>
                    </div>
                    <div className="hex-glow"></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ===== Use Cases Section Premium ===== */}
      <section className="use-cases-section-premium">
        <div className="section-glow-left"></div>
        <div className="use-cases-content">
          <div className="use-cases-header">
            <h2 className="section-title-premium">
              <span className="title-white">Built for </span>
              <span className="use-case-title-gradient">every developer</span>
            </h2>
            <p className="section-subtitle-premium">
              From solo devs to enterprise teams, CodeSync fits your workflow 
              and empowers your collaborative coding journey.
            </p>
          </div>
          
          <div className="use-cases-grid-premium">
            {[
              { icon: '👨‍💻', title: 'Pair Programming', desc: 'Code together in real-time with your teammate', type: 'pill-1' },
              { icon: '🎓', title: 'Coding Education', desc: 'Teach and learn with live code demonstrations', type: 'pill-2' },
              { icon: '💼', title: 'Technical Interviews', desc: 'Conduct live coding interviews remotely', type: 'pill-2' },
              { icon: '🏫', title: 'Bootcamp Sessions', desc: 'Share code with the entire class simultaneously', type: 'pill-1' },
            ].map((uc, i) => (
              <div key={i} className={`use-case-pill ${uc.type}`}>
                <div className="pill-inner">
                  <div className="pill-icon-wrap">
                    <span className="pill-icon">{uc.icon}</span>
                    <div className="pill-icon-glow"></div>
                  </div>
                  <div className="pill-content">
                    <h3>{uc.title}</h3>
                    <p>{uc.desc}</p>
                  </div>
                </div>
                <div className="pill-border-glow"></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Footer ===== */}
      <footer className="footer">
        <div className="footer-content">
          <div className="footer-brand">
            <span className="brand-name" style={{ fontSize: '1.2rem' }}>
              Code<span className="gradient-text">Sync</span>
            </span>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '4px' }}>
              Real-time collaborative code editing
            </p>
          </div>
          <div className="footer-links" style={{ display: 'flex', gap: '24px', alignItems: 'center' }}>
            <a href="#features" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '0.85rem' }}>Features</a>
            <Link to="/docs" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '0.85rem' }}>Documentation</Link>
            <a href="mailto:feedback@codesync.dev" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '0.85rem' }}>Feedback</a>
            <a href="https://github.com" target="_blank" rel="noreferrer" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              ⭐ GitHub
            </a>
          </div>
          <div style={{ width: '100%', textAlign: 'center', marginTop: '16px', paddingTop: '16px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
              © {new Date().getFullYear()} CodeSync — Built with ❤️ using React, CodeMirror & Yjs
            </span>
          </div>
        </div>
      </footer>

      {/* ===== Join Room Modal ===== */}
      {
        showJoinModal && (
          <div className="modal-overlay" onClick={() => setShowJoinModal(false)}>
            <div className="modal glass-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>Join a Room</h2>
                <button className="btn-icon" onClick={() => setShowJoinModal(false)}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
              <form onSubmit={handleJoinRoom} className="modal-body">
                <div className="form-group">
                  <label htmlFor="join-username-input">Your Name</label>
                  <input
                    id="join-username-input"
                    type="text"
                    className="input-field"
                    placeholder="Enter your name..."
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="room-id-input">Room ID or Link</label>
                  <input
                    id="room-id-input"
                    type="text"
                    className="input-field"
                    placeholder="Paste the room link here..."
                    value={joinRoomId}
                    onChange={(e) => setJoinRoomId(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label htmlFor="join-password-input">Room Password</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="join-password-input"
                      type={showPassword ? 'text' : 'password'}
                      className="input-field"
                      style={{ paddingRight: '44px' }}
                      placeholder="Enter room password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="password-toggle-btn"
                      onClick={() => setShowPassword(!showPassword)}
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ width: '100%', marginTop: '20px' }}
                  disabled={!joinRoomId.trim() || !username.trim() || !password.trim() || isJoining}
                >
                  {isJoining ? 'Joining...' : 'Join Room'}
                </button>
              </form>
            </div>
          </div>
        )
      }
    </div >
  )
}

export default App
