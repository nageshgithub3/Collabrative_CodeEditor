import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Book, Code, Users, Zap, Settings, Shield, Terminal, MessageSquare, History, Bot, Play, Search, HelpCircle, Keyboard, Mouse, Palette, Layout, Github } from 'lucide-react';
import './DocsPage.css';

function DocsPage() {
    const navigate = useNavigate();

    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    const sections = [
        {
            id: 'intro',
            title: 'Welcome to CodeSync',
            icon: <Zap className="text-primary" />,
            content: (
                <>
                    <p>CodeSync is a next-generation collaborative IDE built for speed and reliability. Whether you're conducting a technical interview, teaching a class, or pair programming with a friend, CodeSync provides a zero-latency environment with professional-grade tools.</p>
                </>
            )
        },
        {
            id: 'getting-started',
            title: 'Quick Start Guide',
            icon: <Book className="text-secondary" />,
            content: (
                <>
                    <h3>1. Setup Your Identity</h3>
                    <p>Enter your username on the home page. This name will appear above your cursor and in the chat for all participants.</p>
                    <h3>2. Create or Join</h3>
                    <ul>
                        <li><strong>Create:</strong> Click "Create New Room" to generate a unique workspace. You can also type a <strong>Custom Room ID</strong> for easier sharing.</li>
                        <li><strong>Join:</strong> Use the "Join Existing Room" button or simply paste a shared URL into your browser.</li>
                        <li><strong>Recent Rooms:</strong> Your last 5 visited rooms are saved on the home page for quick access.</li>
                    </ul>
                </>
            )
        },
        { section: 'divider' },
        {
            id: 'vim-mode',
            title: '⌨️ Vim Mode Masterclass',
            icon: <Keyboard className="text-warning" />,
            content: (
                <>
                    <p>Vim mode turns your editor into a powerful modal interface. Toggle it via the <strong>Settings</strong> menu or press <code>Ctrl + M</code>.</p>
                    
                    <div className="docs-grid">
                        <div className="docs-card-mini">
                            <h4>The Three Modes</h4>
                            <ul>
                                <li><strong>Normal (Esc):</strong> The default mode for moving around and deleting.</li>
                                <li><strong>Insert (i):</strong> For typing code normally.</li>
                                <li><strong>Visual (v):</strong> For selecting blocks of text.</li>
                            </ul>
                        </div>
                        <div className="docs-card-mini">
                            <h4>Movement (Normal Mode)</h4>
                            <ul>
                                <li><code>h j k l</code> : Left, Down, Up, Right</li>
                                <li><code>w / b</code> : Next / Previous Word</li>
                                <li><code>gg / G</code> : Top / Bottom of file</li>
                                <li><code>0 / $</code> : Start / End of line</li>
                            </ul>
                        </div>
                        <div className="docs-card-mini">
                            <h4>Editing (Normal Mode)</h4>
                            <ul>
                                <li><code>x</code> : Delete character</li>
                                <li><code>dd</code> : Delete (Cut) line</li>
                                <li><code>yy</code> : Copy (Yank) line</li>
                                <li><code>p</code> : Paste below</li>
                                <li><code>u / Ctrl+R</code> : Undo / Redo</li>
                            </ul>
                        </div>
                    </div>
                </>
            )
        },
        {
            id: 'editor-tools',
            title: '🛠️ Essential IDE Tools',
            icon: <Settings className="text-info" />,
            content: (
                <>
                    <h3>Premium Language Selector</h3>
                    <p>Located in the header, our custom selector supports 20+ languages with professional icons. Switching languages instantly updates syntax highlighting and the execution engine for all users.</p>
                    
                    <h3>Interactive Code Runner</h3>
                    <p>Click <strong>Run (F5)</strong> to execute your code. For backend languages (Python, Java, C++), a real-time terminal opens to handle output and <strong>interactive input (stdin)</strong>.</p>
                    
                    <h3>File Explorer</h3>
                    <p>Manage your project structure with the sidebar. You can create files, create folders, rename elements, and delete them. The explorer syncs instantly across all connected clients.</p>
                </>
            )
        },
        {
            id: 'tools-menu',
            title: '🏗️ Developer Tools Menu',
            icon: <Layout className="text-secondary" />,
            content: (
                <>
                    <p>The <strong>Tools</strong> dropdown in the room header (top-right) provides quick access to advanced developer utilities shown in the interface.</p>
                    <div className="docs-grid">
                        <div className="docs-card-mini">
                            <Search size={18} className="text-primary" style={{ marginBottom: '10px' }} />
                            <h4>Search (Ctrl+Shift+F)</h4>
                            <p>Global text search across all files in your project. Fast and efficient for finding function definitions or specific strings.</p>
                        </div>
                        <div className="docs-card-mini">
                            <History size={18} className="text-success" style={{ marginBottom: '10px' }} />
                            <h4>Versioning</h4>
                            <p>Access manual <strong>Snapshots</strong> and the <strong>Session Timeline</strong>. Replay your progress or restore a previous state of your codebase.</p>
                        </div>
                        <div className="docs-card-mini">
                            <Bot size={18} className="text-accent" style={{ marginBottom: '10px' }} />
                            <h4>AI Assistant</h4>
                            <p>Launch the AI side panel to get help with debugging, explanations, or code generation. It understands your entire project context.</p>
                        </div>
                        <div className="docs-card-mini">
                            <Github size={18} className="text-info" style={{ marginBottom: '10px' }} />
                            <h4>Export Gist</h4>
                            <p>Seamlessly push your current workspace to a public or private GitHub Gist for easy sharing outside the platform.</p>
                        </div>
                        <div className="docs-card-mini">
                            <Palette size={18} className="text-warning" style={{ marginBottom: '10px' }} />
                            <h4>Appearance</h4>
                            <p>Quickly toggle between different IDE themes (Dark, Light, Dracula, Solarized) to match your environment preference.</p>
                        </div>
                        <div className="docs-card-mini">
                            <HelpCircle size={18} className="text-muted" style={{ marginBottom: '10px' }} />
                            <h4>Documentation</h4>
                            <p>Access this guide instantly from any room to refresh your knowledge of CodeSync's powerful capabilities.</p>
                        </div>
                    </div>
                </>
            )
        },
        {
            id: 'collaboration',
            title: '👥 Collaboration Features',
            icon: <Users className="text-success" />,
            content: (
                <>
                    <h3>Team Chat & Voice</h3>
                    <p>Our <strong>Chat Panel</strong> includes unread message badges and system notifications when users join or leave. For complex discussions, use the <strong>Voice Channel</strong> to talk directly without leaving the browser.</p>
                    
                    <h3>Live Cursors & Presence</h3>
                    <p>Each user is assigned a unique color. You can see exactly where others are typing and what they have selected. The <strong>Cursor Presence</strong> bar in the header shows everyone currently active.</p>
                    
                    <h3>Follow-Me Mode</h3>
                    <p>Click on a user's avatar to "Follow" them. Your editor will automatically switch files and scroll to match their view as they navigate the project.</p>
                </>
            )
        },
        {
            id: 'advanced',
            title: '🚀 Advanced Capabilities',
            icon: <Zap className="text-accent" />,
            content: (
                <>
                    <h3>AI Pair Programmer</h3>
                    <p>Powered by high-performance models, the AI provides <strong>Ghost Text</strong> suggestions as you type. Open the AI Panel to ask for code explanations, bug fixes, or documentation blocks.</p>
                    
                    <h3>Version Control & Snapshots</h3>
                    <p>Never lose work. Use the <strong>Version History</strong> to see past states. Press <code>Ctrl + S</code> to take a manual <strong>Snapshot</strong>. The <strong>Session Timeline</strong> allows you to replay the entire coding journey from start to finish.</p>
                    
                    <h3>Search & Palette</h3>
                    <p>Press <code>Ctrl + Shift + F</code> to search your entire project. Use <code>Ctrl + Shift + P</code> to open the <strong>Command Palette</strong> and execute any IDE action via keyboard.</p>
                </>
            )
        },
        {
            id: 'customization',
            title: '🎨 Personalization',
            icon: <Palette size={16} className="text-info" />,
            content: (
                <>
                    <h3>Editor Settings</h3>
                    <p>Tailor the editor to your preference. Adjust the <strong>Font Size</strong> (10px–32px) and toggle <strong>Line Wrapping</strong>. These settings are persisted in your browser's local storage.</p>
                    <h3>Premium Themes</h3>
                    <p>Switch between Dark, Light, Dracula, and Solarized themes to find the environment that best fits your workflow.</p>
                </>
            )
        },
        {
            id: 'scaling',
            title: '📈 Scalable Collaboration',
            icon: <Users className="text-primary" />,
            content: (
                <>
                    <h3>1000+ Lines Capacity</h3>
                    <p>CodeSync is optimized for large-scale files. Our underlying CRDT engine (Yjs) ensures that even with hundreds of participants and thousands of lines, every character is synchronized with zero-latency and mathematically guaranteed conflict resolution.</p>
                    
                    <h3>Authorship & Presence</h3>
                    <ul>
                        <li><strong>Presence Dots:</strong> Look at the File Explorer sidebar. Small colored dots indicate exactly which file each member is currently viewing or editing.</li>
                        <li><strong>Live Typing Badges:</strong> When someone types, their cursor label expands instantly to show their name, making it clear who is contributing to which section of the code.</li>
                        <li><strong>Selection Transparency:</strong> Remote selections are designed to be non-intrusive, so you can see where others are working without losing focus on your own code.</li>
                    </ul>
                    
                    <h3>Disturbance-Free Sync</h3>
                    <p>Our <strong>Undo Manager</strong> is smart enough to only undo YOUR changes, even if 10 other people have typed on the same line since then. This ensures that you never "disturb" others while fixing your own mistakes.</p>
                </>
            )
        }
    ];

    return (
        <div className="docs-page">
            <nav className="docs-nav">
                <button className="btn-back" onClick={() => navigate('/')}>
                    <ArrowLeft size={18} />
                    <span>Back to Home</span>
                </button>
                <div className="docs-logo">
                    <Zap size={20} className="brand-icon" />
                    <span>CodeSync <span className="text-muted">Docs</span></span>
                </div>
            </nav>

            <div className="docs-container">
                <aside className="docs-sidebar">
                    <div className="sidebar-group">
                        <h5>Guide</h5>
                        <ul>
                            {sections.map((s, i) => s.id && (
                                <li key={i}><a href={`#${s.id}`}>{s.title}</a></li>
                            ))}
                        </ul>
                    </div>
                </aside>

                <main className="docs-content">
                    <header className="docs-header">
                        <h1>Platform Documentation</h1>
                        <p className="subtitle">Master every tool and feature in the CodeSync ecosystem.</p>
                    </header>

                    {sections.map((section, index) => (
                        section.section === 'divider' ? (
                            <hr key={index} className="docs-divider" />
                        ) : (
                            <section key={index} id={section.id} className="docs-section">
                                <div className="section-title">
                                    <div className="section-icon">{section.icon}</div>
                                    <h2>{section.title}</h2>
                                </div>
                                <div className="section-body">
                                    {section.content}
                                </div>
                            </section>
                        )
                    ))}
                    
                    <footer className="docs-footer">
                        <p>Need more help? Join our <a href="#">Discord Community</a> or check our <a href="#">GitHub Repository</a>.</p>
                        <p style={{ marginTop: '12px', fontSize: '0.8rem' }}>© {new Date().getFullYear()} CodeSync IDE — Professional Collaborative Coding.</p>
                    </footer>
                </main>
            </div>
        </div>
    );
}

export default DocsPage;
