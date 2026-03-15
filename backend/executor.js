import { spawn, execSync } from 'child_process'
import path from 'path'
import fs from 'fs'

// Map of active processes: socketId -> { proc, timeout, state }
const activeExecutions = new Map()

/**
 * Robustly kills a process and its children
 */
export async function killProcess(id) {
    const session = activeExecutions.get(id)
    if (session) {
        if (session.timeout) clearTimeout(session.timeout)
        if (session.proc) {
            console.log(`💀 [KILL] Terminating process for ${id} (PID: ${session.proc.pid})`)
            try {
                if (process.platform === 'win32') {
                    // Windows: Force kill the entire process tree
                    execSync(`taskkill /F /T /PID ${session.proc.pid}`, { stdio: 'ignore' })
                } else {
                    // Unix: Kill the process group if possible, or just the process
                    session.proc.kill('SIGKILL')
                }
            } catch (e) {
                // Process might already be dead
            }
        }
        activeExecutions.delete(id)
    }
}

/**
 * Main execution engine
 */
export async function runCode(language, code, ws) {
    const id = ws.id
    console.log(`▶️  [RUN] ${language} execution for ${id}`)
    
    // 1. Cleanup previous execution
    await killProcess(id)

    const sendStatus = (type, data) => {
        if (ws.readyState === 1) {
            ws.send(JSON.stringify({ type: 'exec-status', payload: { type, data } }))
        }
    }

    // 2. Setup Workspace
    const runDir = path.resolve(process.cwd(), 'temp', id)
    try {
        if (fs.existsSync(runDir)) {
            fs.rmSync(runDir, { recursive: true, force: true })
        }
        fs.mkdirSync(runDir, { recursive: true })
    } catch (err) {
        return sendStatus('error', `Workspace setup failed: ${err.message}`)
    }

    const inputRegex = /input\(|Scanner|cin\s*>>|scanf|fgets|getchar|read_line|fmt\.Scan|System\.in|BufferedReader|getline/
    const needsInput = inputRegex.test(code)

    const startExecution = (cmd, args) => {
        return new Promise((resolve) => {
            try {
                console.log(`🚀 [EXEC] Starting: ${cmd} ${args.join(' ')}`)
                
                // Notify UI about input requirement just before starting the process
                sendStatus('input-requirement', needsInput)
                
                const child = spawn(cmd, args, {
                    shell: true,
                    cwd: runDir,
                    stdio: ['pipe', 'pipe', 'pipe'],
                    env: { 
                        ...process.env, 
                        PYTHONUNBUFFERED: '1',
                        NODE_OPTIONS: '',
                        JAVA_TOOL_OPTIONS: '-Dfile.encoding=UTF8'
                    }
                })

                const session = { 
                    proc: child, 
                    timeout: null, 
                    state: 'running',
                    sendStatus // Store for activity refreshes
                }
                activeExecutions.set(id, session)

                sendStatus('info', '▶ Running program...')

                const triggerTimeout = () => {
                    if (activeExecutions.get(id)?.proc === child) {
                        sendStatus('error', '⚠ Execution timeout (30s limit)')
                        killProcess(id)
                    }
                }

                // 30-second initial timeout
                session.timeout = setTimeout(triggerTimeout, 30000)

                child.stdout.on('data', (data) => {
                    sendStatus('stdout', data.toString())
                })

                child.stderr.on('data', (data) => {
                    const str = data.toString()
                    if (str.includes('Picked up JAVA_TOOL_OPTIONS')) return
                    sendStatus('stderr', str)
                })

                child.on('error', (err) => {
                    sendStatus('error', `Runtime Error: ${err.message}`)
                    resolve(false)
                })

                child.on('close', (exitCode) => {
                    if (session.timeout) clearTimeout(session.timeout)
                    if (activeExecutions.get(id)?.proc === child) {
                        sendStatus('exit', exitCode)
                        activeExecutions.delete(id)
                    }
                    resolve(exitCode === 0)
                })
            } catch (err) {
                sendStatus('error', `Spawn Error: ${err.message}`)
                resolve(false)
            }
        })
    }

    const compileStep = (cmd, args, label) => {
        return new Promise((resolve) => {
            console.log(`🛠️ [BUILD] ${label}...`)
            sendStatus('info', `🛠️ ${label}...`)
            
            const compiler = spawn(cmd, args, { shell: true, cwd: runDir })
            activeExecutions.set(id, { proc: compiler, timeout: null, state: 'compiling' })

            compiler.stderr.on('data', (data) => sendStatus('stderr', data.toString()))
            compiler.stdout.on('data', (data) => sendStatus('stdout', data.toString()))

            compiler.on('close', (exitCode) => {
                if (exitCode === 0) {
                    resolve(true)
                } else {
                    sendStatus('error', `${label} failed with code ${exitCode}`)
                    activeExecutions.delete(id)
                    resolve(false)
                }
            })

            compiler.on('error', (err) => {
                sendStatus('error', `Compiler Error: ${err.message}`)
                resolve(false)
            })
        })
    }

    try {
        switch (language) {
            case 'javascript':
                fs.writeFileSync(path.join(runDir, 'index.js'), code)
                await startExecution('node', ['index.js'])
                break

            case 'python':
                fs.writeFileSync(path.join(runDir, 'main.py'), code)
                const pyCmd = process.platform === 'win32' ? 'python' : 'python3'
                await startExecution(pyCmd, ['main.py'])
                break

            case 'java':
                fs.writeFileSync(path.join(runDir, 'Main.java'), code)
                if (await compileStep('javac', ['Main.java'], 'Compiling Java')) {
                    await startExecution('java', ['Main'])
                }
                break

            case 'c':
                fs.writeFileSync(path.join(runDir, 'main.c'), code)
                const cOut = process.platform === 'win32' ? 'main.exe' : './main'
                if (await compileStep('gcc', ['main.c', '-o', 'main'], 'Compiling C')) {
                    await startExecution(cOut, [])
                }
                break

            case 'cpp':
                fs.writeFileSync(path.join(runDir, 'main.cpp'), code)
                const cppOut = process.platform === 'win32' ? 'main.exe' : './main'
                if (await compileStep('g++', ['main.cpp', '-o', 'main'], 'Compiling C++')) {
                    await startExecution(cppOut, [])
                }
                break

            case 'go':
                fs.writeFileSync(path.join(runDir, 'main.go'), code)
                await startExecution('go', ['run', 'main.go'])
                break

            case 'rust':
                fs.writeFileSync(path.join(runDir, 'main.rs'), code)
                const rustOut = process.platform === 'win32' ? 'main.exe' : './main'
                if (await compileStep('rustc', ['main.rs', '-o', 'main'], 'Compiling Rust')) {
                    await startExecution(rustOut, [])
                }
                break

            case 'tsx':
            case 'typescript':
                fs.writeFileSync(path.join(runDir, 'main.ts'), code)
                await startExecution('npx', ['tsx', 'main.ts'])
                break

            default:
                sendStatus('error', `Unsupported language: ${language}`)
        }
    } catch (err) {
        sendStatus('error', `Execution engine failure: ${err.message}`)
    }
}

/**
 * Forwards terminal input to the running process
 */
export function sendInput(id, data) {
    const session = activeExecutions.get(id)
    if (session && session.proc && session.proc.stdin && session.proc.stdin.writable) {
        console.log(`⌨️  [STDIN] ${id}: ${data}`)
        session.proc.stdin.write(data + '\n')

        // Activity Refresh: Extend timeout by 30s whenever input is received
        if (session.timeout) {
            clearTimeout(session.timeout)
            session.timeout = setTimeout(() => {
                if (activeExecutions.get(id)?.proc === session.proc) {
                    session.sendStatus('error', '⚠ Execution timeout (No activity for 30s)')
                    killProcess(id)
                }
            }, 30000)
        }
    } else {
        console.warn(`⚠️  [STDIN] No active writable process for ${id}`)
    }
}
