#![cfg(test)]

use super::{
    is_a_platform, signed_text, Asset, Envelope, Failure, Manifest, Sum, LONGEST_ENVELOPE,
};
use crate::keys::{PrivateKey, PublicKey};
use base64::prelude::{Engine, BASE64_STANDARD};
use std::collections::BTreeMap;
use std::io::Write;

const LARGEST: i64 = 209_715_200;
const MADE_BY_GO: &[u8] = include_bytes!("../../tests/fixtures/latest-by-go.json");

fn asset() -> Asset {
    Asset {
        name: String::from("vault-setup-1.1.9.exe"),
        sha256: "0a".repeat(32),
        size: LARGEST,
    }
}

fn manifest_with(platform: &str, asset: Asset) -> Manifest {
    Manifest {
        version: String::from("1.1.9"),
        published_at: String::from("2026-12-24T03:04:05Z"),
        assets: BTreeMap::from([(platform.to_owned(), asset)]),
    }
}

fn manifest() -> Manifest {
    manifest_with("windows-amd64", asset())
}

fn named(name: &str) -> Manifest {
    let asset = Asset {
        name: name.to_owned(),
        ..asset()
    };
    manifest_with("windows-amd64", asset)
}

fn of_the_version(version: &str) -> Manifest {
    Manifest {
        version: version.to_owned(),
        ..manifest()
    }
}

fn sized(size: i64) -> Manifest {
    manifest_with("windows-amd64", Asset { size, ..asset() })
}

fn summed(sha256: &str) -> Manifest {
    let asset = Asset {
        sha256: sha256.to_owned(),
        ..asset()
    };
    manifest_with("windows-amd64", asset)
}

fn enveloped(manifest: &[u8], signature: &[u8]) -> Vec<u8> {
    serde_json::to_vec(&Envelope {
        manifest: BASE64_STANDARD.encode(manifest),
        signature: BASE64_STANDARD.encode(signature),
    })
    .unwrap()
}

fn signed_whatever_it_is(manifest: &[u8], key: &PrivateKey) -> Vec<u8> {
    enveloped(manifest, &key.signature_of(&signed_text(manifest)))
}

fn parts_of(envelope: &str) -> [Vec<u8>; 2] {
    let envelope: Envelope = serde_json::from_str(envelope).unwrap();
    [envelope.manifest, envelope.signature].map(|part| BASE64_STANDARD.decode(part).unwrap())
}

fn with_another_byte(bytes: &[u8]) -> Vec<u8> {
    let mut changed = bytes.to_vec();
    changed[10] ^= 1;
    changed
}

#[test]
fn a_signed_manifest_is_read_as_it_was_written() {
    let key = PrivateKey::new().unwrap();

    let envelope = manifest().signed(&key).unwrap();

    let read = Manifest::proven(envelope.as_bytes(), &key.public_key()).unwrap();
    assert_eq!(read, manifest());
    assert_eq!(read.file_for("windows-amd64").unwrap(), &asset());
    assert_eq!(
        read.file_for("darwin-arm64").unwrap_err().to_string(),
        "1.1.9 에는 이 플랫폼(darwin-arm64)용 파일이 없습니다"
    );
}

#[test]
fn a_manifest_that_the_tool_in_go_signed_is_taken() {
    let key = PublicKey::read("iTtKasMFja+7G3aiGDY9OlT9ssBRHWtFtN8OLVcC+co=").unwrap();

    let manifest = Manifest::proven(MADE_BY_GO, &key).unwrap();

    assert_eq!(manifest.version, "1.1.9");
    assert_eq!(manifest.assets.len(), 3);
    for (platform, name, file) in [
        (
            "darwin-arm64",
            "vault-1.1.9-darwin-arm64.tar.gz",
            "the bundle for darwin-arm64",
        ),
        (
            "darwin-amd64",
            "vault-1.1.9-darwin-amd64.tar.gz",
            "the bundle for darwin-amd64",
        ),
        ("windows-amd64", "vault-setup-1.1.9.exe", "the installer"),
    ] {
        let asset = manifest.file_for(platform).unwrap();
        let mut sum = Sum::default();
        sum.write_all(file.as_bytes()).unwrap();
        assert_eq!(asset.name, name);
        assert!(asset.prove(sum).is_ok(), "{platform}");
    }
}

#[test]
fn a_manifest_that_the_key_did_not_sign_as_it_is_is_refused() {
    let key = PrivateKey::new().unwrap();
    let [manifest, signature] = parts_of(&manifest().signed(&key).unwrap());
    let another_key = PrivateKey::new().unwrap();

    for (fault, envelope) in [
        (
            "manifest",
            enveloped(&with_another_byte(&manifest), &signature),
        ),
        (
            "signature",
            enveloped(&manifest, &with_another_byte(&signature)),
        ),
        ("key", signed_whatever_it_is(&manifest, &another_key)),
        (
            "text before it",
            enveloped(&manifest, &key.signature_of(&manifest)),
        ),
    ] {
        assert!(
            matches!(
                Manifest::proven(&envelope, &key.public_key()),
                Err(Failure::NotProven)
            ),
            "{fault}"
        );
    }
}

#[test]
fn a_text_that_is_no_envelope_is_refused() {
    let key = PrivateKey::new().unwrap();
    let signature = key.signature_of(b"");
    let longest = [
        manifest().signed(&key).unwrap().as_bytes(),
        &b" ".repeat(LONGEST_ENVELOPE),
    ]
    .concat();

    for (envelope, sentence) in [
        (longest[..=LONGEST_ENVELOPE].to_vec(), "너무 큽니다 (65537"),
        (b"<html>".to_vec(), "올바른 JSON 이 아닙니다"),
        (b"{}".to_vec(), "manifest 가 base64"),
        (br#"{"manifest":"!"}"#.to_vec(), "manifest 가 base64"),
        (enveloped(b"", &signature), "manifest 가 base64"),
        (
            enveloped(b"{}", &signature[..10]),
            "signature 가 올바르지 않습니다",
        ),
        (
            signed_whatever_it_is(b"no json", &key),
            "서명된 매니페스트가 올바른 JSON 이 아닙니다",
        ),
        (signed_whatever_it_is(b"[]", &key), "꼴이 아닙니다: \"\""),
    ] {
        let failure = Manifest::proven(&envelope, &key.public_key()).unwrap_err();

        assert!(failure.to_string().contains(sentence), "{failure}");
    }
    assert!(Manifest::proven(&longest[..LONGEST_ENVELOPE], &key.public_key()).is_ok());
}

#[test]
fn a_signed_manifest_of_another_form_is_refused() {
    let key = PrivateKey::new().unwrap();
    for (faulty, sentence) in [
        (named("../vault"), "이름이 올바르지 않습니다"),
        (named("a..exe"), "이름이 올바르지 않습니다"),
        (named(".exe"), "이름이 올바르지 않습니다"),
        (named(&"a".repeat(129)), "이름이 올바르지 않습니다"),
        (named("latest.json"), "쓸 수 없습니다"),
        (named("Apply.LOG"), "쓸 수 없습니다"),
        (named("setup.log"), "쓸 수 없습니다"),
        (named("osascript.log"), "쓸 수 없습니다"),
        (named("sudo.log"), "쓸 수 없습니다"),
        (named("handed-over"), "쓸 수 없습니다"),
        (named("bundle"), "쓸 수 없습니다"),
        (
            Manifest {
                published_at: String::from("yesterday"),
                ..manifest()
            },
            "RFC3339 가 아닙니다: \"yesterday\"",
        ),
        (manifest_with("macOS", asset()), "플랫폼 이름"),
        (
            Manifest {
                assets: BTreeMap::new(),
                ..manifest()
            },
            "파일이 없습니다",
        ),
        (summed(&"0A".repeat(32)), "소문자 16진수가 아닙니다"),
        (summed(&"0".repeat(63)), "소문자 16진수가 아닙니다"),
        (sized(0), "크기가 올바르지 않습니다: 0"),
        (sized(LARGEST + 1), "크기가 올바르지 않습니다: 209715201"),
        (of_the_version("dev"), "꼴이 아닙니다: \"dev\""),
        (of_the_version("1.1"), "꼴이 아닙니다: \"1.1\""),
        (of_the_version("1.1.9.1"), "꼴이 아닙니다: \"1.1.9.1\""),
        (
            of_the_version("1.1.1000000000"),
            "꼴이 아닙니다: \"1.1.1000000000\"",
        ),
    ] {
        let written = serde_json::to_vec(&faulty).unwrap();

        let read = Manifest::proven(&signed_whatever_it_is(&written, &key), &key.public_key());

        let failure = read.unwrap_err().to_string();
        assert!(failure.contains(sentence), "{failure}");
        assert_eq!(faulty.signed(&key).unwrap_err().to_string(), failure);
    }
}

#[test]
fn a_signed_manifest_that_lacks_a_field_is_refused() {
    let key = PrivateKey::new().unwrap();
    let whole = String::from_utf8(serde_json::to_vec(&manifest()).unwrap()).unwrap();
    for field in ["version", "publishedAt", "name", "sha256", "size"] {
        let without_it = whole.replace(&format!("\"{field}\":"), "\"later\":");
        assert_ne!(without_it, whole);

        let envelope = signed_whatever_it_is(without_it.as_bytes(), &key);

        assert!(
            Manifest::proven(&envelope, &key.public_key()).is_err(),
            "{field}"
        );
    }
}

#[test]
fn a_file_for_a_further_platform_is_held_to_the_form_of_each_file() {
    let key = PrivateKey::new().unwrap();
    let too_large = Asset {
        size: LARGEST + 1,
        ..asset()
    };
    let manifest = Manifest {
        assets: BTreeMap::from([
            (String::from("windows-amd64"), asset()),
            (String::from("windows-arm64"), too_large),
        ]),
        ..manifest()
    };
    let written = serde_json::to_vec(&manifest).unwrap();

    let read = Manifest::proven(&signed_whatever_it_is(&written, &key), &key.public_key());

    assert!(matches!(read, Err(Failure::NotASize(..))));
}

#[test]
fn a_platform_is_two_words_with_a_hyphen_between_them() {
    assert!(is_a_platform("windows-arm64"));
    for text in ["", "macOS", "darwin", "darwin-", "-arm64", "darwin-arm-64"] {
        assert!(!is_a_platform(text), "{text}");
    }
}
