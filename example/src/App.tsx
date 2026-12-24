import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import AnimatedBlurView, {
  type AnimatedBlurViewMethods,
} from "react-native-animated-blur-view";

const COLORS = ["#e63946", "#f4a261", "#2a9d8f", "#264653", "#8338ec"];

export default function App() {
  const blurRef = useRef<AnimatedBlurViewMethods>(null);
  const [gradient, setGradient] = useState(false);
  const [status, setStatus] = useState("idle");
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 4000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, [spin]);

  const start = (show: boolean) => {
    setStatus("animating");
    blurRef.current?.start(show, () => setStatus(show ? "shown" : "hidden"));
  };

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {Array.from({ length: 30 }, (_, i) => (
          <View
            key={i}
            style={[styles.row, { backgroundColor: COLORS[i % COLORS.length] }]}
          >
            <Text style={styles.rowText}>Row {i + 1}: behind the blur</Text>
          </View>
        ))}
      </ScrollView>
      <Animated.View
        pointerEvents="none"
        style={[styles.box, { transform: [{ rotate }] }]}
      />
      <AnimatedBlurView
        ref={blurRef}
        style={styles.blur}
        blurStart={0}
        blurEnd={20}
        animationDuration={2}
        gradient={gradient}
      />
      <Text style={styles.above}>Sharp text above the blur ({status})</Text>
      <View style={styles.buttons}>
        <Button title="Show" onPress={() => start(true)} />
        <Button title="Hide" onPress={() => start(false)} />
        <Button title="Pause" onPress={() => blurRef.current?.pause()} />
        <Button title="Resume" onPress={() => blurRef.current?.resume()} />
        <Button title="Set 5" onPress={() => blurRef.current?.setBlurAmount(5)} />
        <Button title="Gradient" onPress={() => setGradient((g) => !g)} />
      </View>
    </View>
  );
}

const Button = ({ title, onPress }: { title: string; onPress: () => void }) => (
  <Pressable style={styles.button} onPress={onPress}>
    <Text style={styles.buttonText}>{title}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "white" },
  content: { paddingTop: 60 },
  row: { height: 60, justifyContent: "center", paddingHorizontal: 20 },
  rowText: { color: "white", fontSize: 20, fontWeight: "700" },
  box: {
    position: "absolute",
    top: 260,
    alignSelf: "center",
    width: 120,
    height: 120,
    backgroundColor: "yellow",
  },
  // Leaves the first rows uncovered, to compare sharp and blurred content.
  blur: { position: "absolute", top: 180, left: 0, right: 0, bottom: 0 },
  above: {
    position: "absolute",
    top: 200,
    alignSelf: "center",
    fontSize: 16,
    fontWeight: "700",
    color: "black",
    backgroundColor: "white",
  },
  buttons: {
    position: "absolute",
    bottom: 40,
    left: 10,
    right: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  button: {
    width: 110,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "black",
  },
  buttonText: { color: "white", fontWeight: "600" },
});
