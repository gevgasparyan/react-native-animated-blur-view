import type * as React from "react";
import {
  codegenNativeCommands,
  codegenNativeComponent,
  type CodegenTypes,
  type HostComponent,
  type ViewProps,
} from "react-native";

export interface NativeProps extends ViewProps {
  /** Blur the view mounts with. Later changes go through the commands. */
  initialAmount?: CodegenTypes.Double;
  gradient?: boolean;
}

// Codegen only accepts `React.ComponentRef<...>` written out in every command.
interface NativeCommands {
  /** `x1..y2` are the control points of a CSS `cubic-bezier`. `duration` is in seconds. */
  animateTo: (
    viewRef: React.ComponentRef<HostComponent<NativeProps>>,
    amount: CodegenTypes.Double,
    duration: CodegenTypes.Double,
    x1: CodegenTypes.Double,
    y1: CodegenTypes.Double,
    x2: CodegenTypes.Double,
    y2: CodegenTypes.Double
  ) => void;
  setAmount: (viewRef: React.ComponentRef<HostComponent<NativeProps>>, amount: CodegenTypes.Double) => void;
  pause: (viewRef: React.ComponentRef<HostComponent<NativeProps>>) => void;
  resume: (viewRef: React.ComponentRef<HostComponent<NativeProps>>) => void;
}

export const Commands = codegenNativeCommands<NativeCommands>({
  supportedCommands: ["animateTo", "setAmount", "pause", "resume"],
});

export default codegenNativeComponent<NativeProps>("RNAnimatedBlurView");
