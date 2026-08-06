import { Shell } from "@/components/Shell";

export default function ManagerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <Shell role="manager">{children}</Shell>;
}
