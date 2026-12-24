import { numberOfACall } from "chrome-vault/src/kinds-of-numbers";

(() => {
  if (!isSecureContext) return;

  const nameOfThePort = "vault-passkeys";
  const nameOfANewerScript = "vault-passkeys-renewed";
  const algorithmOfThePasskeys = -7;
  const transports = ["internal"];
  const answeredMediations = new Set<unknown>([
    undefined,
    "optional",
    "required",
  ]);
  const otherKinds = [
    "password",
    "federated",
    "identity",
    "otp",
    "digital",
  ] as const;
  const messagesOfTheErrors = {
    NotAllowedError: "The operation either timed out or was not allowed.",
    InvalidStateError:
      "One of the excluded credentials is already registered here.",
    OperationError: "A request is already pending.",
    AbortError: "The operation was aborted.",
  } satisfies Record<VaultPasskeyError, string>;

  interface OptionsOfACall<Asked> {
    publicKey?: Asked;
    signal?: AbortSignal;
  }

  interface FunctionsOfThePage {
    create: (options?: CredentialCreationOptions) => Promise<Credential | null>;
    get: (options?: CredentialRequestOptions) => Promise<Credential | null>;
  }

  interface AnswersOfThePage {
    isUserVerifyingPlatformAuthenticatorAvailable: () => Promise<boolean>;
    getClientCapabilities?: () => Promise<PublicKeyCredentialClientCapabilities>;
  }

  dispatchEvent(new Event(nameOfANewerScript));

  const functions = functionsOf(navigator.credentials);
  const answers = answersOf(PublicKeyCredential);
  const waiting = new Map<
    VaultNumberOfACall,
    (message: VaultMessageToThePage) => void
  >();
  let isRenewed = false;
  let lastNumber = 0;
  let port = connect();

  function functionsOf(container: FunctionsOfThePage) {
    return { create: container.create, get: container.get };
  }

  function answersOf(kind: AnswersOfThePage) {
    return {
      isAvailable: kind.isUserVerifyingPlatformAuthenticatorAvailable,
      capabilities: kind.getClientCapabilities,
    };
  }

  function connect() {
    const { port1: own, port2: given } = new MessageChannel();
    const isFree = dispatchEvent(
      new MessageEvent(nameOfThePort, { ports: [given], cancelable: true }),
    );
    if (isFree) return undefined;
    own.addEventListener(
      "message",
      ({ data }: MessageEvent<VaultMessageToThePage>) => {
        const take = waiting.get(data.number);
        waiting.delete(data.number);
        take?.(data);
      },
    );
    own.start();
    return own;
  }

  function isGiven(...values: unknown[]) {
    return values.every((value) => value !== undefined);
  }

  function textOf(value: unknown) {
    if (typeof value === "string") return value;
    if (typeof value === "number") return String(value);
    throw new TypeError("The value is no text.");
  }

  function textIfGiven(value: unknown) {
    return value === undefined ? undefined : textOf(value);
  }

  function textsOf(values: unknown) {
    return Array.isArray(values) ? values.map(textOf) : [];
  }

  function bytesOf(source: BufferSource) {
    if (ArrayBuffer.isView(source))
      return new Uint8Array(
        source.buffer,
        source.byteOffset,
        source.byteLength,
      );
    if (Object.prototype.toString.call(source) !== "[object ArrayBuffer]")
      throw new TypeError("The value holds no bytes.");
    return new Uint8Array(source);
  }

  function base64UrlOf(source: BufferSource) {
    const letters = Array.from(bytesOf(source), (byte) =>
      String.fromCharCode(byte),
    );
    return btoa(letters.join(""))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replaceAll("=", "");
  }

  function bufferOf(text: string) {
    const letters = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    return Uint8Array.from(letters, (letter) => letter.charCodeAt(0)).buffer;
  }

  function namedIn(list: PublicKeyCredentialDescriptor[]) {
    return list
      .filter(({ type }) => type === "public-key")
      .map(({ id }) => base64UrlOf(id));
  }

  function extensionsOf(asked: AuthenticationExtensionsClientInputs = {}) {
    const { credProps, prf, largeBlob, appid } = asked;
    return {
      credProps: Boolean(credProps),
      prf: isGiven(prf),
      ...(largeBlob && {
        largeBlob: {
          support: textIfGiven(largeBlob.support),
          read: Boolean(largeBlob.read),
          write: isGiven(largeBlob.write),
        },
      }),
      appid: isGiven(appid),
      payment: isGiven(Reflect.get(asked, "payment")),
    } satisfies VaultPasskeyExtensions;
  }

  function creationOf(asked: PublicKeyCredentialCreationOptions) {
    const { rp, user, challenge, extensions } = asked;
    if (!isGiven(rp.name, user.displayName)) return null;
    return {
      kind: "creation",
      rpId: textIfGiven(rp.id),
      challenge: base64UrlOf(challenge),
      extensions: extensionsOf(extensions),
      userHandle: base64UrlOf(user.id),
      userName: textOf(user.name),
      parameters: Array.from(asked.pubKeyCredParams, ({ type, alg }) => ({
        type,
        alg,
      })),
      hints: textsOf(Reflect.get(asked, "hints")),
      attachment: textIfGiven(
        asked.authenticatorSelection?.authenticatorAttachment,
      ),
      excluded: namedIn(asked.excludeCredentials ?? []),
    } satisfies VaultPasskeyCall;
  }

  function signInOf(asked: PublicKeyCredentialRequestOptions) {
    const allowed = asked.allowCredentials ?? [];
    return {
      kind: "sign-in",
      rpId: textIfGiven(asked.rpId),
      challenge: base64UrlOf(asked.challenge),
      extensions: extensionsOf(asked.extensions),
      ...(allowed.length > 0 && { allowed: namedIn(allowed) }),
    } satisfies VaultPasskeyCall;
  }

  function isAsked(value: unknown) {
    return value !== undefined && value !== false;
  }

  function isFreeToBeAborted(signal: unknown) {
    return (
      signal === undefined || (signal instanceof AbortSignal && !signal.aborted)
    );
  }

  function asksForAPasskeyAlone(options: object) {
    return (
      !otherKinds.some((kind) => isAsked(Reflect.get(options, kind))) &&
      answeredMediations.has(Reflect.get(options, "mediation")) &&
      Reflect.get(options, "uiMode") !== "immediate" &&
      isFreeToBeAborted(Reflect.get(options, "signal"))
    );
  }

  function describedOrNull<Asked>(
    options: OptionsOfACall<Asked> | undefined,
    describe: (asked: Asked) => VaultPasskeyCall | null,
  ) {
    try {
      return options?.publicKey && asksForAPasskeyAlone(options)
        ? describe(options.publicKey)
        : null;
    } catch {
      return null;
    }
  }

  function nextNumber() {
    lastNumber += 1;
    return numberOfACall.of(lastNumber);
  }

  function ask(message: VaultMessageOfThePage) {
    port ??= connect();
    return new Promise<VaultMessageToThePage | null>((resolve) => {
      if (port === undefined) {
        resolve(null);
        return;
      }
      waiting.set(message.number, resolve);
      port.postMessage(message);
    });
  }

  async function outcomeOf(
    call: VaultPasskeyCall,
    timeout: unknown,
    signal: AbortSignal | undefined,
  ) {
    const number = nextNumber();
    const takeBack = () =>
      port?.postMessage({
        type: "abort",
        number,
      } satisfies VaultMessageOfThePage);
    signal?.addEventListener("abort", takeBack);
    try {
      const answer = await ask({ type: "call", number, call, timeout });
      return answer?.type === "outcome"
        ? answer.outcome
        : ({ kind: "browser" } satisfies VaultPasskeyOutcome);
    } finally {
      signal?.removeEventListener("abort", takeBack);
    }
  }

  function ofTheKind({ prototype }: { prototype: object }, members: object) {
    Reflect.setPrototypeOf(members, prototype);
    return members;
  }

  function responseOf(answer: VaultPasskeyAnswer) {
    const clientDataJSON = bufferOf(answer.clientDataJSON);
    const authenticatorData = bufferOf(answer.authenticatorData);
    if (answer.kind === "sign-in")
      return ofTheKind(AuthenticatorAssertionResponse, {
        clientDataJSON,
        authenticatorData,
        signature: bufferOf(answer.signature),
        userHandle: bufferOf(answer.userHandle),
      });
    return ofTheKind(AuthenticatorAttestationResponse, {
      clientDataJSON,
      attestationObject: bufferOf(answer.attestationObject),
      getAuthenticatorData: () => authenticatorData,
      getPublicKey: () => bufferOf(answer.publicKey),
      getPublicKeyAlgorithm: () => algorithmOfThePasskeys,
      getTransports: () => [...transports],
    });
  }

  function writtenResponseOf(answer: VaultPasskeyAnswer) {
    const { kind, id: _id, results: _results, ...members } = answer;
    return kind === "creation"
      ? {
          ...members,
          transports,
          publicKeyAlgorithm: algorithmOfThePasskeys,
        }
      : members;
  }

  function credentialOf(answer: VaultPasskeyAnswer) {
    const { id, results } = answer;
    const parts = {
      id,
      type: "public-key",
      authenticatorAttachment: "platform",
    } as const;
    const credential = ofTheKind(PublicKeyCredential, {
      ...parts,
      rawId: bufferOf(id),
      response: responseOf(answer),
      getClientExtensionResults: () => structuredClone(results),
      toJSON: () => ({
        ...parts,
        rawId: id,
        response: writtenResponseOf(answer),
        clientExtensionResults: structuredClone(results),
      }),
    });
    if (credential instanceof PublicKeyCredential) return credential;
    throw new TypeError("The answer is no PublicKeyCredential.");
  }

  function through<Asked extends { timeout?: unknown }>(
    options: OptionsOfACall<Asked> | undefined,
    describe: (asked: Asked) => VaultPasskeyCall | null,
    goToTheBrowser: () => Promise<Credential | null>,
  ) {
    const call = isRenewed ? null : describedOrNull(options, describe);
    if (call === null) return goToTheBrowser();
    const signal = options?.signal;
    return outcomeOf(call, options?.publicKey?.timeout, signal).then(
      (outcome) => {
        if (outcome.kind === "browser") return goToTheBrowser();
        if (outcome.kind === "answer") return credentialOf(outcome.answer);
        if (outcome.error === "AbortError") throw signal?.reason;
        throw new DOMException(
          messagesOfTheErrors[outcome.error],
          outcome.error,
        );
      },
    );
  }

  async function canAnswer() {
    if (isRenewed) return false;
    const answer = await ask({ type: "can-answer", number: nextNumber() });
    return answer?.type === "can-answer" && answer.canAnswer;
  }

  function create(
    this: CredentialsContainer,
    options?: CredentialCreationOptions,
  ) {
    return through(options, creationOf, () =>
      functions.create.call(this, options),
    );
  }

  function get(this: CredentialsContainer, options?: CredentialRequestOptions) {
    return through(options, signInOf, () => functions.get.call(this, options));
  }

  async function isUserVerifyingPlatformAuthenticatorAvailable() {
    return (await canAnswer()) || answers.isAvailable.call(PublicKeyCredential);
  }

  async function getClientCapabilities() {
    const capabilities = await answers.capabilities?.call(PublicKeyCredential);
    if (!(await canAnswer())) return capabilities;
    return Object.fromEntries(
      Object.entries({
        ...capabilities,
        passkeyPlatformAuthenticator: true,
        userVerifyingPlatformAuthenticator: true,
      }).toSorted(([one], [other]) => (one < other ? -1 : 1)),
    );
  }

  function putInPlaceOf(holder: object, replacement: { name: string }) {
    const { name } = replacement;
    const before = Object.getOwnPropertyDescriptor(holder, name);
    Object.defineProperty(holder, name, {
      value: replacement,
      configurable: true,
      enumerable: true,
      writable: true,
    });
    return () => {
      if (Reflect.get(holder, name) !== replacement) return;
      if (before) Object.defineProperty(holder, name, before);
      else Reflect.deleteProperty(holder, name);
    };
  }

  const putBack = [
    putInPlaceOf(navigator.credentials, create),
    putInPlaceOf(navigator.credentials, get),
    putInPlaceOf(
      PublicKeyCredential,
      isUserVerifyingPlatformAuthenticatorAvailable,
    ),
    ...(answers.capabilities
      ? [putInPlaceOf(PublicKeyCredential, getClientCapabilities)]
      : []),
  ];

  addEventListener(
    nameOfANewerScript,
    () => {
      isRenewed = true;
      for (const restore of putBack) restore();
    },
    { once: true },
  );
})();
