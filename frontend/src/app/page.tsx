'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

export default function Home() {
  const { isLoggedIn, isLoading, isAdmin, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isLoggedIn) {
      router.push('/login');
    }
  }, [isLoggedIn, isLoading, router]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-120px)]">
        <div className="text-xl">加载中...</div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return null;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Hero Section */}
      <div className="text-center py-16">
        <h1 className="text-5xl md:text-7xl font-bold mb-6">
          <span className="gradient-text">AI工具集合</span>
        </h1>
        <p className="text-xl text-white/60 max-w-2xl mx-auto mb-4">
          集成多种先进AI大模型，为员工提供一站式AI工具服务
        </p>
        <p className="text-white/50 mb-8">
          欢迎回来，<span className="text-white font-medium">{user?.displayName}</span>
        </p>
      </div>

      {/* Feature Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <Link href="/chat" className="glass-card p-6 group hover:scale-[1.02] transition-all">
          <div className="text-5xl mb-4">💬</div>
          <h2 className="text-xl font-bold mb-2 group-hover:text-indigo-400 transition-colors">智能聊天</h2>
          <p className="text-white/60">与GPT-5.2、Gemini、DeepSeek等顶级AI模型对话</p>
        </Link>

        <Link href="/image" className="glass-card p-6 group hover:scale-[1.02] transition-all">
          <div className="text-5xl mb-4">🖼️</div>
          <h2 className="text-xl font-bold mb-2 group-hover:text-pink-400 transition-colors">图片生成</h2>
          <p className="text-white/60">使用DALL-E 3、Stability AI等生成精美图片</p>
        </Link>

        <Link href="/video" className="glass-card p-6 group hover:scale-[1.02] transition-all">
          <div className="text-5xl mb-4">🎬</div>
          <h2 className="text-xl font-bold mb-2 group-hover:text-cyan-400 transition-colors">视频生成</h2>
          <p className="text-white/60">使用Runway、Luma、Sora 2等创建动态视频</p>
        </Link>
      </div>

      {/* Admin Section */}
      {isAdmin && (
        <div className="glass-card p-6 mb-12">
          <h2 className="text-xl font-bold mb-4">管理员功能</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link href="/admin/dashboard" className="p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-all">
              <div className="flex items-center space-x-3">
                <span className="text-2xl">📊</span>
                <div>
                  <p className="font-medium">使用量仪表盘</p>
                  <p className="text-sm text-white/50">查看API使用统计和费用</p>
                </div>
              </div>
            </Link>

            <Link href="/admin/users" className="p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-all">
              <div className="flex items-center space-x-3">
                <span className="text-2xl">👥</span>
                <div>
                  <p className="font-medium">用户管理</p>
                  <p className="text-sm text-white/50">管理平台用户账号</p>
                </div>
              </div>
            </Link>

            <Link href="/admin" className="p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-all">
              <div className="flex items-center space-x-3">
                <span className="text-2xl">⚙️</span>
                <div>
                  <p className="font-medium">系统设置</p>
                  <p className="text-sm text-white/50">配置API密钥</p>
                </div>
              </div>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
