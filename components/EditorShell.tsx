"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppAgentBridge } from "./AppAgentBridge";
import { SyncStatus } from "./SyncStatus";
import { AgentActivityPanel } from "./AgentActivityPanel";

export function EditorShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/journal/") || pathname?.startsWith("/contribute/")) return children;
  return <AppAgentBridge>{children}<SyncStatus /><AgentActivityPanel /></AppAgentBridge>;
}
