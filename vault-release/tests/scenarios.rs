#![cfg(test)]

use base64::prelude::{Engine, BASE64_STANDARD};
use std::env;
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use vault_file::sealed::random_bytes;
use vault_update::keys::{PrivateKey, PublicKey};
use vault_update::manifest::{Asset, Manifest};

const VARIABLE_OF_THE_PRIVATE_KEY: &str = "VAULT_UPDATE_SIGNING_KEY";
const PRIVATE_KEY_BY_GO: &str = include_str!("fixtures/private-key-by-go.txt");
const PUBLIC_KEY_BY_GO: &str = "L+xDj1Z/FkLUBCWldbii3wARgBli2P/EAWQ2YVU+Cbo=";
const LATEST_BY_GO: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../vault-update/tests/fixtures/latest-by-go.json"
);
const PUBLIC_KEY_OF_THE_LATEST_BY_GO: &str = "iTtKasMFja+7G3aiGDY9OlT9ssBRHWtFtN8OLVcC+co=";

struct Folder {
    path: PathBuf,
}

impl Folder {
    fn new() -> Self {
        let number = u64::from_be_bytes(random_bytes().unwrap());
        let path = env::temp_dir().join(format!("vault-release-of-a-test-{number:016x}"));
        fs::create_dir(&path).unwrap();
        Self { path }
    }

    fn write(&self, name: &str, text: &str) -> String {
        fs::write(self.path.join(name), text).unwrap();
        self.of(name)
    }

    fn of(&self, name: &str) -> String {
        self.path.join(name).to_str().unwrap().to_owned()
    }
}

impl Drop for Folder {
    fn drop(&mut self) {
        fs::remove_dir_all(&self.path).unwrap();
    }
}

#[derive(Debug, PartialEq, Eq)]
struct Said {
    status: i32,
    output: String,
    error: String,
}

fn said_with_the_key(key: Option<&str>, arguments: &[&str]) -> Said {
    let mut command = Command::new(env!("CARGO_BIN_EXE_release"));
    command
        .args(arguments)
        .env_remove(VARIABLE_OF_THE_PRIVATE_KEY);
    if let Some(key) = key {
        command.env(VARIABLE_OF_THE_PRIVATE_KEY, key);
    }
    let said = command.output().unwrap();
    Said {
        status: said.status.code().unwrap(),
        output: String::from_utf8(said.stdout).unwrap(),
        error: String::from_utf8(said.stderr).unwrap(),
    }
}

fn said(arguments: &[&str]) -> Said {
    said_with_the_key(None, arguments)
}

fn new_key() -> (PrivateKey, String) {
    let key = PrivateKey::new().unwrap();
    let text = key.text().unwrap().as_str().to_owned();
    (key, text)
}

fn start_of(key: &str, length: usize) -> &str {
    key.split_at(length).0
}

fn proven(envelope: &str, key: &PublicKey) -> Option<Manifest> {
    Manifest::proven(envelope.as_bytes(), key).ok()
}

#[test]
fn a_new_key_goes_into_a_new_file_alone_and_its_public_half_is_printed() {
    let folder = Folder::new();
    let file = folder.of("key");

    let first = said(&["keygen", "--out", &file]);
    let written = fs::read_to_string(&file).unwrap();
    let second = said(&["keygen", "--out", &file]);

    let key = PrivateKey::read(&written).unwrap();
    assert_eq!(first.status, 0);
    assert_eq!(first.output, format!("{}\n", key.public_key().text()));
    assert!(PublicKey::read(&first.output)
        .unwrap()
        .proves(b"text", &key.signature_of(b"text")));
    assert_eq!((second.status, second.output.as_str()), (1, ""));
    assert_eq!(fs::read_to_string(&file).unwrap(), written);
    let start_of_the_key = start_of(&written, 20);
    for text in [&first.output, &first.error, &second.output, &second.error] {
        assert!(!text.contains(start_of_the_key));
    }
}

#[cfg(unix)]
#[test]
fn a_file_of_a_new_key_is_readable_by_its_user_alone() {
    use std::os::unix::fs::PermissionsExt;

    let folder = Folder::new();
    let file = folder.of("key");

    assert_eq!(said(&["keygen", "--out", &file]).status, 0);

    let mode = fs::metadata(&file).unwrap().permissions().mode();
    assert_eq!(mode & 0o777, 0o600);
}

#[cfg(windows)]
#[test]
fn a_file_of_a_new_key_takes_the_rights_of_its_folder() {
    let folder = Folder::new();
    let folder_of_its_user = folder.path.to_str().unwrap();
    let rights = |arguments: &[&str]| {
        let said = Command::new("icacls").args(arguments).output().unwrap();
        assert!(said.status.success());
        String::from_utf8_lossy(&said.stdout).into_owned()
    };
    let user = env::var("USERNAME").unwrap();
    let as_made = rights(&[folder_of_its_user]);
    rights(&[folder_of_its_user, "/grant:r", &format!("{user}:(OI)(CI)F")]);
    let as_granted = rights(&[folder_of_its_user]);
    rights(&[folder_of_its_user, "/inheritance:r"]);
    let of_its_user = rights(&[folder_of_its_user]);
    assert_eq!(
        of_its_user.matches(":(").count(),
        1,
        "{as_made}{as_granted}{of_its_user}"
    );
    let file = folder.of("key");

    assert_eq!(said(&["keygen", "--out", &file]).status, 0);

    let of_the_file = rights(&[&file]);
    assert_eq!(of_the_file.matches(":(").count(), 1, "{of_the_file}");
    assert!(
        of_the_file.contains(&format!(r"\{user}:(I)(F)")),
        "{of_the_file}"
    );
}

#[test]
fn a_manifest_gives_the_name_the_size_and_the_sum_of_each_file() {
    let folder = Folder::new();
    let (key, text) = new_key();
    let key_file = folder.write("key", &format!("{text}\n"));
    let files = [
        (
            "windows-amd64",
            "vault-setup-1.1.9.exe",
            "the installer",
            "36b88446586b04e3c86320db363516229ae74a07ec30928b800aee7d751374da",
        ),
        (
            "darwin-arm64",
            "vault-1.1.9-darwin-arm64.tar.gz",
            "the bundle for darwin-arm64",
            "dabb2a84cae9b7862e5362675eaca78e8006a3bb6d30e1cbb23b861b6c25d00f",
        ),
        (
            "darwin-amd64",
            "vault-1.1.9-darwin-amd64.tar.gz",
            "the bundle for darwin-amd64",
            "9d11bd09f5365da081260f0a391aaa796b44b20a9c1d8b9ea3655c64168ecb4f",
        ),
    ];
    let assets = files.map(|(platform, name, content, _)| {
        format!("--asset={platform}={}", folder.write(name, content))
    });
    let line = [
        "manifest",
        "--version",
        "1.1.9",
        &assets[0],
        &assets[1],
        &assets[2],
    ];

    let by_the_environment = said_with_the_key(Some(&text), &line);
    let by_the_file = said(&[&line[..], &["--key-file", &key_file]].concat());

    for signed in [by_the_environment, by_the_file] {
        assert_eq!((signed.status, signed.error.as_str()), (0, ""));
        let manifest = proven(&signed.output, &key.public_key()).unwrap();
        assert_eq!(manifest.version, "1.1.9");
        assert_eq!(manifest.assets.len(), 3);
        for (platform, name, content, sha256) in files {
            assert_eq!(
                manifest.file_for(platform).unwrap(),
                &Asset {
                    name: name.to_owned(),
                    sha256: sha256.to_owned(),
                    size: i64::try_from(content.len()).unwrap(),
                }
            );
        }
    }
}

#[test]
fn the_key_of_the_file_signs_before_that_of_the_environment() {
    let folder = Folder::new();
    let (of_the_file, text) = new_key();
    let (of_the_environment, other_text) = new_key();
    let key_file = folder.write("key", &text);
    let asset = format!("windows-amd64={}", folder.write("setup.exe", "text"));

    let signed = said_with_the_key(
        Some(&other_text),
        &[
            "manifest",
            "--version=1.1.9",
            "--asset",
            &asset,
            "--key-file",
            &key_file,
        ],
    );

    assert!(proven(&signed.output, &of_the_file.public_key()).is_some());
    assert!(proven(&signed.output, &of_the_environment.public_key()).is_none());
}

#[test]
fn a_private_key_that_the_tool_in_go_made_signs() {
    let folder = Folder::new();
    let asset = format!("windows-amd64={}", folder.write("setup.exe", "text"));

    let signed = said_with_the_key(
        Some(PRIVATE_KEY_BY_GO),
        &["manifest", "--version=1.1.9", "--asset", &asset],
    );

    let public_key = PublicKey::read(PUBLIC_KEY_BY_GO).unwrap();
    assert!(proven(&signed.output, &public_key).is_some());
}

#[test]
fn a_release_that_cannot_be_signed_prints_nothing_and_no_key() {
    let folder = Folder::new();
    let [(_, one), (_, other)] = [new_key(), new_key()];
    let halves_of_two = format!("{}{}", start_of(&one, 40), other.split_at(40).1);
    let setup = format!("windows-amd64={}", folder.write("setup.exe", "text"));
    let not_there = format!("windows-amd64={}", folder.of("none.exe"));
    let of_a_version = |version, asset| ["manifest", "--version", version, "--asset", asset];
    let twice = [&of_a_version("1.1.9", &setup)[..], &["--asset", &setup]].concat();

    for (key, line, sentence) in [
        (
            None,
            &of_a_version("1.1.9", &setup)[..],
            "비밀키가 없습니다",
        ),
        (
            Some(" \n"),
            &of_a_version("1.1.9", &setup),
            "비밀키가 없습니다",
        ),
        (
            Some(start_of(&one, 44)),
            &of_a_version("1.1.9", &setup),
            "서명 비밀키가 올바르지 않습니다",
        ),
        (
            Some(&halves_of_two),
            &of_a_version("1.1.9", &setup),
            "시드와 맞지 않습니다",
        ),
        (Some(&one), &twice, "두 번 있습니다"),
        (
            Some(&one),
            &of_a_version("v1.1.9", &setup),
            "꼴이 아닙니다: \"v1.1.9\"",
        ),
        (
            Some(&one),
            &of_a_version("1.1.9", &not_there),
            "none.exe 을 읽지 못했습니다",
        ),
    ] {
        let said = said_with_the_key(key, line);

        assert_eq!((said.status, said.output.as_str()), (1, ""), "{sentence}");
        assert!(said.error.contains(sentence), "{}", said.error);
        for key in [&one, &other] {
            assert!(!said.error.contains(start_of(key, 20)), "{}", said.error);
        }
    }
}

#[test]
fn a_manifest_is_printed_when_its_own_key_proves_it_and_with_no_other() {
    let another = new_key().0.public_key().text();

    let own = said(&[
        "verify",
        "--pubkey",
        PUBLIC_KEY_OF_THE_LATEST_BY_GO,
        LATEST_BY_GO,
    ]);

    assert_eq!((own.status, own.error.as_str()), (0, ""));
    assert!(own.output.starts_with("{\n  \"version\": \"1.1.9\",\n"));
    assert!(own.output.contains("vault-1.1.9-darwin-arm64.tar.gz"));
    for (key, sentence) in [
        (another.as_str(), "서명이 이 빌드의 공개키와 맞지 않습니다"),
        ("", "공개키가 없습니다"),
    ] {
        let refused = said(&["verify", "--pubkey", key, LATEST_BY_GO]);
        assert_eq!((refused.status, refused.output.as_str()), (1, ""));
        assert!(refused.error.contains(sentence), "{}", refused.error);
    }
}

#[test]
fn without_a_public_key_that_of_the_source_counts() {
    let refused = said(&["verify", LATEST_BY_GO]);

    assert_eq!((refused.status, refused.output.as_str()), (1, ""));
    assert!(
        refused
            .error
            .contains("서명이 이 빌드의 공개키와 맞지 않습니다"),
        "{}",
        refused.error
    );
}

#[test]
fn a_signed_manifest_of_another_form_is_not_printed() {
    let folder = Folder::new();
    let (key, _) = new_key();
    let manifest = r#"{"version":"dev","publishedAt":"2026-12-24T03:04:05Z","assets":{}}"#;
    let signature = key.signature_of(format!("vault-update/v1\n{manifest}").as_bytes());
    let [manifest, signature] =
        [manifest.as_bytes(), &signature].map(|part| BASE64_STANDARD.encode(part));
    let envelope = format!(r#"{{"manifest":"{manifest}","signature":"{signature}"}}"#);

    let refused = said(&[
        "verify",
        "--pubkey",
        &key.public_key().text(),
        &folder.write("latest.json", &envelope),
    ]);

    assert_eq!((refused.status, refused.output.as_str()), (1, ""));
    assert!(refused.error.contains("\"dev\""), "{}", refused.error);
}

#[test]
fn a_command_that_is_none_prints_the_three_commands() {
    for line in [&[][..], &["publish"]] {
        let said = said(line);

        assert_eq!((said.status, said.output.as_str()), (64, ""));
        for command in ["release keygen", "release manifest", "release verify"] {
            assert!(said.error.contains(command), "{}", said.error);
        }
    }
}
