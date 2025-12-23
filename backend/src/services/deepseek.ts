import axios from 'axios';
import { getApiKey } from './config';

const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';

// DeepSeek 模型列表
export const DEEPSEEK_MODELS = [
    { id: 'deepseek-chat', name: 'DeepSeek V3', desc: '全面升级，性能强悍' },
    { id: 'deepseek-reasoner', name: 'DeepSeek R1', desc: '深度思考，逻辑推理' },
];

export async function chatWithDeepSeek(
    messages: { role: string; content: string }[],
    model: string = 'deepseek-chat'
): Promise<string> {
    const apiKey = getApiKey('deepseek');
    if (!apiKey) {
        throw new Error('DeepSeek API密钥未配置');
    }

    const response = await axios.post(
        DEEPSEEK_API_URL,
        {
            model: model,
            messages: messages.map(msg => ({
                role: msg.role,
                content: msg.content
            }))
        },
        {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            }
        }
    );

    return response.data.choices[0]?.message?.content || '';
}

export async function streamChatWithDeepSeek(
    messages: { role: string; content: string }[],
    onChunk: (chunk: string) => void,
    model: string = 'deepseek-chat'
): Promise<void> {
    const apiKey = getApiKey('deepseek');
    if (!apiKey) {
        throw new Error('DeepSeek API密钥未配置');
    }

    const response = await axios.post(
        DEEPSEEK_API_URL,
        {
            model: model,
            messages: messages.map(msg => ({
                role: msg.role,
                content: msg.content
            })),
            stream: true
        },
        {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            responseType: 'stream'
        }
    );

    const stream = response.data;

    stream.on('data', (chunk: Buffer) => {
        const lines = chunk.toString().split('\n').filter((line: string) => line.trim());
        for (const line of lines) {
            if (line.startsWith('data: ')) {
                const data = line.substring(6);
                if (data === '[DONE]') continue;
                try {
                    const parsed = JSON.parse(data);
                    const content = parsed.choices[0]?.delta?.content;
                    if (content) {
                        onChunk(content);
                    }
                } catch (e) {
                    // 忽略解析错误
                }
            }
        }
    });

    return new Promise((resolve, reject) => {
        stream.on('end', resolve);
        stream.on('error', reject);
    });
}
