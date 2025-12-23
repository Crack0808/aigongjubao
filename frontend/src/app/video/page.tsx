'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { fetchApi, uploadFile, API_BASE_URL } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

type TabType = 'text-to-video' | 'image-to-video';
type Provider = 'runway' | 'luma' | 'nanobananapro' | 'sora2' | 'minimax' | 'kling';

interface VideoTask {
    id: string;
    provider: Provider;
    prompt: string;
    status: 'processing' | 'completed' | 'failed';
    url?: string;
    progress?: number;  // 0-100 的进度值
}

const providers = [
    { id: 'runway', name: 'Runway Gen-3', icon: '🎥', desc: '高质量视频', supportsImage: true },
    { id: 'luma', name: 'Luma', icon: '✨', desc: '自然运动', supportsImage: true },
    { id: 'nanobananapro', name: 'Nano Banana Pro', icon: '🍌', desc: 'Google高级模型', supportsImage: false },
    { id: 'sora2', name: 'Sora', icon: '🎬', desc: 'OpenAI顶级模型', supportsImage: false },
    { id: 'minimax', name: 'Minimax Video', icon: '🌟', desc: 'Replicate高质量', supportsImage: false },
    { id: 'kling', name: 'Kling v2.0', icon: '🎬', desc: '快影2.0版', supportsImage: false },
];

// Sora模型选项
const soraModels = [
    { id: 'sora-2', name: 'Sora 2', desc: '快速生成，适合迭代' },
    { id: 'sora-2-pro', name: 'Sora 2 Pro', desc: '高质量，适合成品' },
];

export default function VideoPage() {
    const [activeTab, setActiveTab] = useState<TabType>('text-to-video');
    const [prompt, setPrompt] = useState('');
    const [selectedProvider, setSelectedProvider] = useState<Provider>('runway');
    const [isLoading, setIsLoading] = useState(false);
    const [tasks, setTasks] = useState<VideoTask[]>([]);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Sora 专用配置
    const [soraModel, setSoraModel] = useState<'sora-2' | 'sora-2-pro'>('sora-2');
    const [soraDuration, setSoraDuration] = useState<number>(5);
    const [soraAspectRatio, setSoraAspectRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');
    const [soraResolution, setSoraResolution] = useState<'720p' | '1080p'>('720p');

    // Minimax 专用配置
    const [minimaxAspectRatio, setMinimaxAspectRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');
    const [minimaxPromptOptimizer, setMinimaxPromptOptimizer] = useState<boolean>(true);

    // Kling 专用配置
    const [klingAspectRatio, setKlingAspectRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');
    const [klingDuration, setKlingDuration] = useState<5 | 10>(5);
    const [klingCfgScale, setKlingCfgScale] = useState<number>(0.5);

    const { isLoggedIn, isLoading: authLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!authLoading && !isLoggedIn) {
            router.push('/login');
        }
    }, [isLoggedIn, authLoading, router]);

    // Poll for task status
    useEffect(() => {
        const processingTasks = tasks.filter(t => t.status === 'processing');
        if (processingTasks.length === 0) return;

        const interval = setInterval(async () => {
            for (const task of processingTasks) {
                try {
                    let endpoint = '';
                    if (task.provider === 'runway') {
                        endpoint = `/api/video/runway/status/${task.id}`;
                    } else if (task.provider === 'luma') {
                        endpoint = `/api/video/luma/status/${task.id}`;
                    } else if (task.provider === 'nanobananapro') {
                        endpoint = `/api/video/nanobananapro/status/${task.id}`;
                    } else if (task.provider === 'sora2') {
                        endpoint = `/api/video/sora2/status/${task.id}`;
                    } else if (task.provider === 'minimax') {
                        endpoint = `/api/video/minimax/status/${task.id}`;
                    } else if (task.provider === 'kling') {
                        endpoint = `/api/video/kling/status/${task.id}`;
                    }

                    const result = await fetchApi(endpoint);

                    if (result.status === 'completed') {
                        setTasks(prev => prev.map(t =>
                            t.id === task.id
                                ? { ...t, status: 'completed', url: `${API_BASE_URL}${result.url}`, progress: 100 }
                                : t
                        ));
                    } else if (result.status === 'failed') {
                        setTasks(prev => prev.map(t =>
                            t.id === task.id
                                ? { ...t, status: 'failed' }
                                : t
                        ));
                    } else {
                        // 更新进度
                        setTasks(prev => prev.map(t =>
                            t.id === task.id
                                ? { ...t, progress: result.progress || t.progress || 0 }
                                : t
                        ));
                    }
                } catch (error) {
                    console.error('Status check failed:', error);
                }
            }
        }, 5000);

        return () => clearInterval(interval);
    }, [tasks]);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setSelectedFile(file);
            setPreviewUrl(URL.createObjectURL(file));
        }
    };

    const generateTextToVideo = async () => {
        if (!prompt.trim()) return;
        setIsLoading(true);

        try {
            let endpoint = '';
            let body: any = { prompt, duration: 5 };

            if (selectedProvider === 'runway') {
                endpoint = '/api/video/runway/text-to-video';
            } else if (selectedProvider === 'luma') {
                endpoint = '/api/video/luma/text-to-video';
            } else if (selectedProvider === 'nanobananapro') {
                endpoint = '/api/video/nanobananapro/text-to-video';
            } else if (selectedProvider === 'sora2') {
                endpoint = '/api/video/sora2/text-to-video';
                body = {
                    prompt,
                    model: soraModel,
                    duration: soraDuration,
                    aspectRatio: soraAspectRatio,
                    resolution: soraResolution,
                };
            } else if (selectedProvider === 'minimax') {
                endpoint = '/api/video/minimax/text-to-video';
                body = {
                    prompt,
                    aspectRatio: minimaxAspectRatio,
                    promptOptimizer: minimaxPromptOptimizer,
                };
            } else if (selectedProvider === 'kling') {
                endpoint = '/api/video/kling/text-to-video';
                body = {
                    prompt,
                    aspectRatio: klingAspectRatio,
                    duration: klingDuration,
                    cfgScale: klingCfgScale,
                };
            }

            const result = await fetchApi(endpoint, {
                method: 'POST',
                body: JSON.stringify(body),
            });

            const taskId = result.taskId || result.generationId;
            setTasks(prev => [
                { id: taskId, provider: selectedProvider, prompt, status: 'processing' },
                ...prev,
            ]);
        } catch (error: any) {
            alert(`生成失败: ${error.message}`);
        } finally {
            setIsLoading(false);
        }
    };

    const generateImageToVideo = async () => {
        if (!selectedFile || !prompt.trim()) return;
        setIsLoading(true);

        try {
            const endpoint = selectedProvider === 'runway'
                ? '/api/video/runway/image-to-video'
                : '/api/video/luma/image-to-video';

            const result = await uploadFile(endpoint, selectedFile, { prompt });

            const taskId = result.taskId || result.generationId;
            setTasks(prev => [
                { id: taskId, provider: selectedProvider, prompt, status: 'processing' },
                ...prev,
            ]);
        } catch (error: any) {
            alert(`生成失败: ${error.message}`);
        } finally {
            setIsLoading(false);
        }
    };

    // 根据当前Tab过滤可用的providers
    const availableProviders = activeTab === 'image-to-video'
        ? providers.filter(p => p.supportsImage)
        : providers;

    // 切换Tab时重置provider
    useEffect(() => {
        if (activeTab === 'image-to-video' && !providers.find(p => p.id === selectedProvider)?.supportsImage) {
            setSelectedProvider('runway');
        }
    }, [activeTab, selectedProvider]);

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8">
                <h1 className="text-3xl font-bold gradient-text mb-2">视频生成</h1>
                <p className="text-white/60">将文字或图片转换为动态视频</p>
            </div>

            {/* Tabs */}
            <div className="flex space-x-2 mb-6">
                {[
                    { id: 'text-to-video', label: '文生视频', icon: '🎬' },
                    { id: 'image-to-video', label: '图生视频', icon: '📸' },
                ].map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as TabType)}
                        className={`px-6 py-3 rounded-xl font-medium transition-all flex items-center space-x-2 ${activeTab === tab.id
                            ? 'tab-active'
                            : 'hover:bg-white/5'
                            }`}
                    >
                        <span>{tab.icon}</span>
                        <span>{tab.label}</span>
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Input Panel */}
                <div className="glass-card p-6">
                    {/* Provider Selection */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium mb-3">选择模型</label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {availableProviders.map((provider) => (
                                <button
                                    key={provider.id}
                                    onClick={() => setSelectedProvider(provider.id as Provider)}
                                    className={`p-3 rounded-xl border transition-all ${selectedProvider === provider.id
                                        ? 'border-cyan-500 bg-cyan-500/10'
                                        : 'border-white/10 hover:border-white/20'
                                        }`}
                                >
                                    <div className="text-xl mb-1">{provider.icon}</div>
                                    <div className="font-medium text-sm">{provider.name}</div>
                                    <div className="text-xs text-white/50">{provider.desc}</div>
                                </button>
                            ))}
                        </div>
                    </div>

                    {activeTab === 'text-to-video' ? (
                        <>
                            <div className="mb-4">
                                <label className="block text-sm font-medium mb-2">提示词</label>
                                <textarea
                                    value={prompt}
                                    onChange={(e) => setPrompt(e.target.value)}
                                    placeholder="描述你想要生成的视频场景..."
                                    className="input-glass h-32 resize-none"
                                />
                            </div>

                            {/* Sora 专用配置 */}
                            {selectedProvider === 'sora2' && (
                                <div className="mb-4 p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/30">
                                    <div className="text-sm font-medium mb-3 text-indigo-300">Sora 配置</div>

                                    {/* 模型选择 */}
                                    <div className="mb-3">
                                        <label className="block text-xs text-white/60 mb-1">模型版本</label>
                                        <div className="grid grid-cols-2 gap-2">
                                            {soraModels.map((model) => (
                                                <button
                                                    key={model.id}
                                                    onClick={() => setSoraModel(model.id as 'sora-2' | 'sora-2-pro')}
                                                    className={`p-2 rounded-lg text-left text-sm transition-all ${soraModel === model.id
                                                        ? 'bg-indigo-500/30 border border-indigo-400'
                                                        : 'bg-white/5 border border-white/10 hover:border-white/20'
                                                        }`}
                                                >
                                                    <div className="font-medium">{model.name}</div>
                                                    <div className="text-xs text-white/50">{model.desc}</div>
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* 时长选择 */}
                                    <div className="mb-3">
                                        <label className="block text-xs text-white/60 mb-1">视频时长</label>
                                        <div className="flex gap-2">
                                            {[5, 10, 15].map((d) => (
                                                <button
                                                    key={d}
                                                    onClick={() => setSoraDuration(d)}
                                                    className={`flex-1 py-2 px-3 rounded-lg text-sm transition-all ${soraDuration === d
                                                        ? 'bg-indigo-500/30 text-white'
                                                        : 'bg-white/5 text-white/60 hover:bg-white/10'
                                                        }`}
                                                >
                                                    {d}秒
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* 画面比例 */}
                                    <div className="mb-3">
                                        <label className="block text-xs text-white/60 mb-1">画面比例</label>
                                        <div className="flex gap-2">
                                            {[
                                                { id: '16:9', label: '16:9 横屏' },
                                                { id: '9:16', label: '9:16 竖屏' },
                                                { id: '1:1', label: '1:1 方形' },
                                            ].map((ratio) => (
                                                <button
                                                    key={ratio.id}
                                                    onClick={() => setSoraAspectRatio(ratio.id as '16:9' | '9:16' | '1:1')}
                                                    className={`flex-1 py-2 px-3 rounded-lg text-sm transition-all ${soraAspectRatio === ratio.id
                                                        ? 'bg-indigo-500/30 text-white'
                                                        : 'bg-white/5 text-white/60 hover:bg-white/10'
                                                        }`}
                                                >
                                                    {ratio.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* 分辨率 */}
                                    <div>
                                        <label className="block text-xs text-white/60 mb-1">分辨率</label>
                                        <div className="flex gap-2">
                                            {[
                                                { id: '720p', label: '720p' },
                                                { id: '1080p', label: '1080p' },
                                            ].map((res) => (
                                                <button
                                                    key={res.id}
                                                    onClick={() => setSoraResolution(res.id as '720p' | '1080p')}
                                                    className={`flex-1 py-2 px-3 rounded-lg text-sm transition-all ${soraResolution === res.id
                                                        ? 'bg-indigo-500/30 text-white'
                                                        : 'bg-white/5 text-white/60 hover:bg-white/10'
                                                        }`}
                                                >
                                                    {res.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Minimax 专用配置 */}
                            {selectedProvider === 'minimax' && (
                                <div className="mb-4 p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/30">
                                    <div className="text-sm font-medium mb-3 text-yellow-300">Minimax 配置</div>

                                    {/* 画面比例 */}
                                    <div className="mb-3">
                                        <label className="block text-xs text-white/60 mb-1">画面比例</label>
                                        <div className="flex gap-2">
                                            {[
                                                { id: '16:9', label: '16:9 横屏' },
                                                { id: '9:16', label: '9:16 竖屏' },
                                                { id: '1:1', label: '1:1 方形' },
                                            ].map((ratio) => (
                                                <button
                                                    key={ratio.id}
                                                    onClick={() => setMinimaxAspectRatio(ratio.id as '16:9' | '9:16' | '1:1')}
                                                    className={`flex-1 py-2 px-3 rounded-lg text-sm transition-all ${minimaxAspectRatio === ratio.id
                                                        ? 'bg-yellow-500/30 text-white'
                                                        : 'bg-white/5 text-white/60 hover:bg-white/10'
                                                        }`}
                                                >
                                                    {ratio.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* 提示词优化 */}
                                    <div>
                                        <label className="block text-xs text-white/60 mb-1">提示词优化</label>
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => setMinimaxPromptOptimizer(true)}
                                                className={`flex-1 py-2 px-3 rounded-lg text-sm transition-all ${minimaxPromptOptimizer
                                                    ? 'bg-yellow-500/30 text-white'
                                                    : 'bg-white/5 text-white/60 hover:bg-white/10'
                                                    }`}
                                            >
                                                ✨ 自动优化
                                            </button>
                                            <button
                                                onClick={() => setMinimaxPromptOptimizer(false)}
                                                className={`flex-1 py-2 px-3 rounded-lg text-sm transition-all ${!minimaxPromptOptimizer
                                                    ? 'bg-yellow-500/30 text-white'
                                                    : 'bg-white/5 text-white/60 hover:bg-white/10'
                                                    }`}
                                            >
                                                📝 使用原始
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Kling 专用配置 */}
                            {selectedProvider === 'kling' && (
                                <div className="mb-4 p-4 rounded-xl bg-purple-500/10 border border-purple-500/30">
                                    <div className="text-sm font-medium mb-3 text-purple-300">Kling 配置</div>

                                    {/* 视频时长 */}
                                    <div className="mb-3">
                                        <label className="block text-xs text-white/60 mb-1">视频时长</label>
                                        <div className="flex gap-2">
                                            {[5, 10].map((d) => (
                                                <button
                                                    key={d}
                                                    onClick={() => setKlingDuration(d as 5 | 10)}
                                                    className={`flex-1 py-2 px-3 rounded-lg text-sm transition-all ${klingDuration === d
                                                        ? 'bg-purple-500/30 text-white'
                                                        : 'bg-white/5 text-white/60 hover:bg-white/10'
                                                        }`}
                                                >
                                                    {d}秒
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* 画面比例 */}
                                    <div className="mb-3">
                                        <label className="block text-xs text-white/60 mb-1">画面比例</label>
                                        <div className="flex gap-2">
                                            {[
                                                { id: '16:9', label: '16:9 横屏' },
                                                { id: '9:16', label: '9:16 竖屏' },
                                                { id: '1:1', label: '1:1 方形' },
                                            ].map((ratio) => (
                                                <button
                                                    key={ratio.id}
                                                    onClick={() => setKlingAspectRatio(ratio.id as '16:9' | '9:16' | '1:1')}
                                                    className={`flex-1 py-2 px-3 rounded-lg text-sm transition-all ${klingAspectRatio === ratio.id
                                                        ? 'bg-purple-500/30 text-white'
                                                        : 'bg-white/5 text-white/60 hover:bg-white/10'
                                                        }`}
                                                >
                                                    {ratio.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* 创意度 */}
                                    <div>
                                        <label className="block text-xs text-white/60 mb-1">创意度 (CFG Scale): {klingCfgScale}</label>
                                        <input
                                            type="range"
                                            min="0"
                                            max="1"
                                            step="0.1"
                                            value={klingCfgScale}
                                            onChange={(e) => setKlingCfgScale(parseFloat(e.target.value))}
                                            className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer"
                                        />
                                        <div className="flex justify-between text-xs text-white/40 mt-1">
                                            <span>更有创意</span>
                                            <span>更贴近提示词</span>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <button
                                onClick={generateTextToVideo}
                                disabled={isLoading || !prompt.trim()}
                                className="btn-primary w-full"
                            >
                                {isLoading ? '提交中...' : '生成视频'}
                            </button>
                        </>
                    ) : (
                        <>
                            {/* Image Upload */}
                            <div className="mb-6">
                                <label className="block text-sm font-medium mb-3">上传起始图片</label>
                                <div
                                    onClick={() => fileInputRef.current?.click()}
                                    className="upload-zone"
                                >
                                    {previewUrl ? (
                                        <img src={previewUrl} alt="Preview" className="max-h-48 mx-auto rounded-lg" />
                                    ) : (
                                        <>
                                            <div className="text-4xl mb-2">📸</div>
                                            <p className="text-white/60">点击上传图片</p>
                                        </>
                                    )}
                                </div>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handleFileSelect}
                                    className="hidden"
                                />
                            </div>

                            <div className="mb-4">
                                <label className="block text-sm font-medium mb-2">运动描述（可选）</label>
                                <textarea
                                    value={prompt}
                                    onChange={(e) => setPrompt(e.target.value)}
                                    placeholder="描述图片中物体的运动方式..."
                                    className="input-glass h-24 resize-none"
                                />
                            </div>

                            <button
                                onClick={generateImageToVideo}
                                disabled={isLoading || !selectedFile}
                                className="btn-primary w-full"
                            >
                                {isLoading ? '提交中...' : '生成视频'}
                            </button>
                        </>
                    )}

                    <p className="text-xs text-white/40 mt-4 text-center">
                        视频生成需要1-3分钟，请耐心等待
                    </p>
                </div>

                {/* Tasks List */}
                <div className="glass-card p-6">
                    <h2 className="text-xl font-bold mb-4">生成任务</h2>
                    {tasks.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-64 text-center">
                            <div className="text-5xl mb-4">🎬</div>
                            <p className="text-white/60">生成的视频将显示在这里</p>
                        </div>
                    ) : (
                        <div className="space-y-4 max-h-[600px] overflow-y-auto">
                            {tasks.map((task) => (
                                <div key={task.id} className="border border-white/10 rounded-xl p-4">
                                    {task.status === 'completed' && task.url ? (
                                        <video
                                            src={task.url}
                                            controls
                                            className="w-full rounded-lg mb-3"
                                        />
                                    ) : (
                                        <div className="h-40 flex items-center justify-center bg-white/5 rounded-lg mb-3">
                                            {task.status === 'processing' ? (
                                                <div className="text-center w-full px-6">
                                                    <div className="text-3xl mb-2 pulse-glow inline-block p-4 rounded-full">⏳</div>
                                                    <p className="text-white/60 mb-3">生成中... {task.progress || 0}%</p>
                                                    {/* 进度条 */}
                                                    <div className="w-full bg-white/10 rounded-full h-2 overflow-hidden">
                                                        <div
                                                            className="bg-gradient-to-r from-indigo-500 to-purple-500 h-full rounded-full transition-all duration-500"
                                                            style={{ width: `${task.progress || 0}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="text-center">
                                                    <div className="text-3xl mb-2">❌</div>
                                                    <p className="text-red-400">生成失败</p>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    <p className="text-sm text-white/60 mb-2">{task.prompt}</p>
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs text-white/40 capitalize">{task.provider}</span>
                                        <span className={`text-xs px-2 py-1 rounded-full ${task.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                                            task.status === 'failed' ? 'bg-red-500/20 text-red-400' :
                                                'bg-yellow-500/20 text-yellow-400'
                                            }`}>
                                            {task.status === 'completed' ? '已完成' :
                                                task.status === 'failed' ? '失败' : '处理中'}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
