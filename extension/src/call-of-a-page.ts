import { bytesOfTheServer } from "chrome-vault/src/base64url";
import { algorithmOfAKey } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";

const algorithmOfThePasskeys = algorithmOfAKey.of(-7);
const longestUserHandle = 64;
const authenticatorsBesideThisComputer = new Set<string | undefined>([
  "security-key",
  "hybrid",
]);

const askedExtensions = z.object({
  credProps: z.boolean(),
  prf: z.boolean(),
  largeBlob: z
    .object({
      support: z.string().optional(),
      read: z.boolean(),
      write: z.boolean(),
    })
    .optional(),
  appid: z.boolean(),
  payment: z.boolean(),
});

const partsOfEachCall = {
  rpId: z.string().optional(),
  challenge: bytesOfTheServer,
  extensions: askedExtensions,
};

const creation = z.object({
  kind: z.literal("creation"),
  ...partsOfEachCall,
  userHandle: bytesOfTheServer,
  userName: z.string(),
  parameters: z.array(
    z.object({
      type: z.string(),
      alg: z.unknown().refine(algorithmOfAKey.is),
    }),
  ),
  hints: z.array(z.string()),
  attachment: z.string().optional(),
  excluded: z.array(z.string()),
});

const signIn = z.object({
  kind: z.literal("sign-in"),
  ...partsOfEachCall,
  allowed: z.array(z.string()).optional(),
});

export const callOfAPage = z.discriminatedUnion("kind", [creation, signIn]);

export type CallOfAPage = z.infer<typeof callOfAPage>;
export type CreationOfAPage = z.infer<typeof creation>;
export type SignInOfAPage = z.infer<typeof signIn>;

function asksForAnotherDevice({ hints, attachment }: CreationOfAPage) {
  return hints.length === 0
    ? attachment === "cross-platform"
    : authenticatorsBesideThisComputer.has(hints[0]);
}

const takesTheKeysOfThePasskeys = ({ parameters }: CreationOfAPage) =>
  parameters.length === 0 ||
  parameters.some(
    ({ type, alg }) => type === "public-key" && alg === algorithmOfThePasskeys,
  );

export function canBeOfTheVault(call: CallOfAPage) {
  if (call.extensions.payment) return false;
  if (call.kind === "sign-in") return true;
  return (
    call.extensions.largeBlob?.support !== "required" &&
    call.userHandle.length >= 1 &&
    call.userHandle.length <= longestUserHandle &&
    takesTheKeysOfThePasskeys(call) &&
    !asksForAnotherDevice(call)
  );
}
