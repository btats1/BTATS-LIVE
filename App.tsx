import { useEffect, useState } from 'react';
import { Alert, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Overlay from './src/Overlay';
import { loadLayout, saveLayout, Source } from './src/storage';

export default function App() {
  const window = useWindowDimensions();
  const [wide, setWide] = useState(false);
  const height = window.height * 0.5;
  const frame = wide
    ? { width: window.width - 16, height: (window.width - 16) * 9 / 16 }
    : { width: height * 9 / 16, height };
  const out = wide ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 };
  const [sources, setSources] = useState<Source[]>([]);
  const [url, setUrl] = useState('');
  const [ready, setReady] = useState(false);
  const tikAlertUrl = 'https://tikalert-eg.com/last-like/widget?id=f29abd3e-fc73-4124-b61c-ecda2c0b7162';

  useEffect(() => {
    loadLayout()
      .then((s) => { setSources(s); setReady(true); })
      .catch(() => Alert.alert('Saved layout could not be read', 'Changes will not be saved, to protect it.'));
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      saveLayout(sources).catch(() => Alert.alert('Layout was not saved'));
    }, 400);
    return () => clearTimeout(timer);
  }, [sources, ready]);

  const add = () => {
    const clean = url.trim();
    if (!/^https:\/\/\S+\.\S+/i.test(clean)) {
      Alert.alert('Enter a full address that starts with https://');
      return;
    }
    setSources((all) => [...all, { id: String(Date.now()), url: clean, x: 0.1, y: 0.1, w: 0.8, h: 0.25 }]);
    setUrl('');
  };

  const addTikAlert = () => {
    if (sources.some((source) => source.url === tikAlertUrl)) {
      Alert.alert('TikAlert موجود بالفعل', 'تقدر تشغّله أو توقفه من قائمة المصادر.');
      return;
    }
    setSources((all) => [
      ...all,
      { id: `tikalert-${Date.now()}`, url: tikAlertUrl, x: 0.1, y: 0.1, w: 0.8, h: 0.25, enabled: true },
    ]);
  };

  const update = (next: Source) => setSources((all) => all.map((o) => (o.id === next.id ? next : o)));

  const toggleSource = (source: Source) =>
    update({ ...source, enabled: source.enabled === false ? true : false });

  const grow = (s: Source, factor: number) => {
    const f = Math.min(factor, 1 / s.w, 1 / s.h);
    const w = s.w * f, h = s.h * f;
    update({ ...s, w, h, x: Math.min(s.x, 1 - w), y: Math.min(s.y, 1 - h) });
  };

  const setSize = (s: Source, side: 'w' | 'h', text: string) => {
    const max = 1 - (side === 'w' ? s.x : s.y);
    const full = side === 'w' ? out.width : out.height;
    const px = Number(text);
    if (px > 0) update({ ...s, [side]: Math.min(Math.max(px / full, 0.03), max) });
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title}>BTATS LIVE overlay studio</Text>
      <View style={styles.row}>
        <TextInput
          style={styles.input} value={url} onChangeText={setUrl} onSubmitEditing={add}
          placeholder="https://your-alert-url" placeholderTextColor="#7d8794"
          autoCapitalize="none" autoCorrect={false} keyboardType="url"
        />
        <Pressable style={styles.button} onPress={add} disabled={!ready}>
          <Text style={styles.buttonText}>Add</Text>
        </Pressable>
      </View>
      <Pressable style={styles.presetButton} onPress={addTikAlert} disabled={!ready}>
        <Text style={styles.buttonText}>＋ إضافة TikAlert (آخر إعجاب)</Text>
      </Pressable>
      <Pressable style={styles.toggle} onPress={() => setWide((v) => !v)}>
        <Text style={styles.itemText}>{wide ? 'بالعرض 1920×1080 (اضغط للطول)' : 'بالطول 1080×1920 (اضغط للعرض)'}</Text>
      </Pressable>
      <View style={[styles.frame, frame]}>
        {sources.map((s) => (
          <Overlay key={s.id} source={s} frame={frame}
            onChange={update} />
        ))}
      </View>
      <ScrollView style={styles.list} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        {sources.map((s) => (
          <View key={s.id} style={styles.card}>
            <Text style={styles.name} numberOfLines={1}>{s.url.split('/')[2]}</Text>
            <View style={styles.controls}>
              {(['w', 'h'] as const).map((side) => {
                const px = String(Math.round(s[side] * (side === 'w' ? out.width : out.height)));
                return (
                  <View key={side} style={styles.controls}>
                    <Text style={styles.name}>{side === 'w' ? 'عرض' : 'طول'}</Text>
                    <TextInput key={px} style={styles.size} defaultValue={px} keyboardType="numbers-and-punctuation"
                      returnKeyType="done" onEndEditing={(e) => setSize(s, side, e.nativeEvent.text)} />
                  </View>
                );
              })}
              <Pressable onPress={() => toggleSource(s)}>
                <Text style={[styles.itemText, s.enabled === false && styles.disabledText]}>
                  {s.enabled === false ? 'تشغيل' : 'إيقاف'}
                </Text>
              </Pressable>
              <Pressable onPress={() => grow(s, 0.9)}>
                <Text style={styles.zoom}>−</Text>
              </Pressable>
              <Pressable onPress={() => grow(s, 1.1)}>
                <Text style={styles.zoom}>+</Text>
              </Pressable>
              <Pressable onPress={() => setSources((all) => all.filter((o) => o.id !== s.id))}>
                <Text style={styles.itemText}>مسح</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#161c26', alignItems: 'center', paddingTop: 48 },
  title: { color: '#fff', fontSize: 18, fontWeight: '600', marginBottom: 12 },
  row: { flexDirection: 'row', alignSelf: 'stretch', paddingHorizontal: 16, gap: 8, marginBottom: 12 },
  input: { flex: 1, color: '#fff', backgroundColor: '#242c39', borderRadius: 8, padding: 10 },
  button: { backgroundColor: '#37d6c4', borderRadius: 8, paddingHorizontal: 18, justifyContent: 'center' },
  buttonText: { fontWeight: '700', color: '#0d2b28' },
  frame: { backgroundColor: '#000', overflow: 'hidden' },
  presetButton: { backgroundColor: '#2b3b4a', borderRadius: 8, padding: 10, marginHorizontal: 16, marginBottom: 8, alignItems: 'center' },
  toggle: { padding: 8 },
  list: { alignSelf: 'stretch', flex: 1, paddingHorizontal: 12 },
  card: { paddingVertical: 6 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { color: '#fff' },
  size: { color: '#fff', backgroundColor: '#242c39', borderRadius: 6, padding: 6, minWidth: 52 },
  zoom: { color: '#37d6c4', fontSize: 26, paddingHorizontal: 6 },
  itemText: { color: '#ff8c9a' },
  disabledText: { color: '#7d8794' },
});
