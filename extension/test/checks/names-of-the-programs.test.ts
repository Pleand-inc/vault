import assert from "node:assert/strict";
import { test } from "node:test";

import {
  filesUnder,
  textOfTheFile,
} from "chrome-vault/test/checks/files-of-the-repository";

const foldersOfTexts = [
  "vault/src",
  "vault-file/src",
  "vault-update/src",
  "vault-key/src",
  "vault-key-code/src",
  "scripts",
  "extension/src",
  "extension/account",
  "extension/content",
  "extension/options",
  "extension/popup",
];

const helperOfMacos = "vault-key-presence/main.swift";
const filesOfTexts = [helperOfMacos, "extension/manifest.json"];
const installThatWritesForLinuxAlone = "scripts/install-in-wsl.sh";

const letterOfHangul = /\p{Script=Hangul}/u;

const filesThatATextNames =
  /vault-key-(?:code|presence)(?![\w-])|vault-key\.json(?!\w)/gu;

const otherFilesOfTheVault =
  /vault-key-(?:record\.jsonl|connection\.json|waiting-keys\.json|turn-to-ask\.lock)(?!\w)/gu;

const purposesOfTheCryptography =
  /vault-key\/(?:presence|added-key)\/v1|(?<=\bb|\bData\()"vault-key"/gu;

const lineThatDeletesFiles = /^(?:\$SUDO )?rm -f /u;
const deletedProgram = /(?<=\/)vault-key(?=")/gu;

function withoutTheNamesThatStay(line: string) {
  const withoutTheFiles = line.replaceAll(filesThatATextNames, "");
  if (letterOfHangul.test(line)) {
    return withoutTheFiles;
  }
  const ofTheCode = withoutTheFiles
    .replaceAll(otherFilesOfTheVault, "")
    .replaceAll(purposesOfTheCryptography, "");
  return lineThatDeletesFiles.test(line)
    ? ofTheCode.replaceAll(deletedProgram, "")
    : ofTheCode;
}

const namesTheProgram = (line: string) =>
  withoutTheNamesThatStay(line).includes("vault-key");

const lines = [...foldersOfTexts.flatMap(filesUnder), ...filesOfTexts].flatMap(
  (file) =>
    textOfTheFile(file)
      .split("\n")
      .map((text, index) => ({
        file,
        text,
        shown: `${file}:${index + 1}: ${text}` as const,
      })),
);

test("no line of a program, of a script or of the extension names a program vault-key", () => {
  assert.deepEqual(
    lines.filter(({ text }) => namesTheProgram(text)).map(({ shown }) => shown),
    [],
  );
});

test("a line that names a program vault-key is found, whatever it names beside it", () => {
  const found = [
    "vault-key 가 업데이트되어 열려 있던 키를 닫았습니다.",
    "이 Mac에 설치된 vault-key가 이전 버전이에요",
    "vault-key-code: 인증 앱의 일회용 코드로 vault-key 의 키를 엽니다",
    "vault-key-record.jsonl 을 읽지 못했습니다",
    'write_head(writer, &format!("HTTP/1.1 {status} vault-key"), &headers)?;',
    'Command::new("vault-key")',
    'install -m 0755 "$stage/vault-key" "$BIN_DIR/vault-key"',
  ];

  assert.deepEqual(found.filter(namesTheProgram), found);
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
