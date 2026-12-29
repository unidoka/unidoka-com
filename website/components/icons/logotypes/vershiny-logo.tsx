"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  VERSHINY_LOGO_COLORED_BLOCKS,
  VERSHINY_LOGO_COLORED_LETTERS,
} from "./vershiny-logo-paths";

export interface VershinyLogoProps extends React.SVGProps<SVGSVGElement> {
  /** Change this value to restart the entrance animation. */
  replayKey?: number | string;
}

export function VershinyLogo({
  replayKey = 0,
  className,
  ...props
}: VershinyLogoProps) {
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
      <g className="vershiny-anim-text">
        {VERSHINY_LOGO_COLORED_BLOCKS.map((d, index) => (
          <path key={`block-${index}`} d={d} fill="#336DFF" />
        ))}
      </g>
      <g className="vershiny-anim-text" style={{ animationDelay: "120ms" }}>
        {VERSHINY_LOGO_COLORED_LETTERS.map((d, index) => (
          <path key={`letter-${index}`} d={d} fill="#FFFFFF" />
        ))}
      </g>
    </svg>
  );
}

export default VershinyLogo;
