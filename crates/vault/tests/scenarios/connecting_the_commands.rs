#![cfg(test)]

use crate::computer_with_keys::NAME_OF_THE_HELPER;
use crate::host_process::{HostProcess, ORIGIN};
use crate::mac_with_commands::{
    answered_to, connect, forget, offer_for, opened_with, output_with, wrapped_for,
    write_a_program, Answered, Mac, Offer, DEVICE, KEYS, PERSON, QUESTION_KEY, SERVER, STATUS,
};
use crate::support::names_in;
use aws_lc_rs::signature::{UnparsedPublicKey, ECDSA_P256_SHA256_FIXED};
use base64::prelude::{Engine, BASE64_STANDARD, BASE64_URL_SAFE_NO_PAD};
use std::env;
use std::fs;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use vault_file::hexadecimal::hexadecimal_of;

const ANOTHER_SERVER: &str = "https://vault.another.example:8443";
const ANOTHER_PERSON: &str = "aaaaaaaa-0000-4000-8000-000000000002";
pub const ANOTHER_DEVICE: &str = "bbbbbbbb-0000-4000-8000-000000000002";
const BYTES_OF_A_PUBLIC_KEY: usize = 65;
const START_OF_AN_UNCOMPRESSED_POINT: u8 = 4;

pub fn status_with(connection: [Option<&str>; 3]) -> Answered {
    let [server, person, device] = connection.map(|value| value.map(str::to_owned));
    Answered {
        ok: true,
        installed: Some(true),
        server,
        person,
        device,
        ..Answered::default()
    }
}

fn connection_of_the_tests() -> Answered {
    status_with([Some(SERVER), Some(PERSON), Some(DEVICE)])
}

pub fn bad_request() -> Answered {
    Answered {
        error: Some(String::from("bad-request")),
        ..Answered::default()
    }
}

pub fn success() -> Answered {
    Answered {
        ok: true,
        ..Answered::default()
    }
}

fn public_keys_of(keys: &Answered) -> [String; 2] {
    [
        keys.encryption_public_key.clone().unwrap(),
        keys.signature_public_key.clone().unwrap(),
    ]
}

pub fn files_under(folder: &Path) -> Vec<PathBuf> {
    fs::read_dir(folder)
        .unwrap()
        .map(|found| found.unwrap().path())
        .flat_map(|path| {
            if path.is_dir() {
                files_under(&path)
            } else {
                vec![path]
            }
        })
        .collect()
}

#[test]
fn a_mac_that_is_connected_gives_its_connection_and_one_that_is_not_gives_null() {
    let (_mac, mut host, _keys) = Mac::connected();
    let another = Mac::new();

    let text_of_the_other = another.host().ask_for_the_text(STATUS);

    assert_eq!(answered_to(&mut host, STATUS), connection_of_the_tests());
    assert_eq!(
        text_of_the_other,
        r#"{"ok":true,"installed":true,"server":null,"person":null,"device":null}"#
    );
}

#[test]
fn each_request_gives_two_new_public_keys_and_leaves_the_connection() {
    let (mac, mut host, _keys) = Mac::connected();
    let connection = mac.bytes_of_the_connection();

    let first = public_keys_of(&answered_to(&mut host, KEYS));
    let second = public_keys_of(&answered_to(&mut host, KEYS));

    let mut public_keys = [first, second].concat();
    for public_key in &public_keys {
        let bytes = BASE64_URL_SAFE_NO_PAD.decode(public_key).unwrap();
        assert_eq!(bytes.len(), BYTES_OF_A_PUBLIC_KEY);
        assert_eq!(bytes[0], START_OF_AN_UNCOMPRESSED_POINT);
        assert_eq!(wrapped_for(public_key, PERSON, DEVICE).len(), 168);
    }
    public_keys.sort();
    public_keys.dedup();
    assert_eq!(public_keys.len(), 4);
    assert_eq!(mac.bytes_of_the_connection(), connection);
}

#[test]
fn a_key_that_was_wrapped_for_keys_that_a_further_request_replaced_is_refused() {
    let mac = Mac::new();
    let mut host = mac.host();
    let first = answered_to(&mut host, KEYS);
    let second = answered_to(&mut host, KEYS);

    let with_the_first = connect(&mut host, &offer_for(&first));
    let with_the_second = connect(&mut host, &offer_for(&second));

    assert_eq!(with_the_first, bad_request());
    assert_eq!(with_the_second, success());
}

#[test]
fn the_keys_are_those_of_the_helper_beside_vault_and_not_of_one_in_the_path() {
    let mac = Mac::new();
    let [first, second, third, fourth] = {
        let mut host = mac.host();
        let known = answered_to(&mut host, KEYS);
        let others = answered_to(&mut host, KEYS);
        let [first, second] = public_keys_of(&known);
        let [third, fourth] = public_keys_of(&others);
        [first, second, third, fourth]
    };
    let in_the_path = mac.world.folder.join("path");
    fs::create_dir(&in_the_path).unwrap();
    for (folder, encryption, signature) in [
        (&mac.programs, &first, &second),
        (&in_the_path, &third, &fourth),
    ] {
        let [encryption, signature] = [encryption, signature]
            .map(|key| BASE64_STANDARD.encode(BASE64_URL_SAFE_NO_PAD.decode(key).unwrap()));
        write_a_program(
            &folder.join("vault-key-presence"),
            &format!(
                r#"echo '{{"encryption":{{"key":"","publicKey":"{encryption}"}},"signature":{{"key":"","publicKey":"{signature}"}}}}'"#
            ),
        );
    }
    let mut started = Command::new(mac.programs.join("vault"));
    mac.world.surround(&mut started);
    let path = format!("{}:{}", in_the_path.display(), env::var("PATH").unwrap());

    let answered = answered_to(
        &mut HostProcess::started_by(started.env("PATH", path).arg(ORIGIN)),
        KEYS,
    );

    assert_eq!(public_keys_of(&answered), [first, second]);
}

#[test]
fn a_second_connection_takes_the_place_of_the_first_and_its_keys_work() {
    let (mac, mut host, _keys) = Mac::connected();
    let after_the_first = answered_to(&mut host, STATUS);
    let keys = answered_to(&mut host, KEYS);
    let [encryption, signature] = public_keys_of(&keys);
    let second = Offer {
        server: ANOTHER_SERVER.to_owned(),
        person: ANOTHER_PERSON.to_owned(),
        device: ANOTHER_DEVICE.to_owned(),
        question_key: wrapped_for(&encryption, ANOTHER_PERSON, ANOTHER_DEVICE),
        ..offer_for(&keys)
    };

    let answered = connect(&mut host, &second);

    let kept = mac.connection();
    let text = b"a text of the test";
    assert_eq!(after_the_first, connection_of_the_tests());
    assert_eq!(answered, success());
    assert_eq!(
        answered_to(&mut host, STATUS),
        status_with([
            Some(ANOTHER_SERVER),
            Some(ANOTHER_PERSON),
            Some(ANOTHER_DEVICE)
        ])
    );
    assert_eq!(kept.question_key, second.question_key);
    assert_eq!(
        opened_with(&kept.keys.encryption.key, &second),
        QUESTION_KEY
    );
    UnparsedPublicKey::new(
        &ECDSA_P256_SHA256_FIXED,
        BASE64_URL_SAFE_NO_PAD.decode(signature).unwrap(),
    )
    .verify(text, &mac.signature_with(&kept.keys.signature.key, text))
    .unwrap();
}

#[test]
fn a_connection_that_could_not_be_used_is_refused_and_the_one_before_stays() {
    let (mac, mut host, keys_of_the_connection) = Mac::connected();
    let connection = mac.bytes_of_the_connection();
    let while_no_keys_wait = connect(
        &mut host,
        &Offer {
            question_key: mac.connection().question_key,
            ..offer_for(&keys_of_the_connection)
        },
    );
    let offer = offer_for(&answered_to(&mut host, KEYS));
    let with_a_person = |person: &str| Offer {
        person: person.to_owned(),
        ..offer.clone()
    };

    let refused = [
        Offer {
            server: String::from("http://vault.company.example"),
            ..offer.clone()
        },
        with_a_person(&PERSON.to_uppercase()),
        with_a_person("the person"),
        Offer {
            device: DEVICE.to_uppercase(),
            ..offer.clone()
        },
        Offer {
            question_key: offer_for(&keys_of_the_connection).question_key,
            ..offer.clone()
        },
    ]
    .map(|offer| connect(&mut host, &offer));

    assert_eq!(while_no_keys_wait, bad_request());
    for answered in refused {
        assert_eq!(answered, bad_request());
    }
    assert_eq!(mac.bytes_of_the_connection(), connection);
    assert_eq!(connect(&mut host, &offer), success());
}

#[test]
fn the_connection_and_the_keys_that_wait_are_files_of_their_owner_beside_the_settings() {
    const SETTINGS: &str = r#"{ "keyMinutes": 60 }"#;
    let mac = Mac::new();
    fs::create_dir_all(mac.folder_of_the_settings()).unwrap();
    let settings_file = mac.folder_of_the_settings().join("vault-key.json");
    fs::write(&settings_file, SETTINGS).unwrap();
    let owner = fs::metadata(&settings_file).unwrap().uid();
    let mode_and_owner = |file: PathBuf| {
        let found = fs::metadata(file).unwrap();
        (found.mode() & 0o777, found.uid())
    };
    let mut host = mac.host();

    let keys = answered_to(&mut host, KEYS);
    let of_the_waiting_keys = mode_and_owner(mac.waiting_keys_file());
    let files_while_the_keys_wait = names_in(&mac.folder_of_the_settings());
    connect(&mut host, &offer_for(&keys));
    let files_of_the_connected = names_in(&mac.folder_of_the_settings());
    let connection = mac.bytes_of_the_connection();
    let further_keys = answered_to(&mut host, KEYS);

    assert_eq!(of_the_waiting_keys, (0o600, owner));
    assert_eq!(
        files_while_the_keys_wait,
        [
            ".vault-key-connection.json.lock",
            "vault-key-waiting-keys.json",
            "vault-key.json"
        ]
    );
    assert_eq!(mode_and_owner(mac.connection_file()), (0o600, owner));
    assert_eq!(
        files_of_the_connected,
        [
            ".vault-key-connection.json.lock",
            "vault-key-connection.json",
            "vault-key.json"
        ]
    );
    assert!(further_keys.ok);
    assert_eq!(mode_and_owner(mac.waiting_keys_file()), (0o600, owner));
    assert_eq!(
        names_in(&mac.folder_of_the_settings()),
        [
            ".vault-key-connection.json.lock",
            "vault-key-connection.json",
            "vault-key-waiting-keys.json",
            "vault-key.json"
        ]
    );
    assert_eq!(mac.bytes_of_the_connection(), connection);
    assert_eq!(fs::read_to_string(settings_file).unwrap(), SETTINGS);
}

#[test]
fn no_argument_no_variable_and_no_other_file_holds_a_value_of_the_connection() {
    let mac = Mac::new();
    let given = mac.world.folder.join("given");
    let mut started = Command::new(mac.vault());
    mac.world.surround(started.env_clear());
    let mut host = HostProcess::started_by(started.arg(ORIGIN));
    assert_eq!(answered_to(&mut host, STATUS), status_with([None; 3]));
    for name in ["vault", "vault-key-presence"] {
        let program = mac.programs.join(name);
        let real = mac.programs.join(format!("real-{name}"));
        fs::rename(&program, &real).unwrap();
        write_a_program(
            &program,
            &format!(
                "echo started {name} \"$@\" >> '{given}'\n/usr/bin/env >> '{given}'\nexec '{real}' \"$@\" 2>> '{given}'",
                given = given.display(),
                real = real.display()
            ),
        );
    }

    let other_files = || -> Vec<String> {
        files_under(&mac.world.folder)
            .into_iter()
            .filter(|file| *file != mac.connection_file() && !file.starts_with(&mac.programs))
            .map(|file| fs::read_to_string(file).unwrap())
            .collect()
    };

    let keys = answered_to(&mut host, KEYS);
    let waiting = fs::read_to_string(mac.waiting_keys_file()).unwrap();
    let offer = offer_for(&keys);
    let answered = connect(&mut host, &offer);

    let kept = mac.connection();
    let handles = [kept.keys.encryption.key, kept.keys.signature.key];
    let other_files_of_the_connected = other_files();
    let status = answered_to(&mut host, STATUS);
    let forgotten = answered_to(&mut host, &forget(DEVICE));
    let said = [fs::read_to_string(&given).unwrap(), host.end().error].concat();
    assert_eq!(answered, success());
    assert_eq!(status, connection_of_the_tests());
    assert_eq!(forgotten, success());
    assert_eq!(
        said.lines()
            .filter_map(|line| line.strip_prefix("started "))
            .collect::<Vec<_>>(),
        [
            "vault part asking-device keys",
            "vault-key-presence make-asking-keys",
            "vault part asking-device connect",
            "vault-key-presence open",
            "vault part asking-device status",
            "vault part asking-device forget"
        ]
    );
    let values = [SERVER, PERSON, DEVICE, &offer.question_key]
        .into_iter()
        .chain(handles.iter().map(String::as_str));
    let texts = [other_files_of_the_connected, other_files(), vec![said]].concat();
    for value in values {
        assert!(texts.iter().all(|text| !text.contains(value)));
    }
    assert!(handles.iter().all(|handle| waiting.contains(handle)));
}

#[test]
fn only_the_connection_that_is_named_is_forgotten() {
    let (mac, mut host, _keys) = Mac::connected();
    let connection = mac.bytes_of_the_connection();

    let of_another = answered_to(&mut host, &forget(ANOTHER_DEVICE));
    let after_the_other = mac.bytes_of_the_connection();
    let of_its_own = answered_to(&mut host, &forget(DEVICE));
    let is_kept_after_its_own = mac.connection_file().exists();
    let once_more = answered_to(&mut host, &forget(DEVICE));

    for answered in [of_another, of_its_own, once_more] {
        assert_eq!(answered, success());
    }
    assert_eq!(after_the_other, connection);
    assert!(!is_kept_after_its_own);
    assert_eq!(answered_to(&mut host, STATUS), status_with([None; 3]));
}

#[test]
fn no_public_keys_are_given_when_the_program_that_makes_them_fails() {
    let mac = Mac::new();
    write_a_program(&mac.programs.join("vault-key-presence"), "exit 1");

    let answered = answered_to(&mut mac.host(), KEYS);

    assert!(!answered.ok);
    assert_eq!(answered.encryption_public_key, None);
    assert!(!mac.waiting_keys_file().exists());
}

pub fn parts_of_8_characters(text: &str) -> Vec<String> {
    let characters: Vec<char> = text.chars().collect();
    characters
        .windows(8)
        .map(|part| part.iter().collect())
        .collect()
}

fn parts_of_the_question_key() -> Vec<String> {
    [
        BASE64_STANDARD.encode(QUESTION_KEY),
        BASE64_URL_SAFE_NO_PAD.encode(QUESTION_KEY),
        hexadecimal_of(&QUESTION_KEY),
    ]
    .iter()
    .flat_map(|text| parts_of_8_characters(text))
    .collect()
}

struct OpenFile {
    process: String,
    number: String,
    device: String,
    name: String,
}

fn open_files_in(listed: &str) -> Vec<OpenFile> {
    let mut process = String::new();
    let mut found: Vec<OpenFile> = Vec::new();
    for line in listed.lines() {
        let (kind, value) = line.split_at(1);
        match (kind, found.last_mut()) {
            ("p", _) => value.clone_into(&mut process),
            ("f", _) => found.push(OpenFile {
                process: process.clone(),
                number: value.to_owned(),
                device: String::new(),
                name: String::new(),
            }),
            ("d", Some(file)) => value.clone_into(&mut file.device),
            ("n", Some(file)) => value.clone_into(&mut file.name),
            _ => {}
        }
    }
    found
}

#[test]
fn the_vault_that_started_the_helper_alone_reads_the_pipe_of_its_answer() {
    let mac = Mac::new();
    let helper = mac.programs.join(NAME_OF_THE_HELPER);
    let real = mac.programs.join("real-helper");
    fs::rename(&helper, &real).unwrap();
    let listed = mac.world.folder.join("open-files");
    write_a_program(
        &helper,
        &format!(
            r#"if [ "$1" = open ]; then
  echo "$$ $PPID $(ps -ww -o args= -p "$PPID")" > '{listed}-of'
  /usr/sbin/lsof -w -F pfdn > '{listed}'
fi
exec '{real}' "$@""#,
            listed = listed.display(),
            real = real.display()
        ),
    );
    let mut host = mac.host();
    let keys = answered_to(&mut host, KEYS);

    let answered = connect(&mut host, &offer_for(&keys));

    assert_eq!(answered, success());
    let processes = fs::read_to_string(mac.world.folder.join("open-files-of")).unwrap();
    let [of_the_helper, of_its_starter, words] =
        processes.trim().splitn(3, ' ').collect::<Vec<_>>()[..]
    else {
        panic!("{processes}");
    };
    assert!(
        words.ends_with("programs/vault part asking-device connect"),
        "{words}"
    );
    let open_files = open_files_in(&String::from_utf8_lossy(&fs::read(listed).unwrap()));
    let output = open_files
        .iter()
        .find(|file| file.process == of_the_helper && file.number == "1")
        .unwrap();
    let end_that_is_read = output.name.strip_prefix("->").unwrap();
    let readers: Vec<&str> = open_files
        .iter()
        .filter(|file| file.device == end_that_is_read)
        .map(|file| file.process.as_str())
        .collect();
    assert_eq!(readers, [of_its_starter]);
}

#[test]
fn nothing_that_the_part_prints_or_writes_holds_the_key_of_the_questions() {
    for person in [PERSON, "the person"] {
        let mac = Mac::new();
        let keys = answered_to(&mut mac.host(), KEYS);
        let offer = Offer {
            person: person.to_owned(),
            question_key: wrapped_for(keys.encryption_public_key.as_ref().unwrap(), person, DEVICE),
            ..offer_for(&keys)
        };
        let mut connecting = Command::new(mac.vault());
        mac.world
            .surround(connecting.args(["part", "asking-device", "connect"]));

        let output = output_with(
            &mut connecting,
            serde_json::to_string(&offer).unwrap().as_bytes(),
        );

        assert_eq!(output.status.success(), person == PERSON);
        let mut written: Vec<Vec<u8>> = files_under(&mac.world.home())
            .into_iter()
            .map(|file| fs::read(file).unwrap())
            .collect();
        written.extend([output.stdout, output.stderr]);
        for bytes in written {
            let text = String::from_utf8_lossy(&bytes);
            assert!(bytes
                .windows(QUESTION_KEY.len())
                .all(|part| part != QUESTION_KEY));
            assert!(parts_of_the_question_key()
                .iter()
                .all(|part| !text.contains(part.as_str())));
        }
    }
}
