module.exports = function (api) {
  api.cache(true);

  const isProduction = process.env.NODE_ENV === 'production';

  return {
    presets: ['module:@react-native/babel-preset'],
    plugins: [
      // Release: no console output at all, errors included (security retest A3).
      isProduction && 'transform-remove-console',
      'react-native-reanimated/plugin',
    ].filter(Boolean),
  };
};
