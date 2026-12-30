// Metro resolves static JPEG imports to bundled React Native image IDs.
declare module "*.jpg" {
  const source: import("react-native").ImageRequireSource;
  export default source;
}
