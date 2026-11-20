import { goBackOrFallback } from '../../lib/navigation/go-back-or-fallback';

describe('goBackOrFallback', () => {
  it('uses history when the router can go back', () => {
    const router = {
      back: jest.fn(),
      replace: jest.fn(),
      canGoBack: jest.fn(() => true),
    };

    goBackOrFallback(router, '/work');

    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('replaces with the fallback route when history is unavailable', () => {
    const router = {
      back: jest.fn(),
      replace: jest.fn(),
      canGoBack: jest.fn(() => false),
    };

    goBackOrFallback(router, '/work');

    expect(router.replace).toHaveBeenCalledWith('/work');
    expect(router.back).not.toHaveBeenCalled();
  });
});
