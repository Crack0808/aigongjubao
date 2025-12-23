import Replicate from 'replicate';
import fs from 'fs';
import path from 'path';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { getApiKey } from './config';

// Replicate 上的 Flux 1.1 Pro 模型 ID
const FLUX_MODEL_ID = 'black-forest-labs/flux-1.1-pro';

function getReplicateClient(): Replicate {
    // 用户将 Replicate Key 配置在了 flux 字段中
    const apiKey = getApiKey('flux');
    if (!apiKey) {
        throw new Error('Flux API密钥未配置');
    }
    return new Replicate({ auth: apiKey });
}

// Flux 图片生成 (通过 Replicate)
export async function generateImageWithFlux(prompt: string, options?: {
    width?: number;
    height?: number;
}): Promise<{ taskId: string; pollingUrl: string }> {
    const client = getReplicateClient();

    const input = {
        prompt,
        width: options?.width || 1024,
        height: options?.height || 1024,
        aspect_ratio: "custom",
        safety_tolerance: 2,
    };

    console.log(`[Flux] Creating prediction on Replicate with input:`, JSON.stringify(input));

    try {
        const prediction = await client.predictions.create({
            model: FLUX_MODEL_ID,
            input,
        });

        console.log(`[Flux] Prediction created: ${prediction.id}`);

        return {
            taskId: prediction.id,
            // 兼容旧的前端轮询接口，虽然 pollingUrl 其实用不到，只要 taskId 对就行
            pollingUrl: `https://api.replicate.com/v1/predictions/${prediction.id}`
        };
    } catch (error: any) {
        console.error('[Flux] Error creating prediction:', error.message);
        throw new Error(`Flux生成请求失败: ${error.message}`);
    }
}

// 获取Flux图片状态 (通过 Replicate)
export async function getFluxImageStatus(taskId: string): Promise<{ status: string; url?: string }> {
    const client = getReplicateClient();

    try {
        const prediction = await client.predictions.get(taskId);

        if (prediction.status === 'succeeded') {
            const imageUrl = prediction.output; // Flux Pro on Replicate returns string URL or array? Usually string or array.
            // Flux 1.1 Pro returns a string URL usually (or sometimes file object)

            let finalUrl = imageUrl;
            if (Array.isArray(imageUrl)) {
                finalUrl = imageUrl[0];
            }

            if (finalUrl) {
                // 下载图片
                const imageResponse = await axios.get(finalUrl as string, { responseType: 'arraybuffer' });
                // 根据 URL 猜测扩展名，默认 png
                const ext = (finalUrl as string).includes('.jpg') || (finalUrl as string).includes('.jpeg') ? 'jpg' : 'png';
                const filename = `${uuidv4()}.${ext}`;
                const outputDir = path.join(__dirname, '../../output');

                if (!fs.existsSync(outputDir)) {
                    fs.mkdirSync(outputDir, { recursive: true });
                }

                const outputPath = path.join(outputDir, filename);
                fs.writeFileSync(outputPath, imageResponse.data);

                return { status: 'completed', url: `/output/${filename}` };
            }
            return { status: 'failed' };
        } else if (prediction.status === 'failed' || prediction.status === 'canceled') {
            console.error('[Flux] Prediction failed:', prediction.error);
            return { status: 'failed' };
        }

        return { status: 'processing' };
    } catch (error) {
        console.error('[Flux] Get status error:', error);
        return { status: 'processing' };
    }
}

// 同步获取图片 - 等待生成完成
export async function generateImageWithFluxSync(prompt: string, options?: {
    width?: number;
    height?: number;
}): Promise<string> {
    const { taskId } = await generateImageWithFlux(prompt, options);

    // 轮询等待结果（最多等待120秒，Flux Pro 比较快但有时候也可以慢）
    for (let i = 0; i < 60; i++) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        const result = await getFluxImageStatus(taskId);

        if (result.status === 'completed' && result.url) {
            return result.url;
        } else if (result.status === 'failed') {
            throw new Error('Flux图片生成失败');
        }
    }

    throw new Error('Flux图片生成超时');
}
