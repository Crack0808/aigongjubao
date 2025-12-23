'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';

import ChangePasswordModal from './ChangePasswordModal';

export default function Navbar() {
    const pathname = usePathname();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
    const { user, isLoggedIn, isAdmin, logout } = useAuth();

    // 登录页面不显示导航栏
    if (pathname === '/login') {
        return null;
    }

    const navItems = [
        { href: '/', label: '首页', icon: '🏠' },
        { href: '/chat', label: '聊天', icon: '💬' },
        { href: '/image', label: '图片', icon: '🖼️' },
        { href: '/video', label: '视频', icon: '🎬' },
    ];

    const adminItems = [
        { href: '/admin/dashboard', label: '仪表盘', icon: '📊' },
        { href: '/admin/users', label: '用户管理', icon: '👥' },
        { href: '/admin', label: '系统设置', icon: '⚙️' },
    ];

    const handleLogout = () => {
        logout();
        window.location.href = '/login';
    };

    return (
        <>
            <nav className="fixed top-0 left-0 right-0 z-50 glass-card border-t-0 border-x-0 rounded-none">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        {/* Logo */}
                        <Link href="/" className="flex items-center space-x-2">
                            <span className="text-2xl">🤖</span>
                            <span className="font-bold text-lg gradient-text">AI工具集合</span>
                        </Link>

                        {/* Desktop Nav */}
                        <div className="hidden md:flex items-center space-x-1">
                            {isLoggedIn && (
                                <>
                                    {navItems.map((item) => (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            className={`px-4 py-2 rounded-lg flex items-center space-x-1 transition-all ${pathname === item.href
                                                ? 'bg-white/10 text-white'
                                                : 'text-white/70 hover:text-white hover:bg-white/5'
                                                }`}
                                        >
                                            <span>{item.icon}</span>
                                            <span>{item.label}</span>
                                        </Link>
                                    ))}

                                    {isAdmin && (
                                        <div className="relative group">
                                            <button className="px-4 py-2 rounded-lg flex items-center space-x-1 text-white/70 hover:text-white hover:bg-white/5 transition-all">
                                                <span>⚙️</span>
                                                <span>管理</span>
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                </svg>
                                            </button>
                                            <div className="absolute right-0 mt-2 w-48 glass-card py-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
                                                {adminItems.map((item) => (
                                                    <Link
                                                        key={item.href}
                                                        href={item.href}
                                                        className="block px-4 py-2 text-white/70 hover:text-white hover:bg-white/5"
                                                    >
                                                        <span className="mr-2">{item.icon}</span>
                                                        {item.label}
                                                    </Link>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        {/* User Info */}
                        <div className="hidden md:flex items-center space-x-4">
                            {isLoggedIn ? (
                                <>
                                    <div className="text-sm flex items-center">
                                        <span className="text-white/60">欢迎，</span>
                                        <span className="text-white font-medium">{user?.displayName}</span>
                                        {isAdmin && (
                                            <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-indigo-500/20 text-indigo-300">
                                                管理员
                                            </span>
                                        )}
                                    </div>

                                    <button
                                        onClick={() => setIsChangePasswordOpen(true)}
                                        className="text-xs text-indigo-300 hover:text-indigo-200 transition-colors"
                                    >
                                        修改密码
                                    </button>

                                    <button
                                        onClick={handleLogout}
                                        className="px-3 py-1.5 rounded-lg border border-white/20 text-white/70 hover:text-white hover:bg-white/5 text-sm transition-all"
                                    >
                                        退出
                                    </button>
                                </>
                            ) : (
                                <Link href="/login" className="btn-primary px-4 py-2 text-sm">
                                    登录
                                </Link>
                            )}
                        </div>

                        {/* Mobile Menu Button */}
                        <button
                            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                            className="md:hidden p-2 rounded-lg hover:bg-white/5"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d={isMobileMenuOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'}
                                />
                            </svg>
                        </button>
                    </div>

                    {/* Mobile Menu */}
                    {isMobileMenuOpen && (
                        <div className="md:hidden py-4 border-t border-white/10">
                            {isLoggedIn ? (
                                <>
                                    <div className="px-4 py-2 text-sm text-white/60 mb-2">
                                        登录为: <span className="text-white">{user?.displayName}</span>
                                    </div>
                                    {navItems.map((item) => (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            className="block px-4 py-2 text-white/70 hover:text-white"
                                            onClick={() => setIsMobileMenuOpen(false)}
                                        >
                                            <span className="mr-2">{item.icon}</span>
                                            {item.label}
                                        </Link>
                                    ))}
                                    {isAdmin && (
                                        <>
                                            <div className="border-t border-white/10 my-2"></div>
                                            {adminItems.map((item) => (
                                                <Link
                                                    key={item.href}
                                                    href={item.href}
                                                    className="block px-4 py-2 text-white/70 hover:text-white"
                                                    onClick={() => setIsMobileMenuOpen(false)}
                                                >
                                                    <span className="mr-2">{item.icon}</span>
                                                    {item.label}
                                                </Link>
                                            ))}
                                        </>
                                    )}
                                    <div className="border-t border-white/10 my-2"></div>
                                    <button
                                        onClick={() => {
                                            setIsChangePasswordOpen(true);
                                            setIsMobileMenuOpen(false);
                                        }}
                                        className="block w-full text-left px-4 py-2 text-indigo-300 hover:bg-white/5"
                                    >
                                        修改密码
                                    </button>
                                    <button
                                        onClick={handleLogout}
                                        className="block w-full text-left px-4 py-2 text-red-400 hover:bg-white/5"
                                    >
                                        退出登录
                                    </button>
                                </>
                            ) : (
                                <Link
                                    href="/login"
                                    className="block px-4 py-2 text-white"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                >
                                    登录
                                </Link>
                            )}
                        </div>
                    )}
                </div>
            </nav>

            <ChangePasswordModal
                isOpen={isChangePasswordOpen}
                onClose={() => setIsChangePasswordOpen(false)}
            />
        </>
    );
}
