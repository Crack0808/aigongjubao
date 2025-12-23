'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { fetchApi, uploadFile, API_BASE_URL } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

type TabType = 'text-to-image' | 'image-to-image';
type ImageProvider = 'dalle' | 'stability' | 'nanobananapro' | 'flux';

interface GeneratedImage {
    url: string;
    prompt: string;
    provider: string;
}

export default function ImagePage() {
    const [activeTab, setActiveTab] = useState<TabType>('text-to-image');
    const [prompt, setPrompt] = useState('');
    const [negativePrompt, setNegativePrompt] = useState('');
    const [selectedProvider, setSelectedProvider] = useState<ImageProvider>('dalle');
    const [isLoading, setIsLoading] = useState(false);
    const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [strength, setStrength] = useState(0.7);
    const [progress, setProgress] = useState(0);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { isLoggedIn, isLoading: authLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!authLoading && !isLoggedIn) {
            router.push('/login');
        }
    }, [isLoggedIn, authLoading, router]);

    // 模拟进度条动画
    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (isLoading) {
            setProgress(0);
            const duration = 15000; // 预计15秒
            const step = 100;
            const increment = (90 / (duration / step)); // 目标达90%

            interval = setInterval(() => {
                setProgress(prev => {
                    if (prev >= 90) return 90;
                    return Math.min(prev + increment, 90);
                });
            }, step);
        } else {
            setProgress(100);
            const timer = setTimeout(() => {
                setProgress(0);
            }, 500);
            return () => clearTimeout(timer);
        }
        return () => clearInterval(interval);
    }, [isLoading]);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setSelectedFile(file);
            setPreviewUrl(URL.createObjectURL(file));
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            setSelectedFile(file);
            setPreviewUrl(URL.createObjectURL(file));
        }
    };

    const generateTextToImage = async () => {
        if (!prompt.trim()) return;
        setIsLoading(true);

        try {
            let endpoint = '/api/image/dalle';
            let body: any = { prompt, size: '1024x1024' };

            if (selectedProvider === 'stability') {
                endpoint = '/api/image/stability';
                body = { prompt, negativePrompt, aspectRatio: '1:1' };
            } else if (selectedProvider === 'nanobananapro') {
                endpoint = '/api/image/nanobananapro';
                body = { prompt };
            } else if (selectedProvider === 'flux') {
                endpoint = '/api/image/flux';
                body = { prompt, width: 1024, height: 1024 };
            }

            const result = await fetchApi(endpoint, {
                method: 'POST',
                body: JSON.stringify(body),
            });

            const imageUrl = result.url.startsWith('http')
                ? result.url
                : `${API_BASE_URL}${result.url}`;

            setGeneratedImages(prev => [
                { url: imageUrl, prompt, provider: result.provider },
                ...prev,
            ]);
        } catch (error: any) {
            alert(`生成失败: ${error.message}`);
        } finally {
            setIsLoading(false);
        }
    };

    const generateImageToImage = async () => {
        if (!selectedFile || !prompt.trim()) return;
        setIsLoading(true);

        try {
            const result = await uploadFile('/api/image/image-to-image', selectedFile, {
                prompt,
                strength: strength.toString(),
                provider: selectedProvider,
            });

            const imageUrl = `${API_BASE_URL}${result.url}`;
            setGeneratedImages(prev => [
                { url: imageUrl, prompt, provider: result.provider },
                ...prev,
            ]);
        } catch (error: any) {
            alert(`生成失败: ${error.message}`);
        } finally {
            setIsLoading(false);
        }
    };

    const providers = [
        { id: 'dalle', name: 'DALL-E 3', icon: '🎨', desc: '高质量艺术风格' },
        { id: 'stability', name: 'Stability AI', icon: '🖼️', desc: '开源灵活' },
        { id: 'nanobananapro', name: 'Nano Banana Pro', icon: '🍌', desc: 'Google高级模型' },
        { id: 'flux', name: 'Flux Pro', icon: '⚡', desc: 'BFL高质量生成' },
    ];

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8">
                <h1 className="text-3xl font-bold gradient-text mb-2">图片生成</h1>
                <p className="text-white/60">使用AI生成精美图片</p>
            </div>

            {/* Tabs */}
            <div className="flex space-x-2 mb-6">
                {[
                    { id: 'text-to-image', label: '文生图', icon: '✨' },
                    { id: 'image-to-image', label: '图生图', icon: '🔄' },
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

                    {/* Provider Selection - Common for both tabs */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium mb-3">选择模型</label>
                        <div className="grid grid-cols-3 gap-3">
                            {providers.filter(p => {
                                if (activeTab === 'text-to-image') return true;
                                // 图生图支持: Stability AI, Nano Banana Pro, DALL-E (Variations)
                                return ['stability', 'nanobananapro', 'dalle'].includes(p.id);
                            }).length > 0 ? (
                                providers.filter(p => {
                                    if (activeTab === 'text-to-image') return true;
                                    return ['stability', 'nanobananapro', 'dalle'].includes(p.id);
                                }).map((provider) => (
                                    <button
                                        key={provider.id}
                                        onClick={() => setSelectedProvider(provider.id as ImageProvider)}
                                        className={`p-4 rounded-xl border transition-all ${selectedProvider === provider.id
                                            ? 'border-indigo-500 bg-indigo-500/10'
                                            : 'border-white/10 hover:border-white/20'
                                            }`}
                                    >
                                        <div className="text-2xl mb-1">{provider.icon}</div>
                                        <div className="font-medium text-sm">{provider.name}</div>
                                        <div className="text-xs text-white/50">{provider.desc}</div>
                                    </button>
                                ))
                            ) : (
                                <div className="col-span-3 text-center py-4 text-white/50 bg-white/5 rounded-lg">
                                    当前模式暂无可用模型
                                </div>
                            )}
                        </div>
                    </div>

                    {activeTab === 'text-to-image' ? (
                        <>
                            {/* Prompt Input */}
                            <div className="mb-4">
                                <label className="block text-sm font-medium mb-2">提示词</label>
                                <textarea
                                    value={prompt}
                                    onChange={(e) => setPrompt(e.target.value)}
                                    placeholder="描述你想要生成的图片..."
                                    className="input-glass h-32 resize-none"
                                />
                            </div>

                            {selectedProvider === 'stability' && (
                                <div className="mb-4">
                                    <label className="block text-sm font-medium mb-2">负面提示词（可选）</label>
                                    <input
                                        type="text"
                                        value={negativePrompt}
                                        onChange={(e) => setNegativePrompt(e.target.value)}
                                        placeholder="不希望出现的内容..."
                                        className="input-glass"
                                    />
                                </div>
                            )}

                            <div className="space-y-4">
                                <button
                                    onClick={generateTextToImage}
                                    disabled={isLoading || !prompt.trim()}
                                    className="btn-primary w-full"
                                >
                                    {isLoading ? '生成中...' : '生成图片'}
                                </button>

                                {/* Progress Bar */}
                                {(isLoading || progress > 0) && (
                                    <div className="w-full bg-white/10 rounded-full h-2 overflow-hidden">
                                        <div
                                            className="bg-indigo-500 h-full transition-all duration-300 ease-out shadow-[0_0_10px_rgba(99,102,241,0.5)]"
                                            style={{ width: `${progress}%` }}
                                        />
                                    </div>
                                )}
                            </div>
                        </>
                    ) : (
                        <>
                            {/* Image Upload */}
                            <div className="mb-6">
                                <label className="block text-sm font-medium mb-3">上传图片</label>
                                <div
                                    onClick={() => fileInputRef.current?.click()}
                                    onDrop={handleDrop}
                                    onDragOver={(e) => e.preventDefault()}
                                    className="upload-zone"
                                >
                                    {previewUrl ? (
                                        <img src={previewUrl} alt="Preview" className="max-h-48 mx-auto rounded-lg" />
                                    ) : (
                                        <>
                                            <div className="text-4xl mb-2">📤</div>
                                            <p className="text-white/60">点击或拖拽图片到这里</p>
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
                                <label className="block text-sm font-medium mb-2">风格提示词</label>
                                <textarea
                                    value={prompt}
                                    onChange={(e) => setPrompt(e.target.value)}
                                    placeholder="描述想要的风格变化..."
                                    className="input-glass h-24 resize-none"
                                />
                            </div>

                            <div className="mb-6">
                                <label className="block text-sm font-medium mb-2">
                                    变化强度: {strength}
                                </label>
                                <input
                                    type="range"
                                    min="0.1"
                                    max="1"
                                    step="0.1"
                                    value={strength}
                                    onChange={(e) => setStrength(parseFloat(e.target.value))}
                                    className="w-full"
                                />
                            </div>

                            <div className="space-y-4">
                                <button
                                    onClick={generateImageToImage}
                                    disabled={isLoading || !selectedFile || !prompt.trim()}
                                    className="btn-primary w-full"
                                >
                                    {isLoading ? '生成中...' : '生成图片'}
                                </button>

                                {/* Progress Bar */}
                                {(isLoading || progress > 0) && (
                                    <div className="w-full bg-white/10 rounded-full h-2 overflow-hidden">
                                        <div
                                            className="bg-indigo-500 h-full transition-all duration-300 ease-out shadow-[0_0_10px_rgba(99,102,241,0.5)]"
                                            style={{ width: `${progress}%` }}
                                        />
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>

                {/* Generated Images Gallery */}
                <div className="glass-card p-6">
                    <h2 className="text-xl font-bold mb-4">生成结果</h2>
                    {generatedImages.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-64 text-center">
                            <div className="text-5xl mb-4">🖼️</div>
                            <p className="text-white/60">生成的图片将显示在这里</p>
                        </div>
                    ) : (
                        <div className="space-y-4 max-h-[600px] overflow-y-auto">
                            {generatedImages.map((image, index) => (
                                <div key={index} className="border border-white/10 rounded-xl p-4">
                                    <img
                                        src={image.url}
                                        alt={image.prompt}
                                        className="w-full rounded-lg mb-3"
                                    />
                                    <p className="text-sm text-white/60 mb-2">{image.prompt}</p>
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs text-white/40 capitalize">{image.provider}</span>
                                        <a
                                            href={image.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-indigo-400 text-sm hover:underline"
                                        >
                                            查看原图
                                        </a>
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
