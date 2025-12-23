'use client';

import { useState, useEffect } from 'react';
import { fetchApi } from '@/lib/api';

interface ConversationSummary {
    id: string;
    model: string;
    title: string;
    messageCount: number;
    createdAt: string;
    updatedAt: string;
}

interface ConversationSidebarProps {
    currentConversationId: string | null;
    currentModel: string;
    onSelectConversation: (id: string) => void;
    onNewConversation: () => void;
}

export default function ConversationSidebar({
    currentConversationId,
    currentModel,
    onSelectConversation,
    onNewConversation
}: ConversationSidebarProps) {
    const [conversations, setConversations] = useState<ConversationSummary[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        loadConversations();
    }, []);

    const loadConversations = async () => {
        try {
            const result = await fetchApi('/api/conversations');
            setConversations(result.conversations || []);
        } catch (error) {
            console.error('Failed to load conversations:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const deleteConversation = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm('确定要删除这个对话吗？')) return;

        try {
            await fetchApi(`/api/conversations/${id}`, { method: 'DELETE' });
            setConversations(prev => prev.filter(c => c.id !== id));
            if (currentConversationId === id) {
                onNewConversation();
            }
        } catch (error) {
            console.error('Failed to delete conversation:', error);
        }
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

        if (diffDays === 0) return '今天';
        if (diffDays === 1) return '昨天';
        if (diffDays < 7) return `${diffDays}天前`;
        return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
    };

    const modelColors: Record<string, string> = {
        gemini: 'text-blue-400',
        gpt: 'text-green-400',
        deepseek: 'text-purple-400',
    };

    // 按日期分组
    const groupedConversations = conversations.reduce((groups, conv) => {
        const date = formatDate(conv.updatedAt);
        if (!groups[date]) groups[date] = [];
        groups[date].push(conv);
        return groups;
    }, {} as Record<string, ConversationSummary[]>);

    return (
        <div className="h-full flex flex-col">
            <div className="p-4 border-b border-white/10">
                <button
                    onClick={onNewConversation}
                    className="btn-primary w-full flex items-center justify-center space-x-2"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    <span>新对话</span>
                </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
                {isLoading ? (
                    <div className="text-center text-white/50 py-8">加载中...</div>
                ) : conversations.length === 0 ? (
                    <div className="text-center text-white/50 py-8">
                        <div className="text-3xl mb-2">💬</div>
                        <p className="text-sm">暂无对话记录</p>
                    </div>
                ) : (
                    Object.entries(groupedConversations).map(([date, convs]) => (
                        <div key={date} className="mb-4">
                            <div className="text-xs text-white/40 px-2 py-1">{date}</div>
                            {convs.map((conv) => (
                                <div
                                    key={conv.id}
                                    onClick={() => onSelectConversation(conv.id)}
                                    className={`group p-3 rounded-lg cursor-pointer mb-1 transition-all ${currentConversationId === conv.id
                                            ? 'bg-indigo-500/20 border border-indigo-500/50'
                                            : 'hover:bg-white/5'
                                        }`}
                                >
                                    <div className="flex items-start justify-between">
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium truncate">
                                                {conv.title || '新对话'}
                                            </p>
                                            <div className="flex items-center space-x-2 mt-1">
                                                <span className={`text-xs ${modelColors[conv.model] || 'text-white/50'}`}>
                                                    {conv.model.toUpperCase()}
                                                </span>
                                                <span className="text-xs text-white/40">
                                                    {conv.messageCount}条消息
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            onClick={(e) => deleteConversation(conv.id, e)}
                                            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-white/10 text-white/40 hover:text-red-400 transition-all"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
