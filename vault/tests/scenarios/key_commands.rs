#![cfg(test)]

use crate::command_lines::{assert_holds_the_forms_of_the_keys, ACTS_ON_THE_KEYS};
use crate::computer_with_a_key_program::ComputerWithAKeyProgram;
use crate::support::{said_by, Said};
use crate::written_program::write_a_program;
use std::env;
use std::ffi::OsString;
use std::fs::{self, Permissions};
use std::io::Write;
use std::os::unix::ffi::OsStringExt;
use std::os::unix::fs::{symlink, PermissionsExt};
use std::os::unix::process::ExitStatusExt;
use std::process::{self, Command, Stdio};

const NOT_INSTALLED: &str = "vault-key 가 설치되어 있지 않습니다.";
const INSTALL: &str = if cfg!(target_os = "macos") {
    "scripts/install.sh"
} else {
    "scripts/install-in-wsl.sh"
};

fn nothing_said() -> Said {
    Said {
        status: 0,
        output: String::new(),
        error: String::new(),
    }
}

fn assert_says_that_it_is_not_installed(computer: &ComputerWithAKeyProgram, words: &[&str]) {
    let said = computer.said(words);

    assert_eq!((said.status, said.output.as_str()), (1, ""), "{words:?}");
    assert!(said.error.contains(NOT_INSTALLED), "{}", said.error);
    assert!(said.error.contains(INSTALL), "{}", said.error);
}

#[test]
fn the_words_of_a_run_are_handed_on_after_part_and_the_act() {
    let computer = ComputerWithAKeyProgram::new();
    let words = [
        "run",
        "records",
        "--environment",
        "production",
        "ADDRESS",
        "TOKEN",
        "--",
        "sh",
        "-c",
        r#"echo "a b""#,
        "",
    ];

    assert_eq!(computer.said(&words), nothing_said());

    assert_eq!(
        computer.words_of_vault_key(),
        [&["part"], &words[..]].concat()
    );
}

#[test]
fn a_word_that_is_no_utf8_is_handed_on_byte_for_byte() {
    let computer = ComputerWithAKeyProgram::new();
    let no_text = OsString::from_vec(vec![0xff]);

    let status = computer
        .command(&["run", "records", "ADDRESS", "TOKEN", "--", "printf"])
        .arg(&no_text)
        .status()
        .unwrap();

    assert!(status.success());
    assert_eq!(computer.words_of_vault_key().last(), Some(&no_text));
}

#[test]
fn each_act_starts_vault_key_with_part_and_that_act() {
    let computer = ComputerWithAKeyProgram::new();
    for act in ACTS_ON_THE_KEYS {
        assert_eq!(computer.said(&[act, "x"]), nothing_said(), "{act}");
        assert_eq!(computer.words_of_vault_key(), ["part", act, "x"]);
    }
}

#[test]
fn the_option_of_the_vault_at_another_act_is_handed_on_with_the_words_around_it() {
    let computer = ComputerWithAKeyProgram::new();
    for words in [
        &[
            "run", "records", "--vault", "ADDRESS", "TOKEN", "--", "true",
        ][..],
        &["stand", "records", "--vault"],
        &["record", "--vault"],
        &["state", "--vault"],
        &["lock", "--vault"],
        &["enroll", "--vault"],
    ] {
        assert_eq!(computer.said(words), nothing_said(), "{words:?}");
        assert_eq!(
            computer.words_of_vault_key(),
            [&["part"], words].concat(),
            "{words:?}"
        );
    }
}

#[test]
fn a_command_on_the_vault_names_no_install_without_vault_key() {
    let computer = ComputerWithAKeyProgram::without_vault_key();
    for words in [
        &["add", "records", "--vault", "--scheme", "bearer"][..],
        &["list", "--vault"],
        &["remove", "records", "--vault"],
    ] {
        let said = computer.said(words);

        assert_ne!(said.status, 0, "{words:?}");
        assert!(!said.error.contains(NOT_INSTALLED), "{}", said.error);
    }
}

#[cfg(target_os = "macos")]
#[test]
fn a_command_on_the_vault_is_done_by_vault_with_and_without_a_vault_key_beside_it() {
    use crate::keys::{give_a_value, VALUE};
    use crate::support::vault_with;
    use crate::terminal::Terminal;

    for computer in [
        ComputerWithAKeyProgram::new(),
        ComputerWithAKeyProgram::without_vault_key(),
    ] {
        let made = vault_with("[]");
        computer.world.write(&made.vault);
        let vault = computer.vault();
        let started = |words: &[&str]| {
            let line = [&[vault.to_str().unwrap(), "key"], words].concat();
            let mut terminal = Terminal::of(&computer.world, &line);
            terminal.unlock();
            terminal
        };
        let address = ["--url", "https://api.example.com/"];
        for words in [
            ["add", "--vault", "records", "--scheme", "bearer"],
            ["add", "works", "--scheme", "bearer", "--vault"],
        ] {
            let mut terminal = started(&[&words[..], &address].concat());
            give_a_value(&mut terminal, VALUE);
            terminal.ends_with(0);
        }

        let mut terminal = started(&["list", "--vault"]);
        terminal.expect("records  ·  ");
        terminal.expect("works  ·  ");
        terminal.ends_with(0);

        let mut terminal = started(&["remove", "records", "--vault"]);
        terminal.answer("(y/N) ", "y");
        terminal.ends_with(0);
        assert_eq!(computer.world.titles(&made.key), ["works"]);
        assert!(!computer.has_started_vault_key());
    }
}

#[test]
fn a_word_of_the_help_that_is_not_the_first_is_handed_on() {
    let computer = ComputerWithAKeyProgram::new();
    for words in [
        &["remove", "records", "--help"][..],
        &["remove", "records", "-h"],
        &["run", "records", "ADDRESS", "TOKEN", "--", "curl", "--help"],
    ] {
        assert_eq!(computer.said(words), nothing_said(), "{words:?}");
        assert_eq!(
            computer.words_of_vault_key(),
            [&["part"], words].concat(),
            "{words:?}"
        );
    }
}

#[test]
fn a_word_of_the_help_that_is_the_first_starts_nothing() {
    let computer = ComputerWithAKeyProgram::new();
    for words in [&["run", "--help"][..], &["run", "-h", "x"]] {
        assert_eq!(computer.said(words).status, 0, "{words:?}");
        assert!(!computer.has_started_vault_key(), "{words:?}");
    }
}

#[test]
fn the_help_needs_no_vault_key() {
    let computer = ComputerWithAKeyProgram::without_vault_key();
    for words in [
        &[][..],
        &["--help"],
        &["-h"],
        &["run", "--help"],
        &["lock", "-h"],
    ] {
        let said = computer.said(words);

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{words:?}");
        assert_holds_the_forms_of_the_keys(&said.output);
    }
}

#[test]
fn the_status_of_vault_key_is_the_status_of_the_command() {
    let computer = ComputerWithAKeyProgram::whose_vault_key_does("exit 3");

    assert_eq!(computer.said(&["state"]).status, 3);
}

#[test]
fn a_signal_that_ends_vault_key_ends_the_process_that_was_started() {
    let computer = ComputerWithAKeyProgram::whose_vault_key_does("kill -15 $$");

    let status = computer.command(&["stand", "records"]).status().unwrap();

    assert_eq!(status.signal(), Some(15));
}

#[test]
fn a_value_on_the_standard_input_is_left_to_vault_key() {
    let computer = ComputerWithAKeyProgram::whose_vault_key_does(r#"cat > "${0%/*}/input""#);
    let mut adding = computer
        .command(&["add", "records", "--scheme", "bearer"])
        .args(["--url", "https://example.com"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();

    adding
        .stdin
        .take()
        .unwrap()
        .write_all(b"the value")
        .unwrap();
    let ended = adding.wait_with_output().unwrap();

    assert!(ended.status.success());
    assert_eq!((ended.stdout, ended.stderr), (Vec::new(), Vec::new()));
    assert_eq!(computer.text_beside_vault_key("input"), "the value");
}

#[cfg(target_os = "macos")]
#[test]
fn vault_key_has_the_folder_the_variables_the_terminal_and_the_streams_of_vault() {
    use crate::terminal::Terminal;

    let computer = ComputerWithAKeyProgram::whose_vault_key_does(
        "read typed </dev/tty\necho \"$(pwd -P) $MARK $typed\"\necho warned >&2",
    );
    let home = computer.world.home();
    let start = r#"cd "$HOME"; echo ready; MARK=1 "$0" key record >output.txt 2>error.txt"#;
    let vault = computer.vault();

    let mut terminal = Terminal::of(
        &computer.world,
        &["/bin/sh", "-c", start, vault.to_str().unwrap()],
    );
    terminal.answer("ready", "from the terminal");
    terminal.ends_with(0);

    assert_eq!(
        fs::read_to_string(home.join("output.txt")).unwrap(),
        format!("{} 1 from the terminal\n", home.display())
    );
    assert_eq!(
        fs::read_to_string(home.join("error.txt")).unwrap(),
        "warned\n"
    );
}

#[test]
fn vault_key_is_the_process_that_vault_was_with_its_parent() {
    let computer = ComputerWithAKeyProgram::whose_vault_key_does(
        r#"echo "$$ $PPID" > "${0%/*}/process and parent""#,
    );

    let mut started = computer.command(&["list"]).spawn().unwrap();
    let process = started.id();
    assert!(started.wait().unwrap().success());

    assert_eq!(
        computer.text_beside_vault_key("process and parent"),
        format!("{process} {}\n", process::id())
    );
}

#[test]
fn the_vault_key_beside_the_file_that_the_links_lead_to_is_started() {
    let computer = ComputerWithAKeyProgram::new();
    let links = computer.world.folder.join("links");
    let started = links.join("started");
    fs::create_dir(&links).unwrap();
    symlink(computer.vault(), links.join("link to vault")).unwrap();
    symlink(links.join("link to vault"), links.join("vault")).unwrap();
    write_a_program(
        &links.join("vault-key"),
        &format!("echo > '{}'", started.display()),
    );
    let search_path = env::join_paths(
        [links.clone()]
            .into_iter()
            .chain(env::split_paths(&env::var_os("PATH").unwrap())),
    )
    .unwrap();
    let mut command = Command::new(links.join("vault"));
    computer.world.surround(&mut command);

    let said = said_by(command.args(["key", "list"]).env("PATH", search_path));

    assert_eq!(said, nothing_said());
    assert!(computer.has_started_vault_key());
    assert!(!started.exists());
}

#[test]
fn a_word_that_is_no_act_is_answered_with_the_forms_of_the_nine_commands() {
    let computer = ComputerWithAKeyProgram::new();
    for words in [
        &["show"][..],
        &["added"],
        &["Run"],
        &[""],
        &["show", "records"],
        &["show", "--help"],
    ] {
        let said = computer.said(words);

        assert_eq!((said.status, said.output.as_str()), (64, ""), "{words:?}");
        assert_holds_the_forms_of_the_keys(&said.error);
        assert!(!computer.has_started_vault_key(), "{words:?}");
    }
}

#[test]
fn a_missing_vault_key_names_the_install_of_the_system_at_each_act() {
    let computer = ComputerWithAKeyProgram::without_vault_key();
    for act in ACTS_ON_THE_KEYS {
        assert_says_that_it_is_not_installed(&computer, &[act, "records"]);
    }
}

#[test]
fn a_link_whose_target_is_gone_counts_as_a_missing_vault_key() {
    let computer = ComputerWithAKeyProgram::without_vault_key();
    symlink(computer.programs.join("gone"), computer.vault_key()).unwrap();

    assert_says_that_it_is_not_installed(&computer, &["list"]);
}

#[test]
fn a_vault_key_that_may_not_be_run_is_named_with_the_reason_of_the_system() {
    let computer = ComputerWithAKeyProgram::new();
    fs::set_permissions(computer.vault_key(), Permissions::from_mode(0o644)).unwrap();

    let said = computer.said(&["list"]);

    assert_eq!((said.status, said.output.as_str()), (1, ""));
    let file = computer.vault_key();
    assert!(
        said.error.contains(file.to_str().unwrap()),
        "{}",
        said.error
    );
    assert!(said.error.contains("Permission denied"), "{}", said.error);
}

#[test]
fn a_word_that_is_no_act_comes_before_a_missing_vault_key() {
    let computer = ComputerWithAKeyProgram::without_vault_key();

    assert_eq!(computer.said(&["show"]).status, 64);
}
