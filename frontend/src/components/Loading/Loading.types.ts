import type { HTMLAttributes, ReactNode } from "react";

import type { SpinnerSize } from "../Spinner";

export interface LoadingProps
  extends HTMLAttributes<HTMLDivElement> {
  text?: ReactNode;

  fullScreen?: boolean;

  size?: SpinnerSize;
}
