import assert from "node:assert/strict";

export const orgOne = "org-one";
export const orgTwo = "org-two";
export const pOne = "p-one";
export const personU = "person-u";
export const personW = "person-w";
export const lineOfTheKeysOfAPerson = "GET /api_keys";
export const lineOfTheOrganizations = "GET /users/me/organizations";
export const lineOfOrgOne = "GET /organizations/org-one/api_keys";
export const lineOfTheQuestion = "GET /auth";
export const addressOfTheVault = "192.0.2.1";

const pathOfTheInterface = "/api/v2";
const tenDays = 10 * 24 * 60 * 60_000;

export const ofTheProject = { organization: orgOne, project: pOne } as const;
export const ofTheWholeOfOrgOne = { organization: orgOne } as const;
export const ofU = { person: personU } as const;
export const ofW = { person: personW } as const;

type HolderOfAKey =
  | { person: string }
  | { organization: string; project?: string };

interface KeyOfNeon {
  value: string;
  number: string;
  name: string;
  holder: HolderOfAKey;
  madeAt: string;
  lastUsedAt: string | null;
  lastUsedFrom: string | null;
  toldInItsList: Record<string, unknown>;
  toldAtTheQuestion: Record<string, unknown>;
}

export interface AskedOfNeon {
  line: string;
  value: string;
  request: Request;
}

type ActAtNeon = (asked: AskedOfNeon) => Promise<Response | undefined>;

const notFound = () => new Response(null, { status: 404 });

const pathOfTheList = (holder: HolderOfAKey) =>
  "person" in holder
    ? "/api_keys"
    : (`/organizations/${holder.organization}/api_keys` as const);

const isInTheSameList = (one: HolderOfAKey, other: HolderOfAKey) =>
  "person" in one && "person" in other
    ? one.person === other.person
    : pathOfTheList(one) === pathOfTheList(other);

const refusalOf = (request: Request) =>
  new Promise<never>((_, reject) => {
    request.signal.addEventListener("abort", () =>
      reject(new Error("aborted")),
    );
  });

export class NeonOfTheTests {
  readonly asked = new Array<AskedOfNeon>();
  readonly keys = new Array<KeyOfNeon>();
  readonly organizationsOfU = [orgOne];
  private readonly acts = new Map<string, ActAtNeon>();
  private readonly now: () => Date;
  private count = 100;

  constructor(now: () => Date) {
    this.now = now;
  }

  takes(value: string, holder: HolderOfAKey, name = "") {
    this.count += 1;
    const key = {
      value,
      number: String(this.count),
      name,
      holder,
      madeAt: new Date(this.now().getTime() - tenDays).toISOString(),
      lastUsedAt: null,
      lastUsedFrom: null,
      toldInItsList: {},
      toldAtTheQuestion: {},
    } satisfies KeyOfNeon;
    this.keys.push(key);
    return key;
  }

  keyOf(value: string) {
    const key = this.keys.find((each) => each.value === value);
    assert.ok(key, "Neon has no such key");
    return key;
  }

  deletes(value: string) {
    this.keys.splice(
      0,
      Infinity,
      ...this.keys.filter((key) => key.value !== value),
    );
  }

  wasMade(value: string, at: Date) {
    Object.assign(this.keyOf(value), { madeAt: at.toISOString() });
  }

  wasUsed(value: string, { from, at }: { from: string; at: Date }) {
    Object.assign(this.keyOf(value), {
      lastUsedAt: at.toISOString(),
      lastUsedFrom: from,
    });
  }

  isUsedFrom(value: string, from: string) {
    for (const key of this.keys)
      if (key.value === value) {
        key.lastUsedAt = this.now().toISOString();
        key.lastUsedFrom = from;
      }
  }

  at(line: string, act: ActAtNeon | null) {
    if (act === null) this.acts.delete(line);
    else this.acts.set(line, act);
  }

  answersWith(line: string, status: Response["status"]) {
    this.at(line, async () => new Response("{}", { status }));
  }

  linesWith(value: string) {
    return this.asked
      .filter((asked) => asked.value === value)
      .map(({ line }) => line);
  }

  readonly fetch = async (...sent: Parameters<typeof fetch>) => {
    const request = new Request(...sent);
    const { pathname } = new URL(request.url);
    const [, value] =
      /^Bearer (.+)$/u.exec(request.headers.get("authorization") ?? "") ?? [];
    assert.ok(value, "a request to Neon holds no value");
    const asked = {
      line: `${request.method} ${pathname.slice(pathOfTheInterface.length)}` as const,
      value,
      request,
    } satisfies AskedOfNeon;
    this.asked.push(asked);
    const answer = this.answerTo(asked);
    this.isUsedFrom(value, addressOfTheVault);
    return Promise.race([
      refusalOf(request),
      (async () => (await this.acts.get(asked.line)?.(asked)) ?? answer)(),
    ]);
  };

  private answerTo({ line, value }: AskedOfNeon) {
    const key = this.keys.find((each) => each.value === value);
    if (key === undefined) return new Response(null, { status: 401 });
    if (line === lineOfTheQuestion) return this.signInOf(key);
    if (line === lineOfTheOrganizations)
      return "person" in key.holder
        ? Response.json({
            organizations: this.organizationsOf(key.holder.person).map(
              (id) => ({ id, name: id }),
            ),
          })
        : notFound();
    const [, path = ""] = line.split(" ");
    const place = this.placeSeenBy(key, path);
    return place === null ? notFound() : this.listOf(place);
  }

  private organizationsOf(person: string) {
    return person === personU ? this.organizationsOfU : [];
  }

  private placeSeenBy({ holder }: KeyOfNeon, path: string) {
    if (path === "/api_keys")
      return "person" in holder ? (holder satisfies HolderOfAKey) : null;
    const [, organization] =
      /^\/organizations\/([^/]+)\/api_keys$/u.exec(path) ?? [];
    assert.ok(organization, "Neon has no such address");
    const isSeen =
      "person" in holder
        ? this.organizationsOf(holder.person).includes(organization)
        : holder.organization === organization && holder.project === undefined;
    return isSeen ? ({ organization } satisfies HolderOfAKey) : null;
  }

  private signInOf({ holder, number, toldAtTheQuestion }: KeyOfNeon) {
    return Response.json({
      ...("person" in holder
        ? { account_id: holder.person, auth_method: "api_key_user" }
        : { account_id: holder.organization, auth_method: "api_key_org" }),
      auth_data: number,
      ...toldAtTheQuestion,
    });
  }

  private listOf(place: HolderOfAKey) {
    return Response.json(
      this.keys
        .filter(({ holder }) => isInTheSameList(holder, place))
        .map((key) => ({
          id: Number(key.number),
          name: key.name,
          created_at: key.madeAt,
          last_used_at: key.lastUsedAt,
          last_used_from_addr: key.lastUsedFrom,
          ...("project" in key.holder && { project_id: key.holder.project }),
          ...key.toldInItsList,
        })),
    );
  }
}
