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
  gradient?: boolean;
  animationType?: AnimationType;
  extraStyles?: string;
  style?: StyleProp<ViewStyle>;
};
export interface AnimatedBlurViewMethods {
  start: (show: boolean, cb?: () => void) => void;
  reset: (show: boolean) => void;
  setBlurAmount: (amount: number) => void;
  pause: () => void;
  resume: () => void;
}
declare const _default: React.MemoExoticComponent<
  React.ForwardRefExoticComponent<
    Props & React.RefAttributes<AnimatedBlurViewMethods>
  >
>;
export default _default;
