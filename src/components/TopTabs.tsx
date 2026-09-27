"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function TopTabs({ isManager }: { isManager: boolean }) {
  const pathname = usePathname();
  const tabs = isManager
    ? [
        { label: "Operations", href: "/" },
        { label: "My Queue", href: "/queue" },
        { label: "Add a Case", href: "/add" },
      ]
    : [
        { label: "My Queue", href: "/queue" },
        { label: "Add a Case", href: "/add" },
      ];

  return (
    <div className="flex items-center gap-4 text-on-surface-variant">
      {tabs.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={
              active
                ? "text-primary border-b-2 border-primary pb-1 font-medium"
                : "hover:text-primary transition-colors pb-1"
            }
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
