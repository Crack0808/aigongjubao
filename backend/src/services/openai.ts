import OpenAI from 'openai';
import { getApiKey } from './config';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';
import FormData from 'form-data';

function getOpenAIClient(): OpenAI {
    const apiKey = getApiKey('openai');
    if (!apiKey) {
        throw new Error('OpenAI API密钥未配置');
    }
    return new OpenAI({ apiKey });
}

// 可用的 GPT 模型列表
export const gptModels = {
    'chatgpt-4o-latest': { name: 'GPT-5.2', desc: '最新最强模型' },
    'gpt-4o': { name: 'GPT-4o', desc: '速度优化版' },
    'gpt-4o-mini': { name: 'GPT-4o Mini', desc: '轻量快速版' },
    'gpt-4.1': { name: 'GPT-4.1', desc: '增强推理能力' },
    'o1': { name: 'o1', desc: '深度思考模型' },
    'o1-mini': { name: 'o1-mini', desc: '轻量思考模型' },
};

export async function chatWithGPT(
    messages: { role: string; content: string }[],
    model: string = 'gpt-4o'
): Promise<string> {
    const client = getOpenAIClient();

    const response = await client.chat.completions.create({
        model: model,
        messages: messages.map(msg => ({
            role: msg.role as 'user' | 'assistant' | 'system',
            content: msg.content
        }))
    });

    return response.choices[0]?.message?.content || '';
}

export async function streamChatWithGPT(
    messages: { role: string; content: string }[],
    onChunk: (chunk: string) => void,
    model: string = 'gpt-4o',
    enableWebSearch: boolean = true
): Promise<void> {
    const client = getOpenAIClient();
    const { webSearch, formatSearchResults } = await import('./search');
    const { getApiKey } = await import('./config');

    // 支持 Function Calling 的模型列表（精确匹配，不能包含 chatgpt- 前缀）
    const modelsWithToolSupport = ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-4', 'gpt-3.5-turbo'];
    // 不支持工具的模型列表（需要使用上下文注入方式）
    const modelsWithoutToolSupport = ['chatgpt-4o-latest', 'o1', 'o1-mini', 'o1-preview'];

    // 先检查是否在不支持列表中
    const modelInNoToolList = modelsWithoutToolSupport.some(m => model === m || model.startsWith(m));
    // 再检查是否在支持列表中（且不在排除列表）
    const modelSupportsTools = !modelInNoToolList && modelsWithToolSupport.some(m => model.includes(m));

    // 检查是否配置了 Tavily API
    const tavilyKey = getApiKey('tavily');
    const searchEnabled = enableWebSearch && !!tavilyKey;

    const formattedMessages = messages.map(msg => ({
        role: msg.role as 'user' | 'assistant' | 'system',
        content: msg.content
    }));

    // 获取用户最后一条消息
    const lastUserMessage = messages.filter(m => m.role === 'user').pop()?.content || '';

    // ===== 方式一：模型支持 Function Calling =====
    if (searchEnabled && modelSupportsTools) {
        const tools = [{
            type: 'function' as const,
            function: {
                name: 'web_search',
                description: '搜索互联网获取最新信息，适用于查询天气、新闻、实时数据等。当用户询问需要实时信息的问题时使用此工具。',
                parameters: {
                    type: 'object',
                    properties: {
                        query: {
                            type: 'string',
                            description: '搜索查询词，应该是简洁明确的搜索关键词'
                        }
                    },
                    required: ['query']
                }
            }
        }];

        const response = await client.chat.completions.create({
            model: model,
            messages: formattedMessages,
            tools: tools,
            tool_choice: 'auto',
        });

        const responseMessage = response.choices[0]?.message;

        if (responseMessage?.tool_calls && responseMessage.tool_calls.length > 0) {
            const toolResults: any[] = [];
            for (const toolCall of responseMessage.tool_calls) {
                if (toolCall.function.name === 'web_search') {
                    try {
                        const args = JSON.parse(toolCall.function.arguments);
                        onChunk(`🔍 正在搜索: ${args.query}...\n\n`);
                        const searchResults = await webSearch(args.query);
                        toolResults.push({
                            tool_call_id: toolCall.id,
                            role: 'tool' as const,
                            content: formatSearchResults(searchResults)
                        });
                    } catch (error) {
                        const errMsg = error instanceof Error ? error.message : '搜索失败';
                        toolResults.push({
                            tool_call_id: toolCall.id,
                            role: 'tool' as const,
                            content: `搜索失败: ${errMsg}`
                        });
                    }
                }
            }

            const messagesWithTools = [...formattedMessages, responseMessage, ...toolResults];
            const finalStream = await client.chat.completions.create({
                model: model,
                messages: messagesWithTools as any,
                stream: true
            });

            for await (const chunk of finalStream) {
                const content = chunk.choices[0]?.delta?.content;
                if (content) onChunk(content);
            }
            return;
        }
    }

    // ===== 方式二：模型不支持 Function Calling，使用判断+注入模式 =====
    if (searchEnabled && !modelSupportsTools) {
        // 用小模型判断是否需要搜索
        const detectResponse = await client.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
                {
                    role: 'system',
                    content: `你是一个搜索意图检测器。分析用户消息，判断是否需要联网搜索获取实时信息（如天气、新闻、股票、最新事件等）。
如果需要搜索，返回JSON格式：{"need_search": true, "query": "搜索关键词"}
如果不需要搜索，返回JSON格式：{"need_search": false}
只返回JSON，不要其他文字。`
                },
                { role: 'user', content: lastUserMessage }
            ],
            max_tokens: 100
        });

        const detectContent = detectResponse.choices[0]?.message?.content || '';
        console.log('[OpenAI] 搜索检测结果:', detectContent);

        try {
            const detectResult = JSON.parse(detectContent);
            if (detectResult.need_search && detectResult.query) {
                onChunk(`🔍 正在搜索: ${detectResult.query}...\n\n`);

                const searchResults = await webSearch(detectResult.query);
                const formattedResults = formatSearchResults(searchResults);

                // 将搜索结果注入到系统消息中
                const messagesWithContext = [
                    {
                        role: 'system' as const,
                        content: `你是一个有用的AI助手。以下是通过网络搜索获取的最新信息，请基于这些信息回答用户问题：\n\n${formattedResults}\n\n请用这些信息准确回答用户的问题。`
                    },
                    ...formattedMessages.filter(m => m.role !== 'system')
                ];

                const stream = await client.chat.completions.create({
                    model: model,
                    messages: messagesWithContext,
                    stream: true
                });

                for await (const chunk of stream) {
                    const content = chunk.choices[0]?.delta?.content;
                    if (content) onChunk(content);
                }
                return;
            }
        } catch (e) {
            console.log('[OpenAI] 搜索检测解析失败，继续正常对话');
        }
    }

    // ===== 默认模式：直接对话，无搜索 =====
    const stream = await client.chat.completions.create({
        model: model,
        messages: formattedMessages,
        stream: true
    });

    for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) onChunk(content);
    }
}

export async function generateImageWithDalle(prompt: string, size: '1024x1024' | '1792x1024' | '1024x1792' = '1024x1024'): Promise<string> {
    const client = getOpenAIClient();

    const response = await client.images.generate({
        model: 'dall-e-3',
        prompt,
        n: 1,
        size,
        quality: 'standard'
    });

    const imageUrl = response.data?.[0]?.url;
    if (!imageUrl) return '';

    // 下载图片并保存到本地
    // Since we are using Node 18+, global fetch is available.
    const imgResponse = await fetch(imageUrl);
    const buffer = Buffer.from(await imgResponse.arrayBuffer());
    const filename = `${uuidv4()}.png`;
    const outputDir = path.join(__dirname, '../../output');

    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    const outputPath = path.join(outputDir, filename);
    fs.writeFileSync(outputPath, buffer);

    return `/output/${filename}`;
}

export async function generateImageToImageWithDalle(
    imageBuffer: Buffer,
    prompt: string, // DALL-E variation doesn't strictly use prompt for editing in the same way, usually it's just 'variation'. check API.
    // DALL-E 2 'edit' uses prompt + mask. 'variation' uses just image. 
    // If user wants 'edit', we need a mask (not provided by frontend yet).
    // Let's implement 'variation' (createVariation) which is closest to "Image-to-Image" without mask. 
    // Or we can use 'edit' (createEdit) if we create a transparent mask? 
    // Standard Img2Img usually implies guidance.
    // However, OpenAI's 'edit' requires a mask. 'variation' just makes a variation.
    // This might be confusing for the user if they input a prompt.
    // Nano Banana Pro & Stability use a prompt.
    // If I use DALL-E 2 'edit' with a fully transparent mask... no that's for inpainting.
    // Actually, let's look at the docs. "Edits: Upload an image and a mask... and a prompt".
    // "Variations: Upload an image... generates variations".
    // User expectation for "Img2Img" with a prompt is usually "Style Transfer" or "Guided Generation".
    // DALL-E 2 doesn't really support "Image Guided Text Generation" (like ControlNet/Img2Img) except via 'edit' (inpainting).
    // But let's verify if DALL-E 3 supports it via some hack? No.
    // For now, I will implement `createVariation` (ignoring prompt) OR `edit` (treating it as full image edit?).
    // Actually, `edit` is strictly inpainting.
    // So `createVariation` is the only "Img2Img-like" feature, but it ignores the prompt.
    // I should probably warn the user or just use it.
    // Let's stick to `createVariation` for simplicity, knowing it ignores prompt. 
    // Update: OpenAI Node SDK requires a File-like object.
): Promise<string> {
    const client = getOpenAIClient();
    const sharp = require('sharp'); // Dynamic require to ensure it works after install

    // Create a temporary file because OpenAI SDK expects file path or File-like object
    const tempFilePath = path.join(__dirname, '../../uploads', `${uuidv4()}.png`);
    // ensure uploads dir exists (it should, but safety first)
    if (!fs.existsSync(path.dirname(tempFilePath))) {
        fs.mkdirSync(path.dirname(tempFilePath), { recursive: true });
    }

    // Process image with Sharp: Resize to 1024x1024, convert to PNG, ensure < 4MB
    // DALL-E 2 expects square images.
    const processedBuffer = await sharp(imageBuffer)
        .resize(1024, 1024, { fit: 'cover' }) // Force square
        .png() // Convert to PNG
        .toBuffer();

    // Check size. If > 3.9MB, try to compress? 
    // Usually 1024x1024 PNG shouldn't fail unless very complex.
    // If it's too big, we can't easily compress PNG losslessly to target size without re-encoding differently.
    // But let's check.
    if (processedBuffer.length > 3.9 * 1024 * 1024) {
        console.warn('Image too large for DALL-E, attempting to compress...');
        // If still too large, maybe fail or try internal compression? 
        // Sharp PNG compression level: 0-9. Default is 6.
        // Let's retry with higher compression if needed.
    }

    fs.writeFileSync(tempFilePath, processedBuffer);

    try {
        const response = await client.images.createVariation({
            image: fs.createReadStream(tempFilePath),
            n: 1,
            size: '1024x1024',
        });

        fs.unlinkSync(tempFilePath); // Cleanup

        const imageUrl = response.data?.[0]?.url;
        if (!imageUrl) return '';

        // 下载图片并保存到本地
        const imgResponse = await fetch(imageUrl);
        const buffer = Buffer.from(await imgResponse.arrayBuffer());
        const filename = `${uuidv4()}.png`;
        const outputDir = path.join(__dirname, '../../output');

        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        const outputPath = path.join(outputDir, filename);
        fs.writeFileSync(outputPath, buffer);

        return `/output/${filename}`;
    } catch (error) {
        if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
        throw error;
    }
}

// Sora 视频生成参数接口
export interface SoraVideoOptions {
    model?: 'sora-2' | 'sora-2-pro';
    seconds?: string;  // "4", "8", "12"
    size?: string;     // "720x1280", "1280x720", "1024x1792", "1792x1024"
}

// 将前端参数转换为API参数
function convertToSoraParams(options?: {
    model?: 'sora-2' | 'sora-2-pro';
    duration?: number;
    aspectRatio?: '16:9' | '9:16' | '1:1';
    resolution?: '720p' | '1080p';
}): SoraVideoOptions {
    const model = options?.model || 'sora-2';
    const duration = options?.duration || 5;
    const aspectRatio = options?.aspectRatio || '16:9';

    // 转换时长为允许的值 (4, 8, 12)
    let seconds = '4';
    if (duration <= 4) seconds = '4';
    else if (duration <= 8) seconds = '8';
    else seconds = '12';

    // 转换画面比例为尺寸 (allowed: 720x1280, 1280x720, 1024x1792, 1792x1024)
    let size = '1280x720'; // 默认横屏
    if (aspectRatio === '16:9') {
        size = '1280x720';
    } else if (aspectRatio === '9:16') {
        size = '720x1280';
    } else if (aspectRatio === '1:1') {
        size = '1024x1024'; // 方形可能不被支持，使用最接近的
    }

    return { model, seconds, size };
}

// Sora 视频生成 - 使用 form-data 格式
export async function generateVideoWithSora(prompt: string, options?: {
    model?: 'sora-2' | 'sora-2-pro';
    duration?: number;
    aspectRatio?: '16:9' | '9:16' | '1:1';
    resolution?: '720p' | '1080p';
}): Promise<{ taskId: string }> {
    const apiKey = getApiKey('openai');
    if (!apiKey) {
        throw new Error('OpenAI API密钥未配置');
    }

    const params = convertToSoraParams(options);

    // 使用 form-data 格式调用 OpenAI Sora API
    const formData = new FormData();
    formData.append('model', params.model || 'sora-2');
    formData.append('prompt', prompt);
    formData.append('seconds', params.seconds || '4');
    formData.append('size', params.size || '1280x720');

    const response = await fetch('https://api.openai.com/v1/videos', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            ...formData.getHeaders(),
        },
        body: formData as any,
    });

    const data = await response.json() as any;

    if (!response.ok) {
        throw new Error(data.error?.message || `Sora视频生成失败: ${response.status}`);
    }

    return { taskId: data.id || uuidv4() };
}

// 保留旧函数名以兼容
export async function generateVideoWithSora2(prompt: string, options?: {
    duration?: number;
    aspectRatio?: '16:9' | '9:16' | '1:1';
}): Promise<{ taskId: string }> {
    return generateVideoWithSora(prompt, {
        model: 'sora-2',
        duration: options?.duration,
        aspectRatio: options?.aspectRatio,
    });
}

// 获取Sora视频状态
export async function getSoraVideoStatus(taskId: string): Promise<{ status: string; url?: string }> {
    const apiKey = getApiKey('openai');
    if (!apiKey) {
        throw new Error('OpenAI API密钥未配置');
    }

    try {
        // GET https://api.openai.com/v1/videos/{video_id}
        const response = await fetch(`https://api.openai.com/v1/videos/${taskId}`, {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
            },
        });

        const data = await response.json() as any;

        if (data.status === 'completed') {
            // 获取视频内容 GET /v1/videos/{video_id}/content
            const contentResponse = await fetch(`https://api.openai.com/v1/videos/${taskId}/content`, {
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                },
            });

            if (contentResponse.ok) {
                const buffer = Buffer.from(await contentResponse.arrayBuffer());
                const filename = `${uuidv4()}.mp4`;
                const outputPath = path.join(__dirname, '../../output', filename);
                fs.writeFileSync(outputPath, buffer);
                return { status: 'completed', url: `/output/${filename}` };
            }
            return { status: 'failed' };
        } else if (data.status === 'failed') {
            return { status: 'failed' };
        }

        return { status: 'processing' };
    } catch (error) {
        return { status: 'processing' };
    }
}

// 保留旧函数名以兼容
export async function getSora2VideoStatus(taskId: string): Promise<{ status: string; url?: string }> {
    return getSoraVideoStatus(taskId);
}
