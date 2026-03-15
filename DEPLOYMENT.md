# 🚀 CodeSync Deployment Guide

This guide provides step-by-step instructions for deploying the **CodeSync** collaborative code editor to a production environment. Since CodeSync executes user-provided code, **Docker is the recommended and safest method** for deployment.

## 🏗️ Architecture Overview

CodeSync consists of two main components:
1.  **Backend (Node.js)**: A hybrid WebSocket server for CRDT synchronization (Yjs) and code execution engine.
2.  **Frontend (React/Vite)**: The user interface that connects to the backend and provides the CodeMirror editing experience.

---

## 🖥️ 1. Backend Deployment (Docker)

The backend executes untrusted code via `child_process.spawn`. It requires a host environment that has Node.js, Python, Java (JDK), C/C++ compilers (GCC/G++), Go, and Rust installed. 

Using the provided `Dockerfile` and `docker-compose.yml` simplifies this configuration.

### Prerequisites
*   A Virtual Private Server (VPS) like DigitalOcean, AWS EC2, or Hetzner.
*   **Docker** and **Docker Compose** installed on the server.

### Installation Steps
1.  **Clone the Repository**: Copy your CodeSync project to the remote server.
2.  **Navigate to the project root**:
    ```bash
    cd Collabrative_CodeEditor
    ```
3.  **Start the Backend**:
    Run Docker Compose in detached mode. This builds the image with all necessary language toolchains and starts the WebSocket server on port `1234`.
    ```bash
    docker-compose up -d --build
    ```
4.  **Verify it's running**:
    ```bash
    docker-compose logs -f
    ```

### 🛡️ Security & Environment Best Practices
*   **Port Forwarding**: Ensure your server's firewall allows inbound TCP traffic on port `1234`.
*   **Reverse Proxy / HTTPS (Highly Recommended)**: 
    For browsers to connect seamlessly, wrap the backend in an SSL certificate using Nginx or Caddy. Your frontend will need to connect via `wss://yourdomain.com/ws`.
*   **Persistence**: The `docker-compose.yml` is configured to mount `./backend/storage` to persist Yjs document CRDTs.

---

## 🎨 2. Frontend Deployment (Static Hosting)

The frontend is a static React app designed to be hosted cheaply and quickly on a CDN.

### Recommended Providers
*   **Vercel** (Easiest for React/Vite)
*   **Netlify**
*   **GitHub Pages**
*   **Your own VPS (Nginx)**

### Configuration
Before building the frontend, you must point it to your deployed backend.

1.  **Environment Variables**:
    In your hosting provider's dashboard (e.g., Vercel Environment Variables), set:
    *   `VITE_WS_URL`: `wss://your.backend-domain.com` (Use **wss** for secure WebSocket connections).
    *   `VITE_GROQ_API_KEY`: Your Groq API key (for AI assistance).

2.  **Local Build (If using a VPS instead of Vercel)**:
    ```bash
    cd frontend
    npm install
    npm run build
    ```
    The output will be in the `frontend/dist` directory. Upload this folder to your web server (e.g., `/var/www/codesync`).

---

## ⚙️ 3. Production Checklist

### ✅ Secure WebSockets (WSS)
Modern browsers (Chrome, Firefox, Safari) strictly block insecure `ws://` connections when a page is loaded over HTTPS. Your backend **must** be exposed via HTTPS (e.g., using Cloudflare, Nginx with Let's Encrypt, or Traefik), and your frontend must target `wss://`.

### ✅ Persistence
The backend saves synchronization states (rooms) in LevelDB under `./backend/storage`. If you deploy the backend to an ephemeral environment (like a basic Heroku dyno instead of Docker on a VPS), your rooms will be wiped on every reboot. The current Docker setup uses a volume mount to prevent data loss.

### ✅ CORS Headers
In `backend/websocket-server.js`, you may want to restrict the `Access-Control-Allow-Origin` from `*` to your exact frontend domain for additional structural security.

---

## 🚩 Troubleshooting

- **"WebSocket Connection Failed"**: 
  - Ensure your backend `VITE_WS_URL` is correct.
  - If locally testing HTTPS, use ngrok or localtunnel to expose your backend over SSL.
- **"Code Executes Forever / Hangs"**: 
  - The `executor.js` has a 30-second timeout. Check the Docker logs to ensure the container isn't maxing out CPU resources.
- **Missing Compilers**:
  - Ensure you deployed the backend using the Docker method, not standard Node.js hosting. The Dockerfile contains the `apt-get install` instructions for `gcc`, `python3`, `openjdk`, etc.
