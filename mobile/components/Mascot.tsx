import { useEffect } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

export type Mood = 'happy' | 'thinking' | 'surprised' | 'sleepy' | 'celebrate' | 'worried';

/**
 * Placeholder Nemo mascot (a friendly clownfish drawn in SVG).
 * No mascot art was supplied with the brief, so this is original artwork. To use your own art,
 * replace the <Svg> body below with an <Image> per mood and keep the same props.
 */
export function Mascot({ size = 96, mood = 'happy', animate = true }: { size?: number; mood?: Mood; animate?: boolean }) {
  const bob = useSharedValue(0);
  const tail = useSharedValue(0);

  useEffect(() => {
    if (!animate) return;
    const speed = mood === 'thinking' ? 1400 : mood === 'celebrate' ? 350 : 1100;
    bob.value = withRepeat(withSequence(withTiming(-5, { duration: speed, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: speed, easing: Easing.inOut(Easing.quad) })), -1);
    tail.value = withRepeat(withSequence(withTiming(6, { duration: 420 }), withTiming(-6, { duration: 420 })), -1, true);
  }, [animate, mood, bob, tail]);

  const wrap = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }, { rotate: mood === 'celebrate' ? `${tail.value}deg` : '0deg' }] }));
  const tailStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${tail.value}deg` }] }));

  const eyeOpen = mood !== 'sleepy';
  const mouth =
    mood === 'surprised' ? <Ellipse cx="74" cy="66" rx="4" ry="5" fill="#0B1B33" />
    : mood === 'worried' ? <Path d="M66 70 Q74 63 82 70" stroke="#0B1B33" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    : mood === 'thinking' ? <Path d="M68 67 L80 67" stroke="#0B1B33" strokeWidth="2.5" strokeLinecap="round" />
    : <Path d="M66 63 Q74 73 82 63" stroke="#0B1B33" strokeWidth="2.5" fill="none" strokeLinecap="round" />;

  return (
    <Animated.View style={[{ width: size, height: size }, wrap]} accessibilityLabel={`Nemo looks ${mood}`}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: size * 0.32, width: size * 0.3, height: size * 0.36 }, tailStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 30 36">
          <Path d="M30 18 L4 2 Q0 18 4 34 Z" fill="#F28C28" stroke="#0B1B33" strokeWidth="1.5" strokeLinejoin="round" />
        </Svg>
      </Animated.View>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* fins */}
        <Path d="M46 28 Q56 10 70 24 Z" fill="#F28C28" stroke="#0B1B33" strokeWidth="1.5" strokeLinejoin="round" />
        <Path d="M50 78 Q58 92 70 80 Z" fill="#F28C28" stroke="#0B1B33" strokeWidth="1.5" strokeLinejoin="round" />
        {/* body */}
        <Ellipse cx="56" cy="52" rx="38" ry="28" fill="#F8993A" stroke="#0B1B33" strokeWidth="1.5" />
        {/* stripes */}
        <G>
          <Path d="M42 25 Q36 52 42 79" stroke="#0B1B33" strokeWidth="1.5" fill="none" />
          <Path d="M38 26 Q31 52 38 78 L42 79 Q36 52 42 25 Z" fill="#FFFFFF" />
          <Path d="M66 25 Q60 52 66 79" stroke="#0B1B33" strokeWidth="1.5" fill="none" />
          <Path d="M62 25 Q56 52 62 79 L66 79 Q60 52 66 25 Z" fill="#FFFFFF" />
        </G>
        {/* cheek */}
        <Circle cx="80" cy="58" r="4" fill="#F28C28" opacity={0.5} />
        {/* eye */}
        {eyeOpen ? (
          <>
            <Circle cx="80" cy="46" r="7.5" fill="#FFFFFF" stroke="#0B1B33" strokeWidth="1.5" />
            <Circle cx={mood === 'thinking' ? 82 : 81} cy={mood === 'thinking' ? 43 : 46} r="3.6" fill="#0B1B33" />
            <Circle cx="82.2" cy="44.6" r="1.1" fill="#FFFFFF" />
          </>
        ) : (
          <Path d="M73 47 Q80 52 87 47" stroke="#0B1B33" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        )}
        {mouth}
        {mood === 'celebrate' && (
          <>
            <Circle cx="18" cy="14" r="3" fill="#0F9D8A" />
            <Circle cx="90" cy="14" r="2.5" fill="#E39B1B" />
            <Circle cx="8" cy="40" r="2" fill="#E39B1B" />
          </>
        )}
        {mood === 'sleepy' && <Path d="M84 22 h8 l-8 8 h8" stroke="#8795A8" strokeWidth="2" fill="none" strokeLinecap="round" />}
      </Svg>
    </Animated.View>
  );
}

/** Three bouncing dots shown while Nemo is "thinking". */
export function TypingDots() {
  return (
    <View className="flex-row items-center gap-1.5 px-1 py-2">
      {[0, 1, 2].map((i) => (
        <Dot key={i} delay={i * 160} />
      ))}
    </View>
  );
}
function Dot({ delay }: { delay: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    const t = setTimeout(() => {
      y.value = withRepeat(withSequence(withTiming(-5, { duration: 300 }), withTiming(0, { duration: 300 })), -1);
    }, delay);
    return () => clearTimeout(t);
  }, [delay, y]);
  const s = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={s} className="h-2 w-2 rounded-full bg-brand" />;
}
