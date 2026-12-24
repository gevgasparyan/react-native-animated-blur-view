import React, {
  forwardRef,
  memo,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type { ComponentRef, ForwardRefRenderFunction } from "react";
import type { StyleProp, ViewStyle } from "react-native";

import { parseEasing } from "./easing";
import NativeBlurView, { Commands } from "./RNAnimatedBlurViewNativeComponent";

export type AnimationType =
  | "ease" // - Specifies an animation with a slow start, then fast, then end slowly (this is default)
  | "linear" // - Specifies an animation with the same speed from start to end
  | "ease-in" // - Specifies an animation with a slow start
  | "ease-out" // - Specifies an animation with a slow end
  | "ease-in-out" // - Specifies an animation with a slow start and end
  | `cubic-bezier(${number},${number},${number},${number})` // - Lets you define your own values in a cubic-bezier function
  | "cubic-bezier(n,n,n,n)";

export type Props = {
  blurStart: number;
  blurEnd: number;
  /** Seconds. */
  animationDuration: number;
  style?: StyleProp<ViewStyle>;
  /** Fade the blur out towards the bottom edge. */
  gradient?: boolean;
  animationType?: AnimationType;
  /** @deprecated Was CSS for the old WebView implementation. Ignored since 1.0.0. */
  extraStyles?: string;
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

class PauseableTimer {
  private remaining: number;
  private startedAt = 0;
  private handle: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly callback: () => void, delay: number) {
    this.remaining = delay;
    this.resume();
  }

  pause() {
    if (!this.handle) return;
    clearTimeout(this.handle);
    this.handle = null;
    this.remaining -= Date.now() - this.startedAt;
  }

  resume() {
    if (this.handle) return;
    this.startedAt = Date.now();
    this.handle = setTimeout(() => {
      this.handle = null;
      this.callback();
    }, Math.max(0, this.remaining));
  }

  clear() {
    if (this.handle) clearTimeout(this.handle);
    this.handle = null;
  }
}

const AnimatedBlurView: ForwardRefRenderFunction<
  AnimatedBlurViewMethods,
  Props
> = (
  { style, blurStart, blurEnd, gradient, animationDuration, animationType },
  ref
) => {
  const nativeRef = useRef<ComponentRef<typeof NativeBlurView>>(null);
  const timerRef = useRef<PauseableTimer | null>(null);
  // Only the first value matters; later changes are applied by the methods below.
  const [initialAmount] = useState(blurStart);

  useEffect(() => () => timerRef.current?.clear(), []);

  useImperativeHandle(ref, () => {
    // Any new command replaces the previous animation, so its callback must not fire.
    const clearTimer = () => {
      timerRef.current?.clear();
      timerRef.current = null;
    };
    const setAmount = (amount: number) => {
      clearTimer();
      if (nativeRef.current) Commands.setAmount(nativeRef.current, amount);
    };
    return {
      start: (show, cb) => {
        clearTimer();
        if (cb) {
          timerRef.current = new PauseableTimer(() => {
            timerRef.current = null;
            cb();
          }, animationDuration * 1000);
        }
        if (nativeRef.current) {
          Commands.animateTo(
            nativeRef.current,
            show ? blurEnd : blurStart,
            animationDuration,
            ...parseEasing(animationType)
          );
        }
      },
      reset: (show) => setAmount(show ? blurEnd : blurStart),
      setBlurAmount: setAmount,
      pause: () => {
        timerRef.current?.pause();
        if (nativeRef.current) Commands.pause(nativeRef.current);
      },
      resume: () => {
        timerRef.current?.resume();
        if (nativeRef.current) Commands.resume(nativeRef.current);
      },
    };
  }, [blurStart, blurEnd, animationDuration, animationType]);

  return (
    <NativeBlurView
      ref={nativeRef}
      style={style}
      pointerEvents="none"
      initialAmount={initialAmount}
      gradient={gradient}
    />
  );
};

export default memo(
  forwardRef<AnimatedBlurViewMethods, Props>(AnimatedBlurView)
);
