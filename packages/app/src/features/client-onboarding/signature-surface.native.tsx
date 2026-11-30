'use client';

import { useCallback, type ComponentType } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import RNWebView from 'react-native-webview';
import type { SignatureSurfaceProps, SignatureSurface as SignatureSurfaceType } from '@gymos/ui';
import { signatureHtml } from './signature-surface-html';

type WebViewMessageEvent = { nativeEvent: { data: string } };

type WebViewProps = {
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

/**
 * The phone drawing surface (WebView canvas, same PNG base64 contract as web) that the kit's SignaturePad
 * frames, drawn in the theme colours the kit passes. It stays in packages/app because native imports
 * stay out of packages/ui (F3 requirement 1).
 */
const NativeSignatureSurface = ({ onChange, paper, ink }: SignatureSurfaceProps) => {
  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      const payload = JSON.parse(event.nativeEvent.data) as { type: string; base64?: string };
      if (payload.type === 'stroke') {
        onChange(payload.base64 && payload.base64.length > 0 ? payload.base64 : null);
      }
    },
    [onChange],
  );

  return (
    <WebView
      originWhitelist={['*']}
      source={{ html: signatureHtml({ paper, ink }) }}
      onMessage={onMessage}
      style={{ flex: 1, backgroundColor: paper }}
      scrollEnabled={false}
      javaScriptEnabled
      androidLayerType="hardware"
    />
  );
};

export const SignatureSurface: SignatureSurfaceType | null = NativeSignatureSurface;
