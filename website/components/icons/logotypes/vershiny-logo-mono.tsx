"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { VERSHINY_LOGO_MONO_PATHS } from "./vershiny-logo-paths";

export interface VershinyLogoMonoProps
  extends React.SVGProps<SVGSVGElement> {
  /** Change this value to restart the entrance animation. */
  replayKey?: number | string;
}

export function VershinyLogoMono({
  replayKey = 0,
  className,
  ...props
}: VershinyLogoMonoProps) {
  return (
    <svg
      key={replayKey}
      width="1200"
      height="300"
      viewBox="0 0 1200 300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      focusable="false"
      className={cn("vershiny-logo-settle h-auto w-full shrink-0", className)}
      {...props}
    >
      <g className="vershiny-anim-text" style={{ animationDelay: "60ms" }}>
        {VERSHINY_LOGO_MONO_PATHS.map((d, index) => (
          <path key={index} d={d} fill="currentColor" />
        ))}
      </g>
    </svg>
  );
}

export default VershinyLogoMono;
