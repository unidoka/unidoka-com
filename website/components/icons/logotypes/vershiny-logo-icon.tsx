"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  VERSHINY_ICON_COLORED_BG,
  VERSHINY_ICON_COLORED_LETTER,
} from "./vershiny-logo-paths";

export interface VershinyLogoIconProps
  extends React.SVGProps<SVGSVGElement> {
  /** Change this value to restart the entrance animation. */
  replayKey?: number | string;
}

export function VershinyLogoIcon({
  replayKey = 0,
  className,
  ...props
}: VershinyLogoIconProps) {
  return (
    <svg
      key={replayKey}
      width="150"
      height="150"
      viewBox="0 0 150 150"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      focusable="false"
      aria-hidden="true"
      className={cn("vershiny-logo-settle shrink-0", className)}
      {...props}
    >
      <g className="vershiny-anim-text">
        <path d={VERSHINY_ICON_COLORED_BG} fill="#336DFF" />
      </g>
      <g className="vershiny-anim-text" style={{ animationDelay: "110ms" }}>
        <path d={VERSHINY_ICON_COLORED_LETTER} fill="#FFFFFF" />
      </g>
    </svg>
  );
}

export default VershinyLogoIcon;
