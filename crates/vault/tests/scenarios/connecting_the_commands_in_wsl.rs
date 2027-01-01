#![cfg(test)]

use crate::building_the_helper::compile;
use crate::host_process::{HostProcess, ORIGIN};
use crate::support::{World, PROGRAM};
use std::env::consts::EXE_SUFFIX;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

const ANSWERS_AS_THE_TEST_SAYS: &str = r#"
use std::{env, fs, io, process};

fn main() {
    let words: Vec<String> = env::args().skip(1).collect();
    let mut input = String::new();
    io::stdin().read_line(&mut input).unwrap();
    let before = fs::read_to_string("asked").unwrap_or_default();
    fs::write("asked", format!("{before}{}|{}\n", words.join(" "), input.trim_end())).unwrap();
    print!("{}", fs::read_to_string("says").unwrap());
    process::exit(fs::read_to_string("ends-with").unwrap().parse().unwrap());
}
"#;
const STATUS: &str = r#"{"type":"asking-device-status"}"#;
const STATUS_OF_A_FURTHER_ACCOUNT: &str = r#"{"type":"asking-device-status","furtherVault":"f"}"#;
const LOGIN: &str = r#"{"type":"login-ask","id":7,"page":"https://shop.example.com"}"#;
const NOT_INSTALLED: &str =
    r#"{"ok":true,"installed":false,"server":null,"person":null,"device":null}"#;
const NO_CONNECTION: &str = r#"{"server":null,"person":null,"device":null}"#;
const A_CONNECTION: &str = r#"{"server":"https://vault.company.example","person":"aaaaaaaa-0000-4000-8000-000000000001","device":"bbbbbbbb-0000-4000-8000-000000000001"}"#;
const REQUESTS_OF_A_FURTHER_ACCOUNT: [&str; 4] = [
    r#"{"type":"asking-device-keys","furtherVault":"f"}"#,
    r#"{"type":"asking-device-connect","furtherVault":"f","server":"https://vault.company.example","person":"p","device":"d","questionKey":"q","account":"name@home.example"}"#,
    r#"{"type":"asking-device-settings","furtherVault":"f","device":"d","settings":{"iv":"i","ct":"c"}}"#,
    r#"{"type":"asking-device-forget","furtherVault":"f","device":"d"}"#,
];

fn files_under(folder: &Path) -> Vec<PathBuf> {
    let mut files = Vec::new();
    for entry in fs::read_dir(folder).unwrap() {
        let path = entry.unwrap().path();
        if path.is_dir() {
            files.extend(files_under(&path));
        } else {
            files.push(path);
        }
    }
    files.sort();
    files
}

struct Windows {
    world: World,
}

impl Windows {
    fn new() -> Self {
        Self {
            world: World::new(),
        }
    }

    fn with_a_vault_in_wsl() -> Self {
        let windows = Self::new();
        let source = windows.world.folder.join("vault-in-wsl.rs");
        fs::write(&source, ANSWERS_AS_THE_TEST_SAYS).unwrap();
        compile(&source, &windows.program());
        windows.install_with("-d");
        windows
    }

    fn program(&self) -> PathBuf {
        self.world.folder.join(format!("wsl{EXE_SUFFIX}"))
    }

    fn install(&self, text: &str) {
        let folder = self.world.local_folder_of_windows().join("vault");
        fs::create_dir_all(&folder).unwrap();
        fs::write(folder.join("vault-in-wsl.json"), text).unwrap();
    }

    fn install_with(&self, word: &str) {
        self.install(
            &serde_json::json!({ "start": [self.program(), word, "a distribution"] }).to_string(),
        );
    }

    fn uninstall(&self) {
        let folder = self.world.local_folder_of_windows();
        fs::remove_file(folder.join("vault").join("vault-in-wsl.json")).unwrap();
    }

    fn says(&self, output: &str, status: u8) {
        fs::write(self.world.folder.join("says"), output).unwrap();
        fs::write(self.world.folder.join("ends-with"), status.to_string()).unwrap();
    }

    fn asked(&self) -> Vec<String> {
        fs::read_to_string(self.world.folder.join("asked"))
            .unwrap_or_default()
            .lines()
            .map(str::to_owned)
            .collect()
    }

    fn files(&self) -> Vec<PathBuf> {
        files_under(&self.world.folder)
            .into_iter()
            .filter(|file| !file.ends_with("asked"))
            .collect()
    }

    fn host(&self) -> HostProcess {
        let mut command = Command::new(PROGRAM);
        self.world.surround(&mut command);
        HostProcess::started_by(command.arg(ORIGIN))
    }
}

#[test]
fn the_status_is_the_connection_that_the_vault_in_wsl_writes() {
    let windows = Windows::with_a_vault_in_wsl();
    let mut host = windows.host();

    windows.says(A_CONNECTION, 0);
    let connected = host.ask(STATUS);
    windows.says(NO_CONNECTION, 0);
    let not_connected = host.ask(STATUS_OF_A_FURTHER_ACCOUNT);

    assert_eq!(connected["installed"], "true");
    assert_eq!(connected["server"], "\"https://vault.company.example\"");
    assert_eq!(
        connected["person"],
        "\"aaaaaaaa-0000-4000-8000-000000000001\""
    );
    assert_eq!(
        connected["device"],
        "\"bbbbbbbb-0000-4000-8000-000000000001\""
    );
    assert_eq!(not_connected["installed"], "true");
    assert_eq!(not_connected["device"], "null");
    assert_eq!(
        windows.asked(),
        [
            r#"-d a distribution part asking-device status|{"furtherVault":null}"#,
            r#"-d a distribution part asking-device status|{"furtherVault":"f"}"#,
        ]
    );
}

#[test]
fn each_other_act_goes_to_the_vault_in_wsl_with_what_the_request_gave() {
    let windows = Windows::with_a_vault_in_wsl();
    windows.says(r#"{"encryptionPublicKey":"e","signaturePublicKey":"s"}"#, 0);
    let mut host = windows.host();
    let before = windows.files();

    let [keys, connected, followed, forgotten] =
        REQUESTS_OF_A_FURTHER_ACCOUNT.map(|request| host.ask(request));

    assert_eq!(keys["encryptionPublicKey"], "\"e\"");
    assert_eq!(keys["signaturePublicKey"], "\"s\"");
    for kept in [connected, followed, forgotten] {
        assert_eq!(kept["ok"], "true", "{kept:?}");
    }
    assert_eq!(
        windows.asked(),
        [
            r#"keys|{"furtherVault":"f"}"#,
            r#"connect|{"furtherVault":"f","server":"https://vault.company.example","person":"p","device":"d","questionKey":"q","account":"name@home.example"}"#,
            r#"settings|{"furtherVault":"f","device":"d","settings":{"iv":"i","ct":"c"}}"#,
            r#"forget|{"furtherVault":"f","device":"d"}"#,
        ]
        .map(|act| format!("-d a distribution part asking-device {act}"))
    );
    assert_eq!(windows.files(), before);
}

#[test]
fn a_refusal_of_the_vault_in_wsl_is_a_bad_request_and_a_fault_an_error_of_the_commands() {
    let windows = Windows::with_a_vault_in_wsl();
    let mut host = windows.host();

    windows.says("", 2);
    let refused = host.ask(STATUS);
    let refused_acts = REQUESTS_OF_A_FURTHER_ACCOUNT.map(|request| host.ask(request));
    windows.says("", 1);
    let without_a_status = host.ask_for_the_text(STATUS);
    let failed = REQUESTS_OF_A_FURTHER_ACCOUNT.map(|request| host.ask(request));
    windows.says("no keys", 0);
    let of_no_keys = host.ask(REQUESTS_OF_A_FURTHER_ACCOUNT[0]);

    assert_eq!(refused["error"], "\"bad-request\"");
    for answer in refused_acts {
        assert_eq!(answer["error"], "\"bad-request\"", "{answer:?}");
    }
    assert_eq!(without_a_status, NOT_INSTALLED);
    assert_eq!(of_no_keys["error"], "\"asking-device\"");
    for answer in failed {
        assert_eq!(answer["error"], "\"asking-device\"", "{answer:?}");
    }
}

#[test]
fn a_file_that_starts_no_vault_gives_no_commands() {
    let windows = Windows::with_a_vault_in_wsl();
    let mut host = windows.host();

    windows.says("no connection", 0);
    let of_no_json = host.ask_for_the_text(STATUS);
    let of_the_files = [
        "no json",
        r#"{"start":[]}"#,
        r#"{"start":["a-program-that-is-not-there"]}"#,
    ]
    .map(|text| {
        windows.install(text);
        host.ask_for_the_text(STATUS)
    });

    assert_eq!(of_no_json, NOT_INSTALLED);
    assert_eq!(of_the_files, [NOT_INSTALLED; 3]);
}

#[test]
fn the_file_is_read_anew_for_each_request() {
    let windows = Windows::with_a_vault_in_wsl();
    windows.says(NO_CONNECTION, 0);
    windows.uninstall();
    let mut host = windows.host();

    let before = host.ask_for_the_text(STATUS);
    windows.install_with("the first");
    host.ask(STATUS);
    windows.install_with("the second");
    host.ask(REQUESTS_OF_A_FURTHER_ACCOUNT[3]);
    windows.uninstall();
    let after = host.ask_for_the_text(STATUS);

    assert_eq!(before, NOT_INSTALLED);
    assert_eq!(after, NOT_INSTALLED);
    assert_eq!(
        windows.asked(),
        [
            r#"the first a distribution part asking-device status|{"furtherVault":null}"#,
            r#"the second a distribution part asking-device forget|{"furtherVault":"f","device":"d"}"#,
        ]
    );
}

#[test]
fn a_login_is_asked_by_the_vault_in_wsl() {
    let windows = Windows::with_a_vault_in_wsl();
    let mut host = windows.host();

    windows.says(
        "{\"event\":\"login-waits-for-an-approval\"}\n{\"ok\":true,\"username\":\"u\",\"password\":\"p\"}\n",
        0,
    );
    let waits = host.ask(LOGIN);
    let given = host.next_text();
    windows.says("", 2);
    let refused = host.ask(LOGIN);
    windows.uninstall();
    let without_a_vault = host.ask(LOGIN);

    assert_eq!(waits["event"], "\"login-waits-for-an-approval\"");
    assert_eq!(given, r#"{"id":7,"ok":true,"username":"u","password":"p"}"#);
    assert_eq!(refused["error"], "\"bad-request\"");
    assert_eq!(without_a_vault["error"], "\"failed\"");
    assert_eq!(
        windows.asked(),
        [r#"-d a distribution part login ask|{"page":"https://shop.example.com"}"#; 2]
    );
}
