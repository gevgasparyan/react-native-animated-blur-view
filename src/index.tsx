import React, {
  forwardRef,
  ForwardRefRenderFunction,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { StyleSheet, View } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import WebView from "react-native-webview";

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
  gradient?: boolean;
  animationType?: AnimationType;
  extraStyles?: string;
};

export interface AnimatedBlurViewMethods {
  /** Animate to `blurEnd` (show) or `blurStart` (hide). `cb` fires after `animationDuration`. */
  start: (show: boolean, cb?: () => void) => void;
  /** Jump to `blurEnd` (show) or `blurStart` (hide) without animation. */
  reset: (show: boolean) => void;
  /** Set an exact blur radius (px) without animation. Safe to call on every scroll event. */
  setBlurAmount: (amount: number) => void;
  /** Pause the pending `start` callback timer. */
  pause: () => void;
  /** Resume the pending `start` callback timer. */
  resume: () => void;
}

const BASE_STYLE = `
  position: absolute;
  bottom: 0px;
  left: 0px;
  top: 0px;
  right: 0px;
  background-color: rgba(0, 0, 0, 0);
  will-change: backdrop-filter;
`;

const GRADIENT_MASK = `
  -webkit-mask: linear-gradient(#000, #000, transparent);
  mask: linear-gradient(#000, #000, transparent);
`;

/**
 * The page is built once per mount. Blur changes are applied by injecting
 * `window.__setBlur(...)` instead of re-rendering a new `source.html` — the old
 * approach reloaded the whole WebView document on every change (e.g. every
 * scroll event), which made scrolling and animations stutter.
 * Updates are coalesced to one per animation frame inside the page.
 */
const buildHtml = (initialBlur: number, gradient?: boolean, extraStyles?: string) => `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<style>
  html, body { margin: 0; padding: 0; background: transparent; overflow: hidden; }
  #blur {
    ${BASE_STYLE}
    ${gradient ? GRADIENT_MASK : ""}
    -webkit-backdrop-filter: blur(${initialBlur}px);
    backdrop-filter: blur(${initialBlur}px);
    ${extraStyles ?? ""}
  }
</style>
</head>
<body>
<div id="blur"></div>
<script>
  (function () {
    var el = document.getElementById("blur");
    var pending = null;
    var frame = 0;
    function apply() {
      frame = 0;
      if (!pending) return;
      var next = pending;
      pending = null;
      var transition = next.duration > 0
        ? "-webkit-backdrop-filter " + next.duration + "s " + next.easing + ", backdrop-filter " + next.duration + "s " + next.easing
        : "none";
      el.style.webkitTransition = transition;
      el.style.transition = transition;
      var value = "blur(" + next.value + "px)";
      el.style.webkitBackdropFilter = value;
      el.style.backdropFilter = value;
    }
    window.__setBlur = function (value, duration, easing) {
      pending = { value: value, duration: duration || 0, easing: easing || "ease" };
      if (!frame) frame = window.requestAnimationFrame(apply);
    };
  })();
  true;
</script>
</body>
</html>`;

type BlurState = { value: number; duration: number; easing: string };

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
  {
    style,
    blurStart,
    blurEnd,
    gradient,
    animationDuration,
    animationType,
    extraStyles,
  },
  ref
) => {
  const webViewRef = useRef<WebView>(null);
  const loadedRef = useRef(false);
  const timerRef = useRef<PauseableTimer | null>(null);
  const stateRef = useRef<BlurState>({
    value: blurStart,
    duration: 0,
    easing: "ease",
  });
  const [webKey, setWebKey] = useState(0);
  // Build the document once per mount/remount so prop-driven re-renders never reload it.
  const [html, setHtml] = useState(() =>
    buildHtml(blurStart, gradient, extraStyles)
  );

  useEffect(() => {
    setHtml(buildHtml(stateRef.current.value, gradient, extraStyles));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradient, extraStyles]);

  useEffect(() => {
    return () => timerRef.current?.clear();
  }, []);

  const send = useCallback((next: BlurState) => {
    const prev = stateRef.current;
    // Skip no-op updates (scroll handlers fire far more often than the value changes).
    if (
      next.duration === 0 &&
      prev.duration === 0 &&
      Math.abs(prev.value - next.value) < 0.1
    ) {
      return;
    }
    stateRef.current = next;
    if (!loadedRef.current) return;
    webViewRef.current?.injectJavaScript(
      `window.__setBlur && window.__setBlur(${next.value}, ${
        next.duration
      }, ${JSON.stringify(next.easing)}); true;`
    );
  }, []);

  const onLoadEnd = useCallback(() => {
    loadedRef.current = true;
    const current = stateRef.current;
    webViewRef.current?.injectJavaScript(
      `window.__setBlur && window.__setBlur(${current.value}, 0, "ease"); true;`
    );
  }, []);

  const onContentProcessDidTerminate = useCallback(() => {
    loadedRef.current = false;
    setHtml(buildHtml(stateRef.current.value, gradient, extraStyles));
    setWebKey((prev) => prev + 1);
  }, [gradient, extraStyles]);

  useImperativeHandle(
    ref,
    () => ({
      start: (show: boolean, cb?: () => void) => {
        timerRef.current?.clear();
        timerRef.current = null;
        if (cb) {
          timerRef.current = new PauseableTimer(cb, animationDuration * 1000);
        }
        send({
          value: show ? blurEnd : blurStart,
          duration: animationDuration,
          easing: animationType ?? "ease",
        });
      },
      reset: (show: boolean) => {
        send({ value: show ? blurEnd : blurStart, duration: 0, easing: "ease" });
      },
      setBlurAmount: (amount: number) => {
        send({
          value: Math.round(amount * 10) / 10,
          duration: 0,
          easing: "ease",
        });
      },
      pause: () => timerRef.current?.pause(),
      resume: () => timerRef.current?.resume(),
    }),
    [send, blurStart, blurEnd, animationDuration, animationType]
  );

  return (
    <View style={style} pointerEvents="none">
      <WebView
        key={webKey}
        ref={webViewRef}
        source={{ html }}
        originWhitelist={["*"]}
        onLoadEnd={onLoadEnd}
        onContentProcessDidTerminate={onContentProcessDidTerminate}
        style={styles.webView}
        pointerEvents="none"
        scrollEnabled={false}
        bounces={false}
        javaScriptEnabled
      />
    </View>
  );
};

const styles = StyleSheet.create({
  webView: {
    backgroundColor: "transparent",
  },
});

export default memo(
  forwardRef<AnimatedBlurViewMethods, Props>(AnimatedBlurView)
);
