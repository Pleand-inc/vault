#![cfg(test)]

use crate::connected_mac::{asking_device, presence_of_the_tests, ScreenOfAMac};
use crate::support::{asked, key_entry, names_of, no_service, parts_in, World};
use crate::written_program::write_a_program;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use p256::{PublicKey, SecretKey};
use std::fs;
use std::io;
use std::os::unix::fs::symlink;
use std::path::PathBuf;
use std::thread;
use vault_key::agent;
use vault_key::asking_keys::{AskingKey, Ciphertext};
use vault_key::enclave::{
    secret_from_what_two_keys_agree_on, Agreement, Enclave, Failure, HelperProgram,
};
use vault_key::parts::Parts;
use vault_key::protocol::{Answer, Ask};
use vault_key::question_key::{self, ciphertext_of};

const KEY_OF_THE_FIXTURE: &str = "XeS56Y73tYi6dqjvhZGxZ3QVGRSZyWhhGQVYc1Fy244=";
const PUBLIC_KEY_OF_ITS_PEER: &str =
    "BJ3WOCBLKed3M4qL1GoYpxAZrtHzFdP1kD4/JiEfJ1NpukqgCzugE0YyY0S7Gi45jfLGPi7avenNgkaPjfvo0WE=";
const SECRET_THAT_CRYPTOKIT_DERIVES_FROM_THE_TWO: &str =
    "xGi/ba2m6PuKitoMfhB7DMkbP6Cw3M+cBBbIcOfmwqA=";

const HELPER: &str = r#"here=$(dirname "$0")
case "$1" in
  make)
    printf '{"key":"aGFuZGxl","publicKey":"cHVibGlj"}'
    ;;
  agree)
    cat > "$here/asked"
    if [ -e "$here/answer" ]; then
      cat "$here/answer"
    else
      printf '{"secret":"c2hhcmVk"}'
    fi
    if [ -e "$here/status" ]; then
      if [ ! -e "$here/silent" ]; then
        echo "the helper says why" >&2
      fi
      exit "$(cat "$here/status")"
    fi
    ;;
esac"#;

struct Helper {
    world: World,
    program: HelperProgram,
}

fn helper() -> Helper {
    let world = World::new();
    let program = world.folder.join("helper");
    write_a_program(&program, HELPER);
    Helper {
        world,
        program: HelperProgram {
            program,
            words: Vec::new(),
        },
    }
}

fn agreement() -> Agreement {
    Agreement {
        handle: b"handle".to_vec(),
        public_key_of_the_peer: b"peer".to_vec(),
        reason: String::from("the reason"),
    }
}

#[test]
fn the_secret_of_two_keys_is_the_one_that_cryptokit_derives_from_them() {
    let own = SecretKey::from_slice(&STANDARD.decode(KEY_OF_THE_FIXTURE).unwrap()).unwrap();
    let peer =
        PublicKey::from_sec1_bytes(&STANDARD.decode(PUBLIC_KEY_OF_ITS_PEER).unwrap()).unwrap();

    let secret =
        secret_from_what_two_keys_agree_on(own.diffie_hellman(&peer).raw_secret_bytes().as_slice())
            .unwrap();

    assert_eq!(
        STANDARD.encode(secret.as_slice()),
        SECRET_THAT_CRYPTOKIT_DERIVES_FROM_THE_TWO
    );
}

#[test]
fn a_new_key_is_the_handle_and_the_public_key_that_the_helper_prints() {
    let key = helper().program.new_key().unwrap();

    assert_eq!(key.handle, b"handle");
    assert_eq!(key.public_key, b"public");
}

#[test]
fn the_helper_is_asked_on_its_input_and_its_secret_is_given_back() {
    let helper = helper();

    let secret = helper.program.shared_secret(&agreement()).unwrap();

    assert_eq!(secret.as_slice(), b"shared");
    assert_eq!(
        fs::read_to_string(helper.world.folder.join("asked")).unwrap(),
        r#"{"key":"aGFuZGxl","publicKeyOfThePeer":"cGVlcg==","reason":"the reason"}"#
    );
}

fn script_that_does_an_act_of_the_presence_after(first: &str) -> String {
    format!(
        "{first}\nshift 2\nexec '{}' \"$@\"",
        presence_of_the_tests().display()
    )
}

#[test]
fn an_approval_of_a_process_that_goes_on_starts_the_file_that_took_the_place_of_its_own() {
    let world = World::with_keys(&[
        key_entry("first", "https://localhost:1/", "bearer"),
        asked(&key_entry("second", "https://localhost:1/", "bearer")),
    ]);
    let program = world.folder.join("vault");
    write_a_program(&program, &script_that_does_an_act_of_the_presence_after(""));
    let helper = HelperProgram {
        program: program.clone(),
        words: ["part", "presence"].map(String::from).to_vec(),
    };
    let listener = agent::listener_at(&world.places().socket).unwrap().unwrap();
    let folder = world.folder.clone();
    let agent = thread::spawn(move || {
        let parts = Parts {
            enclave: Box::new(helper),
            ..parts_in(folder, no_service())
        };
        agent::serve(&listener, &parts, &mut io::sink()).unwrap();
    });
    let open_first = Ask::Open {
        name: String::from("first"),
    };
    assert_eq!(world.ask(&open_first), Answer::Opened);
    let words = world.folder.join("words");
    let note_the_words = format!("echo \"$*\" >> '{}'", words.display());
    let another = world.folder.join("another");
    write_a_program(
        &another,
        &script_that_does_an_act_of_the_presence_after(&note_the_words),
    );

    fs::rename(another, program).unwrap();
    world.grant_of(&names_of(&["second"])).map(drop).unwrap();

    assert_eq!(fs::read_to_string(words).unwrap(), "part presence agree\n");
    assert!(!agent.is_finished());
}

#[test]
fn the_status_3_of_the_helper_is_a_refusal_and_another_status_is_its_failure() {
    let helper = helper();

    fs::write(helper.world.folder.join("status"), "3").unwrap();
    let refused = helper.program.shared_secret(&agreement()).unwrap_err();
    fs::write(helper.world.folder.join("status"), "1").unwrap();
    let failed = helper.program.shared_secret(&agreement()).unwrap_err();

    assert!(matches!(refused, Failure::Refused));
    assert!(matches!(&failed, Failure::HelperFailed(message) if message == "the helper says why"));
}

fn wrapped_key_of_the_questions_opened_with(private_key: &str) -> Ciphertext {
    let device = asking_device();
    let opened_by = AskingKey {
        key: private_key.to_owned(),
        public_key: device.encryption_public_key,
    };
    let given_to = question_key::AskingDevice {
        person: device.person,
        device: device.device,
    };
    ciphertext_of(&device.question_key, &opened_by, &given_to).unwrap()
}

#[test]
fn the_status_5_of_the_helper_is_a_locked_screen_for_each_key_of_the_connection_until_the_unlock() {
    let world = World::new();
    let screen = ScreenOfAMac::with_its_presence_in(&world.folder);
    let helper = screen.presence();
    let wrapped = wrapped_key_of_the_questions_opened_with(&asking_device().private_key);

    screen.locks();
    let not_signed = helper.signature_of(b"text", KEY_OF_THE_FIXTURE);
    let not_opened = helper.opened(&wrapped);
    screen.unlocks();
    let signed = helper.signature_of(b"text", KEY_OF_THE_FIXTURE);
    let opened = helper.opened(&wrapped);

    for refused in [not_signed.unwrap_err(), not_opened.unwrap_err()] {
        assert!(matches!(refused, Failure::ScreenLocked(said) if said == "the screen is locked"));
    }
    assert!(signed.is_ok());
    assert!(opened.is_ok());
}

#[test]
fn a_key_of_another_mac_and_a_ciphertext_for_another_key_are_no_locked_screen() {
    let world = World::new();
    let helper = ScreenOfAMac::with_its_presence_in(&world.folder).presence();
    let wrapped_for_another_key = wrapped_key_of_the_questions_opened_with(KEY_OF_THE_FIXTURE);

    let not_signed = helper.signature_of(b"text", "bm8ga2V5").unwrap_err();
    let not_opened = helper.opened(&wrapped_for_another_key).unwrap_err();

    assert!(matches!(&not_signed, Failure::HelperFailed(said) if !said.contains("locked")));
    assert!(matches!(not_opened, Failure::CiphertextNotOpened));
}

#[test]
fn a_helper_that_fails_without_a_word_is_reported_with_its_status_and_what_to_do() {
    let helper = helper();
    fs::write(helper.world.folder.join("status"), "1").unwrap();
    fs::write(helper.world.folder.join("silent"), "").unwrap();

    let failed = helper.program.shared_secret(&agreement()).unwrap_err();

    assert_eq!(
        failed.to_string(),
        "인증 도우미가 실패했습니다: 이유를 말하지 않고 끝났습니다 (exit status: 1). vault 를 다시 설치하세요"
    );
}

#[test]
fn an_answer_of_another_form_is_a_failure() {
    let helper = helper();

    fs::write(helper.world.folder.join("answer"), "no json").unwrap();
    let not_read = helper.program.shared_secret(&agreement()).unwrap_err();
    fs::write(helper.world.folder.join("answer"), r#"{"secret":"*"}"#).unwrap();
    let not_base64 = helper.program.shared_secret(&agreement()).unwrap_err();

    assert!(matches!(not_read, Failure::AnswerNotRead(_)));
    assert!(matches!(not_base64, Failure::AnswerNotBase64(_)));
}

#[test]
fn each_act_starts_the_file_that_the_link_leads_to_then_with_the_words_before_the_act() {
    let world = World::new();
    let link = world.folder.join("link");
    let helper = HelperProgram {
        program: link.clone(),
        words: vec![String::from("part"), String::from("presence")],
    };

    for name in ["first", "second"] {
        let file = world.folder.join(name);
        write_a_program(
            &file,
            r#"echo "${0##*/} $*" >> "${0%/*}/started"; printf '{"key":"","publicKey":""}'"#,
        );
        let next = world.folder.join("next");
        symlink(file, &next).unwrap();
        fs::rename(next, &link).unwrap();
        helper.new_key().unwrap();
    }

    assert_eq!(
        fs::read_to_string(world.folder.join("started")).unwrap(),
        "first part presence make\nsecond part presence make\n"
    );
}

#[test]
fn a_helper_that_is_not_there_is_a_failure() {
    let program = HelperProgram {
        program: PathBuf::from("/no/such/helper"),
        words: Vec::new(),
    };

    assert!(matches!(
        program.new_key().err(),
        Some(Failure::HelperNotStarted(_))
    ));
}
