import { GoogleGenerativeAI } from '@google/generative-ai';
import { getApiKey } from './config';

// 可用的 Gemini 模型列表
export const GEMINI_MODELS = [
    { id: 'gemini-3-pro-preview', name: 'Gemini 3 Pro', description: '最强模型，顶级推理能力，适合复杂任务' },
    { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash', description: 'Pro级智能，Flash级速度和价格' },
    { id: 'gemini-2.5-pro-preview-05-06', name: 'Gemini 2.5 Pro', description: '强大推理能力，适合复杂任务' },
    { id: 'gemini-2.5-flash-preview-05-20', name: 'Gemini 2.5 Flash', description: '速度与性能平衡' },
    { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash', description: '快速响应，性价比高' },
    { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro', description: '稳定版本，长上下文支持' },
    { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash', description: '轻量快速，适合一般对话' },
];

// 默认模型
const DEFAULT_GEMINI_MODEL = 'gemini-3-flash-preview';

export async function chatWithGemini(
    messages: { role: string; content: string }[],
    modelId: string = DEFAULT_GEMINI_MODEL
): Promise<string> {
    const apiKey = getApiKey('gemini');
    if (!apiKey) {
        throw new Error('Gemini API密钥未配置');
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: modelId });

    // 转换消息格式
    const history = messages.slice(0, -1).map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }]
    }));

    try {
        const chat = model.startChat({ history });
        const lastMessage = messages[messages.length - 1];
        const result = await chat.sendMessage(lastMessage.content);
        return result.response.text();
    } catch (error: any) {
        if (error.message?.includes('429') || error.status === 429) {
            return "⚠️ **Google API 配额已耗尽**\n\n您正在使用的免费版 API 额度已用完。请稍后再试，或在 Google AI Studio 绑定计费账号。";
        }
        throw error;
    }
}

export async function streamChatWithGemini(
    messages: { role: string; content: string }[],
    onChunk: (chunk: string) => void,
    modelId: string = DEFAULT_GEMINI_MODEL
): Promise<void> {
    const apiKey = getApiKey('gemini');
    if (!apiKey) {
        throw new Error('Gemini API密钥未配置');
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: modelId });

    const history = messages.slice(0, -1).map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }]
    }));

    try {
        const chat = model.startChat({ history });
        const lastMessage = messages[messages.length - 1];
        const result = await chat.sendMessageStream(lastMessage.content);

        for await (const chunk of result.stream) {
            const text = chunk.text();
            if (text) {
                onChunk(text);
            }
        }
    } catch (error: any) {
        if (error.message?.includes('429') || error.status === 429) {
            onChunk("\n\n⚠️ **Google API 配额已耗尽**\n您正在使用的免费版 API 额度已用完。请稍后再试。");
        } else {
            throw error;
        }
    }
}
