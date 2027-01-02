import {
  formOfALogin,
  formWith,
  nameField,
  passwordField,
} from "chrome-vault/test/e2e/pages-that-sign-in";
import {
  passwordNamed,
  signInBelow,
  signUp,
  signUpAboveASignIn,
  userNameAlone,
} from "chrome-vault/test/e2e/pages-that-sign-up";

const markedAs = (mark: string) => `autocomplete="${mark}"` as const;

const textNamed = (id: string, attributes = "") =>
  `<input id="${id}" type="text" ${attributes}>` as const;

const pairsInNoForm = (attributesOfAUserName: string) =>
  [
    textNamed("user", attributesOfAUserName),
    passwordNamed("password", markedAs("current-password")),
    textNamed("second-user", attributesOfAUserName),
    passwordNamed("second-password", markedAs("current-password")),
  ].join("");

export const twoSignIns = formOfALogin + signInBelow;

export const twoSignInsBesideATextField =
  `${formOfALogin}<button id="between" type="button">찾기</button>${signInBelow}${textNamed("after")}` as const;

export const userNameAloneAboveASignIn = userNameAlone + formOfALogin;

export const userNameAloneAboveAPasswordAlone =
  userNameAlone + formWith(passwordField);

export const fieldsInNoFormAboveASignIn =
  nameField + passwordField + signInBelow;

export const twoPairsInNoForm = pairsInNoForm("");

export const twoMarkedPairsInNoForm = pairsInNoForm(markedAs("username"));

const secondUserName = textNamed("second-user", markedAs("username"));

export const twoFormsForTheUserNameAlone =
  userNameAlone + formWith(secondUserName);

export const oneFormWithTwoUserNames = formWith(
  textNamed("first-user", markedAs("username")),
  secondUserName,
);

export const signInWithATextFieldAtItsEnd = formWith(
  nameField,
  passwordField,
  textNamed("after"),
);

export const userNameAloneBesideAPasswordOutOfSight = formWith(
  textNamed("first-user", markedAs("username")),
  passwordNamed("password", 'style="display:none"'),
);

export const signUpAboveAnother =
  signUp +
  formWith(
    textNamed("second-user"),
    passwordNamed("second-password"),
    passwordNamed("second-again"),
  );

export const bothFormsBelowAPasswordOutOfSight =
  formWith(passwordNamed("out-of-sight", 'style="display:none"')) +
  signUpAboveASignIn;
