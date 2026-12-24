import assert from "node:assert/strict";
import { test } from "node:test";

import * as c from "chrome-vault/src/crypto";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import {
  InvalidVaultError,
  WrongSecretError,
  changePassword,
  createVault,
  readEntries,
  recoverWithRecoveryKey,
  rotateRecoveryKey,
  unlockWithEither,
  unlockWithPassword,
  unlockWithRecoveryKey,
  validateVault,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry, Vault } from "chrome-vault/src/vault";

const PW = "correct horse battery";
const ENTRY = {
  id: "e1",
  title: "메일",
  url: "https://mail.example.com",
  username: "alice",
  password: "S3cret!pw",
  notes: "",
} satisfies Entry;

const flip = (b64: string) =>
  c.bytesToB64(
    c.b64ToBytes(b64).map((byte, index) => (index === 0 ? byte ^ 1 : byte)),
  );

test("만든 금고를 비밀번호와 복구 키 양쪽으로 열 수 있다", async () => {
  const { vault, recoveryKey } = await createVault(PW, [ENTRY]);
  assert.deepEqual(
    await readEntries(vault, await unlockWithPassword(vault, PW)),
    [ENTRY],
  );
  assert.deepEqual(
    await readEntries(vault, await unlockWithRecoveryKey(vault, recoveryKey)),
    [ENTRY],
  );
});

test("저장 형태(JSON)에 평문 항목이 없다", async () => {
  const { vault } = await createVault(PW, [ENTRY]);
  const json = JSON.stringify(vault);
  for (const secret of ["alice", "S3cret", "mail.example.com", "메일"])
    assert.ok(!json.includes(secret), secret);
});

test("틀린 비밀번호와 틀린 복구 키는 WrongSecretError", async () => {
  const { vault } = await createVault(PW);
  await assert.rejects(
    unlockWithPassword(vault, "wrong password!!"),
    WrongSecretError,
  );
  const other = c.formatRecoveryKey(c.randomBytes(c.RECOVERY_KEY_BYTES));
  await assert.rejects(unlockWithRecoveryKey(vault, other), WrongSecretError);
  await assert.rejects(unlockWithRecoveryKey(vault, "too-short"), /형식/);
});

test("복구 키 입력은 대소문자·공백·하이픈·혼동 글자(O/I/L)에 관대하다", async () => {
  const { vault, recoveryKey } = await createVault(PW);
  const messy = ` ${recoveryKey.toLowerCase().replace(/-/g, " ").replace(/0/g, "o").replace(/1/g, "l")} `;
  assert.ok(await unlockWithRecoveryKey(vault, messy));
});

test("복구 키는 I, L, O, U 없는 Crockford Base32 네 글자씩 여덟 묶음이다", async () => {
  const { recoveryKey } = await createVault(PW);
  assert.match(
    recoveryKey,
    /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){7}$/,
  );
});

test("형식이 틀린 복구 키 입력은 null 로 읽는다", () => {
  assert.equal(c.parseRecoveryKey("too-short"), null);
  assert.equal(c.parseRecoveryKey("U".repeat(32)), null);
});

test("길이를 10바이트로 받은 키는 16자만 읽고, 길이를 주지 않으면 16자를 읽지 않는다", () => {
  const tenBytes = countOfBytes.of(10);
  const bytes = c.randomBytes(tenBytes);
  const typed = c.formatRecoveryKey(bytes);
  assert.deepEqual(c.parseRecoveryKey(typed, tenBytes), bytes);
  assert.equal(c.parseRecoveryKey(`${typed}-0`, tenBytes), null);
  assert.equal(c.parseRecoveryKey(typed), null);
});

test("base32 는 왕복한다", () => {
  for (let i = 0; i < 50; i++) {
    const bytes = c.randomBytes(c.RECOVERY_KEY_BYTES);
    assert.deepEqual(c.parseRecoveryKey(c.formatRecoveryKey(bytes)), bytes);
  }
});

test("seal 의 IV 는 12바이트이고 암호문 뒤에는 16바이트 인증 태그가 붙는다", async () => {
  const key = await c.importDek(c.randomBytes(c.DEK_BYTES));
  const box = await c.seal(key, c.randomBytes(countOfBytes.of(5)), "purpose");
  assert.equal(c.b64ToBytes(box.iv).length, 12);
  assert.equal(c.b64ToBytes(box.ct).length, 5 + 16);
});

test("비밀번호 변경 후 이전 비밀번호는 통하지 않고 복구 키는 그대로 통한다", async () => {
  const { vault, dek, recoveryKey } = await createVault(PW, [ENTRY]);
  const next = await changePassword(vault, dek, "new password 123");
  await assert.rejects(unlockWithPassword(next, PW), WrongSecretError);
  assert.deepEqual(
    await readEntries(next, await unlockWithPassword(next, "new password 123")),
    [ENTRY],
  );
  assert.ok(await unlockWithRecoveryKey(next, recoveryKey));
});

test("복구 키 재발급 후 이전 복구 키는 통하지 않는다", async () => {
  const { vault, dek, recoveryKey } = await createVault(PW);
  const { vault: next, recoveryKey: fresh } = await rotateRecoveryKey(
    vault,
    dek,
  );
  assert.notEqual(fresh, recoveryKey);
  await assert.rejects(
    unlockWithRecoveryKey(next, recoveryKey),
    WrongSecretError,
  );
  assert.ok(await unlockWithRecoveryKey(next, fresh));
  assert.ok(await unlockWithPassword(next, PW));
});

test("복구: 새 비밀번호가 적용되고, 쓴 복구 키는 폐기되며, 데이터는 그대로다", async () => {
  const { vault, recoveryKey } = await createVault(PW, [ENTRY]);
  const r = await recoverWithRecoveryKey(vault, recoveryKey, "brand new pass!");
  await assert.rejects(unlockWithPassword(r.vault, PW), WrongSecretError);
  await assert.rejects(
    unlockWithRecoveryKey(r.vault, recoveryKey),
    WrongSecretError,
  );
  assert.ok(await unlockWithRecoveryKey(r.vault, r.recoveryKey));
  assert.deepEqual(
    await readEntries(
      r.vault,
      await unlockWithPassword(r.vault, "brand new pass!"),
    ),
    [ENTRY],
  );
});

test("복구에 틀린 복구 키를 주면 아무것도 만들지 않는다", async () => {
  const { vault } = await createVault(PW);
  const other = c.formatRecoveryKey(c.randomBytes(c.RECOVERY_KEY_BYTES));
  await assert.rejects(
    recoverWithRecoveryKey(vault, other, "brand new pass!"),
    WrongSecretError,
  );
});

test("짧은 마스터 비밀번호는 거부한다", async () => {
  await assert.rejects(createVault("short"), RangeError);
  const { vault, dek } = await createVault(PW);
  await assert.rejects(changePassword(vault, dek, "123456789"), RangeError);
});

test("데이터 암호문이 변조되면 복호화를 거부한다", async () => {
  const { vault, dek } = await createVault(PW, [ENTRY]);
  const tampered = structuredClone(vault);
  tampered.data.ct = flip(tampered.data.ct);
  await assert.rejects(readEntries(tampered, dek), InvalidVaultError);
});

test("감싼 키가 변조되면 올바른 비밀번호로도 열리지 않는다", async () => {
  const { vault } = await createVault(PW);
  const tampered = structuredClone(vault);
  tampered.password.wrapped.ct = flip(tampered.password.wrapped.ct);
  await assert.rejects(unlockWithPassword(tampered, PW), WrongSecretError);
});

test("다른 금고의 데이터 조각을 끼워 넣으면 열리지 않는다 (AAD 에 금고 ID 가 묶여 있다)", async () => {
  const a = await createVault(PW, [ENTRY]);
  const spliced = {
    ...a.vault,
    id: c.bytesToB64(c.randomBytes(countOfBytes.of(16))),
  } satisfies Vault;
  await assert.rejects(unlockWithPassword(spliced, PW), WrongSecretError);
  await assert.rejects(readEntries(spliced, a.dek), InvalidVaultError);
});

test("항목 수정 후에도 같은 DEK 로 읽힌다", async () => {
  const { vault, dek } = await createVault(PW, [ENTRY]);
  const next = await writeEntries(vault, dek, [
    ENTRY,
    { ...ENTRY, id: "e2", username: "bob" },
  ]);
  assert.equal(
    (await readEntries(next, await unlockWithPassword(next, PW))).length,
    2,
  );
});

test("다른 클라이언트가 더한 항목 필드는 쓰고 읽어도 그대로 남는다", async () => {
  const withField = {
    ...ENTRY,
    favorite: true,
    tags: ["work"],
  } satisfies Entry;
  const { vault, dek } = await createVault(PW, [withField]);
  assert.deepEqual(await readEntries(vault, dek), [withField]);
});

test("unlockWithEither 는 비밀번호와 복구 키를 모두 받는다", async () => {
  const { vault, recoveryKey } = await createVault(PW);
  assert.ok(await unlockWithEither(vault, PW));
  assert.ok(await unlockWithEither(vault, recoveryKey));
  await assert.rejects(
    unlockWithEither(vault, "nope nope nope"),
    WrongSecretError,
  );
});

test("unlockWithEither 는 복구 키 모양의 마스터 비밀번호도 받는다", async () => {
  const keyShapedPassword = c.formatRecoveryKey(
    c.randomBytes(c.RECOVERY_KEY_BYTES),
  );
  const { vault } = await createVault(keyShapedPassword);
  assert.ok(await unlockWithEither(vault, keyShapedPassword));
});

test("validateVault 는 엉뚱한 파일과 약화된 KDF 설정을 거부한다", async () => {
  const { vault } = await createVault(PW);
  assert.equal(validateVault(structuredClone(vault)).id, vault.id);
  assert.throws(() => validateVault(null), InvalidVaultError);
  assert.throws(() => validateVault({ hello: "world" }), InvalidVaultError);
  assert.throws(
    () => validateVault({ ...structuredClone(vault), version: 2 }),
    InvalidVaultError,
  );
  const weak = structuredClone(vault);
  Object.assign(weak.password, { iterations: 1000 });
  assert.throws(() => validateVault(weak), /허용하는 범위/);
  const noRecovery = structuredClone<Partial<Vault>>(vault);
  delete noRecovery.recovery;
  assert.throws(() => validateVault(noRecovery), InvalidVaultError);
});

test("validateVault 는 받은 금고를 그대로 돌려준다", async () => {
  const { vault } = await createVault(PW);
  const fromFile = { ...structuredClone(vault), addedByAnotherClient: true };
  assert.equal(validateVault(fromFile), fromFile);
});

test("같은 평문도 저장할 때마다 IV 와 암호문이 다르다", async () => {
  const { vault, dek } = await createVault(PW, [ENTRY]);
  const again = await writeEntries(vault, dek, [ENTRY]);
  assert.notEqual(again.data.iv, vault.data.iv);
  assert.notEqual(again.data.ct, vault.data.ct);
});
