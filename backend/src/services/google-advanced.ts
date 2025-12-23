import { GoogleGenerativeAI } from '@google/generative-ai';
import { getApiKey } from './config';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

interface VeoResponse {
    name?: string;
    done?: boolean;
    error?: { message: string };
    response?: {
        generatedSamples?: Array<{
            video?: { uri: string };
        }>;
    };
}

// Nano Banana Pro 图片生成 (使用 Gemini 2.0 Flash Experimental)
export async function generateImageWithNanoBananaPro(prompt: string): Promise<string> {
    const apiKey = getApiKey('gemini');
    if (!apiKey) {
        throw new Error('Google API密钥未配置');
    }

    try {
        const genAI = new GoogleGenerativeAI(apiKey);
        // Gemini 2.0 Flash Experimental 支持原生图片生成
        const model = genAI.getGenerativeModel({
            model: 'gemini-2.0-flash-exp',
            generationConfig: {
                responseModalities: ['image', 'text'],
            } as any,
        });

        const response = await model.generateContent({
            contents: [{ role: 'user', parts: [{ text: `Generate an image: ${prompt}` }] }],
        });

        const result = response.response;

        // 处理返回的图片
        for (const candidate of result.candidates || []) {
            for (const part of candidate.content?.parts || []) {
                if ((part as any).inlineData) {
                    const imageData = (part as any).inlineData;
                    const buffer = Buffer.from(imageData.data, 'base64');
                    const mimeType = imageData.mimeType || 'image/png';
                    const ext = mimeType.includes('png') ? 'png' : 'jpg';
                    const filename = `${uuidv4()}.${ext}`;
                    const outputDir = path.join(__dirname, '../../output');

                    // 确保输出目录存在
                    if (!fs.existsSync(outputDir)) {
                        fs.mkdirSync(outputDir, { recursive: true });
                    }

                    const outputPath = path.join(outputDir, filename);
                    fs.writeFileSync(outputPath, buffer);
                    console.log(`[NanoBananaPro] 图片已保存: ${outputPath}`);
                    return `/output/${filename}`;
                }
            }
        }

        const text = result.text();
        throw new Error(`模型未返回图片。回复: ${text || '无'}`);
    } catch (error) {
        const errMsg = error instanceof Error ? error.message : '未知错误';
        console.error('[NanoBananaPro] 图片生成失败:', errMsg);
        throw new Error(`图片生成失败: ${errMsg}`);
    }
}

// Nano Banana Pro 图生图 (使用 Gemini 2.0 Flash Experimental)
export async function generateImageToImageWithNanoBananaPro(
    imageBuffer: Buffer,
    prompt: string
): Promise<string> {
    const apiKey = getApiKey('gemini');
    if (!apiKey) {
        throw new Error('Google API密钥未配置');
    }

    try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({
            model: 'gemini-2.0-flash-exp',
            generationConfig: {
                responseModalities: ['image', 'text'],
            } as any,
        });

        const imageBase64 = imageBuffer.toString('base64');
        const imagePart = {
            inlineData: {
                data: imageBase64,
                mimeType: 'image/png',
            },
        };

        const response = await model.generateContent({
            contents: [{
                role: 'user',
                parts: [
                    imagePart,
                    { text: `Edit this image based on the following instruction: ${prompt}. Return only the generated image.` }
                ]
            }],
        });

        const result = response.response;

        for (const candidate of result.candidates || []) {
            for (const part of candidate.content?.parts || []) {
                if ((part as any).inlineData) {
                    const imageData = (part as any).inlineData;
                    const buffer = Buffer.from(imageData.data, 'base64');
                    const mimeType = imageData.mimeType || 'image/png';
                    const ext = mimeType.includes('png') ? 'png' : 'jpg';
                    const filename = `${uuidv4()}.${ext}`;
                    const outputDir = path.join(__dirname, '../../output');

                    if (!fs.existsSync(outputDir)) {
                        fs.mkdirSync(outputDir, { recursive: true });
                    }

                    const outputPath = path.join(outputDir, filename);
                    fs.writeFileSync(outputPath, buffer);
                    console.log(`[NanoBananaPro] 图生图已保存: ${outputPath}`);
                    return `/output/${filename}`;
                }
            }
        }

        const text = result.text();
        throw new Error(`模型未返回图片。回复: ${text || '无'}`);
    } catch (error) {
        const errMsg = error instanceof Error ? error.message : '未知错误';
        console.error('[NanoBananaPro] 图生图失败:', errMsg);
        throw new Error(`图生图失败: ${errMsg}`);
    }
}

// Nano Banana Pro 视频生成 (使用Google Veo API)
export async function generateVideoWithNanoBananaPro(prompt: string): Promise<{ taskId: string }> {
    const apiKey = getApiKey('gemini');
    if (!apiKey) {
        throw new Error('Google API密钥未配置');
    }

    // 使用Google Veo API
    const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/veo-2.0-generate-001:predictLongRunning?key=${apiKey}`,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                instances: [{ prompt }],
                parameters: {
                    aspectRatio: '16:9',
                    durationSeconds: 5,
                },
            }),
        }
    );

    const data = await response.json() as VeoResponse;

    if (data.error) {
        throw new Error(data.error.message || '视频生成失败');
    }

    return { taskId: data.name || uuidv4() };
}

// Sora 2 视频生成 (通过Google API代理调用)
export async function generateVideoWithSora2(prompt: string): Promise<{ taskId: string }> {
    const apiKey = getApiKey('gemini');
    if (!apiKey) {
        throw new Error('Google API密钥未配置');
    }

    // Sora 2 通过Gemini API调用
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'sora-2' });

    try {
        await model.generateContent({
            contents: [{ role: 'user', parts: [{ text: `Generate a video: ${prompt}` }] }],
        });

        return { taskId: uuidv4() };
    } catch (error: any) {
        throw new Error(`Sora 2 视频生成失败: ${error.message}`);
    }
}

// 获取Nano Banana Pro视频状态
export async function getNanoBananaProVideoStatus(taskId: string): Promise<{ status: string; url?: string }> {
    const apiKey = getApiKey('gemini');
    if (!apiKey) {
        throw new Error('Google API密钥未配置');
    }

    try {
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/${taskId}?key=${apiKey}`
        );

        const data = await response.json() as VeoResponse;

        if (data.done) {
            if (data.response?.generatedSamples?.[0]?.video?.uri) {
                // 下载视频
                const videoUrl = data.response.generatedSamples[0].video.uri;
                const videoResponse = await fetch(videoUrl);
                const buffer = Buffer.from(await videoResponse.arrayBuffer());
                const filename = `${uuidv4()}.mp4`;
                const outputPath = path.join(__dirname, '../../output', filename);
                fs.writeFileSync(outputPath, buffer);
                return { status: 'completed', url: `/output/${filename}` };
            }
            return { status: 'failed' };
        }

        return { status: 'processing' };
    } catch (error) {
        return { status: 'processing' };
    }
}
