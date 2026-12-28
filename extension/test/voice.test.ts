import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { parseAst } from "rolldown/parseAst";
import { Visitor } from "rolldown/utils";

const extension = path.join(import.meta.dirname, "..");
const commands = path.join(extension, "..", "crates", "vault", "src");

const wordOfAValue = "값";

const sentencesOf = (text: string) =>
  text
    .split(/[.?!:…()[\]{}<>\n]/u)
    .map((sentence) => sentence.replace(/[\s"'`“”‘’「」]+$/u, "").trim())
    .filter(Boolean);

const sentencesInAnotherVoice = (texts: string[]) =>
  texts
    .flatMap(sentencesOf)
    .filter((sentence) => /(?:니까|시오|(?<!마)다)$/u.test(sentence));

function textsOfAPage(html: string) {
  const shown = html
    .replaceAll(/<!--.*?-->/gsu, "")
    .replaceAll(/<(script|style)\b.*?<\/\1>/gsu, "");
  const attributes = shown.matchAll(
    /\s(?:placeholder|title|aria-label|alt)="([^"]*)"/gu,
  );
  return [
    ...shown.split(/<[^>]*>/u),
    ...Array.from(attributes, ([, value = ""]) => value),
  ];
}

function stringsOfAModule(source: string) {
  const strings = new Array<string>();
  new Visitor({
    Literal: ({ value }) => {
      if (typeof value === "string") strings.push(value);
    },
    TemplateLiteral: ({ quasis }) => {
      strings.push(quasis.map(({ value }) => value.cooked).join(wordOfAValue));
    },
  }).visit(parseAst(source, { lang: "ts" }));
  return strings;
}

const messagesOfFailures = (source: string) =>
  Array.from(
    source.matchAll(
      /\bfailure\(\s*"[^"]*",\s*(?:format!\(\s*)?"((?:\\.|[^"\\])*)"/gu,
    ),
    ([, message = ""]) => message,
  );

const stringsOfRustCode = (source: string) =>
  Array.from(
    source
      .replace(/^#\[cfg\(test\)\]\nmod tests \{.*/msu, "")
      .matchAll(/"((?:\\.|[^"\\])*)"/gu),
    ([, text = ""]) => text,
  );

async function filesOf(folder: string, ending: string) {
  const names = await readdir(folder, { recursive: true });
  return names
    .filter((name) => name.endsWith(ending))
    .map((name) => path.join(folder, name));
}

const readings = [
  ...["popup", "options", "account"].map((folder) => ({
    folder: path.join(extension, folder),
    ending: ".html",
    read: textsOfAPage,
  })),
  ...["popup", "options", "account", "src"].map((folder) => ({
    folder: path.join(extension, folder),
    ending: ".ts",
    read: stringsOfAModule,
  })),
];

for (const { folder, ending, read } of readings)
  test(`no text of a ${ending} file under ${path.basename(folder)} ends a sentence in another voice`, async () => {
    const files = await filesOf(folder, ending);
    assert.ok(files.length > 0);
    for (const file of files) {
      const texts = read(await readFile(file, "utf8"));
      assert.ok(ending !== ".html" || texts.length > 0);
      assert.deepEqual(sentencesInAnotherVoice(texts), [], file);
    }
  });

test("no message that the native host words for an answer ends in another voice", async () => {
  const partsOfTheHost = await filesOf(path.join(commands, "host"), ".rs");
  const sources = await Promise.all(
    partsOfTheHost
      .filter((file) => !file.includes(`${path.sep}tests`))
      .map((file) => readFile(file, "utf8")),
  );
  const host = await readFile(path.join(commands, "host.rs"), "utf8");
  const texts = [
    ...messagesOfFailures(host),
    ...sources.flatMap(stringsOfRustCode),
  ];
  assert.ok(texts.includes("요청의 형식이 달라요"));
  assert.ok(texts.includes("이미 연결되어 있거나 받는 중이에요"));
  assert.deepEqual(sentencesInAnotherVoice(texts), []);
});

for (const [text, sentence] of [
  ["지우시겠습니까?", "지우시겠습니까"],
  ["금고가 잠겨 있다", "금고가 잠겨 있다"],
  ["저장했습니다 (방금)", "저장했습니다"],
  ["다시 시도하십시오.", "다시 시도하십시오"],
  ["코드를 넣으시오", "코드를 넣으시오"],
  ['"금고를 엽니다"', '"금고를 엽니다'],
  ["금고를 엽니다: 잠시만요", "금고를 엽니다"],
  ["금고를 엽니다\n잠시만요", "금고를 엽니다"],
] as const)
  test(`the reading names the sentence of ${JSON.stringify(text)}`, () => {
    assert.deepEqual(sentencesInAnotherVoice([text]), [sentence]);
  });

test("the reading passes over a sentence in the voice of the extension", () => {
  assert.deepEqual(
    sentencesInAnotherVoice([
      "금고를 열었어요. 다시 눌러 주세요 (방금)",
      "다른 기기",
    ]),
    [],
  );
});

test("the texts of a page are those of its elements and of the four attributes, and no comment", () => {
  const page = `<!-- 주석이다 -->
<p title="제목이다">글이다<b>굵다</b></p>
<input placeholder="자리다" aria-label="이름이다" data-x="값이다" />
<img alt="그림이다" />`;

  assert.deepEqual(sentencesInAnotherVoice(textsOfAPage(page)), [
    "글이다",
    "굵다",
    "제목이다",
    "자리다",
    "이름이다",
    "그림이다",
  ]);
});

test("the texts of a module are its strings and its templates, those inside a template too, and no comment", () => {
  const source = [
    "// 주석이다",
    'const a: string = "글이다";',
    "const b = `${a} 항목이다 (${a ? '안이다' : a})`;",
  ].join("\n");

  assert.deepEqual(sentencesInAnotherVoice(stringsOfAModule(source)), [
    "글이다",
    `${wordOfAValue} 항목이다`,
    "안이다",
  ]);
});

test("the messages of failures are those that the native host words for an answer", () => {
  const source = `return Message::failure("busy", "받는 중이다");
Message::failure(
    "invalid",
    format!("틀리다 ({file})"),
)
Message::failure("io", cause.to_string())
write!(formatter, "진단이다")`;

  assert.deepEqual(messagesOfFailures(source), [
    "받는 중이다",
    "틀리다 ({file})",
  ]);
});

test("the strings of Rust code are those before its tests", () => {
  const source = `write!(formatter, "글이다 \\"둘\\"")
#[cfg(test)]
mod tests {
    const TEXT: &str = "시험이다";
}`;

  assert.deepEqual(stringsOfRustCode(source), ['글이다 \\"둘\\"']);
});
