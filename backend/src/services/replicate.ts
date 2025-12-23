import Replicate from 'replicate';
import { getApiKey } from './config';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';
import axios from 'axios';

function getReplicateClient(): Replicate {
    const apiKey = getApiKey('replicate');
    if (!apiKey) {
        throw new Error('Replicate API密钥未配置');
    }
    return new Replicate({ auth: apiKey });
}

// 可用的视频模型
export const videoModels = {
    minimax: {
        id: 'minimax/video-01',
        name: 'Minimax Video',
        desc: '高质量视频生成'
    },
    kling: {
        id: 'kwaivgi/kling-v2.0',
        name: 'Kling v2.0',
        desc: '快影2.0版，支持文生视频'
    },
    hailuo: {
        id: 'minimax/video-01-director',
        name: 'Hailuo Director',
        desc: '导演级视频'
    }
};

// 通用视频生成函数
export async function generateVideo(
    model: keyof typeof videoModels,
    prompt: string,
    options?: {
        aspectRatio?: string;
        duration?: number;
        promptOptimizer?: boolean;
        cfgScale?: number;
    }
): Promise<{ taskId: string; predictionId: string }> {
    const client = getReplicateClient();
    const modelConfig = videoModels[model];

    if (!modelConfig) {
        throw new Error(`不支持的模型: ${model}`);
    }

    const input: Record<string, any> = {
        prompt,
    };

    // 根据模型添加不同的参数
    if (options?.aspectRatio) {
        input.aspect_ratio = options.aspectRatio;
    }

    // Minimax 特有参数
    if (model === 'minimax' || model === 'hailuo') {
        if (options?.promptOptimizer !== undefined) {
            input.prompt_optimizer = options.promptOptimizer;
        }
    }

    // Kling 特有参数
    if (model === 'kling') {
        if (options?.duration) {
            input.duration = options.duration;
        }
        if (options?.cfgScale !== undefined) {
            input.cfg_scale = options.cfgScale;
        }
    }

    console.log(`[Replicate] Creating prediction for ${modelConfig.id}`, JSON.stringify(input));

    try {
        const prediction = await client.predictions.create({
            model: modelConfig.id,
            input,
        });

        console.log(`[Replicate] Prediction created: ${prediction.id}, status: ${prediction.status}`);

        return {
            taskId: uuidv4(),
            predictionId: prediction.id
        };
    } catch (error: any) {
        console.error(`[Replicate] Error creating prediction:`, error.message);
        throw new Error(`视频生成请求失败: ${error.message}`);
    }
}

// 获取视频生成状态
export async function getVideoStatus(predictionId: string): Promise<{
    status: 'processing' | 'completed' | 'failed';
    url?: string;
    error?: string;
    progress?: number;  // 0-100 的进度值
}> {
    const client = getReplicateClient();

    try {
        console.log(`[Replicate] Getting status for prediction: ${predictionId}`);
        const prediction = await client.predictions.get(predictionId);
        console.log(`[Replicate] Status: ${prediction.status}`);

        if (prediction.status === 'succeeded') {
            // 获取输出视频URL
            const outputUrl = Array.isArray(prediction.output)
                ? prediction.output[0]
                : prediction.output;

            console.log(`[Replicate] Output URL: ${outputUrl}`);

            if (outputUrl && typeof outputUrl === 'string') {
                // 下载视频到本地
                const response = await axios.get(outputUrl, { responseType: 'arraybuffer' });
                const filename = `${uuidv4()}.mp4`;
                const outputPath = path.join(__dirname, '../../output', filename);

                // 确保输出目录存在
                const outputDir = path.join(__dirname, '../../output');
                if (!fs.existsSync(outputDir)) {
                    fs.mkdirSync(outputDir, { recursive: true });
                }

                fs.writeFileSync(outputPath, response.data);
                console.log(`[Replicate] Video saved to: ${outputPath}`);
                return { status: 'completed', url: `/output/${filename}`, progress: 100 };
            }
            return { status: 'failed', error: '无法获取视频输出' };
        } else if (prediction.status === 'failed' || prediction.status === 'canceled') {
            console.log(`[Replicate] Prediction failed:`, prediction.error);
            const errorMessage = typeof prediction.error === 'string'
                ? prediction.error
                : JSON.stringify(prediction.error) || '生成失败';
            return { status: 'failed', error: errorMessage };
        }

        // 返回处理中状态和进度
        let progress = 0;
        if (prediction.status === 'processing') {
            progress = 50;
        } else if (prediction.status === 'starting') {
            progress = 10;
        }

        return { status: 'processing', progress };
    } catch (error: any) {
        console.error(`[Replicate] Error getting status:`, error.message);
        return { status: 'failed', error: error.message };
    }
}

// Minimax 视频生成
export async function generateVideoWithMinimax(
    prompt: string,
    options?: {
        aspectRatio?: string;
        promptOptimizer?: boolean;
    }
): Promise<{ taskId: string; predictionId: string }> {
    return generateVideo('minimax', prompt, {
        aspectRatio: options?.aspectRatio || '16:9',
        promptOptimizer: options?.promptOptimizer ?? true,
    });
}

// Kling 视频生成
export async function generateVideoWithKling(
    prompt: string,
    options?: {
        aspectRatio?: string;
        duration?: number;
        cfgScale?: number;
    }
): Promise<{ taskId: string; predictionId: string }> {
    return generateVideo('kling', prompt, {
        aspectRatio: options?.aspectRatio || '16:9',
        duration: options?.duration || 5,
        cfgScale: options?.cfgScale || 0.5,
    });
}
