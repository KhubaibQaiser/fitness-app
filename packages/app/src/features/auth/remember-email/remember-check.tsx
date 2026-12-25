'use client';

import { Text } from 'react-native';
import { GdIcon } from '@gymos/ui';
import { useAuthLook } from '../use-auth-look';

export const RememberCheck = ({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
}) => {
  const { c, type } = useAuthLook();
  return (
    <label className="gd-auth-remember">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <i>
        <GdIcon name="check" use="checkRow" color="currentColor" />
      </i>
      <Text style={[type.line, { color: c.ink }]}>Remember my email</Text>
    </label>
  );
};
