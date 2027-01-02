const lightLook = `
  --surface:#ffffff;
  --surface-2:#f0f0f5;
  --text:#17171f;
  --muted:#676779;
  --border:#e2e2ea;
  --accent:#4f46e5;
  --accent-hover:#4338ca;
  --accent-text:#ffffff;
  --accent-soft:#eef0ff;
`;

const darkLook = `
  --surface:#1b1b22;
  --surface-2:#24242d;
  --text:#ececf3;
  --muted:#9a9aad;
  --border:#2f2f3a;
  --accent:#8b87ff;
  --accent-hover:#a29fff;
  --accent-text:#111116;
  --accent-soft:#25244a;
`;

export const colorsOfThePart = <Part extends "menu" | "box" | "question">(
  part: Part,
) =>
  `.${part}{${lightLook}}
  @media (prefers-color-scheme:dark){.${part}{${darkLook}}}` as const;
