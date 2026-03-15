import { useEffect, useRef, useCallback, useState } from 'react'
import prettier from 'prettier/standalone'
import babelParser from 'prettier/plugins/babel'
import estreeParser from 'prettier/plugins/estree'
import htmlParser from 'prettier/plugins/html'
import cssParser from 'prettier/plugins/postcss' // postcss plugin handles CSS
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { yCollab, yUndoManagerKeymap } from 'y-codemirror.next'
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, dropCursor, rectangularSelection, crosshairCursor } from '@codemirror/view'
import { EditorState, Compartment } from '@codemirror/state'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { syntaxHighlighting, defaultHighlightStyle, indentOnInput, bracketMatching, foldGutter, foldKeymap, HighlightStyle, StreamLanguage } from '@codemirror/language'
import { vim } from '@replit/codemirror-vim'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { python } from '@codemirror/lang-python'
import { java } from '@codemirror/lang-java'
import { cpp } from '@codemirror/lang-cpp'
import { html } from '@codemirror/lang-html'
import { css } from '@codemirror/lang-css'
import { angular } from '@codemirror/lang-angular'
import { go } from '@codemirror/lang-go'
import { liquid } from '@codemirror/lang-liquid'
import { markdown } from '@codemirror/lang-markdown'
import { php } from '@codemirror/lang-php'
import { rust } from '@codemirror/lang-rust'
import { sass } from '@codemirror/lang-sass'
import { sql } from '@codemirror/lang-sql'
import { vue } from '@codemirror/lang-vue'
import { wast } from '@codemirror/lang-wast'
import { xml } from '@codemirror/lang-xml'
import { yaml } from '@codemirror/lang-yaml'
import { jinja2 } from '@codemirror/legacy-modes/mode/jinja2'
import { autocompletion, completionKeymap, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search'
import { lintKeymap } from '@codemirror/lint'
import { tags } from '@lezer/highlight'
import { Decoration, WidgetType, GutterMarker, gutter } from '@codemirror/view'
import { StateField, StateEffect, RangeSetBuilder } from '@codemirror/state'
import './Editor.css'

/* ===== Authorship Tracking Effect ===== */
const updateAuthorshipDelta = StateEffect.define()
const authorshipField = StateField.define({
    create() { return [] },
    update(value, tr) {
        for (let e of tr.effects) if (e.is(updateAuthorshipDelta)) return e.value
        return value
    }
})

/* ===== AI Ghost Text Logic ===== */
const setGhostText = StateEffect.define()

class GhostTextWidget extends WidgetType {
    constructor(text) {
        super()
        this.text = text
    }
    toDOM() {
        const span = document.createElement('span')
        span.className = 'cm-ghost-text'
        span.textContent = this.text
        return span
    }
}

const ghostTextField = StateField.define({
    create() { return Decoration.none },
    update(ghosts, tr) {
        ghosts = ghosts.map(tr.changes)
        for (let e of tr.effects) {
            if (e.is(setGhostText)) {
                if (e.value.text) {
                    ghosts = Decoration.set([
                        Decoration.widget({
                            widget: new GhostTextWidget(e.value.text),
                            side: 1
                        }).range(e.value.pos)
                    ])
                } else {
                    ghosts = Decoration.none
                }
            }
        }
        // Clear ghost text if user typed something different
        if (tr.docChanged && ghosts.size > 0) ghosts = Decoration.none
        return ghosts
    },
    provide: f => EditorView.decorations.from(f)
})

/* ===== Custom Dark Theme ===== */
const codeSyncTheme = EditorView.theme({
    '&': {
        backgroundColor: '#000000',
        color: '#e2e8f0',
        height: '100%',
    },
    '.cm-content': {
        caretColor: '#3b82f6',
        fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
        fontSize: '14px',
        lineHeight: '1.6',
        padding: '8px 0',
    },
    '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: '#3b82f6',
        borderLeftWidth: '2px',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
        backgroundColor: 'rgba(59, 130, 246, 0.2)',
    },
    '.cm-panels': {
        backgroundColor: '#0a0a0a',
        color: '#e2e8f0',
    },
    '.cm-panels.cm-panels-top': {
        borderBottom: '1px solid rgba(59, 130, 246, 0.15)',
    },
    '.cm-panels.cm-panels-bottom': {
        borderTop: '1px solid rgba(59, 130, 246, 0.15)',
    },
    '.cm-searchMatch': {
        backgroundColor: 'rgba(59, 130, 246, 0.25)',
        outline: '1px solid rgba(59, 130, 246, 0.4)',
    },
    '.cm-searchMatch.cm-searchMatch-selected': {
        backgroundColor: 'rgba(59, 130, 246, 0.4)',
    },
    '.cm-activeLine': {
        backgroundColor: 'rgba(59, 130, 246, 0.04)',
    },
    '.cm-selectionMatch': {
        backgroundColor: 'rgba(59, 130, 246, 0.15)',
    },
    '&.cm-focused .cm-matchingBracket, &.cm-focused .cm-nonmatchingBracket': {
        backgroundColor: 'rgba(59, 130, 246, 0.2)',
        outline: '1px solid rgba(59, 130, 246, 0.3)',
    },
    '.cm-gutters': {
        backgroundColor: '#000000',
        color: '#333344',
        border: 'none',
        borderRight: '1px solid rgba(59, 130, 246, 0.08)',
        minWidth: '48px',
    },
    '.cm-activeLineGutter': {
        backgroundColor: 'rgba(59, 130, 246, 0.06)',
        color: '#3b82f6',
    },
    '.cm-foldPlaceholder': {
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        color: '#3b82f6',
        border: '1px solid rgba(59, 130, 246, 0.2)',
        borderRadius: '4px',
        padding: '0 6px',
    },
    '.cm-tooltip': {
        background: '#0a0a0a',
        border: '1px solid rgba(59, 130, 246, 0.2)',
        borderRadius: '8px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
    },
    '.cm-tooltip .cm-tooltip-arrow:before': {
        borderTopColor: 'rgba(59, 130, 246, 0.2)',
        borderBottomColor: 'rgba(59, 130, 246, 0.2)',
    },
    '.cm-tooltip .cm-tooltip-arrow:after': {
        borderTopColor: '#0a0a0a',
        borderBottomColor: '#0a0a0a',
    },
    '.cm-tooltip-autocomplete': {
        '& > ul > li[aria-selected]': {
            backgroundColor: 'rgba(59, 130, 246, 0.15)',
            color: '#e2e8f0',
        },
    },
}, { dark: true })

/* ===== Custom Syntax Highlighting ===== */
const codeSyncHighlight = HighlightStyle.define([
    { tag: tags.keyword, color: '#c084fc' },
    { tag: [tags.name, tags.deleted, tags.character, tags.propertyName, tags.macroName], color: '#e2e8f0' },
    { tag: [tags.function(tags.variableName), tags.labelName], color: '#67e8f9' },
    { tag: [tags.color, tags.constant(tags.name), tags.standard(tags.name)], color: '#f0abfc' },
    { tag: [tags.definition(tags.name), tags.separator], color: '#e2e8f0' },
    { tag: [tags.typeName, tags.className, tags.number, tags.changed, tags.annotation, tags.modifier, tags.self, tags.namespace], color: '#fbbf24' },
    { tag: [tags.operator, tags.operatorKeyword, tags.url, tags.escape, tags.regexp, tags.link, tags.special(tags.string)], color: '#67e8f9' },
    { tag: [tags.meta, tags.comment], color: '#4a5568', fontStyle: 'italic' },
    { tag: tags.strong, fontWeight: 'bold', color: '#f0abfc' },
    { tag: tags.emphasis, fontStyle: 'italic', color: '#f0abfc' },
    { tag: tags.strikethrough, textDecoration: 'line-through' },
    { tag: tags.link, color: '#67e8f9', textDecoration: 'underline' },
    { tag: tags.heading, fontWeight: 'bold', color: '#3b82f6' },
    { tag: [tags.atom, tags.bool, tags.special(tags.variableName)], color: '#f0abfc' },
    { tag: [tags.processingInstruction, tags.string, tags.inserted], color: '#86efac' },
    { tag: tags.invalid, color: '#ef4444' },
])

/* ===== Line Blame Gutter Logic ===== */
class BlameMarker extends GutterMarker {
    constructor(author, color) {
        super()
        this.author = author
        this.color = color
    }
    toDOM() {
        const div = document.createElement('div')
        div.className = 'cm-blame-marker'
        div.style.setProperty('--blame-color', this.color)
        div.setAttribute('title', `Last edited by: ${this.author}`)
        return div
    }
}

const blameGutter = gutter({
    class: 'cm-blame-gutter',
    lineMarker(view, line) {
        const delta = view.state.field(authorshipField)
        if (!delta || !delta.length) return null
        
        let currentPos = 0
        for (let op of delta) {
            const len = op.insert?.length || 0
            if (currentPos <= line.from && currentPos + len > line.from) {
                if (op.attributes?.author) {
                    // Simple name-based color hashing to avoid unsafe facet access
                    const name = op.attributes.author
                    let hash = 0
                    for (let i = 0; i < name.length; i++) {
                        hash = name.charCodeAt(i) + ((hash << 5) - hash)
                    }
                    const color = `hsl(${Math.abs(hash) % 360}, 70%, 60%)`
                    return new BlameMarker(name, color)
                }
                break
            }
            currentPos += len
        }
        return null 
    },
    initialSpacer: () => new BlameMarker('', '')
})

/* ===== User Colors for Cursor Presence ===== */
const userColors = [
    { color: '#3b82f6', light: 'rgba(59,130,246,0.2)' },
    { color: '#60a5fa', light: 'rgba(96,165,250,0.2)' },
    { color: '#2dd4bf', light: 'rgba(45,212,191,0.2)' },
    { color: '#06b6d4', light: 'rgba(6,182,212,0.2)' },
    { color: '#8b5cf6', light: 'rgba(139,92,246,0.2)' },
    { color: '#10b981', light: 'rgba(16,185,129,0.2)' },
    { color: '#2563eb', light: 'rgba(37,99,235,0.2)' },
    { color: '#14b8a6', light: 'rgba(20,184,166,0.2)' },
]

async function getAIGhostText(codeBefore, codeAfter, language, apiKey) {
    if (!apiKey || codeBefore.length < 5) return null
    try {
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model: 'llama-3.3-70b-versatile',
                messages: [
                    { role: 'system', content: `You are a code completion engine. Your task is to provide the next few tokens (1-10 words) to complete the current line of ${language} code. RETURN ONLY the completion text, no markdown, no explanations. If no obvious completion, return nothing.` },
                    { role: 'user', content: `Context:\n${codeBefore.slice(-500)}\n\nComplete the next part of this line. Return ONLY the text to append.` }
                ],
                temperature: 0.1,
                max_tokens: 20,
            }),
        })
        if (!response.ok) return null
        const data = await response.json()
        let text = data.choices[0]?.message?.content || ''
        // Clean up common AI artifacts
        text = text.replace(/^[`"' ]+|[`"' ]+$/g, '').split('\n')[0]
        return text.trim() ? text : null
    } catch (e) {
        return null
    }
}

/* ===== Theme Config ===== */
function getEditorTheme(themeName) {
    if (themeName === 'light') {
        return EditorView.theme({
            '&': { backgroundColor: '#ffffff', color: '#1a1a1a', height: '100%' },
            '.cm-gutters': { backgroundColor: '#f8f9fa', color: '#adb5bd', borderRight: '1px solid #e9ecef', minWidth: '48px' },
            '.cm-activeLine': { backgroundColor: 'rgba(99, 102, 241, 0.05)' },
            '.cm-activeLineGutter': { backgroundColor: 'rgba(99, 102, 241, 0.1)', color: '#6366f1' },
            '.cm-content': { caretColor: '#6366f1' }
        }, { dark: false })
    }
    if (themeName === 'dracula') {
        return EditorView.theme({
            '&': { backgroundColor: '#282a36', color: '#f8f8f2', height: '100%' },
            '.cm-gutters': { backgroundColor: '#282a36', color: '#6272a4', borderRight: '1px solid #44475a', minWidth: '48px' },
            '.cm-activeLine': { backgroundColor: 'rgba(68, 71, 90, 0.4)' },
            '.cm-activeLineGutter': { backgroundColor: 'rgba(68, 71, 90, 0.6)', color: '#ff79c6' },
            '.cm-content': { caretColor: '#ff79c6' }
        }, { dark: true })
    }
    if (themeName === 'solarized') {
        return EditorView.theme({
            '&': { backgroundColor: '#002b36', color: '#839496', height: '100%' },
            '.cm-gutters': { backgroundColor: '#073642', color: '#586e75', borderRight: '1px solid #002b36', minWidth: '48px' },
            '.cm-activeLine': { backgroundColor: 'rgba(7, 54, 66, 0.5)' },
            '.cm-activeLineGutter': { backgroundColor: 'rgba(7, 54, 66, 0.8)', color: '#268bd2' },
            '.cm-content': { caretColor: '#268bd2' }
        }, { dark: true })
    }
    return codeSyncTheme
}

function getHighlightStyle(themeName) {
    if (themeName === 'light') return defaultHighlightStyle
    return codeSyncHighlight
}

/* ===== Language Config ===== */
function getLanguageExtension(lang) {
    switch (lang) {
        case 'angular': return angular()
        case 'css': return css()
        case 'cpp': return cpp()
        case 'go': return go()
        case 'html': return html()
        case 'java': return java()
        case 'javascript': return javascript({ jsx: true })
        case 'jinja': return StreamLanguage.define(jinja2)
        case 'json': return json()
        case 'liquid': return liquid()
        case 'markdown': return markdown()
        case 'php': return php()
        case 'python': return python()
        case 'react': return javascript({ jsx: true })
        case 'rust': return rust()
        case 'sass': return sass()
        case 'sql': return sql()
        case 'vue': return vue()
        case 'wast': return wast()
        case 'xml': return xml()
        case 'yaml': return yaml()
        default: return javascript()
    }
}

/* ===== Editor Component ===== */
function Editor({ ydoc, provider, roomId, username, language, activeFile, theme, vimMode, fontSize, lineWrapping, users = [], onLanguageChange, onConnectionChange, onExecutionUpdate, onGetCodeRef, onChange }) {
    const deltaCacheRef = useRef([]) // Cache for authorship lookups
    const editorViewRef = useRef(null)
    const languageConf = useRef(new Compartment())
    const themeConf = useRef(new Compartment())
    const highlightConf = useRef(new Compartment())
    const fontSizeConf = useRef(new Compartment())
    const lineWrapConf = useRef(new Compartment())
    const typingTimeoutRef = useRef(null)
    const langRef = useRef(language)
    const ghostTextRef = useRef('')
    const ghostTimerRef = useRef(null)
    const apiKey = localStorage.getItem('groq_api_key') || import.meta.env.VITE_GROQ_API_KEY
    const [isLoading, setIsLoading] = useState(true)
    const [typingUsers, setTypingUsers] = useState([])
    const editorRef = useRef(null)

    const formatCode = useCallback(async (view) => {
        const currentCode = view.state.doc.toString()
        let parser = ''
        const lang = langRef.current
        
        if (lang === 'javascript' || lang === 'react' || lang === 'json') parser = 'babel'
        else if (lang === 'html') parser = 'html'
        else if (lang === 'css' || lang === 'sass') parser = 'css'
        
        if (!parser) return false

        try {
            const formatted = await prettier.format(currentCode, {
                parser,
                plugins: [babelParser, estreeParser, htmlParser, cssParser],
                semi: true,
                singleQuote: true,
                tabWidth: 2,
            })

            if (formatted !== currentCode) {
                view.dispatch({
                    changes: { from: 0, to: view.state.doc.length, insert: formatted }
                })
                return true
            }
        } catch (e) {
            console.error('Prettier error:', e)
        }
        return false
    }, [])

    useEffect(() => {
        langRef.current = language
    }, [language])

    useEffect(() => {
        return () => {
            if (editorViewRef.current) {
                editorViewRef.current.destroy()
                editorViewRef.current = null
            }
        }
    }, [])

    // Initialize/Re-initialize when activeFile OR roomId changes
    useEffect(() => {
        if (!editorRef.current || !ydoc || !provider) return

        // Previous view destruction is handled by the useEffect cleanup or manually here if needed
        if (editorViewRef.current) {
            editorViewRef.current.destroy()
            editorViewRef.current = null
        }

        // Expose API functions for parent components
        if (onGetCodeRef) {
            onGetCodeRef({
                getCode: () => {
                    if (editorViewRef.current) {
                        return editorViewRef.current.state.doc.toString()
                    }
                    return ''
                },
                getSelection: () => {
                    if (editorViewRef.current) {
                        const view = editorViewRef.current
                        return view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to)
                    }
                    return ''
                },
                setCode: (newCode) => {
                    if (editorViewRef.current) {
                        const view = editorViewRef.current
                        view.dispatch({
                            changes: { from: 0, to: view.state.doc.length, insert: newCode }
                        })
                    }
                },
                broadcastExecution: (result) => {
                    const metadata = ydoc.getMap('metadata')
                    metadata.set('execution', {
                        ...result,
                        timestamp: Date.now(),
                        runner: username,
                        file: activeFile
                    })
                }
            })
        }

        // Shared text and metadata for THIS specific file
        // We use a prefix to distinguish file content
        const ytext = ydoc.getText(`file-content-${activeFile}`)
        const ymeta = ydoc.getMap('metadata')

        // Sync metadata (language and execution) with local state
        const handleMetaChange = () => {
            const remoteLang = ymeta.get(`lang-${activeFile}`)
            if (remoteLang && remoteLang !== language) {
                onLanguageChange(remoteLang)
            }

            const remoteExec = ymeta.get('execution')
            if (remoteExec && onExecutionUpdate) {
                onExecutionUpdate(remoteExec)
            }
        }
        ymeta.observe(handleMetaChange)

        if (!ymeta.has(`lang-${activeFile}`)) {
            ymeta.set(`lang-${activeFile}`, language)
        }

        // awareness setup
        const awareness = provider.awareness

        // Status tracking
        onConnectionChange(provider.wsconnected)
        provider.on('status', ({ status }) => {
            const isConn = status === 'connected'
            onConnectionChange(isConn)
            if (isConn) setIsLoading(false)
        })

        if (provider.wsconnected) setIsLoading(false)

        const htmlBoilerplate = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
</head>
<body>
    
</body>
</html>`

        const emmetShortcut = keymap.of([{
            key: 'Enter',
            run: (view) => {
                if (langRef.current !== 'html' && langRef.current !== 'react') return false
                
                const selection = view.state.selection.main
                if (!selection.empty) return false

                const pos = selection.from
                const line = view.state.doc.lineAt(pos)
                const before = view.state.sliceDoc(line.from, pos)

                if (before.trim() === '!') {
                    let insertText = htmlBoilerplate
                    let anchorOffset = htmlBoilerplate.indexOf('</body>') - 5

                    if (langRef.current === 'react') {
                        insertText = `function App() {
  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold">Hello React!</h1>
      <p>Start building your component here...</p>
    </div>
  );
}`
                        anchorOffset = insertText.indexOf('</h1>') - 12
                    }

                    view.dispatch({
                        changes: { from: line.from, to: pos, insert: insertText },
                        selection: { anchor: line.from + anchorOffset }
                    })
                    return true
                }
                return false
            }
        }])

        const ghostKeymap = keymap.of([{
            key: 'Tab',
            run: (view) => {
                if (ghostTextRef.current) {
                    const selection = view.state.selection.main
                    view.dispatch({
                        changes: { from: selection.from, insert: ghostTextRef.current },
                        effects: setGhostText.of({ text: '', pos: 0 })
                    })
                    ghostTextRef.current = ''
                    return true
                }
                return false
            }
        }])

        const prettierShortcut = keymap.of([{
            key: 'Mod-s',
            run: (view) => {
                formatCode(view)
                return true
            }
        }, {
            key: 'Shift-Alt-f',
            run: (view) => {
                formatCode(view)
                return true
            }
        }])

        // Create editor state
        const state = EditorState.create({
            doc: ytext.toString(),
            extensions: [
                lineNumbers(),
                highlightActiveLineGutter(),
                history(),
                foldGutter({ openText: '▾', closedText: '▸' }),
                drawSelection(),
                dropCursor(),
                EditorState.allowMultipleSelections.of(true),
                indentOnInput(),
                bracketMatching(),
                closeBrackets(),
                autocompletion(),
                rectangularSelection(),
                crosshairCursor(),
                highlightActiveLine(),
                highlightSelectionMatches(),
                emmetShortcut, ghostKeymap, prettierShortcut, // Add custom shortcuts
                ghostTextField, authorshipField,
                keymap.of([
                    ...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap,
                    ...historyKeymap, ...foldKeymap, ...completionKeymap,
                    ...lintKeymap, ...yUndoManagerKeymap, indentWithTab
                ]),
                languageConf.current.of(getLanguageExtension(language)),
                themeConf.current.of(getEditorTheme(theme)),
                highlightConf.current.of(syntaxHighlighting(getHighlightStyle(theme))),
                fontSizeConf.current.of(EditorView.theme({ '.cm-content, .cm-gutters': { fontSize: `${fontSize}px` } })),
                lineWrapConf.current.of(lineWrapping ? EditorView.lineWrapping : []),
                yCollab(ytext, awareness),
                vimMode ? vim() : [],
                EditorView.updateListener.of((update) => {
                    if (update.docChanged || update.selectionSet) {
                        const pos = update.view.state.selection.main.from
                        const line = update.view.state.doc.lineAt(pos).number
                        awareness.setLocalStateField('currentLine', line)
                        awareness.setLocalStateField('isTyping', true)
                        
                        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
                        typingTimeoutRef.current = setTimeout(() => {
                            awareness.setLocalStateField('isTyping', false)
                        }, 3000)
                    }

                    if (update.docChanged) {
                        // Handle Ghost Text triggering
                        if (ghostTimerRef.current) clearTimeout(ghostTimerRef.current)
                        ghostTextRef.current = ''
                        update.view.dispatch({ effects: setGhostText.of({ text: '', pos: 0 }) })

                        ghostTimerRef.current = setTimeout(async () => {
                            if (!update.view.hasFocus) return
                            const pos = update.view.state.selection.main.from
                            const codeBefore = update.view.state.doc.sliceString(0, pos)
                            const suggestion = await getAIGhostText(codeBefore, '', langRef.current, apiKey)
                            if (suggestion) {
                                ghostTextRef.current = suggestion
                                update.view.dispatch({ effects: setGhostText.of({ text: suggestion, pos }) })
                            }
                        }, 1200)

                        // Cache delta for gutter lookups
                        deltaCacheRef.current = ytext.toDelta()
                        if (update.view.dom.parentNode) {
                            update.view.dispatch({ effects: updateAuthorshipDelta.of(deltaCacheRef.current) })
                        }
                        
                        // Notify parent of code change
                        if (onChange) {
                            onChange(update.view.state.doc.toString())
                        }
                    }
                }),
                blameGutter,
                EditorView.theme({ '&': { height: '100%' }, '.cm-scroller': { overflow: 'auto' } }),
            ],
        })

        const view = new EditorView({ state, parent: editorRef.current })
        editorViewRef.current = view

        return () => {
            ymeta.unobserve(handleMetaChange)
        }
    }, [roomId, activeFile, ydoc, provider])

    // Update awareness separately
    useEffect(() => {
        if (provider) {
            // User metadata is now managed by RoomPage.jsx
            // const awareness = provider.awareness
            // const colorIndex = Math.floor(Math.random() * userColors.length)
            // const userColor = userColors[colorIndex]
            // awareness.setLocalStateField('user', {
            //     name: username || `User-${Math.floor(Math.random() * 1000)}`,
            //     color: userColor.color,
            //     colorLight: userColor.light,
            // })
        }
    }, [username, provider])

    // Handle language sync independently
    useEffect(() => {
        if (!editorViewRef.current || !ydoc) return

        editorViewRef.current.dispatch({
            effects: languageConf.current.reconfigure(getLanguageExtension(language))
        })

        const ymeta = ydoc.getMap('metadata')
        if (ymeta.get(`lang-${activeFile}`) !== language) {
            ymeta.set(`lang-${activeFile}`, language)
        }
    }, [language, activeFile, ydoc])

    // Handle theme change independently
    useEffect(() => {
        if (!editorViewRef.current) return
        editorViewRef.current.dispatch({
            effects: [
                themeConf.current.reconfigure(getEditorTheme(theme)),
                highlightConf.current.reconfigure(syntaxHighlighting(getHighlightStyle(theme)))
            ]
        })
    }, [theme])

    // Update typing users when users prop changes
    useEffect(() => {
        const typingUsersList = users.filter(u => u.isTyping && !u.isCurrentUser).map(u => ({
            color: u.color?.toLowerCase() || '#3b82f6',
            name: u.name
        }))
        setTypingUsers(typingUsersList)
    }, [users])

    // Handle font size change
    useEffect(() => {
        if (!editorViewRef.current) return
        editorViewRef.current.dispatch({
            effects: fontSizeConf.current.reconfigure(EditorView.theme({ '.cm-content, .cm-gutters': { fontSize: `${fontSize}px` } }))
        })
    }, [fontSize])

    // Handle line wrap change
    useEffect(() => {
        if (!editorViewRef.current) return
        editorViewRef.current.dispatch({
            effects: lineWrapConf.current.reconfigure(lineWrapping ? EditorView.lineWrapping : [])
        })
    }, [lineWrapping])

    // Expose methods to parent
    useEffect(() => {
        if (onGetCodeRef) {
            onGetCodeRef({
                getCode: () => editorViewRef.current?.state.doc.toString() || '',
                getSelection: () => {
                    const view = editorViewRef.current
                    if (!view) return ''
                    const { from, to } = view.state.selection.main
                    return view.state.doc.sliceString(from, to)
                },
                setCode: (code) => {
                    const view = editorViewRef.current
                    if (view) {
                        view.dispatch({
                            changes: { from: 0, to: view.state.doc.length, insert: code }
                        })
                    }
                },
                scrollToLine: (line) => {
                    const view = editorViewRef.current
                    if (view) {
                        try {
                            const linePos = view.state.doc.line(line).from
                            view.dispatch({
                                selection: { anchor: linePos, head: linePos },
                                scrollIntoView: true
                            })
                            view.focus()
                        } catch (e) {
                            console.warn('Scroll error:', e)
                        }
                    }
                },
                broadcastExecution: (data) => {
                    if (onExecutionUpdate) onExecutionUpdate(data)
                }
            })
        }
    }, [onGetCodeRef, onExecutionUpdate])

    return (
        <div className={`editor-wrapper ${typingUsers.length > 0 ? 'cm-typing-active' : ''}`}>
            {/* Scrollbar Presence Map */}
            <div className="presence-presence-map">
                {users.filter(u => !u.isCurrentUser && u.currentLine).map(u => {
                    // Approximate position based on line number / total lines
                    const totalLines = editorViewRef.current?.state?.doc?.lines || 1
                    const topPercent = ((u.currentLine - 1) / totalLines) * 100
                    return (
                        <div
                            key={u.clientId}
                            className={`presence-marker ${u.isTyping ? 'is-typing' : ''}`}
                            style={{
                                top: `${topPercent}%`,
                                backgroundColor: u.color
                            }}
                            title={`${u.name} is on line ${u.currentLine}`}
                        />
                    )
                })}
            </div>

            {typingUsers.length > 0 && (
                <style>
                    {typingUsers.map(u => `
                        .cm-ySelectionCaret[style*="${u.color}"] > .cm-ySelectionInfo {
                            opacity: 1 !important;
                            visibility: visible !important;
                            transition: opacity 0.3s ease !important;
                        }
                    `).join('\n')}
                </style>
            )}
            {isLoading && (
                <div className="editor-loading">
                    <div className="spinner"></div>
                    <p>Connecting to room...</p>
                </div>
            )}
            <div
                ref={editorRef}
                className="editor-container"
                style={{ opacity: isLoading ? 0 : 1 }}
                id="code-editor"
            />
        </div>
    )
}

export default Editor
