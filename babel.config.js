module.exports = {
  presets: [["next/babel", { "preset-env": { targets: { chrome: "111", firefox: "111", safari: "16.4" } } }]],
  plugins: [["@stylexjs/babel-plugin", {
    runtimeInjection: false,
    unstable_moduleResolution: { type: "commonJS", rootDir: __dirname },
  }]],
};
