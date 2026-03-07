module.exports = function (api) {
  api.cache.using(() => process.env.NODE_ENV);
  const isTest = process.env.NODE_ENV === 'test';
  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: isTest ? undefined : 'nativewind' }],
    ],
    plugins: [
      ...(isTest ? [] : ['nativewind/babel']),
      ...(isTest ? [] : ['react-native-reanimated/plugin']),
    ],
  };
};
