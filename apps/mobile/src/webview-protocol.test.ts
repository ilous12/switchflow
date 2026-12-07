import { describe, expect, it } from 'vitest';
import { isAllowedNavigation, toInjectedScript } from './webview-protocol';

describe('isAllowedNavigation', () => {
  const origin = 'https://web.switchflow.test';
  it.each([
    ['https://web.switchflow.test/', true],
    ['https://web.switchflow.test/missions/1?x=1', true],
    ['about:blank', true],
    ['https://evil.test/', false],
    ['https://web.switchflow.test.evil.test/', false],
    ['http://web.switchflow.test/', false], // scheme downgrade
    ['javascript:alert(1)', false],
    ['not a url', false],
  ])('%s -> %s', (url, allowed) => {
    expect(isAllowedNavigation(url, origin)).toBe(allowed);
  });
});

describe('toInjectedScript', () => {
  it('dispatches the serialized message as a JSON string literal', () => {
    const script = toInjectedScript({ type: 'app.foreground' });
    expect(script).toContain(JSON.stringify(JSON.stringify({ type: 'app.foreground' })));
    expect(script.trim().endsWith('true;')).toBe(true);
  });

  it('cannot break out of the string literal', () => {
    const script = toInjectedScript({
      type: 'health.sync.result',
      requestId: '"));alert(1);//</script>',
      ok: false,
      reason: 'error',
    });
    // The payload must appear only inside one JSON-escaped literal.
    const literal = JSON.stringify(
      JSON.stringify({
        type: 'health.sync.result',
        requestId: '"));alert(1);//</script>',
        ok: false,
        reason: 'error',
      }),
    );
    expect(script).toContain(literal);
    expect(script.replace(literal, '')).not.toContain('alert');
  });
});
