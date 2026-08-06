import { Shell } from "@/components/Shell";

export default function AgentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <Shell role="agent">{children}</Shell>;
}
