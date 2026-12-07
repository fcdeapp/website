import { Suspense } from "react";
import type { Metadata } from "next";
import Shell from "./_components/Shell";
export const metadata: Metadata = {
  title: { default: "실모 · 통합사회·통합과학", template: "%s · 실모" },
  description: "통합사회와 통합과학을 읽고, 이해하고, 문제로 확인하는 학습 서비스",
  icons: { icon: "/silmo/Silmo_Icon.png" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
