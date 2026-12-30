declare module "spectral.js" {
  class Color {
    constructor(value: string);
    toString(): string;
  }
  const spectral: {
    Color: typeof Color;
    mix: (...pairs: [Color, number][]) => Color;
  };
  export default spectral;
}
