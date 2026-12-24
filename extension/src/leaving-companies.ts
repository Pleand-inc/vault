import {
  agreementsOf,
  agreementsOfTheCompanies,
  digestOf,
  keepTheAgreementsOfTheCompanies,
} from "chrome-vault/src/agreements";
import type { AgreementsOfTheCompanies } from "chrome-vault/src/agreements";
import { whileThereIsAConnection } from "chrome-vault/src/connection";
import type { OpenVault } from "chrome-vault/src/connection";
import type { FileOfAMatch } from "chrome-vault/src/file-of-a-match";
import {
  hasItsNameOrAKey,
  keepTheCompanies,
  keptCompaniesOf,
  withoutItsNameAndKeys,
} from "chrome-vault/src/kept-companies";
import { countOfEntries } from "chrome-vault/src/kinds-of-numbers";
import { tellOfTheCompaniesLeft } from "chrome-vault/src/left-companies";
import type { LeftCompany } from "chrome-vault/src/left-companies";
import {
  movesPointedAnew,
  standOfTheMoveOf,
  withoutTheMove,
} from "chrome-vault/src/moves";
import { Stopped } from "chrome-vault/src/stopped";
import type { Entry } from "chrome-vault/src/vault";

export interface VaultWithCompanies {
  holder: OpenVault;
  file: FileOfAMatch;
}

type CountsOfALeftCompany = Omit<LeftCompany, "name">;

const oneEntry = countOfEntries.of(1);

const noneCounted = {
  removed: countOfEntries.of(0),
  kept: countOfEntries.of(0),
} satisfies CountsOfALeftCompany;

function withoutTheCompany(entry: Entry) {
  const { company: _, ...rest } = entry;
  return rest satisfies Entry;
}

const contentBesidesTheCompany = (entry: Entry) =>
  digestOf(withoutTheCompany(entry));

class EntriesThatLeave {
  readonly counts = new Map<string, CountsOfALeftCompany>();
  private entries: Entry[];
  private readonly companies: ReadonlySet<string>;
  private readonly agreements: AgreementsOfTheCompanies;

  constructor(
    entries: Entry[],
    companies: ReadonlySet<string>,
    agreements: AgreementsOfTheCompanies,
  ) {
    this.entries = entries;
    this.companies = companies;
    this.agreements = agreements;
  }

  async left(taken: ReadonlySet<string>) {
    const before = this.entries;
    this.takeOutWhatMoved(taken);
    while (await this.endsAMove());
    this.takeOutWhatMovesAway();
    for (const entry of this.entries)
      if (this.leaves(entry)) await this.leave(entry);
    return { entries: this.entries, isChanged: before !== this.entries };
  }

  private leaves({ company }: Entry) {
    return company !== undefined && this.companies.has(company);
  }

  private agreementOn(entry: Entry) {
    return entry.company === undefined
      ? undefined
      : this.agreements[entry.company]?.[entry.id];
  }

  private count(entry: Entry, what: keyof CountsOfALeftCompany) {
    const { company } = entry;
    if (company === undefined || !this.companies.has(company)) return;
    const counted = this.counts.get(company) ?? noneCounted;
    this.counts.set(company, {
      ...counted,
      [what]: countOfEntries.sum([counted[what], oneEntry]),
    });
  }

  private replace(entry: Entry, by: Entry[]) {
    this.entries = this.entries.flatMap((each) =>
      each === entry ? by : [each],
    );
  }

  private takeOut(entry: Entry) {
    this.replace(entry, []);
    if (entry.movedTo !== undefined)
      this.entries = movesPointedAnew(
        this.entries,
        new Map([[entry.id, entry.movedTo]]),
      );
    if (this.agreementOn(entry) !== undefined) this.count(entry, "removed");
  }

  private takeOutWhatMoved(taken: ReadonlySet<string>) {
    const all = this.entries;
    const wentThrough = all.filter(
      (entry) => standOfTheMoveOf(entry, all, taken) === "went-through",
    );
    for (const { id } of wentThrough) {
      const entry = this.entries.find((each) => each.id === id);
      if (entry !== undefined) this.takeOut(entry);
    }
  }

  private takeOutWhatMovesAway() {
    for (const { id } of this.entries) {
      const entry = this.entries.find((each) => each.id === id);
      const target = this.entries.find((each) => each.id === entry?.movedTo);
      if (entry !== undefined && target !== undefined && this.leaves(entry))
        this.takeOut(entry);
    }
  }

  private async endsAMove() {
    const held = new Set(this.entries.map(({ id }) => id));
    const end = this.entries.find(
      (entry) =>
        this.leaves(entry) &&
        !held.has(entry.movedTo ?? "") &&
        this.entries.some((each) => each.movedTo === entry.id),
    );
    const from = this.entries.find((each) => each.movedTo === end?.id);
    if (end === undefined || from === undefined) return false;
    this.entries = this.entries.map((entry) =>
      entry.movedTo === end.id ? withoutTheMove(entry) : entry,
    );
    if (
      (await contentBesidesTheCompany(end)) ===
      (await contentBesidesTheCompany(from))
    )
      this.replace(end, []);
    else this.keepAsOneOfThePerson(end);
    return true;
  }

  private keepAsOneOfThePerson(entry: Entry) {
    this.count(entry, "kept");
    this.replace(entry, [
      {
        ...withoutTheMove(withoutTheCompany(entry)),
        id: globalThis.crypto.randomUUID(),
      },
    ]);
  }

  private async leave(entry: Entry) {
    if (this.agreementOn(entry)?.digest === (await digestOf(entry)))
      this.takeOut(entry);
    else this.keepAsOneOfThePerson(entry);
  }
}

async function forgetWhatOpens(
  holder: OpenVault,
  companies: ReadonlySet<string>,
) {
  await whileThereIsAConnection(holder, async () => {
    const kept = Object.entries(await keptCompaniesOf(holder));
    if (
      kept.some(
        ([company, each]) => companies.has(company) && hasItsNameOrAKey(each),
      )
    )
      await keepTheCompanies(
        holder,
        Object.fromEntries(
          kept.map(([company, each]) => [
            company,
            companies.has(company) ? withoutItsNameAndKeys(each) : each,
          ]),
        ),
      );
    const agreements = await agreementsOfTheCompanies(holder);
    if (Object.keys(agreements).some((company) => companies.has(company)))
      await keepTheAgreementsOfTheCompanies(
        holder,
        Object.fromEntries(
          Object.entries(agreements).filter(
            ([company]) => !companies.has(company),
          ),
        ),
      );
  });
}

export async function identifiersTakenBy(holder: OpenVault) {
  return new Set(
    [
      await agreementsOf(holder),
      ...Object.values(await agreementsOfTheCompanies(holder)),
    ].flatMap((agreements) => Object.keys(agreements)),
  );
}

export async function companiesHeldIn({ holder, file }: VaultWithCompanies) {
  const names = new Map<string, string | null>();
  for (const { company } of await file.entries())
    if (company !== undefined) names.set(company, null);
  for (const company of Object.keys(await agreementsOfTheCompanies(holder)))
    names.set(company, null);
  for (const [company, kept] of Object.entries(await keptCompaniesOf(holder)))
    if (names.has(company) || hasItsNameOrAKey(kept))
      names.set(company, kept.name);
  return names;
}

export async function leaveEachCompany(vault: VaultWithCompanies) {
  try {
    await leaveTheCompanies(
      vault,
      await companiesHeldIn(vault),
      await identifiersTakenBy(vault.holder),
    );
    return true;
  } catch (error) {
    if (error instanceof Stopped) return false;
    throw error;
  }
}

export async function leaveTheCompanies(
  { holder, file }: VaultWithCompanies,
  names: ReadonlyMap<string, string | null>,
  taken: ReadonlySet<string>,
) {
  if (names.size === 0) return;
  const companies = new Set(names.keys());
  const agreements = await agreementsOfTheCompanies(holder);
  const { counts } = await file.change(async (entries) => {
    const leaving = new EntriesThatLeave(entries, companies, agreements);
    return { ...(await leaving.left(taken)), counts: leaving.counts };
  });
  await tellOfTheCompaniesLeft(
    holder,
    [...counts].map(([company, counted]) => ({
      name: names.get(company) ?? null,
      ...counted,
    })),
  );
  await forgetWhatOpens(holder, companies);
}
