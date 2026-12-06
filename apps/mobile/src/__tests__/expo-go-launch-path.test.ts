import { pathOfExpoGoLink } from '../expo-go-launch-path';

describe('pathOfExpoGoLink', () => {
  it('takes the app path and query after /--', () => {
    expect(pathOfExpoGoLink('exp://127.0.0.1:8082/--/dev/today?fixture=populated')).toBe(
      '/dev/today?fixture=populated',
    );
  });

  it.each([null, 'exp://127.0.0.1:8082', 'exp://127.0.0.1:8082/--/'])(
    'names no path for %p',
    (url) => {
      expect(pathOfExpoGoLink(url)).toBeNull();
    },
  );
});
