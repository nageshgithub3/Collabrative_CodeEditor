import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export const useTheme = () => useContext(ThemeContext);

export const ThemeProvider = ({ children }) => {
    const [theme, setTheme] = useState(() => {
        return localStorage.getItem('codesync-theme') || 'dark';
    });

    useEffect(() => {
        const root = window.document.documentElement;
        // Remove existing theme classes
        root.classList.remove('theme-light', 'theme-dracula', 'theme-solarized');
        
        // Add new theme class if not default dark
        if (theme !== 'dark') {
            root.classList.add(`theme-${theme}`);
        }
        
        localStorage.setItem('codesync-theme', theme);
    }, [theme]);

    return (
        <ThemeContext.Provider value={{ theme, setTheme }}>
            {children}
        </ThemeContext.Provider>
    );
};
