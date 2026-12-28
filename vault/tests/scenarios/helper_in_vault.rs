#![cfg(test)]

use crate::computer_with_keys::{pipe_that_holds, ComputerWithKeys, NAME_OF_THE_HELPER};
use crate::connecting_the_commands::{files_under, parts_of_8_characters};
use crate::mac_with_commands::{
    answered_to, connect, offer_for, wrapped_for, write_a_program, Answered, Mac, DEVICE, KEYS,
    NAME_OF_THE_WRAPPING, PERSON, QUESTION_KEY, STATUS,
};
use crate::support::{output_of, refusal, said_by, said_with, Said, World, PROGRAM};
use aws_lc_rs::agreement::{PrivateKey, ECDH_P256};
use aws_lc_rs::signature::{UnparsedPublicKey, ECDSA_P256_SHA256_FIXED};
use base64::prelude::{Engine, BASE64_STANDARD, BASE64_STANDARD_NO_PAD, BASE64_URL_SAFE_NO_PAD};
use serde::Deserialize;
use std::collections::BTreeSet;
use std::env::consts::ARCH;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::Command;

const LINE_OF_A_MISUSE: &str = "usage: make | agree | make-asking-keys | sign | open\n";
const BYTES_OF_A_PUBLIC_KEY: usize = 65;
const BYTES_OF_A_PRIVATE_KEY: usize = 32;
const PROGRAM_THAT_OPENS_HANDLES: &str = r#"import CryptoKit
import Foundation

enum Failure: Error {
  case theHandleIsNotBase64
}

do {
  for handle in CommandLine.arguments.dropFirst() {
    guard let bytes = Data(base64Encoded: handle) else {
      throw Failure.theHandleIsNotBase64
    }
    let key = try SecureEnclave.P256.KeyAgreement.PrivateKey(dataRepresentation: bytes)
    print(key.publicKey.x963Representation.base64EncodedString())
  }
} catch {
  FileHandle.standardError.write(Data("\(error)\n".utf8))
  exit(1)
}
"#;
const PROCESSORS: [&str; 2] = ["aarch64", "x86_64"];

fn said_of(option: &str) -> String {
    let output = output_of(Command::new("/usr/bin/otool").arg(option).arg(PROGRAM));
    assert!(output.status.success());
    String::from_utf8(output.stdout).unwrap()
}

#[test]
fn a_word_that_is_no_act_of_the_helper_ends_with_the_names_of_the_acts() {
    let world = World::new();
    for words in [
        &["part", "presence"][..],
        &["part", "presence", "show"],
        &["part", "presence", "Make"],
    ] {
        assert_eq!(
            said_by(&mut world.command(words)),
            Said {
                status: 2,
                output: String::new(),
                error: LINE_OF_A_MISUSE.to_owned(),
            },
            "{words:?}"
        );
    }
}

#[test]
fn each_act_that_takes_a_request_refuses_one_that_is_not_of_the_form() {
    let world = World::new();
    for act in ["agree", "sign", "open"] {
        for request in ["", "no JSON\n", "{}"] {
            let said = said_with(
                pipe_that_holds(request),
                &mut world.command(&["part", "presence", act]),
            );

            assert_eq!((said.status, said.output.as_str()), (2, ""), "{act}");
            assert!(
                said.error
                    .starts_with("the request is not the JSON that the act takes: "),
                "{act}: {}",
                said.error
            );
        }
    }
}

#[test]
fn other_first_words_reach_no_act_of_the_helper_and_leave_the_input_unread() {
    let world = World::new();
    for (words, unknown) in [
        (&["presence", "sign"][..], "presence"),
        (&["part", "Presence", "sign"], "part"),
        (&["Part", "presence", "sign"], "Part"),
        (&["other", "part", "presence", "sign"], "other"),
    ] {
        let mut input = pipe_that_holds("a text");

        let said = said_with(input.try_clone().unwrap(), &mut world.command(words));

        let mut left = String::new();
        input.read_to_string(&mut left).unwrap();
        assert_eq!(left, "a text", "{words:?}");
        assert_eq!(
            said,
            refusal(
                64,
                &format!("알 수 없는 명령 \"{unknown}\". vault help 를 보세요.")
            ),
            "{words:?}"
        );
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct MadeKey {
    key: String,
    public_key: String,
}

#[derive(Deserialize)]
struct MadeAskingKeys {
    encryption: MadeKey,
    signature: MadeKey,
}

#[test]
#[ignore = "needs a Secure Enclave"]
fn a_public_key_of_the_peer_that_is_none_is_refused_before_a_presence_is_asked() {
    let world = World::new();
    let made = key_that_asks_a_person_of(&world);
    let asking = asking_keys_of(&world);
    let no_public_key = BASE64_STANDARD.encode([0; 65]);
    for (act, request) in [
        (
            "agree",
            format!(
                r#"{{"key":"{}","publicKeyOfThePeer":"{no_public_key}","reason":"a reason"}}"#,
                made.key
            ),
        ),
        (
            "open",
            format!(
                r#"{{"key":"{}","publicKeyOfThePeer":"{no_public_key}","salt":"","info":"","sealed":"","associatedData":""}}"#,
                asking.encryption.key
            ),
        ),
    ] {
        let said = said_with(
            pipe_that_holds(&request),
            &mut world.command(&["part", "presence", act]),
        );

        assert_eq!((said.status, said.output.as_str()), (2, ""), "{act}");
        assert!(
            said.error
                .starts_with("the public key of the peer is no P-256 key: "),
            "{act}: {}",
            said.error
        );
    }
}

fn said_of_the_act((world, act): (&World, &str), request: &str) -> Said {
    said_with(
        pipe_that_holds(request),
        &mut world.command(&["part", "presence", act]),
    )
}

fn line_of_the_act(world_and_act: (&World, &str), request: &str) -> String {
    let said = said_of_the_act(world_and_act, request);
    assert_eq!((said.status, said.error.as_str()), (0, ""));
    assert_eq!(said.output.lines().count(), 1, "{}", said.output);
    said.output
}

fn key_that_asks_a_person_of(world: &World) -> MadeKey {
    serde_json::from_str(&line_of_the_act((world, "make"), "")).unwrap()
}

fn asking_keys_of(world: &World) -> MadeAskingKeys {
    serde_json::from_str(&line_of_the_act((world, "make-asking-keys"), "")).unwrap()
}

fn signature_of(world: &World, key: &MadeKey, text: &str) -> Vec<u8> {
    #[derive(Deserialize)]
    struct Signed {
        signature: String,
    }
    let request = format!(r#"{{"key":"{}","text":"{text}"}}"#, key.key);
    let signed: Signed = serde_json::from_str(&line_of_the_act((world, "sign"), &request)).unwrap();
    BASE64_STANDARD.decode(signed.signature).unwrap()
}

fn assert_signs_under_its_public_key(world: &World, key: &MadeKey) {
    let text = b"a text of the test";
    let signature = signature_of(world, key, &BASE64_STANDARD.encode(text));
    let public_key = BASE64_STANDARD.decode(&key.public_key).unwrap();
    UnparsedPublicKey::new(&ECDSA_P256_SHA256_FIXED, public_key)
        .verify(text, &signature)
        .unwrap();
}

fn request_to_open(key: &MadeKey, wrapped: &str) -> String {
    let own = BASE64_STANDARD.decode(&key.public_key).unwrap();
    let wrapped = BASE64_URL_SAFE_NO_PAD.decode(wrapped).unwrap();
    let (peer, sealed) = wrapped[1..].split_at(BYTES_OF_A_PUBLIC_KEY);
    let [peer, salt, info, sealed, associated_data] = [
        peer,
        &[peer, &own].concat(),
        NAME_OF_THE_WRAPPING.as_bytes(),
        sealed,
        [NAME_OF_THE_WRAPPING, PERSON, DEVICE].join("\n").as_bytes(),
    ]
    .map(|bytes| BASE64_STANDARD.encode(bytes));
    format!(
        r#"{{"key":"{}","publicKeyOfThePeer":"{peer}","salt":"{salt}","info":"{info}","sealed":"{sealed}","associatedData":"{associated_data}"}}"#,
        key.key
    )
}

fn assert_opens_what_was_wrapped(world: &World, key: &MadeKey, wrapped: &str) {
    #[derive(Deserialize)]
    struct Opened {
        opened: String,
    }
    let line = line_of_the_act((world, "open"), &request_to_open(key, wrapped));
    let opened: Opened = serde_json::from_str(&line).unwrap();
    assert_eq!(opened.opened, BASE64_STANDARD.encode(QUESTION_KEY));
}

fn assert_opens_what_is_sealed_to_its_public_key(world: &World, key: &MadeKey) {
    let public_key = BASE64_STANDARD.decode(&key.public_key).unwrap();
    let public_key = BASE64_URL_SAFE_NO_PAD.encode(public_key);
    assert_opens_what_was_wrapped(world, key, &wrapped_for(&public_key, PERSON, DEVICE));
}

#[test]
#[ignore = "needs a Secure Enclave"]
fn the_keys_that_ask_no_person_sign_a_text_and_open_a_sealed_one() {
    let world = World::new();

    let keys = asking_keys_of(&world);

    assert_signs_under_its_public_key(&world, &keys.signature);
    assert_opens_what_is_sealed_to_its_public_key(&world, &keys.encryption);
}

#[test]
#[ignore = "needs a Secure Enclave"]
fn a_text_is_taken_in_the_base64_with_plus_and_slash_alone() {
    let world = World::new();
    let key = asking_keys_of(&world).signature;
    let public_key = BASE64_STANDARD.decode(&key.public_key).unwrap();

    let signature = signature_of(&world, &key, "+/8=");
    let of_the_other_alphabet = said_of_the_act(
        (&world, "sign"),
        &format!(r#"{{"key":"{}","text":"-_8="}}"#, key.key),
    );

    assert_eq!(signature.len(), 64);
    UnparsedPublicKey::new(&ECDSA_P256_SHA256_FIXED, public_key)
        .verify(&[0xfb, 0xff], &signature)
        .unwrap();
    assert_eq!(of_the_other_alphabet.status, 2);
    assert_eq!(of_the_other_alphabet.output, "");
}

#[test]
#[ignore = "needs a Secure Enclave"]
fn a_word_after_an_act_of_the_helper_changes_nothing() {
    let world = World::new();

    let said = said_by(&mut world.command(&["part", "presence", "make-asking-keys", "x"]));

    assert_eq!((said.status, said.error.as_str()), (0, ""));
    let keys: MadeAskingKeys = serde_json::from_str(&said.output).unwrap();
    assert_signs_under_its_public_key(&world, &keys.signature);
    assert_opens_what_is_sealed_to_its_public_key(&world, &keys.encryption);
}

fn public_keys_of_the_handles(world: &World, keys: &[MadeKey]) -> Vec<String> {
    let source = world.folder.join("main.swift");
    let program = world.folder.join("opens-handles");
    fs::write(&source, PROGRAM_THAT_OPENS_HANDLES).unwrap();
    let compiled = said_by(
        Command::new("swiftc")
            .args(["-swift-version", "6", "-o"])
            .args([&program, &source]),
    );
    assert_eq!(compiled.status, 0, "{}", compiled.error);
    let opened = said_by(Command::new(program).args(keys.iter().map(|key| &key.key)));
    assert_eq!(opened.status, 0, "{}", opened.error);
    opened.output.lines().map(str::to_owned).collect()
}

#[test]
#[ignore = "needs a Secure Enclave"]
fn each_key_of_the_helper_is_a_new_one_that_its_handle_opens() {
    let world = World::new();
    let made = [&world; 2].map(key_that_asks_a_person_of);
    let asking = [&world; 2].map(asking_keys_of);

    let public_keys_of_the_made = public_keys_of_the_handles(&world, &made);

    let written: Vec<&str> = made.iter().map(|key| key.public_key.as_str()).collect();
    assert_eq!(public_keys_of_the_made, written);
    for keys in &asking {
        assert_signs_under_its_public_key(&world, &keys.signature);
        assert_opens_what_is_sealed_to_its_public_key(&world, &keys.encryption);
    }
    let of_the_asking = asking
        .iter()
        .flat_map(|keys| [&keys.encryption, &keys.signature])
        .map(|key| key.public_key.as_str());
    let different: BTreeSet<&str> = written.into_iter().chain(of_the_asking).collect();
    assert_eq!(different.len(), 6);
}

#[test]
#[ignore = "needs a Secure Enclave"]
fn a_value_that_does_not_open_leaves_no_part_of_it_in_the_output() {
    let computer = ComputerWithKeys::without_the_helper();
    let request = computer.world.folder.join("request-to-open");
    write_a_program(
        &computer.helper(),
        &format!(
            r#"if [ "$1" = open ]; then tee '{request}' | '{vault}' part presence open; else exec '{vault}' part presence "$@"; fi"#,
            request = request.display(),
            vault = computer.vault().display()
        ),
    );
    computer.add_a_value("records");
    let request = fs::read_to_string(request).unwrap();
    let (before, after) = request.split_once(r#""associatedData":""#).unwrap();
    let (_associated_data, after) = after.split_once('"').unwrap();
    let another = BASE64_STANDARD.encode("other authenticated data");
    let of_another_key = format!(r#"{before}"associatedData":"{another}"{after}"#);

    let opened = said_of_the_act((&computer.world, "open"), &request);
    let refused = said_of_the_act((&computer.world, "open"), &of_another_key);

    let value = "the value";
    let in_base64 = BASE64_STANDARD.encode(value);
    assert_eq!(opened.status, 0, "{}", opened.error);
    assert!(opened.output.contains(&in_base64), "{}", opened.output);
    assert_eq!((refused.status, refused.output.as_str()), (4, ""));
    assert_ne!(refused.error, "");
    for part in [value, &in_base64].map(parts_of_8_characters).concat() {
        assert!(!refused.error.contains(&part), "{}", refused.error);
    }
}

#[test]
#[ignore = "needs a Secure Enclave and a screen that is not locked"]
fn a_key_that_is_none_ends_with_1_and_a_text_for_another_key_with_4_and_no_locked_screen_is_named()
{
    let world = World::new();
    let [own, another] = [&world; 2].map(|world| asking_keys_of(world).encryption);
    let public_key = BASE64_STANDARD.decode(&another.public_key).unwrap();
    let wrapped = wrapped_for(&BASE64_URL_SAFE_NO_PAD.encode(public_key), PERSON, DEVICE);
    let no_key = BASE64_STANDARD.encode("no handle of this Mac");
    let to_sign = format!(r#"{{"key":"{no_key}","text":"dGV4dA=="}}"#);

    let signed = said_of_the_act((&world, "sign"), &to_sign);
    let opened = said_of_the_act((&world, "open"), &request_to_open(&own, &wrapped));

    for (said, status) in [(signed, 1), (opened, 4)] {
        assert_eq!((said.status, said.output.as_str()), (status, ""));
        assert_ne!(said.error, "");
        assert!(!said.error.contains("locked"), "{}", said.error);
    }
}

fn mac_whose_helper_is_in_vault() -> Mac {
    let mac = Mac::new();
    let helper = mac.programs.join(NAME_OF_THE_HELPER);
    fs::remove_file(&helper).unwrap();
    write_a_program(
        &helper,
        &format!("exec '{}' part presence \"$@\"", mac.vault().display()),
    );
    mac
}

#[test]
#[ignore = "needs a Secure Enclave"]
fn the_two_handles_of_a_connection_are_the_keys_of_the_enclave_that_the_extension_was_given() {
    let mac = mac_whose_helper_is_in_vault();
    let mut host = mac.host();
    let given = answered_to(&mut host, KEYS);
    let offer = offer_for(&given);
    let answered = connect(&mut host, &offer);
    assert!(answered.ok, "{answered:?}");
    let kept = mac.connection().keys;

    let [encryption, signature] = [
        (kept.encryption, given.encryption_public_key),
        (kept.signature, given.signature_public_key),
    ]
    .map(|(kept, given)| MadeKey {
        key: kept.key,
        public_key: BASE64_STANDARD.encode(bytes_of_a_public_key(&given.unwrap())),
    });

    assert_opens_what_was_wrapped(&mac.world, &encryption, &offer.question_key);
    assert_signs_under_its_public_key(&mac.world, &signature);
}

fn bytes_of_a_public_key(given: &str) -> Vec<u8> {
    BASE64_URL_SAFE_NO_PAD.decode(given).unwrap()
}

fn bytes_written_in(text: &str) -> Vec<Vec<u8>> {
    let text = text.replace("\\/", "/");
    let is_of_base64 = |each: char| each.is_ascii_alphanumeric() || "+/-_".contains(each);
    let words = text.split(|each| !is_of_base64(each));
    words
        .flat_map(|word| {
            [BASE64_STANDARD_NO_PAD, BASE64_URL_SAFE_NO_PAD].map(|alphabet| alphabet.decode(word))
        })
        .filter_map(Result::ok)
        .chain([text.as_bytes().to_vec()])
        .collect()
}

fn holds_a_private_key_of((given, text): (&Answered, &str)) -> bool {
    let public_keys = [&given.encryption_public_key, &given.signature_public_key]
        .map(|given| bytes_of_a_public_key(given.as_ref().unwrap()));
    let is_the_private_key = |scalar: &[u8]| {
        PrivateKey::from_private_key(&ECDH_P256, scalar)
            .and_then(|key| Ok(key.compute_public_key()?))
            .is_ok_and(|own| public_keys.iter().any(|given| given == own.as_ref()))
    };
    bytes_written_in(text).iter().any(|bytes| {
        bytes
            .windows(BYTES_OF_A_PRIVATE_KEY)
            .any(is_the_private_key)
    })
}

#[test]
#[ignore = "needs a Secure Enclave"]
fn nothing_that_vault_writes_prints_or_sends_holds_a_private_key_of_the_connection() {
    let mac = mac_whose_helper_is_in_vault();
    let mut host = mac.host_that_answers();
    let vault = mac.programs.join("vault");
    let real = mac.programs.join("real-vault");
    let printed = mac.world.folder.join("printed");
    fs::rename(&vault, &real).unwrap();
    write_a_program(
        &vault,
        &format!(
            "'{real}' \"$@\" 2>> '{printed}' | tee -a '{printed}'",
            real = real.display(),
            printed = printed.display()
        ),
    );
    let texts_of_the_files = || -> Vec<String> {
        files_under(&mac.world.folder)
            .into_iter()
            .filter(|file| !file.starts_with(&mac.programs))
            .map(|file| fs::read_to_string(file).unwrap())
            .collect()
    };

    let keys = host.ask_for_the_text(KEYS);
    let given: Answered = serde_json::from_str(&keys).unwrap();
    let mut texts = texts_of_the_files();
    let offer = serde_json::to_string(&offer_for(&given)).unwrap();
    let connected = host.ask_for_the_text(&offer);
    let status = host.ask_for_the_text(STATUS);
    texts.extend(texts_of_the_files());
    texts.extend([keys, offer, connected, status, host.end().error]);

    let handle = mac.connection().keys.signature.key;
    assert!(fs::read_to_string(printed)
        .unwrap()
        .replace("\\/", "/")
        .contains(&handle));
    for text in &texts {
        assert!(!holds_a_private_key_of((&given, text)), "{text}");
    }
    let (of_a_program, _host, given) = Mac::connected();
    let connection = String::from_utf8(of_a_program.bytes_of_the_connection()).unwrap();
    assert!(holds_a_private_key_of((&given, &connection)));
}

fn vaults_built_for_both_processors() -> (World, [PathBuf; 2]) {
    let world = World::new();
    let target = world.folder.join("target");
    let vaults = PROCESSORS.map(|processor| {
        let built = Command::new(env!("CARGO"))
            .args(["build", "--locked", "--quiet", "--package", "vault"])
            .arg("--manifest-path")
            .arg(concat!(env!("CARGO_MANIFEST_DIR"), "/Cargo.toml"))
            .arg("--target-dir")
            .arg(&target)
            .args(["--target", &format!("{processor}-apple-darwin")])
            .status()
            .unwrap();
        assert!(built.success(), "{processor}");
        let folder = world.folder.join(processor);
        fs::create_dir(&folder).unwrap();
        let vault = folder.join("vault");
        fs::copy(
            target.join(format!("{processor}-apple-darwin/debug/vault")),
            &vault,
        )
        .unwrap();
        vault
    });
    fs::remove_dir_all(target).unwrap();
    (world, vaults)
}

#[test]
#[ignore = "needs a Secure Enclave, Rosetta and the standard library of Rust for both processors"]
fn a_vault_of_each_processor_does_the_acts_of_the_helper_in_a_folder_of_its_own() {
    let (world, vaults) = vaults_built_for_both_processors();
    let part_of = |vault: &Path, words: &[&str]| {
        let mut command = Command::new(vault);
        world.surround(&mut command);
        said_with(
            pipe_that_holds(""),
            command.args(["part", "presence"]).args(words),
        )
    };
    for (vault, processor) in vaults.iter().zip(PROCESSORS) {
        let without_an_act = part_of(vault, &[]);
        assert_eq!(
            (without_an_act.status, without_an_act.error.as_str()),
            (2, LINE_OF_A_MISUSE),
            "{processor}"
        );
        for act in ["agree", "sign", "open"] {
            let said = part_of(vault, &[act]);
            assert_eq!(said.status, 2, "{processor} {act}");
            assert!(
                said.error
                    .starts_with("the request is not the JSON that the act takes: "),
                "{processor} {act}: {}",
                said.error
            );
        }
        if processor == ARCH {
            let [made, asking] = ["make", "make-asking-keys"].map(|act| part_of(vault, &[act]));
            assert_eq!((made.status, asking.status), (0, 0));
            let made: MadeKey = serde_json::from_str(&made.output).unwrap();
            let asking: MadeAskingKeys = serde_json::from_str(&asking.output).unwrap();
            for key in [made, asking.encryption, asking.signature] {
                assert_ne!(key.key, "");
                let public_key = BASE64_STANDARD.decode(key.public_key).unwrap();
                assert_eq!(public_key.len(), BYTES_OF_A_PUBLIC_KEY);
            }
        }
    }
}

#[test]
fn the_program_is_built_for_macos_11_with_the_swift_of_macos() {
    let commands = said_of("-l");
    let lowest: Vec<&str> = commands
        .lines()
        .filter_map(|line| line.trim().strip_prefix("minos "))
        .collect();

    assert_eq!(lowest, ["11.0"]);
    let libraries = said_of("-L");
    assert!(libraries.contains("/usr/lib/swift/libswiftCore.dylib"));
    assert!(!libraries.contains("@rpath"), "{libraries}");
}
