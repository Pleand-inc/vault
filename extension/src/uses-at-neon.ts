import { timeOfAField } from "chrome-vault/src/fields-of-a-change";
import type { WayToAnIssuer } from "chrome-vault/src/issuers";
import { numberOfANeonKey } from "chrome-vault/src/kinds-of-numbers";
import { answerOf, readAs } from "chrome-vault/src/requests-to-an-issuer";
import { z } from "chrome-vault/src/schemas";
import type {
  KeyAtAService,
  ServiceOfUses,
  StandOfAKey,
} from "chrome-vault/src/services-of-uses";
import { plain } from "code-checks/values/kind";

const host = "console.neon.tech";
const addressOfTheInterface = `https://${host}/api/v2` as const;
const pathOfTheKeysOfAPerson = "/api_keys";
const statusesOfARefusal = [401, 403, 404];

const nameInAnAddress = z.string().regex(/^[a-z0-9-]{1,60}$/u);
const numberOfAKey = z.string().regex(/^\d+$/u);

const signIn = z.object({
  account_id: z.string(),
  auth_method: z.enum(["api_key_user", "api_key_org"]),
  auth_data: numberOfAKey,
});

const timeOrNone = z
  .unknown()
  .transform((told) => {
    const time = timeOfAField.safeParse(told).data;
    return time === undefined ? undefined : new Date(time).toISOString();
  })
  .optional();

const textOrNone = z
  .unknown()
  .transform((told) =>
    typeof told === "string" && told !== "" ? told : undefined,
  )
  .optional();

const keyOfAList = z.object({
  id: z
    .unknown()
    .refine(numberOfANeonKey.is)
    .transform((number) => String(plain(number))),
  name: z.string(),
  created_at: timeOrNone,
  last_used_at: timeOrNone,
  last_used_from_addr: textOrNone,
});

const listOfKeys = z.array(keyOfAList);

const organizationsOfAPerson = z.object({
  organizations: z.array(z.object({ id: z.string() })),
});

type KeyOfAList = z.infer<typeof keyOfAList>;

interface ListThatWasRead {
  kind: "list";
  keys: KeyOfAList[];
}

type AnswerWithAList =
  | ListThatWasRead
  | { kind: "refused" }
  | { kind: "no-answer" };

interface ListsOfAMaker {
  ofThePerson: AnswerWithAList;
  ofTheOrganizations: Map<string, AnswerWithAList>;
}

interface PlaceOfAKey {
  organization?: string;
  number: string;
}

const pathOfTheKeysOf = (organization: string) =>
  `/organizations/${organization}/api_keys` as const;

function placeOf(id: string) {
  const parts = id.split("/");
  const number = numberOfAKey.safeParse(parts.pop()).data;
  if (number === undefined || parts.length > 1) return null;
  const [first] = parts;
  if (first === undefined) return { number } satisfies PlaceOfAKey;
  const organization = nameInAnAddress.safeParse(first).data;
  return organization === undefined
    ? null
    : ({ organization, number } satisfies PlaceOfAKey);
}

function toldOf(id: string, key: KeyOfAList) {
  const { created_at: madeAt, last_used_at: at, last_used_from_addr } = key;
  return {
    id,
    name: key.name,
    ...(madeAt !== undefined && { madeAt }),
    ...(at !== undefined &&
      last_used_from_addr !== undefined && {
        lastUse: { at, from: last_used_from_addr },
      }),
  } satisfies KeyAtAService;
}

const wasRead = (
  answer: AnswerWithAList | undefined,
): answer is ListThatWasRead => answer?.kind === "list";

function standOf(id: string, seen: ListsOfAMaker[]) {
  const place = placeOf(id);
  if (place === null) return { kind: "unknown" } satisfies StandOfAKey;
  const { organization, number } = place;
  const answers = seen.map(({ ofThePerson, ofTheOrganizations }) =>
    organization === undefined
      ? ofThePerson
      : ofTheOrganizations.get(organization),
  );
  const read = answers.filter(wasRead);
  const key = read
    .flatMap(({ keys }) => keys)
    .find((each) => each.id === number);
  if (key !== undefined)
    return { kind: "held", key: toldOf(id, key) } satisfies StandOfAKey;
  const wasLookedForEverywhere =
    organization === undefined
      ? read.length > 0 && read.length === answers.length
      : read.length > 0;
  return wasLookedForEverywhere
    ? ({ kind: "gone" } satisfies StandOfAKey)
    : ({ kind: "unknown" } satisfies StandOfAKey);
}

class ReadingAtNeon {
  private readonly way: WayToAnIssuer;
  private readonly lists = new Map<string, ListsOfAMaker>();

  constructor(way: WayToAnIssuer) {
    this.way = way;
  }

  async listsSeenBy(makers: string[]) {
    const seen = new Array<ListsOfAMaker>();
    for (const maker of makers) seen.push(await this.listsOf(maker));
    return (id: string) => standOf(id, seen);
  }

  async identifierOf(value: string) {
    const answer = await this.answerTo(value, "/auth");
    const read = answer?.status === 200 ? readAs(signIn, answer) : null;
    if (read === null) return null;
    if (read.auth_method === "api_key_user") return read.auth_data;
    const organization = nameInAnAddress.safeParse(read.account_id).data;
    return organization === undefined
      ? null
      : (`${organization}/${read.auth_data}` as const);
  }

  private async listsOf(maker: string) {
    const known = this.lists.get(maker);
    if (known !== undefined) return known;
    const read = await this.read(maker);
    this.lists.set(maker, read);
    return read;
  }

  private async read(maker: string) {
    const ofThePerson = await this.listAt(maker, pathOfTheKeysOfAPerson);
    const ofTheOrganizations = new Map<string, AnswerWithAList>();
    if (ofThePerson.kind !== "refused")
      for (const organization of await this.organizationsOf(maker))
        ofTheOrganizations.set(
          organization,
          await this.listAt(maker, pathOfTheKeysOf(organization)),
        );
    return { ofThePerson, ofTheOrganizations } satisfies ListsOfAMaker;
  }

  private async organizationsOf(maker: string) {
    const answer = await this.answerTo(maker, "/users/me/organizations");
    const read =
      answer?.status === 200 ? readAs(organizationsOfAPerson, answer) : null;
    return (read?.organizations ?? []).flatMap(({ id }) => {
      const name = nameInAnAddress.safeParse(id).data;
      return name === undefined ? [] : [name];
    });
  }

  private async listAt(maker: string, path: string) {
    const answer = await this.answerTo(maker, path);
    if (answer === null) return { kind: "no-answer" } satisfies AnswerWithAList;
    if (statusesOfARefusal.includes(answer.status))
      return { kind: "refused" } satisfies AnswerWithAList;
    const keys = answer.status === 200 ? readAs(listOfKeys, answer) : null;
    return keys === null
      ? ({ kind: "no-answer" } satisfies AnswerWithAList)
      : ({ kind: "list", keys } satisfies AnswerWithAList);
  }

  private answerTo(value: string, path: string) {
    return answerOf(this.way, {
      method: "GET",
      value,
      address: new URL(`${addressOfTheInterface}${path}` as const),
    });
  }
}

export const neonForItsUses = {
  name: "Neon",
  hosts: [host],
  begin: (way) => new ReadingAtNeon(way),
} satisfies ServiceOfUses;
