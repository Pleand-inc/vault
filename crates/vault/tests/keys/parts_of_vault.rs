#![cfg(test)]

use crate::acts_in_the_process_of_vault::standing_address_of;
use crate::command_lines::parts_that_the_system_does_not_have;
use crate::computer_with_keys::{pipe_that_holds, put_a_script_in_the_place_of, ComputerWithKeys};
use crate::host_process::{HostProcess, ORIGIN};
use crate::support::{said_by, said_with, wait_for, Said};
use std::fs;
use std::io::{Read, Write};
use std::net::TcpStream;
use std::os::unix::fs::symlink;
use std::path::{Path, PathBuf};

const STATUS: &str = r#"{"type":"asking-device-status"}"#;
const NOTES_ITS_WORDS: &str = r#"echo "$0 $*" >> "${0%/*}/noted""#;

fn notes_its_words_and_is_connected_to(server: &str) -> String {
    format!("{NOTES_ITS_WORDS}\necho '{{\"server\":\"{server}\",\"person\":null,\"device\":null}}'")
}

fn connected_to(server: &str) -> String {
    format!(r#"{{"ok":true,"installed":true,"server":"{server}","person":null,"device":null}}"#)
}

fn status_of_an_unconnected(installed: bool) -> String {
    format!(r#"{{"ok":true,"installed":{installed},"server":null,"person":null,"device":null}}"#)
}

fn noted_in(folder: &Path) -> String {
    fs::read_to_string(folder.join("noted")).unwrap_or_default()
}

fn host_at(computer: &ComputerWithKeys, program: &Path) -> HostProcess {
    HostProcess::started_by(computer.started(program).arg(ORIGIN))
}

fn said_of_the_part(computer: &ComputerWithKeys, words: &[&str]) -> Said {
    said_by(computer.started(&computer.vault()).arg("part").args(words))
}

#[test]
fn a_misuse_of_a_part_ends_with_2_and_one_line_that_names_no_part() {
    let computer = ComputerWithKeys::new();
    for words in [
        &["agent", "x"][..],
        &["asking-device"],
        &["asking-device", "show"],
        &["asking-device", "status", "x"],
        &["login"],
        &["login", "add"],
        &["login", "ask", "x"],
        &["lock", "x"],
        &["hold"],
        &["hold", "vault.json", "x"],
    ] {
        let said = said_of_the_part(&computer, words);

        assert_eq!((said.status, said.output.as_str()), (2, ""), "{words:?}");
        assert_eq!(said.error.lines().count(), 1, "{}", said.error);
        assert!(!said.error.contains("part"), "{}", said.error);
        if let ["login"] | ["login", "add"] = words {
            assert_eq!(said.error, "login 뒤에는 ask 만 적습니다.\n");
        }
    }
    assert!(!computer.has_a_process_that_holds_the_keys());
}

#[test]
fn a_part_that_the_system_does_not_have_starts_no_process_that_holds_the_keys() {
    let computer = ComputerWithKeys::new();
    for words in parts_that_the_system_does_not_have() {
        let said = said_by(computer.started(&computer.vault()).args(words));

        assert_eq!(said.status, 64, "{words:?}");
        assert!(!computer.has_a_process_that_holds_the_keys(), "{words:?}");
    }
}

#[test]
fn other_words_than_those_of_the_helper_reach_none_of_its_acts_and_leave_the_input_unread() {
    let computer = ComputerWithKeys::new();
    let ends_with = |status: i32, words: &[&str]| {
        let mut input = pipe_that_holds("a text");
        let said = said_with(
            input.try_clone().unwrap(),
            computer.started(&computer.vault()).args(words),
        );
        let mut left = String::new();
        input.read_to_string(&mut left).unwrap();
        assert_eq!(left, "a text", "{words:?}");
        assert_eq!(said.status, status, "{words:?}: {}", said.error);
        said
    };

    let version = ends_with(0, &["version"]);
    let state = ends_with(3, &["key", "state"]);
    let of_the_act_alone = ends_with(64, &["presence", "make"]);
    let of_a_part = ends_with(2, &["part", "agent", "x"]);

    for said in [&version, &state] {
        assert_eq!(said.output.lines().count(), 1, "{}", said.output);
        assert_eq!(said.error, "");
    }
    assert_eq!(state.output, "키가 닫혀 있습니다.\n");
    for said in [of_the_act_alone, of_a_part] {
        assert_eq!(said.output, "");
        assert_eq!(said.error.lines().count(), 1, "{}", said.error);
    }
    assert!(!computer.has_a_process_that_holds_the_keys());
    assert_eq!(computer.acts_of_the_helper(), [""; 0]);
}

#[test]
fn the_words_of_an_act_of_the_helper_after_the_command_of_a_run_are_words_of_that_command() {
    let computer = ComputerWithKeys::new();
    computer.add_a_value("records");

    let said = said_with(
        pipe_that_holds("a text"),
        &mut computer.command(&[
            "run", "records", "VALUE", "--", "echo", "part", "presence", "make",
        ]),
    );

    assert_eq!(
        said,
        Said {
            status: 0,
            output: String::from("part presence make\n"),
            error: String::new(),
        }
    );
    let acts = computer.acts_of_the_helper();
    assert!(!acts.contains(&String::from("make")), "{acts:?}");
    assert!(!acts.contains(&String::from("agree")), "{acts:?}");
}

#[test]
fn the_help_and_the_forms_hold_no_part() {
    let computer = ComputerWithKeys::new();
    for words in [
        &["help"][..],
        &["part", "--help"],
        &["key", "--help"],
        &["otp", "--help"],
        &["key", "show"],
        &["key", "run"],
        &["part", "agent", "x"],
        &["part", "asking-device", "show"],
        &["part", "login"],
        &["part", "login", "ask", "x"],
        &["part", "lock", "x"],
        &["part", "hold"],
    ] {
        let said = said_by(computer.started(&computer.vault()).args(words));

        for form in [
            "vault part",
            "part agent",
            "part asking-device",
            "part login",
            "part lock",
            "part hold",
            "part presence",
            "part code",
            "part install",
            "part update",
        ] {
            assert!(!said.output.contains(form), "{words:?}: {}", said.output);
            assert!(!said.error.contains(form), "{words:?}: {}", said.error);
        }
    }
}

#[test]
fn the_host_starts_the_file_that_took_the_place_of_its_own_for_each_act_in_its_order() {
    let computer = ComputerWithKeys::new();
    computer.put_links_beside_other_programs();
    let link = computer.put_a_link_beside_another_vault();
    let mut host = host_at(&computer, &link);
    let before = host.ask_for_the_text(STATUS);
    put_a_script_in_the_place_of(
        &computer.vault(),
        &notes_its_words_and_is_connected_to("the new file"),
    );

    let after = host.ask_for_the_text(STATUS);
    for request in [
        r#"{"type":"asking-device-keys"}"#,
        r#"{"type":"asking-device-connect"}"#,
        r#"{"type":"asking-device-settings"}"#,
        r#"{"type":"asking-device-forget"}"#,
        r#"{"type":"login-ask","page":"https://shop.example.com"}"#,
    ] {
        host.ask(request);
    }

    assert_eq!(before, status_of_an_unconnected(true));
    assert_eq!(after, connected_to("the new file"));
    let started: Vec<String> = [
        "asking-device status",
        "asking-device keys",
        "asking-device connect",
        "asking-device settings",
        "asking-device forget",
        "login ask",
    ]
    .iter()
    .map(|part| format!("{} part {part}\n", computer.vault().display()))
    .collect();
    assert_eq!(noted_in(&computer.programs), started.concat());
    assert!(!computer.has_started_another_program());
}

#[test]
fn the_host_takes_the_answer_of_a_started_file_that_ends_before_it_read_what_the_host_writes() {
    let longer_than_a_pipe_holds = "a".repeat(200_000);
    let computer = ComputerWithKeys::new();
    let mut host = host_at(&computer, &computer.vault());
    put_a_script_in_the_place_of(
        &computer.vault(),
        &notes_its_words_and_is_connected_to("the new file"),
    );

    let answered = host.ask_for_the_text(&format!(
        r#"{{"type":"asking-device-status","furtherVault":"{longer_than_a_pipe_holds}"}}"#
    ));

    assert_eq!(answered, connected_to("the new file"));
}

#[test]
fn the_host_starts_the_file_that_its_link_leads_to_now() {
    let computer = ComputerWithKeys::new();
    let another = ComputerWithKeys::new();
    put_a_script_in_the_place_of(
        &another.vault(),
        &notes_its_words_and_is_connected_to("the other file"),
    );
    let link = computer.world.folder.join("link");
    symlink(computer.vault(), &link).unwrap();
    let mut host = host_at(&computer, &link);
    let before = host.ask_for_the_text(STATUS);
    let next = computer.world.folder.join("next");
    symlink(another.vault(), &next).unwrap();
    fs::rename(next, link).unwrap();

    assert_eq!(before, status_of_an_unconnected(true));
    assert_eq!(
        host.ask_for_the_text(STATUS),
        connected_to("the other file")
    );
}

#[test]
fn a_standing_address_starts_the_file_that_took_the_place_of_its_own_to_hold_the_keys_again() {
    let computer = ComputerWithKeys::with_open_keys();
    let (mut standing, port) = standing_address_of(&computer);
    let before = computer.programs.join("vault-of-before");
    put_a_script_in_the_place_of(
        &computer.vault(),
        &format!("{NOTES_ITS_WORDS}\nexec '{}' \"$@\"", before.display()),
    );
    let locked = said_by(computer.started(&before).args(["key", "lock"]));

    let mut request = TcpStream::connect(("127.0.0.1", port)).unwrap();
    write!(
        request,
        "GET / HTTP/1.1\r\nhost: 127.0.0.1:{port}\r\nauthorization: Bearer the-token-of-the-standing-address-of-a-test\r\n\r\n"
    )
    .unwrap();
    wait_for(
        || {
            noted_in(&computer.programs)
                .contains(&format!("{} part agent\n", computer.vault().display()))
                .then_some(())
        },
        || noted_in(&computer.programs),
    );
    wait_for(
        || computer.has_a_process_that_holds_the_keys().then_some(()),
        || String::from("no process holds the keys again"),
    );

    standing.kill().unwrap();
    standing.wait().unwrap();
    assert_eq!(locked.status, 0, "{}", locked.error);
}

fn vault_without_the_helper_and_a_link_beside_one() -> (ComputerWithKeys, PathBuf) {
    let computer = ComputerWithKeys::without_the_helper();
    computer.put_links_beside_other_programs();
    let link = computer.link();
    (computer, link)
}

#[test]
fn the_commands_can_be_connected_on_linux_only_with_the_helper_beside_the_file_of_vault() {
    let (without, link_beside_a_helper) = vault_without_the_helper_and_a_link_beside_one();
    let with_it = ComputerWithKeys::new();
    let link = with_it.world.folder.join("link");
    symlink(with_it.vault(), &link).unwrap();
    let folder_of_a_helper = link_beside_a_helper.with_file_name("");
    let without_it = status_of_an_unconnected(cfg!(target_os = "macos"));

    let through_the_path = HostProcess::started_by(
        without
            .started(&without.vault())
            .env("PATH", folder_of_a_helper)
            .arg(ORIGIN),
    );
    for (mut host, status) in [
        (host_at(&with_it, &link), status_of_an_unconnected(true)),
        (host_at(&without, &link_beside_a_helper), without_it.clone()),
        (through_the_path, without_it),
    ] {
        assert_eq!(host.ask_for_the_text(STATUS), status);
    }
}

#[test]
fn a_connected_computer_that_lost_its_helper_gives_its_connection_on_macos_alone() {
    let computer = ComputerWithKeys::without_the_helper();
    let connection_file = computer.places().of_the_first_account.connection_file;
    fs::create_dir_all(connection_file.parent().unwrap()).unwrap();
    fs::write(
        connection_file,
        r#"{"server":"https://vault.company.example","person":"aaaaaaaa-0000-4000-8000-000000000001","device":"bbbbbbbb-0000-4000-8000-000000000001","questionKey":"AQ","keys":{"encryption":{"key":"AQ==","publicKey":"AQ=="},"signature":{"key":"AQ==","publicKey":"AQ=="}}}"#,
    )
    .unwrap();

    computer.put_links_beside_other_programs();
    let folder_of_a_helper = computer.link().with_file_name("");
    let status = if cfg!(target_os = "macos") {
        String::from(
            r#"{"ok":true,"installed":true,"server":"https://vault.company.example","person":"aaaaaaaa-0000-4000-8000-000000000001","device":"bbbbbbbb-0000-4000-8000-000000000001"}"#,
        )
    } else {
        status_of_an_unconnected(false)
    };

    let with_a_helper_in_the_path = HostProcess::started_by(
        computer
            .started(&computer.vault())
            .env("PATH", folder_of_a_helper)
            .arg(ORIGIN),
    );
    for mut host in [
        host_at(&computer, &computer.vault()),
        with_a_helper_in_the_path,
    ] {
        assert_eq!(host.ask_for_the_text(STATUS), status);
    }
}
