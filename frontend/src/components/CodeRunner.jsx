import { useState, useCallback, useEffect, useRef } from 'react'
import { Play } from 'lucide-react'
import confetti from 'canvas-confetti'
import Ansi from 'ansi-to-react'
import './CodeRunner.css'

// Local Interactive Code Runner Component
// Uses real processes on the user's backend through WebSockets

function CodeRunner({ language, getCode, onResult, sharedResult, provider }) {
    const [output, setOutput] = useState('')
    const [isRunning, setIsRunning] = useState(false)
    const [isOpen, setIsOpen] = useState(false)
    const [error, setError] = useState(false)
    const [runnerName, setRunnerName] = useState('')
    const [userInput, setUserInput] = useState('')
    const [needsInput, setNeedsInput] = useState(false)
    const [previewUrl, setPreviewUrl] = useState(null)
    const terminalRef = useRef(null)
    const [activeTab, setActiveTab] = useState('output') // 'output', 'preview', 'debug'

    // Auto-scroll to bottom whenever output changes
    useEffect(() => {
        if (terminalRef.current) {
            terminalRef.current.scrollTop = terminalRef.current.scrollHeight
        }
    }, [output, isRunning])

    // Clear terminal when language changes
    useEffect(() => {
        clearTerminal()
        setNeedsInput(false)
        setIsRunning(false)
    }, [language])

    const [status, setStatus] = useState('idle') // idle, compiling, running, input, completed, error

    // Handle incoming streaming data from the socket
    useEffect(() => {
        if (!provider) return

        let currentWs = null
        let pollInterval = null

        const handleMessage = (event) => {
            try {
                if (event.data instanceof ArrayBuffer) return
                // Also handle Blob data (some browsers send as Blob)
                if (event.data instanceof Blob) return
                
                const msg = JSON.parse(event.data)
                if (msg.type === 'exec-status') {
                    const { type, data } = msg.payload
                    
                    if (type === 'stdout') {
                        setOutput(prev => prev + data)
                        setStatus('running')
                    } else if (type === 'stderr') {
                        setOutput(prev => prev + `\n❌ [ERROR]: ${data}`)
                        setError(true)
                        setStatus('error')
                    } else if (type === 'info') {
                        setOutput(prev => prev + `${data}\n`)
                        if (data.toLowerCase().includes('compiling')) setStatus('compiling')
                        if (data.toLowerCase().includes('running')) setStatus('running')
                    } else if (type === 'input-requirement') {
                        setNeedsInput(data)
                        setStatus('input')
                    } else if (type === 'exit') {
                        setIsRunning(false)
                        setNeedsInput(false)
                        setStatus('completed')
                        setOutput(prev => prev + `\n\n✓ Execution completed (Code ${data})\n`)
                        if (data === 0) triggerConfetti()
                    } else if (type === 'error') {
                        setIsRunning(false)
                        setError(true)
                        setStatus('error')
                        setOutput(prev => prev + `\n\n⚠ [CRITICAL]: ${data}\n`)
                    }
                }
            } catch (e) {
                // Not a valid JSON execution message — ignore (Yjs binary sync, etc.)
            }
        }

        const attachListener = () => {
            // Get the real underlying WebSocket from the provider
            const ws = provider.ws
            if (ws && ws !== currentWs) {
                // Remove old listener if any
                if (currentWs) {
                    currentWs.removeEventListener('message', handleMessage)
                }
                currentWs = ws
                currentWs.addEventListener('message', handleMessage)
            }
        }

        // Attach initially (may be null if not connected yet)
        attachListener()

        // Listen for reconnection events from y-websocket
        const onProviderStatus = (event) => {
            if (event.status === 'connected') {
                // Small delay to let y-websocket set the ws property
                setTimeout(attachListener, 100)
            }
        }
        provider.on('status', onProviderStatus)

        // Poll every 500ms to catch ws changes we might have missed
        // This is a safety net for the race condition where provider.ws
        // is set but the status event hasn't fired yet
        pollInterval = setInterval(() => {
            if (provider.ws && provider.ws !== currentWs) {
                attachListener()
            }
        }, 500)

        return () => {
            provider.off('status', onProviderStatus)
            if (currentWs) {
                currentWs.removeEventListener('message', handleMessage)
            }
            if (pollInterval) {
                clearInterval(pollInterval)
            }
        }
    }, [provider])

    // Synchronize with external/shared results from roommates
    useEffect(() => {
        if (sharedResult && sharedResult.timestamp) {
            setOutput(sharedResult.output)
            setError(sharedResult.error)
            setIsOpen(true)
            setRunnerName(sharedResult.runner || '')

            if (!sharedResult.error && sharedResult.output.includes('✅')) {
                triggerConfetti()
            }
        }
    }, [sharedResult])

    const canRun = ['javascript', 'python', 'java', 'c', 'cpp', 'go', 'rust', 'html', 'css', 'react'].includes(language)

    const triggerConfetti = () => {
        confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#818cf8', '#c084fc', '#67e8f9']
        })
    }

    const runCode = useCallback(async () => {
        if (!canRun || isRunning || !provider) return

        const code = getCode()
        if (!code?.trim()) {
            setOutput('⚠️ No code to run. Write some code first!')
            setError(true)
            setIsOpen(true)
            return
        }

        setIsRunning(true)
        setIsOpen(true)
        setError(false)
        setNeedsInput(false)
        setRunnerName('')
        setPreviewUrl(null)

        if (language === 'html' || language === 'css' || language === 'react') {
            setOutput(`🌐 [WEB] Generating Live Preview...\n`)
            
            let htmlContent = ''
            
            if (language === 'react') {
                htmlContent = `
                <!DOCTYPE html>
                <html>
                <head>
                    <script src="https://unpkg.com/react@18/umd/react.development.js"></script>
                    <script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
                    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
                    <style>
                        body { font-family: sans-serif; margin: 20px; background: #fff; color: #333; }
                        #root { border: 1px dashed #ccc; padding: 15px; border-radius: 8px; }
                    </style>
                </head>
                <body>
                    <div id="root"></div>
                    <script type="text/babel">
                        ${code}
                        
                        // Error handling for the preview
                        try {
                            const root = ReactDOM.createRoot(document.getElementById('root'));
                            // If user defined 'App', render it, otherwise look for default components
                            if (typeof App !== 'undefined') {
                                root.render(<App />);
                            } else {
                                // Try to find a component that looks like a main one or just show a hint
                                document.getElementById('root').innerHTML += '<p style="color: grey; font-size: 12px;">Ensure you have a function named <b>App</b> defined.</p>';
                            }
                        } catch (err) {
                            console.error(err);
                            document.getElementById('root').innerHTML = '<pre style="color: red;">' + err.message + '</pre>';
                        }
                    </script>
                </body>
                </html>`
            } else if (language === 'css') {
                htmlContent = `<html><head><style>${code}</style></head><body><h1>CSS Preview</h1><p>This is a preview of your styles applied to a basic page.</p></body></html>`
            } else {
                htmlContent = code
            }
            
            const blob = new Blob([htmlContent], { type: 'text/html' })
            const url = URL.createObjectURL(blob)
            setPreviewUrl(url)
            setActiveTab('preview')
            
            setTimeout(() => {
                setIsRunning(false)
                setOutput(prev => prev + `✓ Preview ready!\n`)
            }, 800)
            return
        }

        setOutput(`▶ Running program [${language}]...\n`)

        // Start execution on backend
        try {
            if (!provider.ws || provider.ws.readyState !== WebSocket.OPEN) {
                setOutput('⚠️ WebSocket not connected. Please wait for connection and try again.')
                setError(true)
                setIsRunning(false)
                return
            }
            provider.ws.send(JSON.stringify({
                type: 'exec-run',
                payload: { language, code }
            }))
        } catch (err) {
            setOutput(`⚠️ Failed to send code to server: ${err.message}`)
            setError(true)
            setIsRunning(false)
        }
    }, [language, getCode, canRun, isRunning, provider])

    const terminalInputRef = useRef(null)

    const sendInput = useCallback(() => {
        if (!provider || !provider.ws || provider.ws.readyState !== WebSocket.OPEN) return
        
        // Echo input to terminal so it "appears"
        setOutput(prev => prev + userInput + '\n')
        
        provider.ws.send(JSON.stringify({
            type: 'exec-input',
            payload: userInput
        }))
        setUserInput('')

        // Refocus for next array element/input
        setTimeout(() => {
            terminalInputRef.current?.focus()
        }, 10)
    }, [provider, userInput])

    const stopExecution = useCallback(() => {
        if (provider?.ws?.readyState === WebSocket.OPEN) {
            provider.ws.send(JSON.stringify({ type: 'exec-stop' }))
        }
        setIsRunning(false)
        setOutput(prev => prev + '\n[SYSTEM]: Execution Terminated by User.\n')
    }, [provider])

    const clearTerminal = () => {
        setOutput('')
        setError(false)
        setRunnerName('')
    }

    const clearAll = () => {
        clearTerminal()
        setUserInput('')
    }

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault()
            sendInput()
        }
    }

    return (
        <div className="code-runner">
            <button
                className={`btn-run-styled ${isRunning ? 'running' : ''} ${!canRun ? 'disabled' : ''}`}
                onClick={runCode}
                disabled={!canRun || isRunning}
                id="run-code-btn"
            >
                {isRunning ? (
                    <><span className="run-spinner"></span><span>Running...</span></>
                ) : (
                    <><Play size={16} fill="white" /><span>Run</span></>
                )}
            </button>

            {isOpen && (
                <div className={`terminal-panel ${error ? 'error' : 'success'}`}>
                    <div className="terminal-header">
                        <div className="terminal-header-left">
                            <span className="terminal-dot"></span>
                            <span className="terminal-title">Interactive Terminal</span>
                            {runnerName && (
                                <span className="runner-badge">
                                    Ran by: <strong>{runnerName}</strong>
                                </span>
                            )}
                        </div>
                        <div className="terminal-header-right">
                            {isRunning && (
                                <button className="terminal-stop-btn" onClick={stopExecution} title="Stop Process">
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" /></svg>
                                    Stop
                                </button>
                            )}
                            <button className="terminal-action-btn" onClick={clearTerminal} title="Clear Terminal">
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" /></svg>
                            </button>
                            <button className="terminal-close-btn" onClick={() => setIsOpen(false)}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                            </button>
                        </div>
                    </div>
                    
                    <div className="terminal-tabs-bar">
                        <button 
                            className={`terminal-tab ${activeTab === 'output' ? 'active' : ''}`}
                            onClick={() => setActiveTab('output')}
                        >
                            Output
                        </button>
                        {previewUrl && (
                            <button 
                                className={`terminal-tab ${activeTab === 'preview' ? 'active' : ''}`}
                                onClick={() => setActiveTab('preview')}
                            >
                                Preview
                            </button>
                        )}
                        <button 
                            className={`terminal-tab ${activeTab === 'debug' ? 'active' : ''}`}
                            onClick={() => setActiveTab('debug')}
                        >
                            Debug
                        </button>
                    </div>
                    
                    <div className="terminal-viewport" ref={terminalRef}>
                        {activeTab === 'preview' && previewUrl && (
                            <div className="web-preview-container">
                                <iframe src={previewUrl} className="preview-iframe" title="web-preview" />
                            </div>
                        )}
                        {activeTab === 'output' && output && (
                            <pre className="terminal-output">
                                <Ansi>{output}</Ansi>
                            </pre>
                        )}
                        {activeTab === 'debug' && (
                            <div className="terminal-debug-view">
                                <div className="debug-info">Language: <span>{language}</span></div>
                                <div className="debug-info">Status: <span>{status}</span></div>
                                <div className="debug-info">Process: <span>{isRunning ? 'Running' : 'Stopped'}</span></div>
                                <div className="debug-info">Input Required: <span>{needsInput ? 'Yes' : 'No'}</span></div>
                                <div className="debug-info">Error State: <span>{error ? 'Yes' : 'No'}</span></div>
                            </div>
                        )}
                        
                        {isRunning && needsInput && (
                            <div className="terminal-input-row">
                                <span className="terminal-prompt">&gt;</span>
                                <input
                                    ref={terminalInputRef}
                                    type="text"
                                    className="terminal-stdin-input"
                                    value={userInput}
                                    onChange={(e) => setUserInput(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    placeholder="Program is waiting for input..."
                                    autoFocus
                                />
                            </div>
                        )}

                        {!isRunning && output && <div className="terminal-eof">✓ Execution completed</div>}
                    </div>

                    <div className="terminal-footer">
                        <div className="terminal-footer-hint">
                            {status === 'compiling' && <span className="status-badge compiling">▶ Compiling program</span>}
                            {status === 'running' && <span className="status-badge running">▶ Running program</span>}
                            {status === 'input' && <span className="status-badge input">⌨ Waiting for input</span>}
                            {status === 'completed' && <span className="status-badge completed">✓ Execution completed</span>}
                            {status === 'error' && <span className="status-badge error">⚠ Runtime error</span>}
                            {status === 'idle' && <span className="status-badge idle">⚪ Terminal Idle</span>}
                        </div>
                        <div className="terminal-footer-actions">
                            <button className="terminal-footer-btn clear" onClick={clearAll}>Generic Reset</button>
                            {!isRunning ? (
                                <button className="terminal-footer-btn run" onClick={runCode}>
                                    Run Program ⚡
                                </button>
                            ) : (
                                <button className="terminal-footer-btn stop" onClick={stopExecution}>
                                    Terminate ⏹
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default CodeRunner
