import { useState, useCallback, useEffect, useRef } from 'react'
import './FileExplorer.css'

const DEFAULT_FILES = {
    'index.js': { type: 'file', language: 'javascript', content: '// Happy Coding!' },
}

const ICON_FILE = (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="13 2 13 9 20 9"></polyline></svg>
);

const ICON_FOLDER = (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2z"></path></svg>
);

const ICON_CHEVRON_RIGHT = (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="9 18 15 12 9 6"></polyline></svg>
);

const ICON_CHEVRON_DOWN = (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="6 9 12 15 18 9"></polyline></svg>
);

export function getLanguageFromExtension(filename) {
    const ext = filename?.split('.').pop()?.toLowerCase()
    const map = {
        js: 'javascript', jsx: 'react', ts: 'javascript', tsx: 'react',
        py: 'python', java: 'java', cpp: 'cpp', c: 'c', h: 'c',
        html: 'html', htm: 'html', css: 'css', scss: 'sass', sass: 'sass',
        json: 'json', md: 'markdown', go: 'go', rs: 'rust',
        php: 'php', sql: 'sql', xml: 'xml', yml: 'yaml', yaml: 'yaml',
        vue: 'vue', angular: 'angular',
    }
    return map[ext] || 'javascript'
}

function FileExplorer({ isOpen, onToggle, files, activeFile, selectedPath, users = [], onPathSelect, onFileSelect, onFileCreate, onFileDelete, onFileRename }) {
    const [showNewFile, setShowNewFile] = useState(false)
    const [showNewFolder, setShowNewFolder] = useState(false)
    const [newFileName, setNewFileName] = useState('')
    const [renamingFile, setRenamingFile] = useState(null)
    const [renameValue, setRenameValue] = useState('')
    const [contextMenu, setContextMenu] = useState(null)
    const [collapsedFolders, setCollapsedFolders] = useState(new Set())
    const [isRefreshing, setIsRefreshing] = useState(false)

    const newFileInputRef = useRef(null)
    const renameInputRef = useRef(null)

    useEffect(() => {
        if ((showNewFile || showNewFolder) && newFileInputRef.current) {
            newFileInputRef.current.focus()
        }
    }, [showNewFile, showNewFolder])

    useEffect(() => {
        if (renamingFile && renameInputRef.current) {
            renameInputRef.current.focus()
            renameInputRef.current.select()
        }
    }, [renamingFile])

    useEffect(() => {
        const handler = () => {
            setContextMenu(null)
        }
        window.addEventListener('click', handler)
        return () => window.removeEventListener('click', handler)
    }, [])

    const handleCreateItem = useCallback((e) => {
        if (e) e.preventDefault()
        const name = newFileName.trim()
        if (!name) {
            setShowNewFile(false)
            setShowNewFolder(false)
            return
        }
        
        let prefix = ''
        if (selectedPath) {
            // If selectedPath is a folder, use it as prefix. If it's a file, use its parent folder.
            prefix = selectedPath.endsWith('/') ? selectedPath : (selectedPath.includes('/') ? selectedPath.split('/').slice(0, -1).join('/') + '/' : '')
        }

        const path = prefix + name
        const finalName = showNewFolder ? (path.endsWith('/') ? path : `${path}/`) : path
        
        onFileCreate(finalName)
        
        setNewFileName('')
        setShowNewFile(false)
        setShowNewFolder(false)
    }, [newFileName, showNewFolder, selectedPath, onFileCreate])

    const handleRefresh = () => {
        setIsRefreshing(true)
        setTimeout(() => setIsRefreshing(false), 800)
    }

    const toggleFolder = (path) => {
        const next = new Set(collapsedFolders)
        if (next.has(path)) next.delete(path)
        else next.add(path)
        setCollapsedFolders(next)
        // When clicking a folder, also select its path to aid in new file creation
        onPathSelect(path + '/')
    }

    const handleContextMenu = useCallback((e, path) => {
        e.preventDefault()
        e.stopPropagation()
        setContextMenu({
            x: e.clientX,
            y: e.clientY,
            path,
        })
        onPathSelect(path)
    }, [onPathSelect])

    const startRenaming = useCallback((path, e) => {
        if (e) e.stopPropagation()
        setRenamingFile(path)
        const parts = path.split('/')
        const currentName = path.endsWith('/') ? parts[parts.length - 2] : parts[parts.length - 1]
        setRenameValue(currentName)
        setContextMenu(null)
    }, [])

    const handleDelete = useCallback((path, e) => {
        if (e) e.stopPropagation()
        if (window.confirm(`Are you sure you want to delete ${path}?`)) {
            onFileDelete(path)
        }
        setContextMenu(null)
    }, [onFileDelete])

    const handleRename = useCallback((e) => {
        if (e) e.preventDefault()
        const name = renameValue.trim()
        if (!name || name === (renamingFile.endsWith('/') ? renamingFile.split('/').slice(-2, -1)[0] : renamingFile.split('/').pop())) {
            setRenamingFile(null)
            return
        }

        let finalNewName = name
        if (renamingFile.includes('/')) {
            const parts = renamingFile.split('/')
            // If it's a folder (ends with /), the name is parts[length-2]. If file, parts[length-1]
            const index = renamingFile.endsWith('/') ? parts.length - 2 : parts.length - 1
            parts[index] = name
            finalNewName = parts.join('/')
        }

        onFileRename(renamingFile, finalNewName)
        setRenamingFile(null)
        setRenameValue('')
    }, [renameValue, renamingFile, onFileRename])

    const sortedFiles = Object.keys(files || DEFAULT_FILES).sort((a, b) => {
        const aIsFolder = a.includes('/')
        const bIsFolder = b.includes('/')
        if (aIsFolder && !bIsFolder) return -1
        if (!aIsFolder && bIsFolder) return 1
        return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
    })

    const renderFileTree = () => {
        const elements = []
        const foldersSeen = new Set()

        sortedFiles.forEach(path => {
            const parts = path.split('/')
            let currentPath = ''
            let isItemHidden = false

            for (let i = 0; i < parts.length - 1; i++) {
                currentPath += (currentPath ? '/' : '') + parts[i]
                
                if (!foldersSeen.has(currentPath)) {
                    foldersSeen.add(currentPath)
                    const isCollapsed = collapsedFolders.has(currentPath)
                    const isSelected = selectedPath === currentPath + '/'
                    const isRenaming = renamingFile === currentPath + '/'

                    if (isRenaming) {
                        elements.push(
                            <form key={`rename-folder-${currentPath}`} className="tree-item-form" style={{ paddingLeft: `${(i + 1) * 12}px` }} onSubmit={handleRename}>
                                <span className="item-icon">{ICON_FOLDER}</span>
                                <input
                                    ref={renameInputRef}
                                    className="tree-item-input"
                                    value={renameValue}
                                    onChange={(e) => setRenameValue(e.target.value)}
                                    onBlur={handleRename}
                                    onKeyDown={(e) => e.key === 'Escape' && setRenamingFile(null)}
                                />
                            </form>
                        )
                    } else {
                        elements.push(
                            <div 
                                key={`folder-${currentPath}`} 
                                className={`tree-item folder-item ${isSelected ? 'selected' : ''}`}
                                style={{ paddingLeft: `${(i + 1) * 12}px` }}
                                onClick={() => toggleFolder(currentPath)}
                                onContextMenu={(e) => handleContextMenu(e, currentPath + '/')}
                            >
                                <span className="folder-arrow">
                                    {isCollapsed ? ICON_CHEVRON_RIGHT : ICON_CHEVRON_DOWN}
                                </span>
                                <span className="item-icon">{ICON_FOLDER}</span>
                                <span className="item-name">{parts[i]}</span>
                                <div className="item-actions">
                                    <button onClick={(e) => startRenaming(currentPath + '/', e)} title="Rename">{ICON_FILE}</button>
                                    <button className="danger" onClick={(e) => handleDelete(currentPath + '/', e)} title="Delete">
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                                    </button>
                                </div>
                            </div>
                        )
                    }
                }

                if (collapsedFolders.has(currentPath)) {
                    isItemHidden = true
                }
            }

            if (!isItemHidden) {
                const filename = parts[parts.length - 1]
                if (!filename) return

                const isActive = path === activeFile
                const isSelected = selectedPath === path
                const isRenaming = renamingFile === path
                const depth = parts.length - 1

                if (isRenaming) {
                    elements.push(
                        <form key={`rename-file-${path}`} className="tree-item-form" style={{ paddingLeft: `${(depth + 1) * 12 + 16}px` }} onSubmit={handleRename}>
                            <span className="item-icon">{ICON_FILE}</span>
                            <input
                                ref={renameInputRef}
                                className="tree-item-input"
                                value={renameValue}
                                onChange={(e) => setRenameValue(e.target.value)}
                                onBlur={handleRename}
                                onKeyDown={(e) => e.key === 'Escape' && setRenamingFile(null)}
                            />
                        </form>
                    )
                } else {
                    elements.push(
                        <div
                            key={`file-${path}`}
                            className={`tree-item file-item ${isActive ? 'active' : ''} ${isSelected ? 'selected' : ''}`}
                            style={{ paddingLeft: `${(depth + 1) * 12 + 16}px` }}
                            onClick={() => { onFileSelect(path); onPathSelect(path) }}
                            onContextMenu={(e) => handleContextMenu(e, path)}
                        >
                            <span className="item-icon">{ICON_FILE}</span>
                            <span className="item-name">{filename}</span>
                            
                            {/* User presence badges for this file */}
                            <div className="file-presence">
                                {users.filter(u => !u.isCurrentUser && u.activeFile === path).map(u => (
                                    <div 
                                        key={u.clientId} 
                                        className="presence-dot" 
                                        style={{ backgroundColor: u.color }}
                                        title={`${u.name} is editing this file`}
                                    />
                                ))}
                            </div>

                            <div className="item-actions">
                                <button onClick={(e) => startRenaming(path, e)} title="Rename">{ICON_FILE}</button>
                                <button className="danger" onClick={(e) => handleDelete(path, e)} title="Delete">
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                                </button>
                            </div>
                            {isActive && <span className="active-dot" />}
                        </div>
                    )
                }
            }
        })

        return elements
    }

    return (
        <div className={`explorer-panel ${isOpen ? 'open' : ''}`}>
            <div className="explorer-header">
                <h3>EXPLORER</h3>
                <div className="explorer-header-actions">
                    <button className="explorer-action-btn" onClick={() => { setShowNewFile(true); setShowNewFolder(false); setNewFileName('') }} title="New File">{ICON_FILE}</button>
                    <button className="explorer-action-btn" onClick={() => { setShowNewFolder(true); setShowNewFile(false); setNewFileName('') }} title="New Folder">{ICON_FOLDER}</button>
                    <button className="explorer-action-btn" onClick={handleRefresh} title="Refresh">
                        <svg className={isRefreshing ? 'spinning' : ''} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 2v6h-6"></path><path d="M3 12a9 9 0 0 1 15-6.7L21 8"></path><path d="M3 22v-6h6"></path><path d="M21 12a9 9 0 0 1-15 6.7L3 16"></path></svg>
                    </button>
                </div>
            </div>

            <div className="explorer-project-name">
                {ICON_CHEVRON_DOWN}
                <span>PROJECT</span>
            </div>

            <div className="explorer-files">
                {/* New Item Form */}
                {(showNewFile || showNewFolder) && (
                    <form className="tree-item-form" style={{ paddingLeft: '16px' }} onSubmit={handleCreateItem}>
                        <span className="item-icon">{showNewFolder ? ICON_FOLDER : ICON_FILE}</span>
                        <input
                            ref={newFileInputRef}
                            className="tree-item-input"
                            placeholder={showNewFolder ? "Folder name..." : "File name..."}
                            value={newFileName}
                            onChange={(e) => setNewFileName(e.target.value)}
                            onBlur={handleCreateItem}
                            onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                    setShowNewFile(false)
                                    setShowNewFolder(false)
                                }
                            }}
                        />
                    </form>
                )}
                {renderFileTree()}
            </div>

            <div className="explorer-footer">
                <span>{sortedFiles.length} item{sortedFiles.length !== 1 ? 's' : ''}</span>
            </div>

            {contextMenu && (
                <div className="file-context-menu" style={{ left: contextMenu.x, top: contextMenu.y }}>
                    {contextMenu.path.endsWith('/') && (
                        <>
                            <button onClick={() => { setShowNewFile(true); setShowNewFolder(false); setNewFileName('') }}>New File</button>
                            <button onClick={() => { setShowNewFolder(true); setShowNewFile(false); setNewFileName('') }}>New Folder</button>
                            <div className="context-separator" />
                        </>
                    )}
                    <button onClick={() => startRenaming(contextMenu.path)}>Rename</button>
                    <button className="danger" onClick={() => handleDelete(contextMenu.path)}>Delete</button>
                </div>
            )}
        </div>
    )
}

export default FileExplorer
