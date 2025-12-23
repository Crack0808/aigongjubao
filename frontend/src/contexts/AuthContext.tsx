'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { fetchApi, API_BASE_URL } from '@/lib/api';

interface User {
    id: string;
    username: string;
    displayName: string;
    role: 'user' | 'admin';
    status: string;
}

interface AuthContextType {
    user: User | null;
    isLoading: boolean;
    isLoggedIn: boolean;
    isAdmin: boolean;
    login: (username: string, password: string) => Promise<void>;
    logout: () => void;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const refreshUser = async () => {
        const token = localStorage.getItem('user_token');
        if (!token) {
            setUser(null);
            setIsLoading(false);
            return;
        }

        try {
            const result = await fetchApi('/api/auth/verify');
            setUser(result.user);
        } catch (error) {
            localStorage.removeItem('user_token');
            setUser(null);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        refreshUser();
    }, []);

    const login = async (username: string, password: string) => {
        const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || '登录失败');
        }

        localStorage.setItem('user_token', result.token);
        setUser(result.user);
    };

    const logout = () => {
        localStorage.removeItem('user_token');
        setUser(null);
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                isLoading,
                isLoggedIn: !!user,
                isAdmin: user?.role === 'admin',
                login,
                logout,
                refreshUser,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
