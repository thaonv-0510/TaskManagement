import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";

const beVietnam = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Quản Lý Công Việc Nhóm",
  description: "Giao việc, theo dõi tiến độ, duyệt và đánh giá hiệu quả",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${beVietnam.className} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
