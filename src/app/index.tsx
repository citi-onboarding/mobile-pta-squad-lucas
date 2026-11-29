import { ManagerApp } from "@/features/auth";

// The route imports the screen through the feature's public API (R3) and
// renders it. Nothing else belongs here.
export default function Index() {
  return <ManagerApp />;
}
