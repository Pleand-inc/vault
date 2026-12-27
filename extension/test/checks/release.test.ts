import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before as beforeTheTests, suite, test } from "node:test";

import {
  changeTheGithub,
  eventsOf,
  githubIn,
} from "chrome-vault/test/checks/github-of-a-release";
import {
  anotherKeyIn,
  buildTheTool,
  keyOfTheTests,
  PlaceOfARelease,
  signedBy,
} from "chrome-vault/test/checks/place-of-a-release";
import * as z from "zod";

const temporary = mkdtempSync(path.join(os.tmpdir(), "vault-release-"));
after(() => rmSync(temporary, { recursive: true, force: true }));

const newFolder = () => mkdtempSync(path.join(temporary, "place-"));
const placeOf = (version: string) => new PlaceOfARelease(newFolder(), version);

const everyJob = (state: string) => ({
  macos: state,
  windows: state,
  tool: state,
  sign: state,
  try: state,
  publish: state,
});

const namesOfTheFilesOf = (version: string) => [
  "latest.json",
  `vault-${version}-darwin-amd64.tar.gz`,
  `vault-${version}-darwin-arm64.tar.gz`,
  `vault-setup-${version}.exe`,
  `vault-setup-${version}.pkg`,
];

const versionInTheManifestOf = (place: PlaceOfARelease) => {
  const { manifest } = z
    .object({ manifest: z.string() })
    .parse(
      JSON.parse(
        Buffer.from(
          place.latestRelease()?.contents["latest.json"] ?? "",
          "base64",
        ).toString(),
      ),
    );
  return z
    .object({ version: z.string() })
    .parse(JSON.parse(Buffer.from(manifest, "base64").toString())).version;
};

function artifactFor(place: PlaceOfARelease, start: string) {
  const artifacts = path.join(place.github, "artifacts");
  const name = readdirSync(artifacts).find((each) => each.startsWith(start));
  return path.join(artifacts, name ?? "");
}

const addAFile = (place: PlaceOfARelease) =>
  writeFileSync(
    path.join(artifactFor(place, "files-for-windows"), "more.exe"),
    "",
  );

function giveABundleAServer(place: PlaceOfARelease) {
  const folder = newFolder();
  const bundle = path.join(
    artifactFor(place, "files-for-macos"),
    "vault-1.1.9-darwin-amd64.tar.gz",
  );
  mkdirSync(path.join(folder, "extension"));
  writeFileSync(path.join(folder, "extension/server.json"), "{}");
  execFileSync("tar", ["-czf", bundle, "-C", folder, "extension"]);
}

const filesUnder = (folder: string) =>
  readdirSync(folder, { recursive: true, encoding: "utf8" })
    .map((name) => path.join(folder, name))
    .filter((file) => statSync(file).isFile());

function openedFilesOf(files: Partial<Record<string, string>>) {
  const folder = newFolder();
  const open = (name: string, line: (file: string, to: string) => string[]) => {
    const to = path.join(folder, name);
    const file = Object.entries(files).find(([key]) => key.endsWith(name))?.[1];
    const [program = "", ...words] = line(file ?? "", to);
    execFileSync(program, words, {
      env: {
        ...process.env,
        ProgramFiles: to,
        GITHUB_OF_THE_TESTS: folder,
      },
      stdio: "ignore",
    });
    return to;
  };
  const bundles = ["arm64.tar.gz", "amd64.tar.gz"].map((name) => {
    mkdirSync(path.join(folder, name));
    const to = open(name, (file, place) => ["tar", "-xzf", file, "-C", place]);
    return { program: path.join(to, "vault"), extension: to };
  });
  const expanded = open(".pkg", (file, to) => [
    "pkgutil",
    "--expand-full",
    file,
    to,
  ]);
  const scripts = path.join(expanded, "vault.pkg/Scripts");
  mkdirSync(path.join(folder, ".exe"));
  const installed = path.join(
    open(".exe", (file, to) => [file, "/VERYSILENT", `/LOG=${to}/log`]),
    "vault",
  );
  return [
    ...bundles,
    { program: path.join(scripts, "vault"), extension: scripts },
    { program: path.join(installed, "vault.exe"), extension: installed },
  ];
}

suite(
  "the workflow of a release",
  { skip: process.platform !== "darwin" },
  () => {
    beforeTheTests(buildTheTool);

    test("a release holds its five files, each with the source of the repository and no server, after the update was applied on Windows, and the key is in no output and no file", () => {
      const place = placeOf("1.1.9");

      const { states, logs } = place.run();

      assert.deepEqual(
        states,
        { look: "success", ...everyJob("success") },
        [...logs.values()].join("\n"),
      );
      const latest = place.latestRelease();
      assert.equal(latest?.tag, "v1.1.9");
      assert.equal(githubIn(place.github).tags["v1.1.9"], place.newestCommit());
      assert.deepEqual(
        Object.keys(latest?.files ?? {}).toSorted(),
        namesOfTheFilesOf("1.1.9"),
      );
      assert.equal(versionInTheManifestOf(place), "1.1.9");
      assert.deepEqual(eventsOf(place.github), [
        "the host ended",
        "the update was applied",
        "drafted v1.1.9",
        "published v1.1.9",
      ]);
      for (const { program, extension } of openedFilesOf(latest?.files ?? {})) {
        const said = execFileSync(program, ["update", "source"], {
          encoding: "utf8",
        });
        assert.match(
          said,
          /^업데이트 출처: github:example\/vault \(기본값\)\n토큰: 없음/u,
          program,
        );
        assert.equal(
          readFileSync(path.join(extension, "extension/server.json"), "utf8"),
          "null\n",
        );
      }
      assert.ok(![...logs.values()].join("").includes(keyOfTheTests));
      const holders = filesUnder(place.github).filter((file) =>
        readFileSync(file).includes(keyOfTheTests),
      );
      assert.deepEqual(holders, []);
    });

    const succeeded = { name: "installer", state: "success" } as const;
    for (const [name, prepare, cause] of [
      [
        "another branch",
        () => ({ ref: "refs/heads/feat/another" }),
        /started from refs\/heads\/main, and not from refs\/heads\/feat\/another/u,
      ],
      [
        "a commit that is not the newest one of main",
        (place: PlaceOfARelease) => {
          const commit = place.newestCommit();
          place.addACommit();
          return { commit };
        },
        /is not the newest commit of main/u,
      ],
      [
        "a commit with a failed check",
        (place: PlaceOfARelease) => {
          place.letTheChecksEndWith([
            succeeded,
            { name: "test", state: "failure" },
          ]);
        },
        /did not all succeed: test \(failure\)/u,
      ],
      [
        "a commit whose checks run",
        (place: PlaceOfARelease) => {
          place.letTheChecksEndWith([
            succeeded,
            { name: "test", state: "in_progress" },
          ]);
        },
        /did not all succeed: test \(in_progress\)/u,
      ],
      [
        "a commit without a check",
        (place: PlaceOfARelease) => {
          place.letTheChecksEndWith(undefined);
        },
        /ci\.yml has no run for the commit/u,
      ],
    ] as const)
      test(`a run for ${name} fails and says so before a file is built`, () => {
        const place = placeOf("1.1.9");
        place.holdTheRelease("1.1.7");
        const released = githubIn(place.github).releases;

        const { states, logs } = place.run(prepare(place) ?? {});

        assert.deepEqual(states, { look: "failure", ...everyJob("skipped") });
        assert.match(logs.get("look") ?? "", cause);
        assert.deepEqual(githubIn(place.github).releases, released);
        assert.deepEqual(readdirSync(path.join(place.github, "artifacts")), []);
      });

    for (const [name, variables, cause] of [
      [
        "no source",
        { VAULT_UPDATE_SOURCE: undefined },
        /names no default source\. Its build lacked VAULT_UPDATE_SOURCE/u,
      ],
      [
        "another source",
        { VAULT_UPDATE_SOURCE: "github:example/another" },
        /names another source than github:example\/vault: github:example\/another/u,
      ],
      [
        "a server",
        { VAULT_SERVER_ADDRESS: "https://vault.company.example" },
        /holds a server\. Its build got VAULT_SERVER_ADDRESS/u,
      ],
    ] as const)
      test(`builds that got ${name} fail on each system, and nothing is signed`, () => {
        const place = placeOf("1.1.9");
        place.holdTheRelease("1.1.7");
        const released = place.latestRelease();

        const { states, logs } = place.run({ variables });

        assert.deepEqual(states, {
          look: "success",
          ...everyJob("skipped"),
          macos: "failure",
          windows: "failure",
          tool: "success",
        });
        for (const job of ["macos", "windows"])
          assert.match(logs.get(job) ?? "", cause, job);
        assert.deepEqual(place.latestRelease(), released);
      });

    test("the job that signs refuses a file that is none of a release, and a bundle with a server", () => {
      for (const [change, cause] of [
        [addAFile, /files holds more\.exe, /u],
        [giveABundleAServer, /server\.json of vault-1\.1\.9-darwin-amd64/u],
      ] as const) {
        const place = placeOf("1.1.9");

        const { states, logs } = place.run({
          beforeTheJob: { sign: () => change(place) },
        });

        assert.equal(states["sign"], "failure");
        assert.equal(states["publish"], "skipped");
        assert.match(logs.get("sign") ?? "", cause);
      }
    });

    test("a key that is not that of the source ends the run before a draft is made", () => {
      const place = placeOf("1.1.9");

      const { states, logs } = place.run({ key: anotherKeyIn(newFolder()) });

      assert.equal(states["sign"], "failure");
      assert.equal(states["publish"], "skipped");
      assert.match(logs.get("sign") ?? "", /공개키와 맞지 않습니다/u);
      assert.deepEqual(githubIn(place.github).releases, []);
    });

    test("a run whose installer cannot be uploaded leaves the latest release as it is, and the next run for the commit publishes the version and leaves no draft", () => {
      const place = placeOf("1.1.9");
      place.holdTheRelease("1.1.7");
      const before = place.latestRelease();
      const upload = (notUploaded: string | undefined) =>
        changeTheGithub(place.github, (github) => {
          github.notUploaded = notUploaded;
        });
      upload(".exe");

      const failed = place.run();

      assert.equal(failed.states["publish"], "failure");
      assert.deepEqual(place.latestRelease(), before);
      const drafts = () =>
        githubIn(place.github).releases.filter(({ isADraft }) => isADraft);
      assert.equal(drafts().length, 1);

      upload(undefined);
      const second = place.run();

      assert.equal(
        second.states["publish"],
        "success",
        second.logs.get("publish"),
      );
      assert.equal(place.latestRelease()?.tag, "v1.1.9");
      assert.deepEqual(
        Object.keys(place.latestRelease()?.files ?? {}).toSorted(),
        namesOfTheFilesOf("1.1.9"),
      );
      assert.deepEqual(drafts(), []);
    });

    test("a draft with a file that is not the one that was built, or with the signature of another key, is not published", () => {
      const place = placeOf("1.1.9");
      const folder = newFolder();
      for (const name of namesOfTheFilesOf("1.1.9"))
        writeFileSync(path.join(folder, name), "changed");
      writeFileSync(
        path.join(folder, "latest.json"),
        signedBy(anotherKeyIn(folder), "1.1.9", folder),
      );
      for (const [name, cause] of [
        ["latest.json", /공개키와 맞지 않습니다/u],
        ["vault-setup-1.1.9.exe", /\.exe of the draft is not the file/u],
        ["vault-setup-1.1.9.pkg", /\.pkg of the draft is not the file/u],
      ] as const) {
        changeTheGithub(place.github, (github) => {
          github.changedAtTheUpload = { [name]: path.join(folder, name) };
        });

        const { states, logs } = place.run();

        assert.equal(states["publish"], "failure", name);
        assert.match(logs.get("publish") ?? "", cause);
        assert.equal(place.latestRelease(), undefined, name);
      }
    });

    test("a version whose tag names another commit, or that is published and not the latest, is not published", () => {
      for (const [change, cause] of [
        [
          (place: PlaceOfARelease) =>
            changeTheGithub(place.github, (github) => {
              github.tags = { "v1.1.9": "0".repeat(40), "v1.1.90": "1" };
            }),
          /the tag v1\.1\.9 names another commit/u,
        ],
        [
          (place: PlaceOfARelease) => {
            place.holdTheRelease("1.1.9");
            place.holdTheRelease("1.1.7");
          },
          /v1\.1\.9 is published, and is not the latest release/u,
        ],
      ] as const) {
        const place = placeOf("1.1.9");
        change(place);
        const released = githubIn(place.github).releases;

        const { states, logs } = place.run();

        assert.equal(states["publish"], "failure");
        assert.match(logs.get("publish") ?? "", cause);
        assert.deepEqual(githubIn(place.github).releases, released);
      }
    });

    test("an update that fails on Windows ends the run, and the latest release stays", () => {
      const place = placeOf("1.1.12");
      place.holdTheRelease("1.1.9");
      const before = place.latestRelease();
      writeFileSync(path.join(place.github, "update-fails"), "");

      const { states, logs } = place.run();

      assert.deepEqual(states, {
        look: "success",
        ...everyJob("success"),
        try: "failure",
        publish: "skipped",
      });
      assert.match(
        logs.get("try") ?? "",
        /the installer of the update ended with a failure/u,
      );
      assert.deepEqual(place.latestRelease(), before);
    });

    test("two releases in a row have the versions of their commits", () => {
      const place = placeOf("1.1.12");
      place.run();
      assert.equal(versionInTheManifestOf(place), "1.1.12");

      place.addACommit();
      place.run();

      assert.equal(versionInTheManifestOf(place), "1.1.13");
    });

    test("a first release is published when it is newer than the last version of the earlier source", () => {
      const [earlier, newer] = [placeOf("1.0.45"), placeOf("1.1.6")];

      assert.deepEqual(earlier.run().states, {
        look: "success",
        ...everyJob("skipped"),
      });
      newer.run();

      assert.deepEqual(githubIn(earlier.github).releases, []);
      assert.equal(newer.latestRelease()?.tag, "v1.1.6");
    });

    for (const held of ["1.1.9", "1.1.12"])
      test(`a run for 1.1.9 ends without publishing when ${held} was released before it or while it built`, () => {
        const [before, meanwhile] = [placeOf("1.1.9"), placeOf("1.1.9")];
        before.holdTheRelease(held);
        const released = before.latestRelease();

        assert.deepEqual(before.run().states, {
          look: "success",
          ...everyJob("skipped"),
        });
        const { states } = meanwhile.run({
          beforeTheJob: { publish: () => meanwhile.holdTheRelease(held) },
        });

        assert.deepEqual(states, { look: "success", ...everyJob("success") });
        assert.deepEqual(before.latestRelease(), released);
        assert.equal(meanwhile.latestRelease()?.tag, `v${held}`);
        assert.equal(githubIn(meanwhile.github).releases.length, 1);
        assert.ok(!eventsOf(meanwhile.github).includes("drafted v1.1.9"));
      });
  },
);
