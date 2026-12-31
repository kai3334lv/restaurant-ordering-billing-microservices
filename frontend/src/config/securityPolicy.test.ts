import { describe, expect, it } from 'vitest';
import { securityPolicy } from './securityPolicy';

describe('securityPolicy', () => {
  it.each([null, '/api'])('lets %j reach only our own website', (address) => {
    expect(securityPolicy(address)).toContain("connect-src 'self';");
  });

  it('also allows the server the app was built for, and no path beyond it', () => {
    expect(securityPolicy('https://api.example.com/gateway')).toContain(
      "connect-src 'self' https://api.example.com;",
    );
  });

  it('never allows scripts written into the page or made from text', () => {
    const policy = securityPolicy(null);
    expect(policy).toContain("script-src 'self';");
    expect(policy).not.toContain('unsafe');
  });
});
