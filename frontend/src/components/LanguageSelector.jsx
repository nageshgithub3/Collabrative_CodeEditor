import React, { useState, useRef, useEffect } from 'react';
import './LanguageSelector.css';

export const languages = [
  { value: 'javascript', label: 'JavaScript', icon: '🟨' },
  { value: 'python', label: 'Python', icon: '🟦' },
  { value: 'java', label: 'Java', icon: '☕' },
  { value: 'cpp', label: 'C++', icon: '🔵' },
  { value: 'react', label: 'React', icon: '⚛️' },
  { value: 'html', label: 'HTML/CSS', icon: '🌐' },
  { value: 'go', label: 'Go', icon: '🐹' },
  { value: 'rust', label: 'Rust', icon: '🦀' },
  { value: 'angular', label: 'Angular', icon: '🅰️' },
  { value: 'css', label: 'CSS', icon: '🎨' },
  { value: 'php', label: 'PHP', icon: '🐘' },
  { value: 'sql', label: 'SQL', icon: '🗄️' }
];

function LanguageSelector({ value, onChange, minimal = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selected = languages.find(l => l.value === value) || languages.find(l => l.value === 'javascript');

  return (
    <div className={`custom-select-wrapper ${minimal ? 'minimal' : ''}`} ref={dropdownRef}>
      <div 
        className={`custom-select-trigger ${isOpen ? 'open' : ''}`} 
        onClick={() => setIsOpen(!isOpen)}
        title="Select Language"
      >
        <span className="select-icon">{selected?.icon}</span>
        <span className="select-label">{selected?.label}</span>
        <svg className={`select-chevron ${isOpen ? 'up' : ''}`} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </div>
      
      {isOpen && (
        <div className="custom-select-dropdown glass-card">
          <div className="dropdown-scroll">
            {languages.map((lang) => (
              <div 
                key={lang.value} 
                className={`custom-select-option ${value === lang.value ? 'active' : ''}`}
                onClick={() => {
                  onChange({ target: { value: lang.value } });
                  setIsOpen(false);
                }}
              >
                <span className="option-icon">{lang.icon}</span>
                <span className="option-label">{lang.label}</span>
                {value === lang.value && (
                  <svg className="option-check" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default LanguageSelector;
