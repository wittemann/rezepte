// UI texts of the ingredients below a cooking step (design/README.md, "Zutaten pro Schritt")
export const TEXT = {
  title: 'Dafür brauchst du',
  /** After the name when the step uses a part: "800 g" | "Mehl von 1 kg" */
  partOf: (total: string) => `von ${total}`,
  restOf: (total: string) => `Rest von ${total}`,
};
