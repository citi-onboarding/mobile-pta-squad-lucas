import type { IconName } from "../icon";

export type AppTab = "home" | "risk" | "alerts";

export const tabs: {
  key: AppTab;
  label: string;
  icon: IconName;
  href: string;
}[] = [
  { key: "home", label: "Início", icon: "home", href: "/" },
  { key: "risk", label: "Risco", icon: "risk", href: "/churn-risk" },
  { key: "alerts", label: "Avisos", icon: "alert", href: "/alerts" },
];

export const tabIndex = (tab: AppTab) => tabs.findIndex((t) => t.key === tab);

// The tab on screen and the one before it, so a screen knows where it comes
// from. Updating them is idempotent: React may run a focus effect twice.
let currentTab = 0;
let previousTab = 0;

/** A tab took the screen: returns the one it came from. */
export function enterTab(index: number) {
  if (currentTab !== index) {
    previousTab = currentTab;
    currentTab = index;
  }
  return previousTab;
}

/** Signing out: the next session starts on Início. */
export function resetTabs() {
  currentTab = 0;
  previousTab = 0;
}
