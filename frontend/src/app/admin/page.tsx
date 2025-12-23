'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

interface ApiKeyConfig {
    gemini: string;
    openai: string;
    deepseek: string;
    stability: string;
    runway: string;
    luma: string;
    flux: string;
    replicate: string;
    tavily: string;
}

export default function AdminPage() {
    const [apiKeys, setApiKeys] = useState<ApiKeyConfig>({
        gemini: '',
        openai: '',
        deepseek: '',
        stability: '',
        runway: '',
        luma: '',
        flux: '',
        replicate: '',
        tavily: '',
    });
    const [editingKeys, setEditingKeys] = useState<ApiKeyConfig>({
        gemini: '',
        openai: '',
        deepseek: '',
        stability: '',
        runway: '',
        luma: '',
        flux: '',
        replicate: '',
        tavily: '',
    });
    const [message, setMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const { isAdmin, isLoading: authLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!authLoading && !isAdmin) {
            router.push('/');
        }
    }, [isAdmin, authLoading, router]);

    useEffect(() => {
        if (isAdmin) {
            loadConfig();
        }
    }, [isAdmin]);

    const loadConfig = async () => {
        try {
            const config = await fetchApi('/api/config');
            setApiKeys(config.apiKeys || {});
        } catch (error) {
            console.error('Failed to load config:', error);
        }
    };

    const saveApiKey = async (provider: keyof ApiKeyConfig) => {
        if (!editingKeys[provider]) return;

        setIsLoading(true);
        try {
            await fetchApi('/api/config/api-keys', {
                method: 'POST',
                body: JSON.stringify({ provider, apiKey: editingKeys[provider] }),
            });
            setMessage(`${provider} API密钥已保存`);
            setEditingKeys(prev => ({ ...prev, [provider]: '' }));
            loadConfig();
        } catch (error: any) {
            setMessage(`保存失败: ${error.message}`);
        } finally {
            setIsLoading(false);
        }
    };

    const providers = [
        { id: 'gemini', name: 'Google (Gemini + Nano Banana Pro)', icon: '🔮', category: '聊天 + 图片 + 视频' },
        { id: 'openai', name: 'OpenAI (GPT-5.2 + DALL-E + Sora)', icon: '🤖', category: '聊天 + 图片 + 视频' },
        { id: 'deepseek', name: 'DeepSeek', icon: '🔍', category: '聊天' },
        { id: 'tavily', name: 'Tavily (联网搜索)', icon: '🌐', category: 'GPT联网搜索' },
        { id: 'stability', name: 'Stability AI', icon: '🎨', category: '图片' },
        { id: 'flux', name: 'Flux (BFL)', icon: '⚡', category: '图片' },
        { id: 'runway', name: 'Runway', icon: '🎬', category: '视频' },
        { id: 'luma', name: 'Luma Labs', icon: '✨', category: '视频' },
        { id: 'replicate', name: 'Replicate (Minimax + Kling)', icon: '🌟', category: '视频' },
    ];

    if (authLoading) {
        return (
            <div className="flex items-center justify-center h-[calc(100vh-120px)]">
                <div className="text-xl">加载中...</div>
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8">
                <h1 className="text-3xl font-bold gradient-text mb-2">系统设置</h1>
                <p className="text-white/60">配置API密钥和系统参数</p>
            </div>

            {message && (
                <div className={`mb-6 p-4 rounded-xl ${message.includes('失败') ? 'bg-red-500/10 border border-red-500/30 text-red-400' :
                    'bg-green-500/10 border border-green-500/30 text-green-400'
                    }`}>
                    {message}
                    <button onClick={() => setMessage('')} className="float-right">×</button>
                </div>
            )}

            <div className="glass-card p-6">
                <h2 className="text-xl font-bold mb-6">API密钥配置</h2>

                <div className="space-y-6">
                    {providers.map((provider) => (
                        <div key={provider.id} className="border-b border-white/10 pb-6 last:border-0">
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center space-x-3">
                                    <span className="text-2xl">{provider.icon}</span>
                                    <div>
                                        <div className="font-medium">{provider.name}</div>
                                        <div className="text-xs text-white/50">{provider.category}</div>
                                    </div>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <span className={`w-2 h-2 rounded-full ${apiKeys[provider.id as keyof ApiKeyConfig] ? 'bg-green-400' : 'bg-white/30'
                                        }`}></span>
                                    <span className="text-sm text-white/50">
                                        {apiKeys[provider.id as keyof ApiKeyConfig] ? '已配置' : '未配置'}
                                    </span>
                                </div>
                            </div>

                            <div className="flex space-x-3">
                                <input
                                    type="password"
                                    value={editingKeys[provider.id as keyof ApiKeyConfig]}
                                    onChange={(e) => setEditingKeys(prev => ({
                                        ...prev,
                                        [provider.id]: e.target.value
                                    }))}
                                    placeholder={apiKeys[provider.id as keyof ApiKeyConfig] ? '••••••••' : '输入新的API密钥...'}
                                    className="input-glass flex-1"
                                />
                                <button
                                    onClick={() => saveApiKey(provider.id as keyof ApiKeyConfig)}
                                    disabled={!editingKeys[provider.id as keyof ApiKeyConfig] || isLoading}
                                    className="btn-primary px-6"
                                >
                                    保存
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* 使用说明 */}
            <div className="glass-card p-6 mt-6">
                <h2 className="text-xl font-bold mb-4">使用说明</h2>
                <div className="space-y-3 text-white/60">
                    <p>• <strong className="text-white">Google</strong>: 一个密钥支持Gemini聊天、Nano Banana Pro图片/视频生成</p>
                    <p>• <strong className="text-white">OpenAI</strong>: 一个密钥支持GPT-5.2对话、DALL-E图片、Sora 2视频生成</p>
                    <p>• <strong className="text-white">DeepSeek</strong>: 从DeepSeek官网获取API密钥</p>
                    <p>• <strong className="text-cyan-400">Tavily</strong>: 配置后GPT将自动联网搜索实时信息（注册：tavily.com）</p>
                    <p>• <strong className="text-white">Stability AI</strong>: 支持文生图和图生图</p>
                    <p>• <strong className="text-white">Runway</strong>: 支持文生视频和图生视频</p>
                    <p>• <strong className="text-white">Luma Labs</strong>: 支持文生视频和图生视频</p>
                    <p>• <strong className="text-white">Replicate</strong>: 支持Minimax和Kling视频生成</p>
                </div>
            </div>
        </div>
    );
}

