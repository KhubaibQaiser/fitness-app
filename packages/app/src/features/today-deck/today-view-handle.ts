import type { ComponentRef } from 'react';
import type { View } from 'react-native';

/** What a React Native `View` ref holds (on the web, the DOM node behind it). */
export type ViewHandle = ComponentRef<typeof View>;
