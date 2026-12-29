"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  VERSHINY_ICON_MONO_DETAIL_PATHS,
  VERSHINY_ICON_MONO_MAIN_PATH,
} from "./vershiny-logo-paths";

export interface VershinyLogoIconMonoProps
  extends React.SVGProps<SVGSVGElement> {
  /** Change this value to restart the entrance animation. */
  replayKey?: number | string;
}

export function VershinyLogoIconMono({
  replayKey = 0,
  className,
  ...props
}: VershinyLogoIconMonoProps) {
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
        <path
          d={VERSHINY_ICON_MONO_MAIN_PATH}
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
        />
        {VERSHINY_ICON_MONO_DETAIL_PATHS.map((d, index) => (
          <path key={index} d={d} fill="currentColor" />
        ))}
      </g>
    </svg>
  );
}

export default VershinyLogoIconMono;
