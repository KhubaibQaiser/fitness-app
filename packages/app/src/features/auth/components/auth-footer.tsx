'use client';

import { Text, View } from 'react-native';
import { AUTH_FOOTER, AUTH_RESENDING, type AuthFooterLink, type AuthView } from '../auth-copy';
import { AUTH } from '../auth-spec';
import { useAuthLook } from '../use-auth-look';
import { AuthLink } from './auth-link';

const { footer } = AUTH;

/**
 * The panel's last row (auth design.md 5.6): a 1 px `rule` on top, a line of text or quiet links at the
 * start and the way to another form at the end. "Resend code" reads "Resending…" while it waits and keeps
 * its look.
 */
export const AuthFooter = ({
  view,
  resending,
  onGo,
}: {
  view: AuthView;
  resending: boolean;
  onGo: (to: AuthFooterLink['to']) => void;
}) => {
  const { c, type } = useAuthLook();
  const { text, links } = AUTH_FOOTER[view];
  const draw = (side: AuthFooterLink['side']) =>
    links
      .filter((link) => link.side === side)
      .map((link) => (
        <AuthLink
          key={link.label}
          label={link.to === 'resend' && resending ? AUTH_RESENDING : link.label}
          strong={link.strong === true}
          icon={link.icon}
          onPress={() => onGo(link.to)}
        />
      ));
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: footer.gap,
        minHeight: footer.minHeight,
        marginTop: footer.top,
        paddingEnd: footer.padEnd,
        paddingStart: text === undefined ? footer.padStartLink : footer.padStart,
        borderTopWidth: 1,
        borderTopColor: c.rule,
      }}
    >
      {text === undefined ? (
        <View style={{ flexDirection: 'row' }}>{draw('start')}</View>
      ) : (
        <Text style={[type.line, { color: c.ink2 }]}>{text}</Text>
      )}
      {draw('end')}
    </View>
  );
};
