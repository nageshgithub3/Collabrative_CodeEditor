# CodeSync - Collaborative Code Editor

A real-time, browser-based collaborative code editor built with React, CodeMirror 6, and Yjs CRDT.

## Features

- ⚡ **Real-time Sync**: Simultaneous editing with < 100ms latency.
- 👥 **User Presence**: Live cursor positions with username and colors.
- 🎨 **Syntax Highlighting**: Supports JS, Python, Java, C++, HTML, and CSS.
- 🔗 **Room-based**: Create or join rooms via unique shareable IDs.
- 🛡️ **Conflict-free**: Powered by Yjs CRDT for zero-conflict merging.
- 💎 **Premium UI**: Modern dark theme with glassmorphism and animations.

## Tech Stack

- **Frontend**: React.js 19 (Vite)
- **Editor**: CodeMirror 6
- **Synchronization**: Yjs (CRDT)
- **WebSocket**: y-websocket (Custom Relay Server)
- **Styling**: Tailwind CSS v4

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Locally
You need to start both the WebSocket server and the frontend.

**Option A: Single Command**
```bash
npm run dev:all
```

**Option B: Separate Terminals**
```bash
# Terminal 1: WebSocket Backend
npm run server

# Terminal 2: Vite Frontend
npm run dev
```

### 3. Open the App
Go to `http://localhost:5173` in your browser.

## Project Structure

```text
├── backend
│   └── websocket-server.js  # Node.js relay server
├── src
│   ├── components
│   │   ├── Editor.jsx       # Main CodeMirror component
│   │   └── CursorPresence.jsx # Global user presence
│   ├── pages
│   │   ├── RoomPage.jsx     # Individual editor room
│   │   └── App.jsx          # Landing page
│   ├── index.css            # Global design system
│   └── main.jsx             # Routing & entry point
├── .env                     # App configuration
└── package.json
```

## How it Works

1. **CRDT (Conflict-free Replicated Data Type)**: The application uses Yjs to treat the code document as a shared data structure. Every character typed is an operation that can be merged without conflicts.
2. **Awareness Protocol**: User cursors and names are synchronized via the Yjs awareness protocol, allowing users to see exactly what others are doing.
3. **WebSocket Relay**: The backend is a lightweight Node.js server that broadcasts Yjs update fragments between all clients in the same room.

## 🚀 Deployment

For instructions on how to take CodeSync to production, please refer to our [Deployment Guide](.gemini/antigravity/brain/eaa2bcbc-2cf9-4b1c-b736-ef72b40587af/deployment_guide.md).
# Collabrative_CodeEditor
