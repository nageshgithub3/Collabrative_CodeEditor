import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Command, Search, Code, FilePlus, Palette, Settings, Terminal, MessageSquare, Bot, Play } from 'lucide-react';
import './CommandPalette.css';
import { useTheme } from '../context/ThemeContext';

const CommandPalette = ({ isOpen, onClose, commands }) => {
    const [query, setQuery] = useState('');
    const [selectedIndex, setSelectedIndex] = useState(0);
    const inputRef = useRef(null);
    const resultsRef = useRef(null);

    const filteredCommands = commands.filter(cmd => 
        cmd.label.toLowerCase().includes(query.toLowerCase()) ||
        cmd.category.toLowerCase().includes(query.toLowerCase())
    );

    useEffect(() => {
        if (isOpen) {
            setQuery('');
            setSelectedIndex(0);
            setTimeout(() => inputRef.current?.focus(), 10);
        }
    }, [isOpen]);

    const handleKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex(prev => (prev + 1) % filteredCommands.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex(prev => (prev - 1 + filteredCommands.length) % filteredCommands.length);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (filteredCommands[selectedIndex]) {
                filteredCommands[selectedIndex].action();
                onClose();
            }
        } else if (e.key === 'Escape') {
            onClose();
        }
    };

    useEffect(() => {
        const item = resultsRef.current?.children[selectedIndex];
        if (item) {
            item.scrollIntoView({ block: 'nearest' });
        }
    }, [selectedIndex]);

    if (!isOpen) return null;

    return (
        <div className="command-palette-overlay" onClick={onClose}>
            <div className="command-palette-modal glass-card" onClick={e => e.stopPropagation()}>
                <div className="search-container">
                    <Search className="search-icon" size={20} />
                    <input
                        ref={inputRef}
                        type="text"
                        className="command-input"
                        placeholder="Type a command or search..."
                        value={query}
                        onChange={e => {
                            setQuery(e.target.value);
                            setSelectedIndex(0);
                        }}
                        onKeyDown={handleKeyDown}
                    />
                    <div className="kbd-hint">ESC</div>
                </div>

                <div className="results-container" ref={resultsRef}>
                    {filteredCommands.length > 0 ? (
                        filteredCommands.map((cmd, index) => (
                            <div
                                key={index}
                                className={`command-item ${index === selectedIndex ? 'selected' : ''}`}
                                onClick={() => {
                                    cmd.action();
                                    onClose();
                                }}
                                onMouseEnter={() => setSelectedIndex(index)}
                            >
                                <div className="command-info">
                                    <span className="command-icon">{cmd.icon}</span>
                                    <div className="command-text">
                                        <div className="command-label">{cmd.label}</div>
                                        <div className="command-category">{cmd.category}</div>
                                    </div>
                                </div>
                                {cmd.shortcut && (
                                    <div className="command-shortcut">{cmd.shortcut}</div>
                                )}
                            </div>
                        ))
                    ) : (
                        <div className="no-results">No commands found</div>
                    )}
                </div>

                <div className="command-palette-footer">
                    <span>↑↓ to navigate</span>
                    <span>ENTER to select</span>
                    <span>ESC to close</span>
                </div>
            </div>
        </div>
    );
};

export default CommandPalette;
