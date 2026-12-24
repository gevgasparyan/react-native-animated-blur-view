import React from "react";
import { StyleProp, ViewStyle } from "react-native";
export type AnimationType =
  | "ease"
  | "linear"
  | "ease-in"
  | "ease-out"
  | "ease-in-out"
  | `cubic-bezier(${number},${number},${number},${number})`
  | "cubic-bezier(n,n,n,n)";
export type Props = {
  blurStart: number;
  blurEnd: number;
  /** Seconds. */
  animationDuration: number;
  /** Fade the blur out towards the bottom edge. */
  gradient?: boolean;
  animationType?: AnimationType;
  /** @deprecated Was CSS for the old WebView implementation. Ignored since 1.0.0. */
  extraStyles?: string;
  style?: StyleProp<ViewStyle>;
};
export interface AnimatedBlurViewMethods {
  /** Animate to `blurEnd` (show) or `blurStart` (hide). `cb` fires after `animationDuration`. */
  start: (show: boolean, cb?: () => void) => void;
  /** Jump to `blurEnd` (show) or `blurStart` (hide) without animation. */
  reset: (show: boolean) => void;
  /** Set an exact blur amount without animation. Safe to call on every scroll event. */
  setBlurAmount: (amount: number) => void;
  /** Pause the running animation and its pending `start` callback. */
  pause: () => void;
  /** Resume the running animation and its pending `start` callback. */
  resume: () => void;
}
declare const _default: React.MemoExoticComponent<
  React.ForwardRefExoticComponent<
    Props & React.RefAttributes<AnimatedBlurViewMethods>
  >
>;
export default _default;
