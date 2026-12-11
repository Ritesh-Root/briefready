module.exports = {
  presets: ["next/babel"],
  plugins: [["@stylexjs/babel-plugin", {
    runtimeInjection: false,
    unstable_moduleResolution: { type: "commonJS", rootDir: __dirname },
  }]],
};
