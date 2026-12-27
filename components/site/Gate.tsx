"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const App = dynamic(() => import("@/components/App"), { ssr: false });
declare global { interface Window { __tg?: Promise<void> } }

export function Gate({ children }: { children: React.ReactNode }) {
  const [app, setApp] = useState(false);
  useEffect(() => { window.__tg?.then(() => setApp(true)); }, []);
  return app ? <App /> : <div className="gate">{children}</div>;
}
