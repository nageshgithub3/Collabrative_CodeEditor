import { useState, useRef, useEffect, useCallback } from 'react'
import { Search, X, FileText, ChevronRight } from 'lucide-react'
import './SearchPanel.css'

function SearchPanel({ isOpen, onToggle, sharedFiles, onFileHighlight }) {
    const [query, setQuery] = useState('')
    const [results, setResults] = useState([])
    const [isSearching, setIsSearching] = useState(false)
    const inputRef = useRef(null)

    useEffect(() => {
        if (isOpen && inputRef.current) {
            inputRef.current.focus()
            inputRef.current.select()
        }
    }, [isOpen])

    const handleSearch = useCallback((searchTerm) => {
        setQuery(searchTerm)
        if (!searchTerm.trim()) {
            setResults([])
            return
        }

        setIsSearching(true)
        const newResults = []
        const filesMap = sharedFiles.toJSON()

        Object.keys(filesMap).forEach(filename => {
            // Folders take no search
            if (filename.endsWith('/')) return

            const fileData = filesMap[filename]
            const content = fileData.content || ''
            
            if (content.toLowerCase().includes(searchTerm.toLowerCase())) {
                const lines = content.split('\n')
                lines.forEach((line, index) => {
                    if (line.toLowerCase().includes(searchTerm.toLowerCase())) {
                        newResults.push({
                            filename,
                            line: index + 1,
                            text: line.trim(),
                            id: `${filename}-${index}`
                        })
                    }
                })
            }
        })

        setResults(newResults)
        setIsSearching(false)
    }, [sharedFiles])

    if (!isOpen) return null

    return (
        <div className="search-panel glass-card">
            <div className="search-header">
                <div className="search-title">
                    <Search size={16} />
                    <span>Global Search</span>
                </div>
                <button className="search-close" onClick={onToggle}>
                    <X size={16} />
                </button>
            </div>

            <div className="search-input-wrapper">
                <Search size={14} className="search-icon-inline" />
                <input
                    ref={inputRef}
                    type="text"
                    className="search-input"
                    placeholder="Search in project (Ctrl+Shift+F)"
                    value={query}
                    onChange={(e) => handleSearch(e.target.value)}
                />
                {query && (
                    <button className="search-clear" onClick={() => handleSearch('')}>
                        <X size={12} />
                    </button>
                )}
            </div>

            <div className="search-results">
                {query && results.length === 0 && !isSearching && (
                    <div className="search-no-results">
                        No matches found for "{query}"
                    </div>
                )}
                
                {results.map((res) => (
                    <div 
                        key={res.id} 
                        className="search-result-item"
                        onClick={() => onFileHighlight(res.filename, res.line)}
                    >
                        <div className="search-result-file">
                            <FileText size={12} />
                            <span className="file-name">{res.filename}</span>
                            <span className="line-number">Line {res.line}</span>
                        </div>
                        <div className="search-result-text">
                            {res.text}
                        </div>
                        <ChevronRight size={14} className="search-result-chevron" />
                    </div>
                ))}
            </div>

            <div className="search-footer">
                <span>{results.length} matches found</span>
            </div>
        </div>
    )
}

export default SearchPanel
