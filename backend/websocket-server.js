import { WebSocketServer } from 'ws'
import http from 'http'
import { v4 as uuidv4 } from 'uuid'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const Y = require('yjs')
const { LeveldbPersistence } = require('y-leveldb')
import { runCode, sendInput, killProcess } from './executor.js'

const { setupWSConnection, setPersistence } = require('y-websocket/bin/utils')

// Initialize Persistence
const persistence = new LeveldbPersistence('./storage')
setPersistence({
    bindState: async (roomName, ydoc) => {
        const persistedYdoc = await persistence.getYDoc(roomName)
        const newUpdates = Y.encodeStateAsUpdate(persistedYdoc)
        Y.applyUpdate(ydoc, newUpdates)
        ydoc.on('update', (update) => {
            persistence.storeUpdate(roomName, update)
        })
    },
    writeState: (roomName, ydoc) => {
        // We already store updates incrementally in bindState
        return Promise.resolve()
    }
})

const PORT = process.env.PORT || 1234
const HOST = process.env.HOST || '0.0.0.0'

const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

    if (req.method === 'OPTIONS') {
        res.writeHead(204)
        res.end()
        return
    }

    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ status: 'active', server: 'CodeSync-Hybrid-v4' }))
})

const wss = new WebSocketServer({ server })

// ===== Room Metadata & Security =====
const roomPasswords = new Map() // roomName -> password (or "" if unprotected)

// ===== WebSocket Handlers =====
wss.on('connection', (ws, req) => {
    ws.id = uuidv4()
    
    // Parse room and password from URL
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
    const roomName = url.pathname.slice(1) || 'default'
    const providedPassword = url.searchParams.get('password') || ''
    
    // Check password protection
    if (roomPasswords.has(roomName)) {
        const expected = roomPasswords.get(roomName)
        if (expected && expected !== providedPassword) {
            console.log(`⚠️ Unauthorized access attempt to room: ${roomName}`)
            ws.send(JSON.stringify({ type: 'auth-error', message: 'Invalid or missing room password' }))
            ws.close(4001, 'Password required')
            return
        }
    } else {
        // Set password for new room
        roomPasswords.set(roomName, providedPassword)
        if (providedPassword) {
            console.log(`🔐 Password set for room: ${roomName}`)
        } else {
            console.log(`🔓 Room ${roomName} is open (no password)`)
        }
    }

    console.log(`👤 New client ${ws.id} joined room: ${roomName}`)

    // 1. Initialize official y-websocket sync logic
    setupWSConnection(ws, req)

    // 2. Add our custom JSON-based execution listeners
    // We wrap the message handler to preserve our existing exec features.
    ws.on('message', (message, isBinary) => {
        if (!isBinary) {
            try {
                const msg = JSON.parse(message.toString())
                
                if (msg.type === 'exec-run') {
                    runCode(msg.payload.language, msg.payload.code, ws)
                } else if (msg.type === 'exec-input') {
                    sendInput(ws.id, msg.payload)
                } else if (msg.type === 'exec-stop') {
                    killProcess(ws.id)
                }
            } catch (e) {
                // Not JSON or other message, ignore here as y-websocket handles its own
            }
        }
    })

    ws.on('close', () => {
        killProcess(ws.id) // Cleanup running processes for this user
        console.log(`❌ Client ${ws.id} disconnected`)
    })
})

const shutdown = () => {
    console.log('\n🛑 Server shutting down...')
    wss.clients.forEach((c) => c.close())
    server.close(() => process.exit(0))
}

process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)

server.listen(PORT, HOST, () => {
    console.log(`
  🚀-------------------------------------------------🚀
     CodeSync Hybrid Server (Sync+Exec) Online
     Listening on ${HOST}:${PORT}
  🚀-------------------------------------------------🚀
    `)
})
