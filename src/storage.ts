import AsyncStorage from '@react-native-async-storage/async-storage';

// x, y, w, h are fractions (0..1) of the video frame, so a layout fits any resolution.
export type Source = {
  id: string;
  url: string;
  x: number;
  y: number;
  w: number;
  h: number;
  // Missing means enabled, preserving layouts saved by older app versions.
  enabled?: boolean;
};

const KEY = 'btats.layout.v1';

export async function loadLayout(): Promise<Source[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as Source[]) : [];
}

export const saveLayout = (sources: Source[]) =>
  AsyncStorage.setItem(KEY, JSON.stringify(sources));
