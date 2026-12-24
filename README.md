# react-native-animated-blur-view

Animated backdrop blur for React Native. Blurs whatever is behind the view, and animates the blur amount natively on iOS and Android. No WebView.

<img width="360" alt="Animated blur demo" src="https://github.com/gevgasparyan/react-native-animated-blur-view/assets/13519034/4f60f146-7c06-4cad-b049-6e55be72609d">

## Requirements

| | |
| --- | --- |
| React Native | 0.80 or newer, with the New Architecture |
| iOS | Any version your React Native version supports |
| Android | Android 12 (API 31) or newer. On older versions the view is transparent. |
| Expo | Works in development builds, not in Expo Go |

## Installation

### React Native

```sh
npm install react-native-animated-blur-view
cd ios && pod install
```

Then rebuild the app.

### Expo

```sh
npx expo install react-native-animated-blur-view
npx expo run:ios
npx expo run:android
```

No config plugin is needed. The library contains native code, so it does not run in Expo Go: use a [development build](https://docs.expo.dev/develop/development-builds/introduction/).

## Usage

```tsx
import { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import AnimatedBlurView, {
  type AnimatedBlurViewMethods,
} from "react-native-animated-blur-view";

export default function App() {
  const blurRef = useRef<AnimatedBlurViewMethods>(null);

  useEffect(() => {
    blurRef.current?.start(true, () => console.log("Finished"));
  }, []);

  return (
    <View style={styles.container}>
      <Text>This text is blurred</Text>
      <AnimatedBlurView
        ref={blurRef}
        style={StyleSheet.absoluteFill}
        blurStart={0}
        blurEnd={20}
        animationDuration={2}
      />
      <Text>This text stays sharp</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center" },
});
```

- Content rendered **before** the blur view is blurred. Content rendered **after** it stays sharp.
- The view does not take children. Render sharp content as a sibling after it.
- Touches pass through to the views behind it.
- The view mounts at `blurStart` and does not animate until you call `start`.

## Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `blurStart` | `number` | required | Blur amount when hidden, in CSS `blur()` pixels. The view mounts with this amount. |
| `blurEnd` | `number` | required | Blur amount when shown. On iOS, amounts above 40 look the same as 40. |
| `animationDuration` | `number` | required | Animation duration in **seconds**. |
| `animationType` | `string` | `"ease"` | `ease`, `linear`, `ease-in`, `ease-out`, `ease-in-out` or `cubic-bezier(x1,y1,x2,y2)`. |
| `gradient` | `boolean` | `false` | Fade the blur out towards the bottom edge. |
| `style` | `StyleProp<ViewStyle>` | | Style of the view. |
| `extraStyles` | `string` | | **Deprecated.** Ignored since 1.0.0. |

Changing `blurStart` or `blurEnd` does not move the blur by itself. The new values are used by the next `start` or `reset` call.

## Methods

Call these on the view's `ref`.

| Method | Description |
| --- | --- |
| `start(show, cb?)` | Animate from the current amount to `blurEnd` (`true`) or `blurStart` (`false`). `cb` is called after `animationDuration`. |
| `reset(show)` | Jump to `blurEnd` (`true`) or `blurStart` (`false`) without animation. |
| `setBlurAmount(amount)` | Set an exact blur amount without animation, for example from `onScroll`. |
| `pause()` | Pause the running animation and its pending callback. |
| `resume()` | Continue a paused animation and its pending callback. |

A new `start`, `reset` or `setBlurAmount` call replaces the running animation. The callback of the replaced `start` is not called.

```tsx
blurRef.current?.start(false); // animate back to blurStart
blurRef.current?.setBlurAmount(10);
```

## Platform notes

**iOS** uses a `UIVisualEffectView` driven by a paused `UIViewPropertyAnimator`, with the system tint hidden. Apple's effect makes colors slightly more saturated.

**Android** records the views behind the blur into a `RenderNode` and blurs them on the GPU with `RenderEffect`. The blur follows scrolling and animations behind it, with these limits:

- It only sees its own window. A blur inside a `Modal` does not blur the screen behind the modal.
- `SurfaceView` content, such as some video players and maps, is not blurred.

## Migrating from 0.x

1. Check the [requirements](#requirements). React Native older than 0.80, the old architecture and Expo Go are no longer supported; stay on `0.1.4` if you need them.
2. Update the package, run `pod install` and rebuild the app.
3. Remove `react-native-webview` if nothing else uses it.
4. Remove `extraStyles`. It has no effect any more.

Behavior changes:

- `pause()` and `resume()` now also pause the blur itself, not only the callback.
- `reset()` and `setBlurAmount()` now cancel a pending `start` callback.

## Contributing

See the [contributing guide](CONTRIBUTING.md) to learn how to contribute to the repository and the development workflow.

## License

MIT
