'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

export default function LoginPage() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const { login, isLoggedIn, isLoading: authLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!authLoading && isLoggedIn) {
            router.push('/');
        }
    }, [isLoggedIn, authLoading, router]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        try {
            await login(username, password);
            router.push('/');
        } catch (err: any) {
            setError(err.message || '登录失败');
        } finally {
            setIsLoading(false);
        }
    };

    if (authLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-xl">加载中...</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center px-4">
            <div className="max-w-md w-full">
                <div className="glass-card p-8">
                    <div className="text-center mb-8">
                        <div className="text-6xl mb-4">🤖</div>
                        <h1 className="text-3xl font-bold gradient-text">AI工具集合</h1>
                        <p className="text-white/60 mt-2">员工AI使用平台</p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div>
                            <label className="block text-sm font-medium mb-2">用户名</label>
                            <input
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="input-glass"
                                placeholder="请输入用户名"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">密码</label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="input-glass"
                                placeholder="请输入密码"
                                required
                            />
                        </div>

                        {error && (
                            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="btn-primary w-full"
                        >
                            {isLoading ? '登录中...' : '登录'}
                        </button>
                    </form>

                    <p className="text-xs text-white/40 mt-6 text-center">
                        账号由管理员分配，如需账号请联系管理员
                    </p>
                </div>
            </div>
        </div>
    );
}
