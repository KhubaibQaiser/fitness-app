'use client';

import { useCallback, type ComponentType, type Ref } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import RNWebView from 'react-native-webview';
import type { SignatureSurfaceProps, SignatureSurface as SignatureSurfaceType } from '@gymos/ui';

type WebViewMessageEvent = { nativeEvent: { data: string } };

type WebViewProps = {
  key?: number;
  ref?: Ref<unknown>;
  originWhitelist?: string[];
  source?: { html: string };
  onMessage?: (event: WebViewMessageEvent) => void;
  style?: StyleProp<ViewStyle>;
  scrollEnabled?: boolean;
  javaScriptEnabled?: boolean;
  androidLayerType?: string;
};

/** RN WebView typings are `never` under some version pairs — cast for Metro native only. */
const WebView = RNWebView as unknown as ComponentType<WebViewProps>;

const HTML = `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<style>
  html, body { margin: 0; padding: 0; background: #fff; overflow: hidden; }
  canvas { display: block; width: 100%; height: 100vh; touch-action: none; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  let drawing = false;
  const resize = () => {
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 320;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };
  resize();
  const point = (e) => {
    const t = e.touches && e.touches[0] ? e.touches[0] : e;
    const rect = canvas.getBoundingClientRect();
    return { x: t.clientX - rect.left, y: t.clientY - rect.top };
  };
  const emit = () => {
    const dataUrl = canvas.toDataURL('image/png');
    const base64 = dataUrl.split(',')[1] || '';
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'stroke', base64 }));
  };
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    drawing = true;
    const p = point(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    if (!drawing) return;
    e.preventDefault();
    const p = point(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }, { passive: false });
  canvas.addEventListener('touchend', () => {
    if (!drawing) return;
    drawing = false;
    emit();
  });
  window.clearPad = () => {
    resize();
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'clear' }));
  };
</script>
</body>
</html>`;

/**
 * The phone drawing surface (WebView canvas, same PNG base64 contract as web) that the kit's SignaturePad
 * frames. It stays in packages/app because native imports stay out of packages/ui (F3 requirement 1).
 */
const NativeSignatureSurface = ({ onChange }: SignatureSurfaceProps) => {
  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      const payload = JSON.parse(event.nativeEvent.data) as { type: string; base64?: string };
      if (payload.type === 'clear') {
        onChange(null);
        return;
      }
      if (payload.type === 'stroke') {
        onChange(payload.base64 && payload.base64.length > 0 ? payload.base64 : null);
      }
    },
    [onChange],
  );

  return (
    <WebView
      originWhitelist={['*']}
      source={{ html: HTML }}
      onMessage={onMessage}
      style={styles.web}
      scrollEnabled={false}
      javaScriptEnabled
      androidLayerType="hardware"
    />
  );
};

export const SignatureSurface: SignatureSurfaceType | null = NativeSignatureSurface;

const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: '#ffffff' },
});
