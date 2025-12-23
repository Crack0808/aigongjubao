'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

interface User {
    id: string;
    username: string;
    displayName: string;
    role: 'user' | 'admin';
    status: 'active' | 'disabled';
    createdAt: string;
    lastLoginAt: string | null;
}

export default function UsersPage() {
    const [users, setUsers] = useState<User[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showResetModal, setShowResetModal] = useState<User | null>(null);
    const [newUser, setNewUser] = useState({ username: '', password: '', displayName: '', role: 'user' });
    const [newPassword, setNewPassword] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const { isAdmin, isLoading: authLoading, user: currentUser } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!authLoading && !isAdmin) {
            router.push('/');
        }
    }, [isAdmin, authLoading, router]);

    useEffect(() => {
        if (isAdmin) {
            loadUsers();
        }
    }, [isAdmin]);

    const loadUsers = async () => {
        try {
            const result = await fetchApi('/api/users');
            setUsers(result.users || []);
        } catch (error) {
            console.error('Failed to load users:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const createUser = async () => {
        setError('');
        try {
            await fetchApi('/api/users', {
                method: 'POST',
                body: JSON.stringify(newUser),
            });
            setSuccess('用户创建成功');
            setShowCreateModal(false);
            setNewUser({ username: '', password: '', displayName: '', role: 'user' });
            loadUsers();
        } catch (err: any) {
            setError(err.message);
        }
    };

    const toggleUserStatus = async (user: User) => {
        try {
            await fetchApi(`/api/users/${user.id}`, {
                method: 'PUT',
                body: JSON.stringify({ status: user.status === 'active' ? 'disabled' : 'active' }),
            });
            loadUsers();
        } catch (err: any) {
            setError(err.message);
        }
    };

    const deleteUser = async (user: User) => {
        if (!confirm(`确定要删除用户 "${user.displayName}" 吗？`)) return;

        try {
            await fetchApi(`/api/users/${user.id}`, { method: 'DELETE' });
            setSuccess('用户已删除');
            loadUsers();
        } catch (err: any) {
            setError(err.message);
        }
    };

    const resetPassword = async () => {
        if (!showResetModal || !newPassword) return;
        setError('');

        try {
            await fetchApi(`/api/users/${showResetModal.id}/reset-password`, {
                method: 'POST',
                body: JSON.stringify({ newPassword }),
            });
            setSuccess('密码已重置');
            setShowResetModal(null);
            setNewPassword('');
        } catch (err: any) {
            setError(err.message);
        }
    };

    if (authLoading || isLoading) {
        return (
            <div className="flex items-center justify-center h-[calc(100vh-120px)]">
                <div className="text-xl">加载中...</div>
            </div>
        );
    }

    return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-3xl font-bold gradient-text mb-2">用户管理</h1>
                    <p className="text-white/60">管理平台用户账号</p>
                </div>
                <button
                    onClick={() => setShowCreateModal(true)}
                    className="btn-primary flex items-center space-x-2"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    <span>创建用户</span>
                </button>
            </div>

            {error && (
                <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400">
                    {error}
                </div>
            )}

            {success && (
                <div className="mb-6 p-4 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400">
                    {success}
                    <button onClick={() => setSuccess('')} className="float-right">×</button>
                </div>
            )}

            <div className="glass-card overflow-hidden">
                <table className="w-full">
                    <thead>
                        <tr className="border-b border-white/10 bg-white/5">
                            <th className="text-left py-4 px-6 font-medium">用户</th>
                            <th className="text-left py-4 px-6 font-medium">角色</th>
                            <th className="text-left py-4 px-6 font-medium">状态</th>
                            <th className="text-left py-4 px-6 font-medium">最后登录</th>
                            <th className="text-right py-4 px-6 font-medium">操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        {users.map((user) => (
                            <tr key={user.id} className="border-b border-white/5 hover:bg-white/5">
                                <td className="py-4 px-6">
                                    <div>
                                        <p className="font-medium">{user.displayName}</p>
                                        <p className="text-sm text-white/50">@{user.username}</p>
                                    </div>
                                </td>
                                <td className="py-4 px-6">
                                    <span className={`px-2 py-1 rounded text-xs ${user.role === 'admin'
                                            ? 'bg-indigo-500/20 text-indigo-300'
                                            : 'bg-white/10 text-white/60'
                                        }`}>
                                        {user.role === 'admin' ? '管理员' : '普通用户'}
                                    </span>
                                </td>
                                <td className="py-4 px-6">
                                    <span className={`px-2 py-1 rounded text-xs ${user.status === 'active'
                                            ? 'bg-green-500/20 text-green-400'
                                            : 'bg-red-500/20 text-red-400'
                                        }`}>
                                        {user.status === 'active' ? '正常' : '已禁用'}
                                    </span>
                                </td>
                                <td className="py-4 px-6 text-white/50 text-sm">
                                    {user.lastLoginAt
                                        ? new Date(user.lastLoginAt).toLocaleString('zh-CN')
                                        : '从未登录'}
                                </td>
                                <td className="py-4 px-6 text-right">
                                    {user.id !== currentUser?.id && (
                                        <div className="flex items-center justify-end space-x-2">
                                            <button
                                                onClick={() => setShowResetModal(user)}
                                                className="px-3 py-1 rounded-lg text-sm bg-white/5 hover:bg-white/10 transition-all"
                                                title="重置密码"
                                            >
                                                🔑
                                            </button>
                                            <button
                                                onClick={() => toggleUserStatus(user)}
                                                className="px-3 py-1 rounded-lg text-sm bg-white/5 hover:bg-white/10 transition-all"
                                                title={user.status === 'active' ? '禁用' : '启用'}
                                            >
                                                {user.status === 'active' ? '🚫' : '✅'}
                                            </button>
                                            <button
                                                onClick={() => deleteUser(user)}
                                                className="px-3 py-1 rounded-lg text-sm bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all"
                                                title="删除"
                                            >
                                                🗑️
                                            </button>
                                        </div>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Create User Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div className="glass-card p-6 w-full max-w-md mx-4">
                        <h2 className="text-xl font-bold mb-4">创建新用户</h2>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-2">用户名</label>
                                <input
                                    type="text"
                                    value={newUser.username}
                                    onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                                    className="input-glass"
                                    placeholder="用于登录的用户名"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-2">显示名称</label>
                                <input
                                    type="text"
                                    value={newUser.displayName}
                                    onChange={(e) => setNewUser({ ...newUser, displayName: e.target.value })}
                                    className="input-glass"
                                    placeholder="用户的显示名称"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-2">密码</label>
                                <input
                                    type="password"
                                    value={newUser.password}
                                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                                    className="input-glass"
                                    placeholder="至少6位"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-2">角色</label>
                                <select
                                    value={newUser.role}
                                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                                    className="input-glass"
                                >
                                    <option value="user">普通用户</option>
                                    <option value="admin">管理员</option>
                                </select>
                            </div>
                        </div>

                        {error && (
                            <p className="text-red-400 text-sm mt-4">{error}</p>
                        )}

                        <div className="flex space-x-3 mt-6">
                            <button
                                onClick={() => {
                                    setShowCreateModal(false);
                                    setError('');
                                }}
                                className="flex-1 px-4 py-2 rounded-lg border border-white/20 hover:bg-white/5"
                            >
                                取消
                            </button>
                            <button
                                onClick={createUser}
                                className="flex-1 btn-primary"
                            >
                                创建
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Reset Password Modal */}
            {showResetModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div className="glass-card p-6 w-full max-w-md mx-4">
                        <h2 className="text-xl font-bold mb-4">重置密码</h2>
                        <p className="text-white/60 mb-4">为用户 <strong>{showResetModal.displayName}</strong> 设置新密码</p>

                        <div>
                            <label className="block text-sm font-medium mb-2">新密码</label>
                            <input
                                type="password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                className="input-glass"
                                placeholder="至少6位"
                            />
                        </div>

                        {error && (
                            <p className="text-red-400 text-sm mt-4">{error}</p>
                        )}

                        <div className="flex space-x-3 mt-6">
                            <button
                                onClick={() => {
                                    setShowResetModal(null);
                                    setNewPassword('');
                                    setError('');
                                }}
                                className="flex-1 px-4 py-2 rounded-lg border border-white/20 hover:bg-white/5"
                            >
                                取消
                            </button>
                            <button
                                onClick={resetPassword}
                                className="flex-1 btn-primary"
                            >
                                确认重置
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
