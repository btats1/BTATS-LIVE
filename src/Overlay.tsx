import { useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { Source } from './storage';

type Props = {
  source: Source;
  frame: { width: number; height: number };
  onChange: (next: Source) => void;
};

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

export default function Overlay({ source, frame, onChange }: Props) {
  const [error, setError] = useState('');
  const latest = useRef({ source, frame, onChange });
  latest.current = { source, frame, onChange };
  const start = useRef(source);

  const gesture = (mode: 'move' | 'resize') =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => { start.current = latest.current.source; },
      onPanResponderMove: (_, g) => {
        const s = start.current;
        const dx = g.dx / latest.current.frame.width;
        const dy = g.dy / latest.current.frame.height;
        latest.current.onChange(
          mode === 'move'
            ? { ...s, x: clamp(s.x + dx, 0, 1 - s.w), y: clamp(s.y + dy, 0, 1 - s.h) }
            : { ...s, w: clamp(s.w + dx, 0.05, 1 - s.x), h: clamp(s.h + dy, 0.03, 1 - s.y) },
        );
      },
    });

  const move = useRef(gesture('move')).current;
  const resize = useRef(gesture('resize')).current;

  // The page is always laid out at 800x600, then scaled to fit the box, so nothing is cut off.
  const boxW = source.w * frame.width;
  const boxH = source.h * frame.height;
  const scale = Math.min(boxW / 800, boxH / 600);

  if (source.enabled === false) return null;

  return (
    <View
      style={[styles.box, {
        left: source.x * frame.width, top: source.y * frame.height,
        width: source.w * frame.width, height: source.h * frame.height,
      }]}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute', width: 800, height: 600,
          left: (boxW - 800 * scale) / 2, top: (boxH - 600 * scale) / 2,
          transform: [{ scale }], transformOrigin: 'top left',
        }}
      >
        <WebView
          source={{ uri: source.url }}
          style={styles.web}
          javaScriptEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          onLoadStart={() => setError('')}
          onError={(e) => setError(e.nativeEvent.description)}
          onHttpError={(e) => setError(`Server returned ${e.nativeEvent.statusCode}`)}
        />
      </View>
      <View style={StyleSheet.absoluteFill} {...move.panHandlers}>
        {!!error && <Text style={styles.error}>Could not load: {error}</Text>}
      </View>
      <View style={styles.handle} {...resize.panHandlers} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', overflow: 'hidden', borderWidth: 1, borderColor: '#37d6c4' },
  web: { backgroundColor: 'transparent' },
  error: { color: '#fff', backgroundColor: '#a12b3a', fontSize: 11, padding: 4 },
  handle: { position: 'absolute', right: 0, bottom: 0, width: 28, height: 28, backgroundColor: '#37d6c4' },
});
