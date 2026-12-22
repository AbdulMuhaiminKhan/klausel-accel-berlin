"use client";
import { useEffect, useState } from "react";

// True when the owner has switched live AI checks off (DAILY_BUDGET_USD=0).
export function useLiveOff() {
  const [off, setOff] = useState(false);
  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => setOff(d.off === true))
      .catch(() => {});
  }, []);
  return off;
}

export function LiveOffNotice({ children }: { children: React.ReactNode }) {
  return (
    <div className="liveoff" role="status">
      <b>Live checks are switched off.</b> {children}
    </div>
  );
}
