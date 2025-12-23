import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import { AuthProvider } from "@/contexts/AuthContext";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AI工具集合 - 员工AI使用平台",
  description: "集成多种AI大模型的工具平台，支持聊天、图片生成、视频生成等功能",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className={`${inter.className} gradient-bg min-h-screen`}>
        <AuthProvider>
          <Navbar />
          <main className="pt-20 pb-8">
            {children}
          </main>
        </AuthProvider>
      </body>
    </html>
  );
}
