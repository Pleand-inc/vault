interface VaultCandidate {
  id: string;
  title: string;
  username: string;
  fillsTheNewPassword?: true;
  isMade?: true;
}

type VaultKindOfALogin = "kept" | "made";

type VaultAskerOfAFill = "icon" | "another-device" | "popup";

interface VaultFieldsOfAFill {
  username: HTMLInputElement | undefined;
  passwords: HTMLInputElement[];
}

type VaultInlineState =
  | "locked"
  | "asks-a-device"
  | "ready"
  | "none"
  | "disconnected"
  | "unsupported"
  | "reloading"
  | "error";

interface VaultFormForANewPassword {
  username: string;
  length: import("chrome-vault/src/kinds-of-numbers").LengthOfAPassword;
  isAChange: boolean;
}

interface VaultMessageToMake extends VaultFormForANewPassword {
  type: "inline-make";
}

type VaultInlineMessage =
  | VaultMessageToMake
  | { type: "inline-status" }
  | { type: "inline-fill"; entryId: string; withTheNewPassword?: true }
  | { type: "inline-unlock" }
  | { type: "inline-ask" }
  | { type: "inline-withdraw" }
  | { type: "inline-shown-again" };

interface VaultBox {
  text: string;
  isWaiting: boolean;
}

interface VaultMessageToTheIcon {
  type: "asking-box";
  box: VaultBox | null;
}

interface VaultMessageToGoOn {
  type: "go-on-after-the-unlock";
}

type VaultAnswerToGoOn = boolean | "takes-a-new-password";

interface VaultInlineStatus {
  ok: boolean;
  state: VaultInlineState;
  candidates?: VaultCandidate[];
  makesAPassword?: true;
}

interface VaultInlineResult {
  ok: boolean;
  state?: VaultInlineState;
  reason?: string;
  error?: string;
}

interface VaultPasswordInAField {
  value: string;
  isNew: boolean;
}

interface VaultLoginInTheFields {
  passwords: VaultPasswordInAField[];
  username: string;
}

interface VaultQuestionOfALogin {
  kind: "keep" | "change";
  whose: string;
}

type VaultAnswerToAQuestion = "yes" | "no" | "not-at-this-site";

type VaultOutcomeOfAnAnswer =
  | {
      kind:
        | "kept"
        | "changed"
        | "held-already"
        | "site-left"
        | "failed"
        | "over";
    }
  | { kind: "asks"; question: VaultQuestionOfALogin };

type VaultMessageOfATypedLogin =
  | { type: "typed-login-taken"; login: VaultLoginInTheFields }
  | { type: "typed-login-asks" }
  | { type: "typed-login-answered"; answer: VaultAnswerToAQuestion }
  | { type: "typed-login-ended" };

interface VaultAnswersToATypedLogin {
  "typed-login-taken": null;
  "typed-login-asks": VaultQuestionOfALogin | null;
  "typed-login-answered": VaultOutcomeOfAnAnswer;
  "typed-login-ended": null;
}

interface VaultMessageOnATypedLogin {
  type: "typed-login-waits" | "typed-login-over";
}

interface VaultPasskeyExtensions {
  credProps: boolean;
  prf: boolean;
  largeBlob?: { support?: string; read: boolean; write: boolean };
  appid: boolean;
  payment: boolean;
}

type VaultPasskeyCall =
  | {
      kind: "creation";
      rpId?: string;
      challenge: string;
      extensions: VaultPasskeyExtensions;
      userHandle: string;
      userName: string;
      parameters: { type: string; alg: unknown }[];
      hints: string[];
      attachment?: string;
      excluded: string[];
    }
  | {
      kind: "sign-in";
      rpId?: string;
      challenge: string;
      extensions: VaultPasskeyExtensions;
      allowed?: string[];
    };

interface VaultPasskeyResults {
  credProps?: { rk: boolean };
  prf?: { enabled?: boolean };
  largeBlob?: { supported?: boolean; written?: boolean };
  appid?: boolean;
}

type VaultPasskeyAnswer =
  | {
      kind: "creation";
      id: string;
      results: VaultPasskeyResults;
      clientDataJSON: string;
      authenticatorData: string;
      publicKey: string;
      attestationObject: string;
    }
  | {
      kind: "sign-in";
      id: string;
      results: VaultPasskeyResults;
      clientDataJSON: string;
      authenticatorData: string;
      signature: string;
      userHandle: string;
    };

type VaultPasskeyError =
  | "NotAllowedError"
  | "InvalidStateError"
  | "OperationError"
  | "AbortError";

type VaultPasskeyOutcome =
  | { kind: "browser" }
  | { kind: "answer"; answer: VaultPasskeyAnswer }
  | { kind: "error"; error: VaultPasskeyError };

type VaultNumberOfACall =
  import("chrome-vault/src/kinds-of-numbers").NumberOfACall;

type VaultMessageOfThePage =
  | {
      type: "call";
      number: VaultNumberOfACall;
      call: VaultPasskeyCall;
      timeout?: unknown;
    }
  | { type: "abort"; number: VaultNumberOfACall }
  | { type: "can-answer"; number: VaultNumberOfACall };

type VaultMessageToThePage =
  | {
      type: "outcome";
      number: VaultNumberOfACall;
      outcome: VaultPasskeyOutcome;
    }
  | { type: "can-answer"; number: VaultNumberOfACall; canAnswer: boolean };

type VaultMessageOfTheCaller =
  | {
      type: "begin";
      token: string;
      call: unknown;
      isShown: boolean;
      isStanding: boolean;
    }
  | { type: "visibility"; isShown: boolean }
  | { type: "end"; by: "abort" | "time" | "removal" | "escape" };

type VaultMessageToTheCaller =
  | { type: "show" }
  | { type: "drawn" }
  | { type: "settled"; outcome: VaultPasskeyOutcome };

interface VaultMessageToTheQuestion {
  token: string;
  pixelRatio: import("chrome-vault/src/kinds-of-numbers").PixelRatio;
}

declare var vaultChooseCandidate: (
  candidates: VaultCandidate[],
  pageText: string,
) => VaultCandidate | null;

declare var vaultFillTheNewPassword:
  | ((password: string) => boolean)
  | undefined;

declare var vaultFieldsOfAFill:
  | ((
      kind: VaultKindOfALogin,
      askedBy: VaultAskerOfAFill,
    ) => VaultFieldsOfAFill | "new-password-alone")
  | undefined;

declare var vaultCloseTheBoxOfAMadePassword: (() => void) | undefined;

declare var vaultInlineStarted: boolean | undefined;

declare var vaultTypedLoginStarted: boolean | undefined;
