"use client";
import { useState } from "react";
import { Button } from "@/components/ui";

const MODES = ["system", "light", "dark"] as const;

export function ThemeToggle() {
  const [mode, setMode] = useState<(typeof MODES)[number]>("system");
  const next = () => {
    const m = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
    setMode(m);
    if (m === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = m;
  };
  return <Button variant="ghost" size="sm" onClick={next}>Theme: {mode}</Button>;
}
