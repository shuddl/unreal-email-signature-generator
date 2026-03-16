describe('native runtime dependency contract', () => {
  it('keeps modules required by active route imports installed', () => {
    expect(() => require.resolve('@shopify/flash-list')).not.toThrow();
    expect(() => require.resolve('@react-native-masked-view/masked-view')).not.toThrow();
  });
});
