import assert from "node:assert/strict";
import { test } from "node:test";

import {
  keepTheCompanies,
  keptCompaniesOf,
} from "chrome-vault/src/kept-companies";
import { z } from "chrome-vault/src/schemas";
import { keepASealedItem } from "chrome-vault/src/sealed-items";
import {
  nameOfTheAgreementsOfTheCompaniesOf,
  nameOfTheCompaniesOf,
} from "chrome-vault/src/store";
import {
  addresses,
  firstDeviceAt,
  leaves,
  setMember,
  sharedCompany,
} from "chrome-vault/test/company-devices";
import { sharedWith } from "chrome-vault/test/entries-in-a-company";
import {
  entryOf,
  openedByNodeUnderTheKeyOfTheFile,
} from "chrome-vault/test/match-devices";

const thirdVault = "00000000-0000-4000-8000-00000000000c";

const companiesByNode = z.record(
  z.string(),
  z.object({
    root: z.record(z.string(), z.string()),
    keys: z.record(z.string(), z.string()),
  }),
);

async function sharedAfterATurn() {
  const shared = await sharedCompany();
  const { fake, company, d1, e1 } = shared;
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const g1 = await firstDeviceAt(fake, addresses.s);
  await g1.match();
  await d1.match();
  await d1.pressApprove(company, g1);
  await d1.match();
  await e1.hold([entryOf("first", "one")]);
  leaves(fake, company, addresses.s);
  await e1.match();
  return shared;
}

test("what a device kept before it kept the generation of the entries opens with its root and its keys, and its next match takes the entries", async () => {
  const { company, d1, e1, entries } = await sharedWith("GitHub");
  const holder = e1.holder();
  const kept = await e1.kept(company);
  assert.ok(kept);
  const { generationOfTheEntries: _, ...older } = kept;
  await keepASealedItem(
    holder,
    {
      name: nameOfTheCompaniesOf(holder.vault),
      boundTo: `chrome-vault/account-companies/v1/${holder.vault}`,
    },
    JSON.stringify({ [company.id]: older }),
  );
  const id = entries[0]?.id ?? "";
  await d1.change(id, { notes: "changed" });
  await d1.match();

  assert.deepEqual(await e1.kept(company), {
    ...older,
    generationOfTheEntries: 0,
  });

  await e1.match();
  assert.equal((await e1.entryOf(id)).notes, "changed");
});

test("the root and the keys of the generations stand in one item of the storage of the connection, named after the vault, that a computation outside the extension opens with the key of the file", async () => {
  const { company, d1, e1 } = await sharedAfterATurn();
  const vault = e1.file().id;
  const name = `account-companies/${vault}` as const;
  assert.equal(nameOfTheCompaniesOf(vault), name);

  const opened = companiesByNode.parse(
    JSON.parse(
      openedByNodeUnderTheKeyOfTheFile(
        e1,
        e1.pages.storage.data.get(name),
        `chrome-vault/account-companies/v1/${vault}`,
      ),
    ),
  );

  await d1.match();
  const keys = await d1.keys(company);
  assert.deepEqual(Object.keys(keys), ["1", "2"]);
  assert.deepEqual(opened, {
    [company.id]: { root: await d1.withKeys(), keys },
  });
});

test("no storage, no entry of the file and no request holds a key of a company in the clear", async () => {
  const { fake, company, e1 } = await sharedAfterATurn();
  const keys = Object.values(await e1.keys(company));
  assert.equal(keys.length, 2);
  const own = await e1.id();
  const texts = [
    JSON.stringify([...e1.pages.storage.data]),
    JSON.stringify([...e1.session.data]),
    JSON.stringify([...e1.pages.session.data]),
    JSON.stringify(await e1.entries()),
    ...fake.asked
      .filter(({ headers }) => headers.get("vault-device") === own)
      .map(({ path, text }) => `${path}\n${text}`),
  ].join("\n");

  for (const key of keys)
    for (const encoding of ["base64", "base64url", "hex"] as const) {
      const written = Buffer.from(key, "base64url")
        .toString(encoding)
        .replace(/=+$/u, "");
      assert.equal(texts.includes(written), false);
    }
});

test("the item of one vault does not open under the identifier of another one", async () => {
  const { e1 } = await sharedCompany();
  const { data } = e1.pages.storage;
  data.set(
    nameOfTheCompaniesOf(thirdVault),
    data.get(nameOfTheCompaniesOf(e1.file().id)),
  );

  assert.deepEqual(
    await keptCompaniesOf({ ...e1.holder(), vault: thirdVault }),
    {},
  );
  assert.equal(Object.keys(await keptCompaniesOf(e1.holder())).length, 1);
});

test("a company match that learned nothing seals no item anew, and one that learned something seals the one of the companies", async () => {
  const { fake, company, d1 } = await sharedCompany();
  const { data } = d1.pages.storage;
  const before = new Map(data);

  await d1.match();
  assert.deepEqual(data, before);
  leaves(fake, company, addresses.q);
  await d1.match();

  assert.deepEqual(
    [...data.keys()].filter((name) => data.get(name) !== before.get(name)),
    [nameOfTheCompaniesOf(d1.file().id)],
  );
});

test("a device that its person ends on its page keeps neither item of the companies", async () => {
  const { e1 } = await sharedCompany();
  const { data } = e1.pages.storage;
  const vault = e1.file().id;
  const names = [
    nameOfTheCompaniesOf(vault),
    nameOfTheAgreementsOfTheCompaniesOf(vault),
  ];
  data.set(nameOfTheAgreementsOfTheCompaniesOf(vault), { box: {} });
  await keepTheCompanies(e1.holder(), await keptCompaniesOf(e1.holder()));
  assert.ok(names.every((name) => data.has(name)));
  const { page, list } = await e1.list();
  const row = list.rows.find((each) => each.isThisDevice);
  assert.ok(row);

  await page.endADevice(list, row);

  assert.ok(names.every((name) => !data.has(name)));
});
