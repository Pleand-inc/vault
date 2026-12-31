#![cfg(test)]

use crate::host_process::{end_with, framed, length_of, HostProcess, ORIGIN};
use crate::support::{
    copy_the_program_to, fields_in, list_of, quoted, refusal, said_by, vault_with, Fields, World,
    MAIL, SHOP,
};
use std::env::consts::EXE_SUFFIX;
use std::fs;
use std::path::Path;
use std::sync::mpsc::{self, RecvTimeoutError};
use std::thread;
use std::time::Duration;
use vault_file::lock;
use vault_file::stored::revision_of;

const PING: &str = r#"{"type":"ping"}"#;
pub const READ: &str = r#"{"type":"read"}"#;
const LONGEST_REQUEST: u32 = 16 * 1024 * 1024;
const LONGEST_ANSWER: usize = 1024 * 1024;
pub const LATER: (&str, &str) = ("later", r#"{"kept":[1,2.50],"by":"a later <version>"}"#);

fn a_vault() -> (World, HostProcess) {
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let host = HostProcess::in_the_world(&world);
    (world, host)
}

fn no_vault() -> (World, HostProcess) {
    let world = World::new();
    let host = HostProcess::in_the_world(&world);
    (world, host)
}

pub fn json_of(path: &Path) -> String {
    serde_json::to_string(path).unwrap()
}

fn revision_in(world: &World) -> String {
    quoted(&revision_of(&world.bytes()))
}

fn text_without_line_ends(entries: &[&str]) -> String {
    let text = vault_with(&list_of(entries)).vault.text().unwrap();
    text.replace(['\n', ' '], "")
}

pub fn with_more(vault: &str, (name, value): (&str, &str)) -> String {
    vault.replacen('{', &format!("{{\"{name}\":{value},"), 1)
}

fn without(vault: &str, name: &str) -> String {
    let fields: Vec<String> = fields_in(vault)
        .iter()
        .filter(|(held, _)| *held != name)
        .map(|(held, value)| format!("\"{held}\":{value}"))
        .collect();
    format!("{{{}}}", fields.join(","))
}

pub fn write_of(vault: &str, revision: &str) -> String {
    format!(r#"{{"type":"write","vault":{vault},"baseRevision":{revision}}}"#)
}

pub fn assert_failure(answer: &Fields, error: &str) {
    assert_eq!(answer["ok"], "false", "{answer:?}");
    assert_eq!(answer["error"], quoted(error), "{answer:?}");
    assert!(answer["message"].len() > 2, "{answer:?}");
}

#[test]
fn another_extension_is_refused_by_its_origin() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let another = "chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/";
    for origin in [another, "chrome-extension://", &format!("{ORIGIN}index")] {
        assert_eq!(
            said_by(&mut world.command(&[origin])),
            refusal(1, &format!("허용되지 않은 호출자: {origin}"))
        );
    }
}

#[cfg(unix)]
#[test]
fn a_file_is_not_opened_for_another_extension() {
    let world = World::new();
    let made = std::process::Command::new("mkfifo")
        .arg(world.vault_file())
        .status()
        .unwrap();
    assert!(made.success());
    let another = "chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/";
    let mut host = HostProcess::started_by(&mut world.command(&[another]));

    let end = host.wait_for_its_end();

    assert_eq!(
        end,
        end_with(1, &format!("허용되지 않은 호출자: {another}"))
    );
}

#[test]
fn a_further_argument_of_chrome_counts_for_nothing() {
    let world = World::new();
    let mut host = HostProcess::started_by(&mut world.command(&[ORIGIN, "--parent-window=0"]));

    assert_eq!(host.ask(PING)["ok"], "true");
    assert_eq!(host.end(), end_with(0, ""));
}

#[test]
fn each_request_is_answered_in_its_order_with_its_id() {
    let (_world, mut host) = a_vault();
    for request in [
        r#"{"id":1,"type":"ping"}"#,
        r#"{"type":"read","id":"b"}"#,
        PING,
    ] {
        host.write(&framed(request));
    }

    let mut end = host.end();

    let answers: Vec<Fields> = end
        .messages
        .drain(..)
        .map(|text| fields_in(&text))
        .collect();
    assert_eq!(end, end_with(0, ""));
    assert_eq!(answers.len(), 3);
    assert_eq!(answers[0]["id"], "1");
    assert_eq!(answers[0]["version"], "\"1\"");
    assert_eq!(answers[0]["build"], "\"dev\"");
    assert_eq!(answers[1]["id"], "\"b\"");
    assert!(answers[1].contains_key("vault"));
    assert!(!answers[2].contains_key("id"));
    assert_eq!(answers[2]["ok"], "true");
}

#[test]
fn a_message_that_is_no_request_is_refused_and_the_next_one_answered() {
    let (_world, mut host) = no_vault();
    for no_object in ["{", "null", "[]", "5"] {
        assert_failure(&host.ask(no_object), "bad-request");
    }

    let unknown = host.ask(r#"{"id":[1, "<a>&b"],"type":"erase"}"#);
    assert_failure(&unknown, "unknown-type");
    assert_eq!(unknown["id"], r#"[1, "<a>&b"]"#);
    assert_eq!(
        unknown["message"],
        r#""vault 앱이 모르는 요청이에요: \"erase\"""#
    );
    assert_failure(&host.ask("{}"), "unknown-type");

    assert_eq!(host.ask(PING)["ok"], "true");
    assert_eq!(host.end(), end_with(0, ""));
}

#[test]
fn a_field_of_another_kind_is_refused_with_the_id_of_its_request() {
    let (_world, mut host) = a_vault();
    for (request, id) in [
        (r#"{"id":7,"type":"read","port":"x"}"#, "7"),
        (r#"{"type":5,"id":"b"}"#, "\"b\""),
    ] {
        let answer = host.ask(request);

        assert_failure(&answer, "bad-request");
        assert_eq!(answer["id"], id);
    }
    assert_eq!(host.ask(PING)["ok"], "true");
}

#[test]
fn a_message_that_is_cut_ends_the_host() {
    let world = World::new();
    let mut within_the_text = length_of(100);
    within_the_text.extend_from_slice(b"{\"type\":\"p");
    for bytes in [within_the_text.as_slice(), &[1, 0]] {
        let mut host = HostProcess::in_the_world(&world);
        host.write(bytes);

        assert_eq!(host.end(), end_with(1, "요청이 도중에 끊겼습니다"));
    }
}

#[test]
fn a_message_that_is_too_long_ends_the_host_before_it_came() {
    let (_world, mut host) = no_vault();
    host.write(&length_of(LONGEST_REQUEST + 1));

    assert_eq!(
        host.wait_for_its_end(),
        end_with(1, "요청이 너무 큽니다: 16777217바이트")
    );
}

#[test]
fn the_longest_message_is_answered() {
    let (_world, mut host) = no_vault();
    let empty = r#"{"type":"ping","later":""}"#;
    let length = usize::try_from(LONGEST_REQUEST).unwrap();
    let request = empty.replace("\"\"", &quoted(&"x".repeat(length - empty.len())));
    assert_eq!(request.len(), length);

    assert_eq!(host.ask(&request)["ok"], "true");
}

#[test]
fn the_file_is_given_with_a_field_that_nobody_knows() {
    let (world, mut host) = a_vault();
    let text = String::from_utf8(world.bytes()).unwrap();
    let text = with_more(&text, LATER);
    fs::write(world.vault_file(), &text).unwrap();

    let answer = host.ask(READ);

    assert_eq!(answer["ok"], "true");
    assert_eq!(fields_in(&answer["vault"])["later"], LATER.1);
    assert_eq!(
        fields_in(&answer["vault"]).len(),
        fields_in(&text).len(),
        "{answer:?}"
    );
    assert_eq!(answer["revision"], revision_in(&world));
    assert_eq!(answer["location"], json_of(&world.vault_file()));
}

#[test]
fn a_place_without_a_file_gives_no_vault_and_no_revision() {
    let (world, mut host) = no_vault();

    let answer = host.ask(READ);

    assert_eq!(
        answer,
        fields_in(&format!(
            r#"{{"ok":true,"vault":null,"location":{}}}"#,
            json_of(&world.vault_file())
        ))
    );
}

#[test]
fn a_file_that_is_no_vault_and_one_that_cannot_be_read_are_told_apart() {
    let (world, mut host) = no_vault();
    fs::write(world.vault_file(), "{}").unwrap();
    let answer = host.ask(READ);
    assert_failure(&answer, "invalid");
    assert_eq!(
        answer["message"],
        serde_json::to_string(&format!(
            "금고 파일 형식이 올바르지 않아요 ({}): 금고 파일이 아닙니다",
            world.vault_file().display()
        ))
        .unwrap()
    );

    fs::remove_file(world.vault_file()).unwrap();
    fs::create_dir(world.vault_file()).unwrap();
    assert_failure(&host.ask(READ), "io");
}

#[cfg(unix)]
#[test]
fn a_file_that_the_user_may_not_read_is_told_as_such() {
    use std::fs::Permissions;
    use std::os::unix::fs::PermissionsExt;

    let (world, mut host) = a_vault();
    fs::set_permissions(world.vault_file(), Permissions::from_mode(0o000)).unwrap();

    assert_failure(&host.ask(READ), "io");
}

#[test]
fn a_configuration_that_cannot_be_read_stops_each_request_of_the_file() {
    let world = World::new();
    let mut host = HostProcess::started_by(&mut world.command_on_the_default_file(&[ORIGIN]));
    world.write_the_configuration("{");

    assert_failure(&host.ask(READ), "config");
    assert_failure(
        &host.ask(&write_of(&text_without_line_ends(&[]), "null")),
        "config",
    );
    assert_eq!(host.ask(PING)["ok"], "true");
    assert!(!world
        .folders()
        .of_the_configuration
        .join("vault.json")
        .exists());
}

#[test]
fn an_answer_that_chrome_refuses_is_not_sent() {
    let (world, mut host) = a_vault();
    let text = String::from_utf8(world.bytes()).unwrap();
    let long = quoted(&"x".repeat(1_258_291));
    fs::write(world.vault_file(), with_more(&text, ("later", &long))).unwrap();

    let answer = host.ask(r#"{"id":"a","type":"read"}"#);

    assert_failure(&answer, "too-large");
    assert_eq!(answer["id"], "\"a\"");
    assert_eq!(answer.len(), 4);
    assert_eq!(host.ask(PING)["ok"], "true");
}

#[test]
fn the_space_of_the_file_does_not_count_for_the_length_of_the_answer() {
    let (world, mut host) = a_vault();
    let text = String::from_utf8(world.bytes()).unwrap();
    let space = " ".repeat(LONGEST_ANSWER);
    fs::write(world.vault_file(), text.replacen(' ', &space, 1)).unwrap();

    assert_eq!(host.ask(READ)["ok"], "true");
}

#[test]
fn a_first_vault_and_a_change_of_it_are_written() {
    let (world, mut host) = no_vault();
    let first = with_more(&text_without_line_ends(&[MAIL]), LATER);

    let answer = host.ask(&write_of(&first, "null"));

    assert_eq!(answer["ok"], "true");
    assert_eq!(answer["revision"], revision_in(&world));
    assert_eq!(answer["location"], json_of(&world.vault_file()));

    let change = with_more(&first, ("change", "true"));
    let changed = host.ask(&write_of(&change, &answer["revision"]));

    assert_eq!(changed["ok"], "true");
    assert_eq!(changed["revision"], revision_in(&world));
    assert_ne!(changed["revision"], answer["revision"]);
    let written = fields_in(&String::from_utf8(world.bytes()).unwrap());
    assert_eq!(written["change"], "true");
    assert!(written["later"].contains("2.50"));
}

#[test]
fn each_field_is_written_on_a_line_of_its_own_in_the_order_in_which_it_came() {
    let (world, mut host) = no_vault();
    let vault = text_without_line_ends(&[MAIL]);
    let fields = fields_in(&vault);
    let sealed = fields_in(&fields["data"]);
    let data = format!(r#"{{"ct":{},"iv":{}}}"#, sealed["ct"], sealed["iv"]);
    let rest = without(&without(&vault, "data"), "format");
    let sent = rest.replacen(
        '{',
        &format!(
            r#"{{"data":{data},"format":{},"later":[12345678901234567890],"#,
            fields["format"]
        ),
        1,
    );

    assert_eq!(host.ask(&write_of(&sent, "null"))["ok"], "true");

    let written = String::from_utf8(world.bytes()).unwrap();
    let start = format!(
        "{{\n  \"data\": {{\n    \"ct\": {},\n    \"iv\": {}\n  }},\n  \"format\": {},\n  \"later\": [\n    12345678901234567890\n  ],\n",
        sealed["ct"], sealed["iv"], fields["format"]
    );
    assert!(written.starts_with(&start), "{written}");
    assert!(written.ends_with("\n}\n"), "{written}");
    assert_eq!(written.replace(['\n', ' '], ""), sent);
}

#[test]
fn a_write_waits_for_the_command_that_holds_the_lock() {
    let (world, mut host) = a_vault();
    let read = revision_in(&world);
    let (told, answers) = mpsc::channel();
    let sent = write_of(&text_without_line_ends(&[]), &read);

    let (waiting, by_the_command) = lock::holding(&world.vault_file(), || {
        let asked = thread::spawn(move || told.send(host.ask(&sent)).unwrap());
        assert_eq!(
            answers.recv_timeout(Duration::from_millis(500)),
            Err(RecvTimeoutError::Timeout)
        );
        world.write(&vault_with(&list_of(&[MAIL, SHOP])).vault);
        (asked, world.bytes())
    })
    .unwrap();
    waiting.join().unwrap();

    let answer = answers.recv().unwrap();
    assert_failure(&answer, "conflict");
    assert_eq!(answer["revision"], quoted(&revision_of(&by_the_command)));
    assert_eq!(world.bytes(), by_the_command);
}

#[test]
fn a_change_that_the_extension_did_not_read_is_not_written_over() {
    let (world, made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let mut host = HostProcess::in_the_world(&world);
    let read = host.ask(READ)["revision"].clone();
    world.save_as_another_program(&made.key, &list_of(&[MAIL, SHOP]));
    let by_another = world.bytes();

    for revision in [read.as_str(), "null"] {
        let answer = host.ask(&write_of(&text_without_line_ends(&[]), revision));

        assert_failure(&answer, "conflict");
        assert_eq!(answer["revision"], revision_in(&world));
        assert_eq!(world.bytes(), by_another);
    }
}

#[test]
fn a_file_that_went_is_not_made_again() {
    let (world, mut host) = a_vault();
    let read = revision_in(&world);
    fs::remove_file(world.vault_file()).unwrap();

    let answer = host.ask(&write_of(&text_without_line_ends(&[]), &read));

    assert_failure(&answer, "conflict");
    assert!(!answer.contains_key("revision"));
    assert!(!world.vault_file().exists());
}

#[test]
fn a_write_without_a_revision_counts_as_one_of_a_first_vault() {
    let sent = format!(
        r#"{{"type":"write","vault":{}}}"#,
        text_without_line_ends(&[])
    );
    let (world, mut host) = a_vault();
    let there = world.bytes();

    let answer = host.ask(&sent);

    assert_failure(&answer, "conflict");
    assert_eq!(answer["revision"], revision_in(&world));
    assert_eq!(world.bytes(), there);

    fs::remove_file(world.vault_file()).unwrap();
    assert_eq!(host.ask(&sent)["ok"], "true");
    world.vault();
}

#[test]
fn of_the_writes_that_come_at_once_one_is_taken() {
    const HOSTS: usize = 10;
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let read = revision_in(&world);
    let mut hosts: Vec<HostProcess> = (0..HOSTS)
        .map(|_| HostProcess::in_the_world(&world))
        .collect();
    for host in &mut hosts {
        host.ask(PING);
    }
    let vault = text_without_line_ends(&[]);
    for (number, host) in hosts.iter_mut().enumerate() {
        let vault = with_more(&vault, ("writer", &number.to_string()));
        host.write(&framed(&write_of(&vault, &read)));
    }

    let answers: Vec<Fields> = hosts.iter().map(HostProcess::next).collect();

    let (taken, refused): (Vec<&Fields>, Vec<&Fields>) =
        answers.iter().partition(|answer| answer["ok"] == "true");
    assert_eq!(taken.len(), 1);
    assert_eq!(taken[0]["revision"], revision_in(&world));
    for answer in refused {
        assert_failure(answer, "conflict");
    }
}

#[test]
fn what_is_no_vault_is_not_written() {
    let (world, mut host) = a_vault();
    let there = world.bytes();
    let revision = revision_in(&world);
    let whole = text_without_line_ends(&[]);
    for (vault, error) in [
        ("null", "bad-request"),
        ("{}", "invalid"),
        (&without(&whole, "recovery"), "invalid"),
        (&without(&whole, "password"), "invalid"),
    ] {
        assert_failure(&host.ask(&write_of(vault, &revision)), error);
    }
    assert_failure(
        &host.ask(&format!(r#"{{"type":"write","baseRevision":{revision}}}"#)),
        "bad-request",
    );
    assert_eq!(world.bytes(), there);
}

#[test]
fn a_vault_that_cannot_be_written_is_told_as_such() {
    let world = World::new();
    fs::write(world.folder.join("no-folder"), "").unwrap();
    let mut host = HostProcess::started_by(world.command(&[ORIGIN]).env(
        "VAULT_FILE",
        world.folder.join("no-folder").join("vault.json"),
    ));

    let answer = host.ask(&write_of(&text_without_line_ends(&[]), "null"));

    assert_failure(&answer, "io");
    assert_eq!(fs::read(world.folder.join("no-folder")).unwrap(), b"");
}

#[test]
fn a_vault_without_the_helper_beside_it_connects_the_commands_of_a_mac_alone() {
    let world = World::new();
    let program = world.folder.join(format!("vault{EXE_SUFFIX}"));
    copy_the_program_to(&program);
    let mut host = HostProcess::of_the_program(program.to_str().unwrap(), &world);

    let answer = host.ask_for_the_text(r#"{"type":"asking-device-status"}"#);

    assert_eq!(
        answer,
        format!(
            r#"{{"ok":true,"installed":{},"server":null,"person":null,"device":null}}"#,
            cfg!(target_os = "macos")
        )
    );
}

#[cfg(unix)]
#[test]
fn a_vault_in_a_folder_that_is_closed_stays_as_it_is() {
    use std::fs::Permissions;
    use std::os::unix::fs::PermissionsExt;

    let world = World::new();
    let folder = world.folder.join("closed");
    fs::create_dir(&folder).unwrap();
    let file = folder.join("vault.json");
    let there = text_without_line_ends(&[MAIL]);
    fs::write(&file, &there).unwrap();
    fs::set_permissions(&folder, Permissions::from_mode(0o500)).unwrap();
    let mut host = HostProcess::started_by(world.command(&[ORIGIN]).env("VAULT_FILE", &file));
    let revision = quoted(&revision_of(there.as_bytes()));

    let answer = host.ask(&write_of(&text_without_line_ends(&[]), &revision));

    assert_failure(&answer, "io");
    assert_eq!(fs::read_to_string(&file).unwrap(), there);
}
