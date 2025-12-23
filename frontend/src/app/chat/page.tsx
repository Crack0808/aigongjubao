'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { fetchStream, fetchApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import ConversationSidebar from '@/components/ConversationSidebar';

interface Message {
    role: 'user' | 'assistant';
    content: string;
}

interface Model {
    id: string;
    name: string;
    description: string;
}

const models: Model[] = [
    { id: 'gemini', name: 'Google Gemini', description: '快速响应，适合日常对话' },
    { id: 'gpt', name: 'GPT', description: 'OpenAI最新最强模型' },
    { id: 'deepseek', name: 'DeepSeek', description: '国产高性能模型' },
];

// GPT 子模型列表
const gptSubModels = [
    { id: 'chatgpt-4o-latest', name: 'GPT-5.2', desc: '最新最强模型' },
    { id: 'gpt-4o', name: 'GPT-4o', desc: '速度优化版' },
    { id: 'gpt-4o-mini', name: 'GPT-4o Mini', desc: '轻量快速版' },
    { id: 'gpt-4.1', name: 'GPT-4.1', desc: '增强推理能力' },
    { id: 'o1', name: 'o1', desc: '深度思考模型' },
    { id: 'o1-mini', name: 'o1-mini', desc: '轻量思考模型' },
];

// Gemini 子模型列表
const geminiSubModels = [
    { id: 'gemini-3-pro-preview', name: 'Gemini 3 Pro', desc: '最强模型，顶级推理' },
    { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash', desc: 'Pro级智能，Flash速度' },
    { id: 'gemini-2.5-pro-preview-05-06', name: 'Gemini 2.5 Pro', desc: '强大推理能力' },
    { id: 'gemini-2.5-flash-preview-05-20', name: 'Gemini 2.5 Flash', desc: '速度与性能平衡' },
    { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash', desc: '快速响应' },
    { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro', desc: '稳定版本' },
    { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash', desc: '轻量快速' },
];

// DeepSeek 子模型列表
const deepseekSubModels = [
    { id: 'deepseek-chat', name: 'DeepSeek V3', desc: '全面升级，性能强悍' },
    { id: 'deepseek-reasoner', name: 'DeepSeek R1', desc: '深度思考，逻辑推理' },
];

export default function ChatPage() {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [selectedModel, setSelectedModel] = useState('gemini');
    const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
    const [showHistory, setShowHistory] = useState(true);
    const [selectedGptModel, setSelectedGptModel] = useState('chatgpt-4o-latest');
    const [selectedGeminiModel, setSelectedGeminiModel] = useState('gemini-3-flash-preview');
    const [selectedDeepSeekModel, setSelectedDeepSeekModel] = useState('deepseek-chat'); // DeepSeek子模型状态
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const { isLoggedIn, isLoading: authLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!authLoading && !isLoggedIn) {
            router.push('/login');
        }
    }, [isLoggedIn, authLoading, router]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const loadConversation = async (conversationId: string) => {
        try {
            const result = await fetchApi(`/api/conversations/${conversationId}`);
            const conv = result.conversation;
            setCurrentConversationId(conv.id);
            setSelectedModel(conv.model);
            setMessages(conv.messages.map((m: any) => ({
                role: m.role,
                content: m.content
            })));
        } catch (error) {
            console.error('Failed to load conversation:', error);
        }
    };

    const handleNewConversation = () => {
        setCurrentConversationId(null);
        setMessages([]);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userMessage: Message = { role: 'user', content: input };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);

        const assistantMessage: Message = { role: 'assistant', content: '' };
        setMessages(prev => [...prev, assistantMessage]);

        try {
            let fullResponse = '';

            // 确定当前使用的具体子模型
            let actualModel: string | undefined;
            if (selectedModel === 'gpt') actualModel = selectedGptModel;
            else if (selectedModel === 'gemini') actualModel = selectedGeminiModel;
            else if (selectedModel === 'deepseek') actualModel = selectedDeepSeekModel;

            await fetchStream(
                `/api/chat/${selectedModel}`,
                {
                    messages: [...messages, userMessage],
                    model: actualModel
                },
                (chunk) => {
                    fullResponse += chunk;
                    setMessages(prev =>
                        prev.map((msg, idx) =>
                            idx === prev.length - 1 && msg.role === 'assistant'
                                ? { ...msg, content: msg.content + chunk }
                                : msg
                        )
                    );
                }
            );

            // 保存对话
            if (currentConversationId) {
                // 更新现有对话
                await fetchApi(`/api/conversations/${currentConversationId}/messages`, {
                    method: 'POST',
                    body: JSON.stringify({ role: 'user', content: userMessage.content }),
                });
                await fetchApi(`/api/conversations/${currentConversationId}/messages`, {
                    method: 'POST',
                    body: JSON.stringify({ role: 'assistant', content: fullResponse }),
                });
            } else {
                // 创建新对话
                const result = await fetchApi('/api/conversations', {
                    method: 'POST',
                    body: JSON.stringify({
                        model: selectedModel,
                        title: userMessage.content.slice(0, 50),
                        messages: [
                            { role: 'user', content: userMessage.content, timestamp: new Date().toISOString() },
                            { role: 'assistant', content: fullResponse, timestamp: new Date().toISOString() }
                        ]
                    }),
                });
                setCurrentConversationId(result.conversation.id);
            }
        } catch (error: any) {
            setMessages(prev => {
                const newMessages = [...prev];
                const lastMessage = newMessages[newMessages.length - 1];
                if (lastMessage.role === 'assistant') {
                    lastMessage.content = `错误: ${error.message}`;
                }
                return newMessages;
            });
        } finally {
            setIsLoading(false);
        }
    };

    if (authLoading) {
        return (
            <div className="flex items-center justify-center h-[calc(100vh-120px)]">
                <div className="text-xl">加载中...</div>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex gap-4 h-[calc(100vh-120px)]">
                {/* Left Sidebar - Model Selection */}
                <div className="hidden lg:block w-56 flex-shrink-0">
                    <div className="glass-card p-4 h-full">
                        <h2 className="text-lg font-semibold mb-4">选择模型</h2>
                        <div className="space-y-2">
                            {models.map((model) => (
                                <button
                                    key={model.id}
                                    onClick={() => setSelectedModel(model.id)}
                                    className={`w-full p-3 rounded-lg text-left transition-all ${selectedModel === model.id
                                        ? 'bg-indigo-500/20 border border-indigo-500/50'
                                        : 'hover:bg-white/5 border border-transparent'
                                        }`}
                                >
                                    <div className="font-medium">{model.name}</div>
                                    <div className="text-sm text-white/50">{model.description}</div>
                                </button>
                            ))}
                        </div>

                        {/* GPT 子模型选择器 */}
                        {selectedModel === 'gpt' && (
                            <div className="mt-4 pt-4 border-t border-white/10">
                                <h3 className="text-sm font-medium mb-2 text-indigo-300">选择GPT版本</h3>
                                <div className="space-y-1">
                                    {gptSubModels.map((subModel) => (
                                        <button
                                            key={subModel.id}
                                            onClick={() => setSelectedGptModel(subModel.id)}
                                            className={`w-full p-2 rounded-lg text-left text-sm transition-all ${selectedGptModel === subModel.id
                                                ? 'bg-green-500/20 border border-green-500/50'
                                                : 'hover:bg-white/5 border border-transparent'
                                                }`}
                                        >
                                            <div className="font-medium">{subModel.name}</div>
                                            <div className="text-xs text-white/40">{subModel.desc}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Gemini 子模型选择器 */}
                        {selectedModel === 'gemini' && (
                            <div className="mt-4 pt-4 border-t border-white/10">
                                <h3 className="text-sm font-medium mb-2 text-blue-300">选择Gemini版本</h3>
                                <div className="space-y-1">
                                    {geminiSubModels.map((subModel) => (
                                        <button
                                            key={subModel.id}
                                            onClick={() => setSelectedGeminiModel(subModel.id)}
                                            className={`w-full p-2 rounded-lg text-left text-sm transition-all ${selectedGeminiModel === subModel.id
                                                ? 'bg-blue-500/20 border border-blue-500/50'
                                                : 'hover:bg-white/5 border border-transparent'
                                                }`}
                                        >
                                            <div className="font-medium">{subModel.name}</div>
                                            <div className="text-xs text-white/40">{subModel.desc}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* DeepSeek 子模型选择器 */}
                        {selectedModel === 'deepseek' && (
                            <div className="mt-4 pt-4 border-t border-white/10">
                                <h3 className="text-sm font-medium mb-2 text-purple-300">选择DeepSeek版本</h3>
                                <div className="space-y-1">
                                    {deepseekSubModels.map((subModel) => (
                                        <button
                                            key={subModel.id}
                                            onClick={() => setSelectedDeepSeekModel(subModel.id)}
                                            className={`w-full p-2 rounded-lg text-left text-sm transition-all ${selectedDeepSeekModel === subModel.id
                                                ? 'bg-purple-500/20 border border-purple-500/50'
                                                : 'hover:bg-white/5 border border-transparent'
                                                }`}
                                        >
                                            <div className="font-medium">{subModel.name}</div>
                                            <div className="text-xs text-white/40">{subModel.desc}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Main Chat Area */}
                <div className="flex-1 flex flex-col glass-card overflow-hidden">
                    {/* Mobile Model Selector */}
                    <div className="lg:hidden border-b border-white/10 p-3">
                        <div className="flex gap-2">
                            <select
                                value={selectedModel}
                                onChange={(e) => setSelectedModel(e.target.value)}
                                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2"
                            >
                                {models.map((model) => (
                                    <option key={model.id} value={model.id}>
                                        {model.name}
                                    </option>
                                ))}
                            </select>
                            {selectedModel === 'gpt' && (
                                <select
                                    value={selectedGptModel}
                                    onChange={(e) => setSelectedGptModel(e.target.value)}
                                    className="flex-1 bg-green-500/10 border border-green-500/30 rounded-lg px-3 py-2 text-sm"
                                >
                                    {gptSubModels.map((subModel) => (
                                        <option key={subModel.id} value={subModel.id}>
                                            {subModel.name}
                                        </option>
                                    ))}
                                </select>
                            )}
                            {selectedModel === 'gemini' && (
                                <select
                                    value={selectedGeminiModel}
                                    onChange={(e) => setSelectedGeminiModel(e.target.value)}
                                    className="flex-1 bg-blue-500/10 border border-blue-500/30 rounded-lg px-3 py-2 text-sm"
                                >
                                    {geminiSubModels.map((subModel) => (
                                        <option key={subModel.id} value={subModel.id}>
                                            {subModel.name}
                                        </option>
                                    ))}
                                </select>
                            )}
                            {selectedModel === 'deepseek' && (
                                <select
                                    value={selectedDeepSeekModel}
                                    onChange={(e) => setSelectedDeepSeekModel(e.target.value)}
                                    className="flex-1 bg-purple-500/10 border border-purple-500/30 rounded-lg px-3 py-2 text-sm"
                                >
                                    {deepseekSubModels.map((subModel) => (
                                        <option key={subModel.id} value={subModel.id}>
                                            {subModel.name}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-4">
                        {messages.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center">
                                <div className="text-6xl mb-4">💬</div>
                                <h2 className="text-2xl font-bold mb-2">开始对话</h2>
                                <p className="text-white/60">
                                    当前使用: {models.find(m => m.id === selectedModel)?.name}
                                </p>
                            </div>
                        ) : (
                            messages.map((message, index) => (
                                <div
                                    key={index}
                                    className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                                >
                                    <div
                                        className={`max-w-[80%] p-4 ${message.role === 'user' ? 'message-user' : 'message-assistant'
                                            }`}
                                    >
                                        <div className="whitespace-pre-wrap">{message.content}</div>
                                        {message.role === 'assistant' && isLoading && index === messages.length - 1 && !message.content && (
                                            <span className="loading-dots">思考中</span>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Input Area */}
                    <div className="border-t border-white/10 p-4">
                        <form onSubmit={handleSubmit} className="flex gap-3">
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="输入消息..."
                                className="input-glass flex-1"
                                disabled={isLoading}
                            />
                            <button
                                type="submit"
                                disabled={isLoading || !input.trim()}
                                className="btn-primary px-6"
                            >
                                {isLoading ? '发送中...' : '发送'}
                            </button>
                        </form>
                    </div>
                </div>

                {/* Right Sidebar - Conversation History */}
                <div className={`hidden xl:block w-72 flex-shrink-0 transition-all ${showHistory ? '' : 'xl:hidden'}`}>
                    <div className="glass-card h-full overflow-hidden">
                        <ConversationSidebar
                            currentConversationId={currentConversationId}
                            currentModel={selectedModel}
                            onSelectConversation={loadConversation}
                            onNewConversation={handleNewConversation}
                        />
                    </div>
                </div>

                {/* Toggle History Button (for smaller screens) */}
                <button
                    onClick={() => setShowHistory(!showHistory)}
                    className="fixed bottom-24 right-4 xl:hidden z-50 p-3 rounded-full bg-indigo-500 text-white shadow-lg"
                >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                </button>
            </div>
        </div>
    );
}
