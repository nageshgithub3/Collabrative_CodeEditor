import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { nanoid } from 'nanoid'
import { javascript } from '@codemirror/lang-javascript'
import { vim } from '@replit/codemirror-vim'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import Editor from '../components/Editor'
import CursorPresence from '../components/CursorPresence'
import ChatPanel from '../components/ChatPanel'
import CodeRunner from '../components/CodeRunner'
import AIPanel from '../components/AIPanel'
import FileExplorer, { getLanguageFromExtension } from '../components/FileExplorer'
import VersionHistory from '../components/VersionHistory'
import SessionTimeline from '../components/SessionTimeline'
import SearchPanel from '../components/SearchPanel'
import LanguageSelector from '../components/LanguageSelector'
import AudioChat from '../components/AudioChat'

import CommandPalette from '../components/CommandPalette'
import { useTheme } from '../context/ThemeContext'
import { Command, Play, Plus, Palette, Settings, Bot, MessageSquare, History, Clock, Code, Share, Zap, Users, Search, Mic, MicOff, Anchor, Github, ChevronDown, ArrowLeft, Layout, Menu, Save, CheckCircle, HelpCircle } from 'lucide-react'
import './RoomPage.css'

/* ===== Toast Component ===== */
function Toast({ message, type, onClose }) {
    useEffect(() => {
        const timer = setTimeout(onClose, 3000)
        return () => clearTimeout(timer)
    }, [onClose])

    return (
        <div className={`toast ${type}`}>
            <span>{type === 'success' ? '✅' : type === 'info' ? 'ℹ️' : '❌'}</span>
            <span>{message}</span>
        </div>
    )
}

function RoomPage() {
    const { roomId } = useParams()
    const navigate = useNavigate()
    const [language, setLanguage] = useState('javascript')
    const [toast, setToast] = useState(null)
    const [connected, setConnected] = useState(false)
    const [users, setUsers] = useState([])
    const [chatOpen, setChatOpen] = useState(false)
    const [aiOpen, setAiOpen] = useState(false)
    const [explorerOpen, setExplorerOpen] = useState(true)
    const [historyOpen, setHistoryOpen] = useState(false)
    const [timelineOpen, setTimelineOpen] = useState(false)
    const [timelineEvents, setTimelineEvents] = useState([])
    const timelineRef = useRef(null)
    const [searchOpen, setSearchOpen] = useState(false)
    const [syncStatus, setSyncStatus] = useState('synced')
    const [sharedExecution, setSharedExecution] = useState(null)
    const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
    const { theme, setTheme } = useTheme()
    const [vimMode, setVimMode] = useState(() => localStorage.getItem('vimMode') === 'true')
    const [isFollowing, setIsFollowing] = useState(false)
    const [isLeader, setIsLeader] = useState(false)
    const [audioOpen, setAudioOpen] = useState(false)
    const [micActive, setMicActive] = useState(false)
    const [passwordRequired, setPasswordRequired] = useState(false)
    const [passInput, setPassInput] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [settingsOpen, setSettingsOpen] = useState(false)
    const [fontSize, setFontSize] = useState(() => Number(localStorage.getItem('fontSize')) || 14)
    const [lineWrapping, setLineWrapping] = useState(() => localStorage.getItem('lineWrapping') === 'true')
    const [toolsOpen, setToolsOpen] = useState(false)
    // Yjs State
    const [yjsReady, setYjsReady] = useState(false)
    const ydocRef = useRef(null)
    const providerRef = useRef(null)
    const sharedFilesRef = useRef(null)
    const editorGetCodeRef = useRef(null)
    const prevUsersRef = useRef([])

    // Multi-file system
    const [files, setFiles] = useState({})
    const [activeFile, setActiveFile] = useState('main.js')
    const [openFiles, setOpenFiles] = useState([]) // Track open tabs
    const [codeStats, setCodeStats] = useState({ lines: 0, chars: 0 })
    const [selectedPath, setSelectedPath] = useState(null)

    const handleCodeChange = useCallback((code) => {
        if (!code && code !== '') return
        const lines = code.split('\n').length
        const chars = code.length
        requestAnimationFrame(() => {
            setCodeStats(prev => ({ ...prev, lines, chars }))
        })
    }, [])

    // Versions
    const [versions, setVersions] = useState([])
    const [recentRooms, setRecentRooms] = useState([])


    const [username, setUsername] = useState(() => {
        return localStorage.getItem('username') || ''
    })

    // Record an event to the shared timeline
    const recordEvent = useCallback((type, data = {}) => {
        if (!timelineRef.current || !username) return
        
        const now = new Date()
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        
        // Find current user's color from awareness
        const awareness = providerRef.current?.awareness
        const localState = awareness?.getLocalState()
        const color = localState?.user?.color || '#818cf8'

        // Check for duplicates (e.g. rapid join events)
        const recent = timelineRef.current.toArray().slice(-3)
        const isDuplicate = recent.some(e => e.type === type && e.user === username && JSON.stringify(e.data) === JSON.stringify(data))
        if (isDuplicate && type === 'join') return

        timelineRef.current.push([{
            type,
            user: username,
            color,
            time: timeStr,
            ...data
        }])
    }, [username])

    // Initialize Yjs for entire room
    useEffect(() => {
        const ydoc = new Y.Doc()
        ydocRef.current = ydoc

        // Detect optimal server URL
        const hostname = window.location.hostname
        let wsUrl = import.meta.env.VITE_WS_URL || `ws://${hostname}:1234`
        
        // Robust fallback: if env is localhost but accessed via IP, try IP
        if (wsUrl.includes('localhost') && hostname !== 'localhost' && !hostname.includes('127.0.0.1')) {
            wsUrl = `ws://${hostname}:1234`
        }

        const urlParams = new URLSearchParams(window.location.search)
        const urlPass = urlParams.get('password')
        let localPass = localStorage.getItem(`room-pass-${roomId}`)
        
        if (urlPass && !localPass) {
            localStorage.setItem(`room-pass-${roomId}`, urlPass)
            localPass = urlPass
        }

        // Check if password is required with correct token
        const provider = new WebsocketProvider(
            wsUrl,
            `room-${roomId}`,
            ydoc,
            { params: { password: localPass || '' }}
        )

        // Listen for authentication errors
        provider.on('status', ({ status }) => {
            if (status === 'connected' && localPass) {
                localStorage.setItem(`room-pass-${roomId}`, localPass)
            }
        })

        provider.on('connection-close', (event) => {
            if (event && event.code === 4001) {
                setPasswordRequired(true)
            }
        })

        providerRef.current = provider

        const sharedFiles = ydoc.getMap('files')
        sharedFilesRef.current = sharedFiles

        const timelineArray = ydoc.getArray('session_events')
        timelineRef.current = timelineArray

        const syncTimeline = () => {
            setTimelineEvents(timelineArray.toArray())
        }
        timelineArray.observe(syncTimeline)

        // Track sync status
        let isSyncedLocal = false

        const syncFiles = () => {
            try {
                const filesMap = sharedFiles.toJSON()
                const fileKeys = Object.keys(filesMap)
                
                if (fileKeys.length === 0) {
                    const urlParams = new URLSearchParams(window.location.search)
                    const startLang = urlParams.get('lang') || 'javascript'
                    let ext = 'js'
                    if (startLang === 'python') ext = 'py'
                    else if (startLang === 'java') ext = 'java'
                    else if (startLang === 'cpp') ext = 'cpp'
                    else if (startLang === 'html') ext = 'html'
                    else if (startLang === 'css') ext = 'css'
                    
                    const initialFile = `main.${ext}`
                    sharedFiles.set(initialFile, { language: startLang })
                    setActiveFile(initialFile)
                    setOpenFiles([initialFile])
                } else {
                    if (!fileKeys.includes(activeFile)) {
                        setActiveFile(fileKeys[0])
                        setOpenFiles([fileKeys[0]])
                    } else if (openFiles.length === 0) {
                        setOpenFiles([activeFile])
                    }
                }
                setFiles(filesMap)
            } catch (e) {
                console.error("syncFiles error:", e)
            }
        }

        sharedFiles.observe(syncFiles)

        provider.on('status', ({ status }) => {
            const isConn = status === 'connected'
            setConnected(isConn)
            if (isConn) {
                setSyncStatus('synced')
                setPasswordRequired(false)
            }
        })

        provider.on('sync', (isSynced) => {
            if (isSynced !== false) {
                isSyncedLocal = true
                setSyncStatus('synced')
                syncFiles()
                syncTimeline()
            }
        })

        // Initial check for existing connection/sync
        setConnected(provider.wsconnected)
        if (provider.synced) {
            isSyncedLocal = true
            setSyncStatus('synced')
            syncFiles()
            syncTimeline()
        }
        
        // Finalize initialization
        setYjsReady(true)

        return () => {
            provider.destroy()
            ydoc.destroy()
            setYjsReady(false)
        }
    }, [roomId])

    // Synchronize awareness metadata (name, color)
    useEffect(() => {
        if (yjsReady && username && providerRef.current) {
            const awareness = providerRef.current.awareness
            const currentState = awareness.getLocalState()
            
            if (!currentState?.user || currentState.user.name !== username) {
                awareness.setLocalStateField('user', {
                    name: username,
                    color: currentState?.user?.color || '#' + Math.floor(Math.random() * 16777215).toString(16),
                })
            }
        }
    }, [yjsReady, username])

    // Update global users list and handle Follow-Me
    useEffect(() => {
        if (!yjsReady || !providerRef.current) return

        const provider = providerRef.current
        
        const syncStates = () => {
            const states = provider.awareness.getStates()
            
            // 1. Update Users List
            const userList = []
            let leaderState = null
            let latestLeaderTime = 0
            
            states.forEach((state, clientId) => {
                if (state.user) {
                    userList.push({
                        clientId,
                        name: state.user.name,
                        color: state.user.color,
                        isTyping: !!state.isTyping,
                        isCurrentUser: clientId === provider.awareness.clientID,
                        activeFile: state.activeFile, // Track which file this person is in
                        currentLine: state.currentLine,
                        isMicOn: !!state.isMicOn,
                        isLeader: !!state.isLeader
                    })
                }
                
                // Track leader for Follow-Me (Last-Leader-Wins logic)
                if (state.isLeader && clientId !== provider.awareness.clientID) {
                    if (state.leaderTimestamp > latestLeaderTime) {
                        leaderState = state
                        latestLeaderTime = state.leaderTimestamp
                    }
                }
            })
            
            setUsers(userList)

            // 2. Handle Follow-Me if matching conditions
            if (leaderState && !isLeader) {
                // If the person we are following is FOLLOWING someone else, follow THAT person instead (depth 2)
                // This handles the A -> B -> C follow chain
                const statesArray = Array.from(states.values())
                const leaderOfLeader = statesArray.find(s => s.user?.name === leaderState.user?.name && s.isFollowing)
                
                const targetState = leaderOfLeader || leaderState // Follow the leader's leader if one exists, otherwise follow the leader
                
                if (targetState.activeFile && targetState.activeFile !== activeFile) {
                    setActiveFile(targetState.activeFile)
                    setLanguage(getLanguageFromExtension(targetState.activeFile))
                }
                if (targetState.currentLine && editorGetCodeRef.current?.scrollToLine) {
                    // Small timeout ensures the file has switched and Editor mounted/updated
                    setTimeout(() => {
                        editorGetCodeRef.current.scrollToLine(targetState.currentLine)
                    }, 100)
                }
            }
        }

        provider.awareness.on('change', syncStates)
        syncStates() // Initial sync

        return () => {
            provider.awareness.off('change', syncStates)
        }
    }, [yjsReady, isLeader, activeFile]) // Re-run when these change to avoid stale closures

    useEffect(() => {
        if (yjsReady && username) {
             // Delay join event slightly to ensure metadata is shared
             const timer = setTimeout(() => recordEvent('join'), 1500)
             
             // Check for mobile devices
             const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768
             if (isMobile) {
                setTimeout(() => {
                    showToast('📱 Desktop recommended for the best experience', 'info')
                }, 3000)
             }

             return () => clearTimeout(timer)
        }
    }, [yjsReady, username, recordEvent])

    const [nameInput, setNameInput] = useState('')
    const [showNameModal, setShowNameModal] = useState(!localStorage.getItem('username'))

    // Save username
    useEffect(() => {
        if (username) {
            localStorage.setItem('username', username)
        }
    }, [username])

    const handleSetName = (e) => {
        e.preventDefault()
        const name = nameInput.trim()
        if (name) {
            setShowNameModal(false) // Close modal immediately to prevent double-submit
            setUsername(name)
        }
    }

    const showToast = useCallback((message, type = 'success') => {
        setToast({ message, type })
    }, [])

    // Join/Leave notifications - optimized for multiple users
    useEffect(() => {
        const prev = prevUsersRef.current
        if (prev.length > 0) {
            const newUsers = users.filter(u => !prev.find(p => p.clientId === u.clientId))
            if (newUsers.length > 0) {
                if (newUsers.length > 2) {
                    showToast(`🟢 ${newUsers.length} developers joined the room`, 'info')
                } else {
                    newUsers.forEach(u => {
                        if (!u.isCurrentUser) showToast(`🟢 ${u.name} joined the room`, 'info')
                    })
                }
            }

            const leftUsers = prev.filter(p => !users.find(u => u.clientId === p.clientId))
            if (leftUsers.length > 0) {
                if (leftUsers.length > 2) {
                    showToast(`🔴 ${leftUsers.length} developers left the room`, 'info')
                } else {
                    leftUsers.forEach(u => {
                        if (!u.isCurrentUser) showToast(`🔴 ${u.name} left the room`, 'info')
                    })
                }
            }
        }
        prevUsersRef.current = [...users]
    }, [users, showToast])

    const copyRoomLink = useCallback(() => {
        const link = `${window.location.origin}/room/${roomId}`
        const invitation = `Hey! Join ${username || 'me'} for a collaborative coding session on CodeSync 🚀\n\nRoom Link: ${link}`

        navigator.clipboard.writeText(invitation).then(() => {
            showToast('Invitation copied to clipboard!')
        }).catch(() => {
            const textArea = document.createElement('textarea')
            textArea.value = invitation
            document.body.appendChild(textArea)
            textArea.select()
            document.execCommand('copy')
            document.body.removeChild(textArea)
            showToast('Invitation copied to clipboard!')
        })
    }, [roomId, showToast, username])

    const copyLinkOnly = useCallback(() => {
        const link = `${window.location.origin}/room/${roomId}`
        navigator.clipboard.writeText(link).then(() => {
            showToast('Link copied! ✔')
        }).catch(() => {
            const textArea = document.createElement('textarea')
            textArea.value = link
            document.body.appendChild(textArea)
            textArea.select()
            document.execCommand('copy')
            document.body.removeChild(textArea)
            showToast('Link copied! ✔')
        })
    }, [roomId, showToast])

    const handleLeaveRoom = useCallback(() => {
        navigate('/')
    }, [navigate])

    // Simulate sync status
    useEffect(() => {
        const interval = setInterval(() => {
            if (connected) setSyncStatus('synced')
        }, 5000)
        return () => clearInterval(interval)
    }, [connected])

    // Broadcast leader, voice and file status
    useEffect(() => {
        if (providerRef.current) {
            providerRef.current.awareness.setLocalStateField('isLeader', isLeader)
            providerRef.current.awareness.setLocalStateField('isMicOn', micActive)
            providerRef.current.awareness.setLocalStateField('activeFile', activeFile) // Shared awareness of where everyone is
            providerRef.current.awareness.setLocalStateField('leaderTimestamp', isLeader ? Date.now() : 0)
        }
    }, [roomId, activeFile, ydocRef, providerRef, vimMode, fontSize, lineWrapping, isLeader, micActive])

    const toggleVim = useCallback(() => {
        setVimMode(prev => {
            const newVal = !prev
            localStorage.setItem('vimMode', newVal)
            showToast(`Vim Mode ${newVal ? 'Enabled' : 'Disabled'}`, 'info')
            return newVal
        })
    }, [showToast])

    const exportToGist = useCallback(async () => {
        const code = editorGetCodeRef.current?.getCode() || ''
        if (!code.trim()) return showToast('No code to export!', 'error')

        try {
            const response = await fetch('https://api.github.com/gists', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    description: `CodeSync Export - ${activeFile}`,
                    public: true,
                    files: { [activeFile]: { content: code } }
                })
            })
            const data = await response.json()
            if (data.html_url) {
                window.open(data.html_url, '_blank')
                showToast('Exported to GitHub Gist!', 'success')
            }
        } catch (e) {
            showToast('Failed to export to Gist', 'error')
        }
    }, [activeFile, showToast])

    // ===== File Explorer Handlers =====
    const handleFileSelect = useCallback((filename) => {
        if (filename.endsWith('/')) return // Don't open folders as tabs
        
        setActiveFile(filename)
        const lang = getLanguageFromExtension(filename)
        setLanguage(lang)
        
        // Tab management
        setOpenFiles(prev => {
            if (prev.includes(filename)) return prev
            return [...prev, filename]
        })
        
        recordEvent('file', { file: filename })
    }, [recordEvent])

    const closeTab = useCallback((e, filename) => {
        e.stopPropagation()
        setOpenFiles(prev => {
            const index = prev.indexOf(filename)
            const nextTabs = prev.filter(f => f !== filename)
            
            if (activeFile === filename && nextTabs.length > 0) {
                const nextTab = nextTabs[index] || nextTabs[index - 1]
                if (nextTab) {
                    setActiveFile(nextTab)
                    setLanguage(getLanguageFromExtension(nextTab))
                }
            }
            return nextTabs
        })
    }, [activeFile])

    const handleFileCreate = useCallback((filename) => {
        if (!sharedFilesRef.current) return

        if (sharedFilesRef.current.has(filename)) {
            showToast(`File "${filename}" already exists`, 'error')
            return
        }

        const lang = getLanguageFromExtension(filename)
        sharedFilesRef.current.set(filename, { language: lang })

        // Don't set active file if it's a folder
        if (!filename.endsWith('/')) {
            setActiveFile(filename)
            setLanguage(lang)
        }
        showToast(`Created ${filename}`, 'success')
    }, [showToast])

    const handleFileDelete = useCallback((filename) => {
        if (!sharedFilesRef.current) return

        const currentFiles = sharedFilesRef.current.toJSON()
        const keys = Object.keys(currentFiles)

        // Perform atomic deletion via Yjs transaction
        ydocRef.current.transact(() => {
            if (filename.endsWith('/')) {
                const children = keys.filter(k => k.startsWith(filename))
                const targets = children.includes(filename) ? children : [...children, filename]
                
                targets.forEach(child => {
                    if (sharedFilesRef.current.has(child)) {
                        sharedFilesRef.current.delete(child)
                    }
                })
                showToast(`Deleted folder ${filename}`, 'info')
            } else {
                sharedFilesRef.current.delete(filename)
                showToast(`Deleted ${filename}`, 'info')
            }
        })

        // Reset selected path if it was inside the deleted hierarchy
        if (selectedPath === filename || (filename.endsWith('/') && selectedPath?.startsWith(filename))) {
            setSelectedPath(null)
        }

        // Update active file if it was deleted or inside a deleted folder
        const wasActiveDeleted = activeFile === filename || (filename.endsWith('/') && activeFile.startsWith(filename))
        
        if (wasActiveDeleted) {
            // Get fresh keys after deletion
            const remainingKeys = Object.keys(sharedFilesRef.current.toJSON())
            if (remainingKeys.length > 0) {
                // Find next suitable file (prefer non-folders)
                const nextFile = remainingKeys.find(k => !k.endsWith('/')) || remainingKeys[0]
                setActiveFile(nextFile)
                setLanguage(getLanguageFromExtension(nextFile))
            } else {
                // If everything is gone, the syncFiles effect will handle main.js recreation
                setActiveFile('main.js')
            }
        }
    }, [activeFile, selectedPath, showToast])

    const handleFileRename = useCallback((oldName, newName) => {
        if (!sharedFilesRef.current) return

        if (sharedFilesRef.current.has(newName)) {
            showToast(`"${newName}" already exists`, 'error')
            return
        }

        const currentFiles = sharedFilesRef.current.toJSON()
        
        // Handle folder rename
        if (oldName.endsWith('/')) {
            const finalNewName = newName.endsWith('/') ? newName : `${newName}/`
            const targets = Object.keys(currentFiles).filter(k => k.startsWith(oldName))
            
            ydocRef.current.transact(() => {
                targets.forEach(oldPath => {
                    const relativePath = oldPath.slice(oldName.length)
                    const newPath = finalNewName + relativePath
                    const data = sharedFilesRef.current.get(oldPath)
                    sharedFilesRef.current.delete(oldPath)
                    sharedFilesRef.current.set(newPath, data)
                    
                    if (activeFile === oldPath) {
                        setActiveFile(newPath)
                        setLanguage(getLanguageFromExtension(newPath))
                    }
                })
            })
            showToast(`Renamed folder to ${finalNewName}`, 'success')
            return
        }

        // Handle single file rename - Atomic transaction
        ydocRef.current.transact(() => {
            const fileData = sharedFilesRef.current.get(oldName)
            sharedFilesRef.current.set(newName, fileData)
            sharedFilesRef.current.delete(oldName)
        })

        if (activeFile === oldName) {
            setActiveFile(newName)
            setLanguage(getLanguageFromExtension(newName))
        }
        showToast(`Renamed to ${newName}`, 'success')
    }, [activeFile, showToast])

    // ===== Version History Handlers =====
    const handleSnapshot = useCallback((message = '') => {
        const code = editorGetCodeRef.current?.getCode() || ''
        if (!code.trim()) return showToast('No code to export!', 'error') // Added check for empty code
        const newVersion = {
            id: nanoid(8),
            timestamp: Date.now(),
            content: code,
            author: username,
            file: activeFile,
            message: message || `Snapshot at ${new Date().toLocaleTimeString()}`
        }
        setVersions(prev => [newVersion, ...prev])
        showToast('Commit saved!', 'success')
    }, [username, activeFile, showToast])

    const handleRestore = useCallback((version) => {
        if (editorGetCodeRef.current?.setCode) {
            editorGetCodeRef.current.setCode(version.content)
            showToast(`⏪ Restored to Version ${versions.indexOf(version) >= 0 ? versions.length - versions.indexOf(version) : ''}`, 'success')
        }
    }, [versions, showToast])

    // Auto-snapshot every 2 minutes
    useEffect(() => {
        if (!connected) return
        const interval = setInterval(() => {
            const code = editorGetCodeRef.current?.getCode() || ''
            if (code.trim()) {
                const lastVersion = versions[0]
                if (!lastVersion || lastVersion.content !== code) {
                    setVersions(prev => [{
                        id: nanoid(8),
                        timestamp: Date.now(),
                        content: code,
                        author: 'Auto-save',
                        file: activeFile,
                    }, ...prev].slice(0, 50)) // Keep max 50 versions
                }
            }
        }, 120000) // Auto-save every 2 min
        return () => clearInterval(interval)
    }, [connected, activeFile, versions])

    // Close other panels when opening one
    const toggleExplorer = useCallback(() => {
        setExplorerOpen(prev => !prev)
    }, [])

    const toggleAI = useCallback(() => {
        const nextState = !aiOpen
        setAiOpen(nextState)
        if (nextState) {
            setHistoryOpen(false)
            setTimelineOpen(false)
            setChatOpen(false)
            recordEvent('ai')
        }
    }, [aiOpen, recordEvent])

    const toggleHistory = useCallback(() => {
        const nextState = !historyOpen
        setHistoryOpen(nextState)
        if (nextState) {
            setAiOpen(false)
            setTimelineOpen(false)
            setChatOpen(false)
        }
    }, [historyOpen])

    const toggleTimeline = useCallback(() => {
        const nextState = !timelineOpen
        setTimelineOpen(nextState)
        if (nextState) {
            setAiOpen(false)
            setHistoryOpen(false)
            setChatOpen(false)
            setSearchOpen(false)
        }
    }, [timelineOpen])

    const toggleSearch = useCallback(() => {
        setSearchOpen(prev => !prev)
    }, [])

    useEffect(() => {
        try {
            const savedName = localStorage.getItem('username')
            if (savedName) setUsername(savedName)
        } catch (e) {}

        try {
            const recent = JSON.parse(localStorage.getItem('codesync-recent-rooms') || '[]')
            if (Array.isArray(recent)) setRecentRooms(recent)
        } catch (e) {
            setRecentRooms([])
        }
    }, [])

    const handleSearchHighlight = useCallback((filename, line) => {
        setActiveFile(filename)
        setLanguage(getLanguageFromExtension(filename))
        setSearchOpen(false)
        
        // Wait for file switch and then scroll
        setTimeout(() => {
            if (editorGetCodeRef.current?.scrollToLine) {
                editorGetCodeRef.current.scrollToLine(line)
            }
        }, 100)
    }, [])

    const handleRunCode = useCallback(() => {
        if (editorGetCodeRef.current?.getCode) {
            const code = editorGetCodeRef.current.getCode()
            // We trigger run by using a ref if needed, but the Run button usually does it.
            // Let's assume there's a way to click the run button or trigger its logic.
            // Actually, I can just find the run button in the DOM or trigger the code runner.
            // For now, let's just show a toast if we can't easily trigger it.
            const btn = document.getElementById('run-code-btn')
            if (btn) btn.click()
        }
    }, [])

    const commands = [
        { label: 'Run Program', category: 'Execution', icon: <Play size={16} />, shortcut: 'F5', action: handleRunCode },
        { label: 'New File', category: 'Project', icon: <Plus size={16} />, shortcut: 'Ctrl+N', action: () => { const name = prompt('Enter file name:'); if (name?.trim()) handleFileCreate(name.trim()); } },
        { label: 'Switch Language: JavaScript', category: 'Language', icon: <Code size={16} />, action: () => setLanguage('javascript') },
        { label: 'Switch Language: Python', category: 'Language', icon: <Code size={16} />, action: () => setLanguage('python') },
        { label: 'Switch Language: Java', category: 'Language', icon: <Code size={16} />, action: () => setLanguage('java') },
        { label: 'Switch Language: C++', category: 'Language', icon: <Code size={16} />, action: () => setLanguage('cpp') },
        { label: 'Theme: Dark', category: 'Appearance', icon: <Palette size={16} />, action: () => setTheme('dark') },
        { label: 'Theme: Light', category: 'Appearance', icon: <Palette size={16} />, action: () => setTheme('light') },
        { label: 'Theme: Dracula', category: 'Appearance', icon: <Palette size={16} />, action: () => setTheme('dracula') },
        { label: 'Theme: Solarized', category: 'Appearance', icon: <Palette size={16} />, action: () => setTheme('solarized') },
        { label: 'Toggle AI Assistant', category: 'View', icon: <Bot size={16} />, action: toggleAI },
        { label: 'Toggle Chat', category: 'View', icon: <MessageSquare size={16} />, action: () => setChatOpen(!chatOpen) },
        { label: 'Toggle Explorer', category: 'View', icon: <Settings size={16} />, action: toggleExplorer },
        { label: 'Toggle Session Replay', category: 'View', icon: <History size={16} />, action: toggleTimeline },
    ]

    useEffect(() => {
        const handleCmdPaletteShortcut = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'P') {
                e.preventDefault()
                setCommandPaletteOpen(prev => !prev)
            }
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'F') {
                e.preventDefault()
                setSearchOpen(prev => !prev)
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 'm') {
                e.preventDefault()
                toggleVim()
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                e.preventDefault()
                handleSnapshot()
            }
        }
        const handleGlobalClick = (e) => {
            if (!e.target.closest('.tools-dropdown-wrapper')) {
                setToolsOpen(false)
            }
        }
        window.addEventListener('click', handleGlobalClick)
        window.addEventListener('keydown', handleCmdPaletteShortcut)
        return () => {
            window.removeEventListener('click', handleGlobalClick)
            window.removeEventListener('keydown', handleCmdPaletteShortcut)
        }
    }, [])




    const handleExecutionUpdate = useCallback((update) => {
        setSharedExecution(update)
        // Record successful execution event
        if (update.type === 'exit' && (update.code === 0 || update.status === 'completed')) {
            recordEvent('run', { lang: update.language || language })
        }
    }, [recordEvent, language])

    // If Yjs isn't ready, show loading
    if (!yjsReady) {
        return (
            <div className="room-page">
                <div className="editor-loading">
                    <div className="spinner"></div>
                    <p>Initializing CodeSync Engine...</p>
                </div>
            </div>
        )
    }


    return (
        <div className={`room-page ${chatOpen ? 'chat-open' : ''} ${explorerOpen ? 'explorer-open' : ''} ${aiOpen ? 'ai-open' : ''} ${timelineOpen ? 'timeline-open' : ''}`}>
            {/* Global Command Palette */}
            <CommandPalette
                isOpen={commandPaletteOpen}
                onClose={() => setCommandPaletteOpen(false)}
                commands={commands}
            />
            {/* ===== Top Bar ===== */}
            <header className="room-header">
                {/* 1. Navigation Section */}
                <div className="header-section navigation-section">
                    <button 
                        className="btn-nav" 
                        onClick={handleLeaveRoom} 
                        title="Back to Home (Esc)"
                    >
                        <ArrowLeft size={18} />
                    </button>
                    
                    <div className="header-brand" onClick={() => navigate('/')}>
                        <div className="brand-logo-mini">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#818cf8" strokeWidth="2.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2z"></path></svg>
                        </div>
                        <span className="brand-name">Code<span className="brand-accent">Sync</span></span>
                    </div>

                    <div className="separator-v"></div>

                    <div className="room-context">
                        <span className="context-label">Room:</span>
                        <span className="room-id-display">{roomId}</span>
                    </div>
                </div>

                <div className="separator-v main-sep"></div>

                {/* 2. Editor Controls Section */}
                <div className="header-section editor-controls-section">
                    <div className="active-file-indicator" title="Current Active File">
                        <Code size={14} className="file-icon" />
                        <span className="active-file-name">{activeFile}</span>
                        {isLeader && <span className="leader-dot" title="You are the leader"></span>}
                    </div>

                    <div className="control-group">
                        <LanguageSelector
                            value={language}
                            onChange={(e) => setLanguage(e.target.value)}
                            minimal={true}
                        />

                        <CodeRunner
                            language={language}
                            getCode={() => editorGetCodeRef.current?.getCode()}
                            onResult={(result) => editorGetCodeRef.current?.broadcastExecution(result)}
                            sharedResult={sharedExecution}
                            provider={providerRef.current}
                        />
                    </div>
                </div>

                <div className="separator-v main-sep"></div>

                {/* 3. Collaboration Section */}
                <div className="header-section collaboration-section">
                    <CursorPresence users={users} />
                    
                    <div className="collab-actions">
                        <button 
                            className={`btn-collab ${timelineOpen ? 'active' : ''}`} 
                            onClick={toggleTimeline} 
                            title="Session Timeline / Replay"
                        >
                            <History size={16} />
                            <span className="btn-text">History</span>
                        </button>

                        <button 
                            className="btn-share-premium" 
                            onClick={copyRoomLink} 
                            title="Invite collaborators"
                        >
                            <Share size={14} />
                            <span>Share</span>
                        </button>

                        <button 
                            className={`btn-collab ${audioOpen ? 'active' : ''}`} 
                            onClick={() => setAudioOpen(!audioOpen)} 
                            title="Join Voice Channel"
                        >
                            {audioOpen ? <Mic size={16} color="#22c55e" /> : <MicOff size={16} />}
                            <span className="btn-text">Voice</span>
                        </button>

                        <button 
                            className={`btn-collab ${chatOpen ? 'active' : ''}`} 
                            onClick={() => setChatOpen(!chatOpen)} 
                            title="Team Chat"
                        >
                            <MessageSquare size={16} />
                            <span className="btn-text">Chat</span>
                        </button>
                    </div>
                </div>

                <div className="separator-v main-sep"></div>

                {/* 4. Settings & Tools Section */}
                <div className="header-section tools-section">
                    <div className="tools-dropdown-wrapper" style={{ marginRight: '8px' }}>
                        <button 
                            className={`btn-collab ${settingsOpen ? 'active' : ''}`} 
                            onClick={() => setSettingsOpen(!settingsOpen)}
                            title="Editor Settings"
                        >
                            <Settings size={16} />
                            <span className="btn-text">Settings</span>
                        </button>

                        {settingsOpen && (
                            <div className="settings-dropdown glass-card">
                                <div className="setting-item">
                                    <span className="setting-label">Font Size</span>
                                    <div className="font-controls">
                                        <button className="btn-small" onClick={() => { setFontSize(f => Math.max(10, f-1)); localStorage.setItem('fontSize', fontSize-1); }}>-</button>
                                        <span className="font-val">{fontSize}px</span>
                                        <button className="btn-small" onClick={() => { setFontSize(f => Math.min(32, f+1)); localStorage.setItem('fontSize', fontSize+1); }}>+</button>
                                    </div>
                                </div>
                                <div className="setting-item">
                                    <span className="setting-label">Line Wrap</span>
                                    <button 
                                        className={`toggle-switch ${lineWrapping ? 'on' : ''}`}
                                        onClick={() => { setLineWrapping(prev => { localStorage.setItem('lineWrapping', !prev); return !prev; }) }}
                                    >
                                        <div className="toggle-thumb"></div>
                                    </button>
                                </div>
                                <div className="setting-item">
                                    <span className="setting-label">Vim Mode</span>
                                    <button 
                                        className={`toggle-switch ${vimMode ? 'on' : ''}`}
                                        onClick={toggleVim}
                                    >
                                        <div className="toggle-thumb"></div>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="tools-dropdown-wrapper">
                        <button 
                            className={`btn-tools ${toolsOpen ? 'active' : ''}`}
                            onClick={() => setToolsOpen(!toolsOpen)}
                            title="Advanced Developer Tools"
                        >
                            <Layout size={18} />
                            <span>Tools</span>
                            <ChevronDown size={14} className={`chevron ${toolsOpen ? 'open' : ''}`} />
                        </button>

                        {toolsOpen && (
                            <div className="tools-dropdown glass-card">
                                <button className="tool-item" onClick={() => { toggleSearch(); setToolsOpen(false); }} title="Search (Ctrl + Shift + F)">
                                    <Search size={16} />
                                    <div className="tool-info">
                                        <span className="tool-label">Search</span>
                                        <span className="tool-kbd">Ctrl+Shift+F</span>
                                    </div>
                                </button>
                                
                                <button className="tool-item" onClick={() => { toggleHistory(); setToolsOpen(false); }} title="Browse Snapshots">
                                    <Clock size={16} />
                                    <div className="tool-info">
                                        <span className="tool-label">Versioning</span>
                                        <span className="tool-desc">View snapshots</span>
                                    </div>
                                </button>

                                <button className="tool-item" onClick={() => { toggleAI(); setToolsOpen(false); }} title="AI Pair Programmer">
                                    <Bot size={16} />
                                    <div className="tool-info">
                                        <span className="tool-label">AI Assistant</span>
                                        <span className="tool-desc">Smart suggestions</span>
                                    </div>
                                </button>

                                <button className="tool-item" onClick={() => { exportToGist(); setToolsOpen(false); }} title="Export code to GitHub">
                                    <Github size={16} />
                                    <div className="tool-info">
                                        <span className="tool-label">Export Gist</span>
                                        <span className="tool-desc">Save to GitHub</span>
                                    </div>
                                </button>

                                <button className="tool-item ai-premium-tool" onClick={() => { setAiOpen(true); setToolsOpen(false); recordEvent('ai_scan', { file: activeFile }); }} title="Deep AI Code Analysis">
                                    <Bot size={16} className="ai-icon-pulse" />
                                    <div className="tool-info">
                                        <span className="tool-label">AI Deep Scan</span>
                                        <span className="tool-desc">Analyze whole file</span>
                                    </div>
                                    <span className="badge-premium">AI</span>
                                </button>

                                <div className="tool-divider"></div>

                                <button className="tool-item" onClick={() => { setTheme(theme === 'dark' ? 'light' : 'dark'); setToolsOpen(false); }} title="Switch Theme">
                                    <Palette size={16} />
                                    <div className="tool-info">
                                        <span className="tool-label">Appearance</span>
                                        <span className="tool-desc">Change theme</span>
                                    </div>
                                </button>

                                <div className="tool-divider"></div>

                                <Link to="/docs" className="tool-item" style={{ textDecoration: 'none' }} title="View Platform Guide">
                                    <HelpCircle size={16} />
                                    <div className="tool-info">
                                        <span className="tool-label">Documentation</span>
                                        <span className="tool-desc">How to use CodeSync</span>
                                    </div>
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* ===== Main Content ===== */}
            <div className="main-content">
                {explorerOpen && (
                    <div className="sidebar-panel-content" style={{ width: '260px', minWidth: '260px', flexShrink: 0 }}>
                        <FileExplorer
                            isOpen={true}
                            onToggle={() => {}} 
                            files={files}
                            activeFile={activeFile}
                            users={users} 
                            selectedPath={selectedPath}
                            onPathSelect={setSelectedPath}
                            onFileSelect={handleFileSelect}
                            onFileCreate={handleFileCreate}
                            onFileDelete={handleFileDelete}
                            onFileRename={handleFileRename}
                        />
                    </div>
                )}

                <div className="main-editor-area" style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    {/* ===== FILE TABS BAR ===== */}
                    <div className="editor-tabs-bar">
                        {openFiles.map(file => (
                            <div 
                                key={file} 
                                className={`editor-tab ${activeFile === file ? 'active' : ''}`}
                                onClick={() => handleFileSelect(file)}
                                title={file}
                            >
                                <div className="tab-indicator" />
                                <Code size={12} className="tab-icon" />
                                <span className="tab-name">{file.split('/').pop()}</span>
                                <button className="tab-close" onClick={(e) => closeTab(e, file)}>
                                    <Plus size={12} style={{ transform: 'rotate(45deg)' }} />
                                </button>
                            </div>
                        ))}
                        {openFiles.length === 0 && (
                            <div className="no-tabs-message">
                                <Code size={14} />
                                <span>Select a file to start coding</span>
                            </div>
                        )}
                    </div>

                    {/* ===== EDITOR BREADCRUMBS ===== */}
                    <div className="editor-breadcrumbs">
                        {activeFile && openFiles.includes(activeFile) ? (
                            String(activeFile).split('/').map((part, index, array) => (
                                <span key={index} className="breadcrumb-item">
                                    <span className="breadcrumb-text">{part}</span>
                                    {index < array.length - 1 && <span className="breadcrumb-sep">/</span>}
                                </span>
                            ))
                        ) : (
                            <span className="breadcrumb-item">
                                <span className="breadcrumb-text">Dashboard</span>
                            </span>
                        )}
                    </div>


                    <main className="editor-area" style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column' }}>
                        {openFiles.length > 0 && activeFile ? (
                            yjsReady && (
                                <Editor
                                    ydoc={ydocRef.current}
                                    provider={providerRef.current}
                                    roomId={roomId}
                                    username={username}
                                    language={language}
                                    activeFile={activeFile}
                                    theme={theme}
                                    vimMode={vimMode}
                                    fontSize={fontSize}
                                    lineWrapping={lineWrapping}
                                    users={users}
                                    onLanguageChange={setLanguage}
                                    onConnectionChange={setConnected}
                                    onExecutionUpdate={setSharedExecution}
                                    onGetCodeRef={(ref) => { editorGetCodeRef.current = ref }}
                                    onChange={handleCodeChange}
                                />
                            )
                        ) : (
                            <div className="welcome-dashboard">
                                <div className="welcome-content">
                                    <div className="welcome-logo">
                                        <div style={{ color: 'var(--color-primary)', fontSize: '48px' }}>⚡</div>
                                    </div>
                                    <h1>Welcome to CodeSync</h1>
                                    <p>The real-time collaborative IDE for modern teams.</p>
                                    
                                    <div className="welcome-actions">
                                        <button className="welcome-btn" onClick={() => handleFileCreate()}>
                                            <span>Create New File</span>
                                        </button>
                                        <button className="welcome-btn" onClick={() => setExplorerOpen(true)}>
                                            <span>Browse Files</span>
                                        </button>
                                    </div>
                                    
                                    <div className="welcome-recent">
                                        <h3>Recent Sessions</h3>
                                        <div className="recent-list">
                                            {(recentRooms || []).slice(0, 3).map(rid => (
                                                <Link key={rid} to={`/room/${rid}`} className="recent-item">
                                                    <span>{rid}</span>
                                                </Link>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </main>
                </div>

                {(aiOpen || chatOpen || timelineOpen || historyOpen) && (
                    <div className="sidebar-container" style={{ width: '380px', minWidth: '380px', flexShrink: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                        {aiOpen && (
                            <AIPanel
                                isOpen={true}
                                onToggle={toggleAI}
                                getCode={() => editorGetCodeRef.current?.getCode()}
                                getSelection={() => editorGetCodeRef.current?.getSelection()}
                                language={language}
                                activeFile={activeFile}
                            />
                        )}
                        {historyOpen && (
                            <VersionHistory
                                isOpen={true}
                                onToggle={toggleHistory}
                                versions={versions}
                                onRestore={handleRestore}
                                onSnapshot={handleSnapshot}
                            />
                        )}
                        {timelineOpen && (
                            <SessionTimeline
                                isOpen={true}
                                onToggle={toggleTimeline}
                                events={timelineEvents}
                            />
                        )}
                        {chatOpen && (
                            <ChatPanel
                                roomId={roomId}
                                username={username}
                                isOpen={true}
                                onToggle={() => setChatOpen(false)}
                            />
                        )}
                    </div>
                )}

                <SearchPanel 
                    isOpen={searchOpen} 
                    onToggle={toggleSearch} 
                    sharedFiles={sharedFilesRef.current}
                    onFileHighlight={handleSearchHighlight}
                />
            </div>
            {/* ===== Detailed Status Bar ===== */}
            {/* ===== Modern Status Bar ===== */}
            <footer className="status-bar-pro">
                <div className="status-left">
                    <div className={`status-pill ${connected ? 'status-online' : 'status-offline'}`}>
                        <div className="status-indicator"></div>
                        <span>{connected ? 'Connected' : 'Reconnecting...'}</span>
                    </div>
                    
                    <div className="status-group">
                        <div className="status-info-item" title="Real-time sync status">
                            <Zap size={12} fill={connected ? "#22c55e" : "none"} color={connected ? "#22c55e" : "#94a3b8"} />
                            <span>Synced</span>
                        </div>
                        <div className="status-info-item" title="Current language">
                            <span>{language.toUpperCase()}</span>
                        </div>
                        <div className="status-info-item" title="Active working file">
                            <Save size={12} />
                            <span>{activeFile}</span>
                        </div>
                        {vimMode && (
                            <div className="status-info-item vim-badge" title="Vim Mode is Active">
                                <span className="badge-text">VIM</span>
                            </div>
                        )}
                        <div className="status-info-item separator-dot"></div>
                        <div className="status-info-item" title="Code Statisitcs">
                            <span>Line {codeStats.lines}, Col {codeStats.chars}</span>
                        </div>
                    </div>
                </div>

                <div className="status-right">
                    <div className="status-group">
                        <div className="status-info-item" title="Active users in this room">
                            <Users size={12} />
                            <span>{users.length} Users</span>
                        </div>
                        <div className="status-info-item hide-mobile" title="Automatic cloud saving enabled">
                            <CheckCircle size={12} />
                            <span>Auto-save</span>
                        </div>
                        <div className="status-info-item" title="CRDT conflict-free resolution active">
                            <Palette size={12} />
                            <span>CRDT Sync</span>
                        </div>
                        <div className="status-info-item hide-mobile">
                            <span>UTF-8</span>
                        </div>
                    </div>
                </div>
            </footer>

            {/* Join Name Modal (for invited users) */}
            {showNameModal && (
                <div className="modal-overlay">
                    <div className="modal glass-card" style={{ maxWidth: '380px' }}>
                        <div className="modal-header">
                            <h2>Enter Your Name</h2>
                        </div>
                        <form onSubmit={handleSetName} className="modal-body">
                            <p className="text-sm mb-2" style={{ color: 'var(--text-secondary)' }}>
                                You've been invited to join <strong>{roomId}</strong>. Please enter your name to start coding.
                            </p>
                            <input
                                type="text"
                                className="input-field"
                                placeholder="Your Name..."
                                value={nameInput}
                                onChange={(e) => setNameInput(e.target.value)}
                                autoFocus
                                required
                            />
                            <button type="submit" className="btn-primary" style={{ width: '100%' }}>
                                Join Session
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Toast */}
            {toast && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast(null)}
                />
            )}

            <AudioChat 
                roomId={roomId} 
                username={username} 
                provider={providerRef.current}
                isOpen={audioOpen} 
                onClose={() => setAudioOpen(false)} 
            />
            
            {/* Password Modal */}
            {passwordRequired && (
                <div className="modal-overlay">
                    <div className="modal glass-card" style={{ maxWidth: '380px' }}>
                        <div className="modal-header">
                            <h2>🔐 Room Protected</h2>
                        </div>
                        <form onSubmit={(e) => { 
                            e.preventDefault(); 
                            localStorage.setItem(`room-pass-${roomId}`, passInput);
                            window.location.reload();
                        }}>
                            <p style={{ fontSize: '0.85rem', color: '#94a3b8', marginBottom: '16px' }}>
                                This room requires a password to enter.
                            </p>
                            <div style={{ position: 'relative' }}>
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    className="input-field"
                                    style={{ paddingRight: '44px' }}
                                    placeholder="Enter room password"
                                    value={passInput}
                                    onChange={(e) => setPassInput(e.target.value)}
                                    autoFocus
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
                            <div className="modal-actions">
                                <button type="submit" className="btn-primary" style={{ width: '100%', marginTop: '12px' }}>
                                    Join Room
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default RoomPage
