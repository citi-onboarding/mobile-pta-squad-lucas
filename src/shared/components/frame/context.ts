import { createContext, type ReactNode } from "react";

import type { AppTab } from "./tabs";

/** What the focused screen shows in the frame around it. */
export type FrameProps = {
  title: string;
  active: AppTab;
  /** Header action, such as the refresh button. */
  action?: ReactNode;
};

/** A screen asks for the frame (`props`) or gives it back (`null`). */
export type Publish = (owner: object, props: FrameProps | null) => void;
export const FrameContext = createContext<Publish | null>(null);

/** Owner that clears the frame whoever holds it: signing out. */
export const ANYONE = {};
