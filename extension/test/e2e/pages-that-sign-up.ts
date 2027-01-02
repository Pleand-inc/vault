import {
  formWith,
  nameField,
  passwordField,
} from "chrome-vault/test/e2e/pages-that-sign-in";

interface PageWithFields {
  body: string;
  offers: string[];
}

const button = '<button id="send">가입</button>';

export const passwordNamed = (id: string, attributes = "") =>
  `<input id="${id}" type="password" ${attributes}>` as const;

const again = passwordNamed("again");
const next = passwordNamed("next");

export const signUp = formWith(nameField, passwordField, again, button);

export const signUpWithoutAForm = nameField + passwordField + again + button;

export const signInBelow = formWith(
  '<input id="second-user" type="text">',
  passwordNamed("second-password"),
);

export const signUpAboveASignIn = signUp + signInBelow;

export const signUpWithAPresentPasswordOutOfSight = formWith(
  nameField,
  passwordNamed(
    "present",
    'autocomplete="current-password" style="display:none"',
  ),
  passwordField,
  again,
);

export const signInBelowAPasswordOutOfSight =
  formWith(passwordNamed("password", 'style="display:none"')) + signInBelow;

export const userNameAlone = formWith(
  '<input id="first-user" type="text" autocomplete="username">',
);

export const signUpBesideAFieldForTheUserName = userNameAlone + signUp;

export const newPasswordsBesideAFieldForTheUserName =
  userNameAlone + formWith(passwordField, again);

const marksOfAPassword = {
  n: 'autocomplete="new-password"',
  c: 'autocomplete="current-password"',
  "-": "",
} as const;

export type MarkInAForm = keyof typeof marksOfAPassword;

export const formOfPasswords = (marks: MarkInAForm[]) =>
  formWith(
    ...marks.map((mark, at) =>
      passwordNamed(`password-${at + 1}`, marksOfAPassword[mark]),
    ),
  );

export const markedChangeOfAPassword = formWith(
  nameField,
  passwordNamed("password", marksOfAPassword.c),
  passwordNamed("next", marksOfAPassword.n),
  passwordNamed("again", marksOfAPassword.n),
);

export const signUpThatIsRefused = signUp.replace("/home", "/refused");

export const twoSignUps =
  `${formWith(passwordField, again)}<form>${passwordNamed("second")}${passwordNamed("second-again")}</form>` as const;

export const signUpOfTwelveCharacters = formWith(
  nameField,
  passwordNamed("password", 'maxlength="20"'),
  passwordNamed("again", 'maxlength="12"'),
);

export const changeOfAPassword = formWith(passwordField, next, again);

export const signUpThatIsTakenAway =
  `${signUp}<script>document.addEventListener("click", ({ target }) => { if (target.localName === "vault-inline-menu") document.querySelector("#form").remove(); });</script>` as const;

export const pagesWithoutALogin = {
  "a sign-up": { body: signUp, offers: ["password", "again"] },
  "a sign-up without a form": {
    body: signUpWithoutAForm,
    offers: ["password", "again"],
  },
  "a sign-in": { body: formWith(nameField, passwordField, button), offers: [] },
  "a field that takes eleven characters": {
    body: formWith(
      nameField,
      passwordField,
      passwordNamed("again", 'maxlength="11"'),
    ),
    offers: [],
  },
  "a change of a password": {
    body: changeOfAPassword,
    offers: ["next", "again"],
  },
  "a marked field": {
    body: formWith(
      nameField,
      passwordNamed("password", 'autocomplete="section-join new-password"'),
    ),
    offers: ["password"],
  },
  "a sign-in beside a sign-up": {
    body: `${formWith(passwordField)}<form>${next}${again}</form>` as const,
    offers: ["next", "again"],
  },
  "a field out of sight": {
    body: formWith(
      nameField,
      passwordField,
      passwordNamed("again", 'style="display:none"'),
    ),
    offers: [],
  },
} satisfies Record<string, PageWithFields>;

export const formsWithoutTheOffer = {
  "a field that takes eleven characters":
    pagesWithoutALogin["a field that takes eleven characters"].body,
  "three fields without a mark": changeOfAPassword,
  "a field for the present password": formWith(
    passwordNamed("password", 'autocomplete="current-password"'),
    again,
  ),
};
