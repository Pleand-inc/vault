import assert from "node:assert/strict";
import { test } from "node:test";

import {
  filesWithTextsOfThePrograms,
  helperOfMacos,
  textOfTheFile,
} from "chrome-vault/test/checks/files-of-the-repository";

const installThatWritesForLinuxAlone = "scripts/install-in-wsl.sh";

const letterOfHangul = /\p{Script=Hangul}/u;

const filesThatATextNames =
  /vault-key-presence(?![\w-])|vault-key\.json(?!\w)|(?<=\/etc\/sudoers\.d\/)vault-key-code(?![\w-])/gu;

const nameOfTheFileOfTheRules =
  /(?<=const NAME_OF_THE_FILE\w*: &str = ")vault-key-code(?:\.new)?(?=")/gu;

const otherFilesOfTheVault =
  /vault-key-(?:record\.jsonl|connection\.json|waiting-keys\.json|settings-of-the-owners\.json|allowed-keys\.json|turn-to-ask\.lock|accounts)(?!\w)/gu;

const purposesOfTheCryptography =
  /vault-key\/(?:presence|added-key|settings-of-the-keys)\/v1|(?<=\bb|\bData\()"vault-key"/gu;

const earlierProgramsThatAnInstallDeletes =
  /(?<=^const PROGRAM_OF_THE_(?:KEYS|CODES): &str = ")vault-key(?:-code)?(?=")|(?<=^rm -f "\$programs\/)vault-key(?=")/gu;

function withoutTheNamesThatStay(line: string) {
  const withoutTheFiles = line.replaceAll(filesThatATextNames, "");
  if (letterOfHangul.test(line)) {
    return withoutTheFiles;
  }
  return withoutTheFiles
    .replaceAll(otherFilesOfTheVault, "")
    .replaceAll(purposesOfTheCryptography, "")
    .replaceAll(nameOfTheFileOfTheRules, "")
    .replaceAll(earlierProgramsThatAnInstallDeletes, "");
}

const namesTheProgram = (line: string) =>
  withoutTheNamesThatStay(line).includes("vault-key");

const lines = [
  ...filesWithTextsOfThePrograms,
  "extension/manifest.json",
].flatMap((file) =>
  textOfTheFile(file)
    .split("\n")
    .map((text, index) => ({
      file,
      text,
      shown: `${file}:${index + 1}: ${text}` as const,
    })),
);

test("no line of a program, of a script or of the extension names a program vault-key or vault-key-code", () => {
  assert.deepEqual(
    lines.filter(({ text }) => namesTheProgram(text)).map(({ shown }) => shown),
    [],
  );
});

test("a line that names a program vault-key or vault-key-code is found, whatever it names beside it", () => {
  const found = [
    "vault-key 가 업데이트되어 열려 있던 키를 닫았습니다.",
    "이 컴퓨터에 설치된 vault-key가 이전 버전이에요",
    "/etc/sudoers.d/vault-key-code 를 vault-key 로 고치세요",
    "vault-key-code 파일의 경로를 풀지 못했습니다",
    "vault-key-record.jsonl 을 읽지 못했습니다",
    'write_head(writer, &format!("HTTP/1.1 {status} vault-key"), &headers)?;',
    'Command::new("vault-key")',
    'Command::new("vault-key-code")',
    'const PROGRAM_TO_START: &str = "vault-key";',
    'install -m 0755 "$stage/vault-key" "$BIN_DIR/vault-key"',
    'install -m 0755 "$stage/vault-key-code" "$CODE_DIR/vault-key-code"',
  ];

  assert.deepEqual(found.filter(namesTheProgram), found);
});

test("the names of the file of the rules, of the settings and of the helper of Linux stay in a line for a person", () => {
  const staying = [
    "/etc/sudoers.d/vault-key-code 를 지우지 못했습니다",
    "vault-key.json 을 읽지 못했습니다",
    "vault-key-presence 가 설치되어 있지 않습니다",
  ];

  assert.deepEqual(staying.filter(namesTheProgram), []);
});

test("only a text that Linux alone writes names vault-key-presence", () => {
  assert.deepEqual(
    lines
      .filter(
        ({ file, text }) =>
          file !== installThatWritesForLinuxAlone &&
          text.includes("vault-key-presence") &&
          (letterOfHangul.test(text) ||
            file.startsWith("extension/") ||
            file === helperOfMacos),
      )
      .map(({ shown }) => shown),
    [],
  );
});
