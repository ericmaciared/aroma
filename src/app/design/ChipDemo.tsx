"use client";
import { useState } from "react";
import { Chip } from "@/components/ui";
import type { AccordKey } from "@/design/tokens";

const OPTIONS: AccordKey[] = ["citrus", "aquatic", "woody", "powdery", "gourmand", "smoky"];

export function ChipDemo() {
  const [on, setOn] = useState<AccordKey[]>(["citrus", "woody"]);
  return (
    <div className="row">
      {OPTIONS.map((k) => (
        <Chip key={k} accord={k} pressed={on.includes(k)} onToggle={() => setOn((v) => (v.includes(k) ? v.filter((x) => x !== k) : [...v, k]))}>
          {k[0].toUpperCase() + k.slice(1)}
        </Chip>
      ))}
    </div>
  );
}
