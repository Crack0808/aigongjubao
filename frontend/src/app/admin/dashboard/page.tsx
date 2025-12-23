'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

interface DashboardStats {
    totalCalls: number;
    totalCost: number;
    activeUsers: number;
    byModel: Record<string, { calls: number; cost: number }>;
    byType: Record<string, { calls: number; cost: number }>;
    byUser: Record<string, { calls: number; cost: number; displayName?: string }>;
    dailyStats: Array<{ date: string; calls: number; cost: number }>;
    recentRecords: Array<{
        id: string;
        userId: string;
        model: string;
        type: string;
        cost: number;
        timestamp: string;
    }>;
}

export default function DashboardPage() {
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [days, setDays] = useState(30);
    const [isLoading, setIsLoading] = useState(true);
    const { isAdmin, isLoading: authLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!authLoading && !isAdmin) {
            router.push('/');
        }
    }, [isAdmin, authLoading, router]);

    useEffect(() => {
        if (isAdmin) {
            loadStats();
        }
    }, [isAdmin, days]);

    const loadStats = async () => {
        try {
            const result = await fetchApi(`/api/stats/dashboard?days=${days}`);
            setStats(result);
        } catch (error) {
            console.error('Failed to load stats:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const formatCurrency = (value: number) => {
        return `$${value.toFixed(4)}`;
    };

    const modelNames: Record<string, string> = {
        gemini: 'Gemini',
        gpt: 'GPT-5.2',
        deepseek: 'DeepSeek',
        dalle: 'DALL-E 3',
        stability: 'Stability AI',
        nanobananapro: 'Nano Banana Pro',
        runway: 'Runway',
        luma: 'Luma',
        sora2: 'Sora 2',
        flux2: 'Flux 2',
    };

    const typeNames: Record<string, string> = {
        chat: '聊天',
        image: '图片',
        video: '视频',
    };

    if (authLoading || isLoading) {
        return (
            <div className="flex items-center justify-center h-[calc(100vh-120px)]">
                <div className="text-xl">加载中...</div>
            </div>
        );
    }

    if (!stats) {
        return (
            <div className="flex items-center justify-center h-[calc(100vh-120px)]">
                <div className="text-xl text-red-400">加载失败</div>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-3xl font-bold gradient-text mb-2">使用量仪表盘</h1>
                    <p className="text-white/60">监控API使用情况和消耗成本</p>
                </div>
                <select
                    value={days}
                    onChange={(e) => setDays(parseInt(e.target.value))}
                    className="bg-white/5 border border-white/10 rounded-lg px-4 py-2"
                >
                    <option value={7}>最近7天</option>
                    <option value={30}>最近30天</option>
                    <option value={90}>最近90天</option>
                </select>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="glass-card p-6">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 rounded-xl bg-indigo-500/20">
                            <span className="text-3xl">📊</span>
                        </div>
                        <div>
                            <p className="text-white/60 text-sm">总调用次数</p>
                            <p className="text-3xl font-bold">{stats.totalCalls.toLocaleString()}</p>
                        </div>
                    </div>
                </div>

                <div className="glass-card p-6">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 rounded-xl bg-green-500/20">
                            <span className="text-3xl">💰</span>
                        </div>
                        <div>
                            <p className="text-white/60 text-sm">总消耗费用</p>
                            <p className="text-3xl font-bold">{formatCurrency(stats.totalCost)}</p>
                        </div>
                    </div>
                </div>

                <div className="glass-card p-6">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 rounded-xl bg-purple-500/20">
                            <span className="text-3xl">👥</span>
                        </div>
                        <div>
                            <p className="text-white/60 text-sm">活跃用户数</p>
                            <p className="text-3xl font-bold">{stats.activeUsers}</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                {/* By Model */}
                <div className="glass-card p-6">
                    <h2 className="text-xl font-bold mb-4">按模型统计</h2>
                    {Object.keys(stats.byModel).length === 0 ? (
                        <p className="text-white/50 text-center py-8">暂无数据</p>
                    ) : (
                        <div className="space-y-4">
                            {Object.entries(stats.byModel)
                                .sort((a, b) => b[1].cost - a[1].cost)
                                .map(([model, data]) => (
                                    <div key={model} className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
                                        <div>
                                            <p className="font-medium">{modelNames[model] || model}</p>
                                            <p className="text-sm text-white/50">{data.calls} 次调用</p>
                                        </div>
                                        <p className="text-lg font-bold text-green-400">{formatCurrency(data.cost)}</p>
                                    </div>
                                ))}
                        </div>
                    )}
                </div>

                {/* By Type */}
                <div className="glass-card p-6">
                    <h2 className="text-xl font-bold mb-4">按类型统计</h2>
                    {Object.keys(stats.byType).length === 0 ? (
                        <p className="text-white/50 text-center py-8">暂无数据</p>
                    ) : (
                        <div className="space-y-4">
                            {Object.entries(stats.byType).map(([type, data]) => {
                                const colors: Record<string, string> = {
                                    chat: 'bg-blue-500/20 text-blue-400',
                                    image: 'bg-pink-500/20 text-pink-400',
                                    video: 'bg-cyan-500/20 text-cyan-400',
                                };
                                return (
                                    <div key={type} className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
                                        <div className="flex items-center space-x-3">
                                            <span className={`px-3 py-1 rounded-lg text-sm ${colors[type] || 'bg-white/10'}`}>
                                                {typeNames[type] || type}
                                            </span>
                                            <p className="text-white/50">{data.calls} 次调用</p>
                                        </div>
                                        <p className="text-lg font-bold text-green-400">{formatCurrency(data.cost)}</p>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* By User */}
            <div className="glass-card p-6 mb-8">
                <h2 className="text-xl font-bold mb-4">按用户统计</h2>
                {Object.keys(stats.byUser).length === 0 ? (
                    <p className="text-white/50 text-center py-8">暂无数据</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-white/10">
                                    <th className="text-left py-3 px-4 text-white/60 font-medium">用户</th>
                                    <th className="text-right py-3 px-4 text-white/60 font-medium">调用次数</th>
                                    <th className="text-right py-3 px-4 text-white/60 font-medium">消耗费用</th>
                                </tr>
                            </thead>
                            <tbody>
                                {Object.entries(stats.byUser)
                                    .sort((a, b) => b[1].cost - a[1].cost)
                                    .map(([userId, data]) => (
                                        <tr key={userId} className="border-b border-white/5 hover:bg-white/5">
                                            <td className="py-3 px-4">{data.displayName || '未知用户'}</td>
                                            <td className="py-3 px-4 text-right">{data.calls}</td>
                                            <td className="py-3 px-4 text-right text-green-400">{formatCurrency(data.cost)}</td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Recent Records */}
            <div className="glass-card p-6">
                <h2 className="text-xl font-bold mb-4">最近使用记录</h2>
                {stats.recentRecords.length === 0 ? (
                    <p className="text-white/50 text-center py-8">暂无记录</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-white/10">
                                    <th className="text-left py-3 px-4 text-white/60 font-medium">时间</th>
                                    <th className="text-left py-3 px-4 text-white/60 font-medium">类型</th>
                                    <th className="text-left py-3 px-4 text-white/60 font-medium">模型</th>
                                    <th className="text-right py-3 px-4 text-white/60 font-medium">费用</th>
                                </tr>
                            </thead>
                            <tbody>
                                {stats.recentRecords.slice(0, 20).map((record) => (
                                    <tr key={record.id} className="border-b border-white/5 hover:bg-white/5">
                                        <td className="py-3 px-4 text-white/60">
                                            {new Date(record.timestamp).toLocaleString('zh-CN')}
                                        </td>
                                        <td className="py-3 px-4">
                                            <span className="px-2 py-1 rounded text-xs bg-white/10">
                                                {typeNames[record.type] || record.type}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4">{modelNames[record.model] || record.model}</td>
                                        <td className="py-3 px-4 text-right text-green-400">{formatCurrency(record.cost)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
