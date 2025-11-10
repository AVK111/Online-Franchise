import React, { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  login: (token: string, userData: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    // Check if user is logged in on initial load
    const token = localStorage.getItem('token');
    let userDataString = localStorage.getItem('userData');
    
    if (token && userDataString) {
      // 🚀 DEFENSIVE PARSING: Check for the crash-inducing string "undefined"
      if (userDataString === 'undefined' || userDataString === 'null') {
          console.error("Found invalid data in localStorage. Clearing authentication state.");
          localStorage.removeItem('token');
          localStorage.removeItem('userData');
          return; // Stop initialization
      }
      
      try {
          // Attempt to parse the user data
          const userData = JSON.parse(userDataString) as User;
          setUser(userData);
      } catch (error) {
          // Handle corrupted JSON that isn't the simple "undefined" string
          console.error("Error parsing user data from storage. Clearing state.", error);
          localStorage.removeItem('token');
          localStorage.removeItem('userData');
      }
    }
  }, []);

  const login = (token: string, userData: User) => {
    // Store the token and user data
    localStorage.setItem('token', token);
    localStorage.setItem('userData', JSON.stringify(userData));
    setUser(userData);
  };

  const logout = () => {
    // Remove all authentication items
    localStorage.removeItem('token');
    localStorage.removeItem('userData');
    setUser(null);
    navigate('/login');
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};