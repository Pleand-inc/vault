#![cfg(test)]

use crate::host_process::ORIGIN;
#[cfg(windows)]
use crate::registry_of_windows::{file_that_the_registry_names, RegistryOfBefore};
use crate::support::{list_of, said_by, Said, World, MAIL, PROGRAM};
use serde::Deserialize;
use std::ffi::OsStr;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

const NAME_OF_THE_FILE: &str = "com.pleand.vault.json";
const LAST_LINE: &str =
    "\n확장이 열려 있으면 팝업을 다시 여세요. 실행 파일을 옮기면 이 명령을 다시 실행해야 합니다.\n";

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
struct Registration {
    name: String,
    description: String,
    path: PathBuf,
    #[serde(rename = "type")]
    kind: String,
    allowed_origins: Vec<String>,
}

#[cfg(not(windows))]
struct RegistryOfBefore;

#[cfg(not(windows))]
impl RegistryOfBefore {
    fn kept() -> Self {
        Self
    }
}

fn path_of_the_program() -> PathBuf {
    let path = Path::new(PROGRAM).canonicalize().unwrap();
    let written = path.to_str().unwrap();
    PathBuf::from(written.strip_prefix(r"\\?\").unwrap_or(written))
}

fn registration_of_this_program() -> Registration {
    Registration {
        name: "com.pleand.vault".to_owned(),
        description: "vault: 브라우저 확장이 금고 파일(암호문)을 읽고 쓰게 한다".to_owned(),
        path: path_of_the_program(),
        kind: "stdio".to_owned(),
        allowed_origins: vec![ORIGIN.to_owned()],
    }
}

fn registration_in(folder: &Path) -> Registration {
    serde_json::from_str(&fs::read_to_string(folder.join(NAME_OF_THE_FILE)).unwrap()).unwrap()
}

fn folder_of_the_user(world: &World) -> PathBuf {
    if cfg!(windows) {
        world.home().join("AppData").join("vault")
    } else if cfg!(target_os = "macos") {
        world
            .home()
            .join("Library/Application Support/Google/Chrome/NativeMessagingHosts")
    } else {
        world
            .home()
            .join(".config/google-chrome/NativeMessagingHosts")
    }
}

fn success(output: String) -> Said {
    Said {
        status: 0,
        output,
        error: String::new(),
    }
}

fn told_of_a_connection(world: &World, folder: &Path, warning: &str) -> String {
    let file = folder.join(NAME_OF_THE_FILE);
    let registry = if cfg!(windows) {
        format!(
            "  레지스트리: HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\com.pleand.vault → {}\n",
            file.display()
        )
    } else {
        String::new()
    };
    format!(
        "Chrome 확장과 연결했습니다.\n  호스트 설정: {}\n{registry}  호스트 실행 파일: {}\n  Chrome 이 쓸 금고 파일: {} (기본값)\n{warning}{LAST_LINE}",
        file.display(),
        path_of_the_program().display(),
        world
            .folders()
            .of_the_configuration
            .join("vault.json")
            .display(),
    )
}

fn in_a_folder<Folder: AsRef<OsStr>>(act: &str, folder: Folder) -> [std::ffi::OsString; 4] {
    [
        "chrome".into(),
        act.into(),
        "--dir".into(),
        folder.as_ref().into(),
    ]
}

fn on_the_default_file(world: &World, arguments: &[impl AsRef<OsStr>]) -> Said {
    said_by(world.command(arguments).env_remove("VAULT_FILE"))
}

#[cfg(unix)]
#[test]
fn a_registration_names_the_program_behind_a_link_each_time() {
    let world = World::new();
    let link = world.folder.join("link");
    std::os::unix::fs::symlink(PROGRAM, &link).unwrap();
    let folder = world.folder.join("a").join("hosts");

    for _ in 0..2 {
        let mut command = Command::new(&link);
        world.surround(&mut command);
        command
            .args(in_a_folder("connect", &folder))
            .env_remove("VAULT_FILE");

        assert_eq!(
            said_by(&mut command),
            success(told_of_a_connection(&world, &folder, ""))
        );
        assert_eq!(registration_in(&folder), registration_of_this_program());
    }
}

#[test]
fn a_registration_of_another_program_is_replaced() {
    let _registry = RegistryOfBefore::kept();
    let world = World::new();
    let folder = world.folder.join("hosts");
    fs::create_dir(&folder).unwrap();
    fs::write(
        folder.join(NAME_OF_THE_FILE),
        format!(
            r#"{{"name":"com.pleand.vault","description":"{}","path":"/bin/another","type":"stdio","allowed_origins":["chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/"]}}"#,
            "x".repeat(1000)
        ),
    )
    .unwrap();

    let said = on_the_default_file(&world, &in_a_folder("connect", &folder));

    assert_eq!(said, success(told_of_a_connection(&world, &folder, "")));
    assert_eq!(registration_in(&folder), registration_of_this_program());
}

#[test]
fn without_a_folder_the_registration_goes_where_chrome_looks() {
    let _registry = RegistryOfBefore::kept();
    let world = World::new();
    let folder = folder_of_the_user(&world);

    assert_eq!(
        on_the_default_file(&world, &["chrome", "connect"]),
        success(told_of_a_connection(&world, &folder, ""))
    );
    assert_eq!(registration_in(&folder), registration_of_this_program());

    let told = format!(
        "Chrome 연결을 해제했습니다: {}\n",
        folder.join(NAME_OF_THE_FILE).display()
    );
    assert_eq!(
        on_the_default_file(&world, &["chrome", "disconnect"]),
        success(told)
    );
    assert!(!folder.join(NAME_OF_THE_FILE).exists());
}

#[test]
fn a_file_that_only_the_terminal_uses_is_warned_of() {
    let _registry = RegistryOfBefore::kept();
    let world = World::new();
    let folder = world.folder.join("hosts");
    let other = world.folder.join("other.json");
    let warning = format!(
        "\n주의: 이 셸은 VAULT_FILE 로 {} 를 쓰지만 Chrome 은 그 환경변수를 모릅니다.\n  같은 파일을 쓰려면: vault file use {:?}\n",
        other.display(),
        other.to_str().unwrap()
    );
    let of_chrome = world.folders().of_the_configuration.join("vault.json");
    let line = in_a_folder("connect", &folder);

    for (variable, warning) in [(&other, warning.as_str()), (&of_chrome, "")] {
        let said = said_by(world.command(&line).env("VAULT_FILE", variable));

        assert_eq!(
            said,
            success(told_of_a_connection(&world, &folder, warning))
        );
    }
}

#[test]
fn chrome_is_told_the_file_of_the_configuration_and_a_broken_one_is_named() {
    let _registry = RegistryOfBefore::kept();
    let world = World::new();
    let folder = world.folder.join("hosts");
    let line = in_a_folder("connect", &folder);
    world.write_the_configuration(r#"{"vaultFile":"~/vault.json"}"#);

    let said = on_the_default_file(&world, &line);

    assert_eq!(said.status, 0);
    assert!(said.output.contains(&format!(
        "  Chrome 이 쓸 금고 파일: {} (설정 파일 {})\n",
        world.home().join("vault.json").display(),
        world.configuration_file().display()
    )));

    world.write_the_configuration("{");
    let said = on_the_default_file(&world, &line);

    assert_eq!((said.status, said.output.as_str()), (1, ""));
    assert!(said.error.starts_with(&format!(
        "vault: 설정 파일을 읽을 수 없습니다 ({})",
        world.configuration_file().display()
    )));
}

#[test]
fn a_registration_is_taken_away_and_the_vault_stays() {
    let _registry = RegistryOfBefore::kept();
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let there = world.bytes();
    let folder = world.folder.join("hosts");
    said_by(&mut world.command(&in_a_folder("connect", &folder)));
    assert!(folder.join(NAME_OF_THE_FILE).exists());

    for _ in 0..2 {
        assert_eq!(
            said_by(&mut world.command(&in_a_folder("disconnect", &folder))),
            success(format!(
                "Chrome 연결을 해제했습니다: {}\n",
                folder.join(NAME_OF_THE_FILE).display()
            ))
        );
        assert!(!folder.join(NAME_OF_THE_FILE).exists());
    }
    assert_eq!(world.bytes(), there);
}

#[test]
fn a_folder_is_read_before_the_group_and_before_the_act() {
    let _registry = RegistryOfBefore::kept();
    let world = World::new();
    let folder = world.folder.join("hosts");
    let there = folder.to_str().unwrap();

    let connected = said_by(&mut world.command(&["--dir", there, "chrome", "connect"]));
    assert_eq!(connected.status, 0);
    assert_eq!(registration_in(&folder), registration_of_this_program());

    let disconnected = said_by(&mut world.command(&["chrome", "--dir", there, "disconnect"]));
    assert_eq!(disconnected.status, 0);
    assert!(!folder.join(NAME_OF_THE_FILE).exists());
}

#[test]
fn a_word_too_many_and_an_option_of_another_command_count_for_nothing_at_a_registration() {
    let _registry = RegistryOfBefore::kept();
    let world = World::new();
    let folder = world.folder.join("hosts");
    let there = folder.to_str().unwrap();

    for (act, is_registered) in [("connect", true), ("disconnect", false)] {
        let line = ["chrome", act, "extra", "--url", "x", "--dir", there];
        let said = said_by(&mut world.command(&line));

        assert_eq!(said.status, 0, "{act}");
        assert_eq!(folder.join(NAME_OF_THE_FILE).exists(), is_registered);
        assert_eq!(
            said,
            said_by(&mut world.command(&in_a_folder(act, &folder)))
        );
    }
}

#[cfg(windows)]
#[test]
fn the_registry_names_the_file_of_the_last_registration_until_it_is_taken_away() {
    let _registry = RegistryOfBefore::kept();
    let world = World::new();
    let folder = world.folder.join("hosts");

    on_the_default_file(&world, &["chrome", "connect"]);
    assert_eq!(
        file_that_the_registry_names(),
        Some(folder_of_the_user(&world).join(NAME_OF_THE_FILE))
    );

    on_the_default_file(&world, &in_a_folder("connect", &folder));
    assert_eq!(
        file_that_the_registry_names(),
        Some(folder.join(NAME_OF_THE_FILE))
    );

    for _ in 0..2 {
        let said = on_the_default_file(&world, &["chrome", "disconnect"]);

        assert_eq!(said.status, 0);
        assert_eq!(file_that_the_registry_names(), None);
        assert!(!folder_of_the_user(&world).join(NAME_OF_THE_FILE).exists());
    }
}
