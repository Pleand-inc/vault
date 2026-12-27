#![cfg(test)]

use crate::folder_of_a_test::{new_folder_in, remove};
use crate::written_program;
use std::env;
use std::fs::{self, Permissions};
use std::io::Write;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Output, Stdio};

const INSTALL_SCRIPT: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../scripts/install-in-wsl.sh");
const HELPER_OF_WINDOWS: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../vault-key-presence/main.ps1"
);
const FOLDER_OF_POWERSHELL: &str = "windows/System32/WindowsPowerShell/v1.0";
const HELPER_AS_INSTALLED: &str = "local app's data/vault/vault-key-presence.ps1";
const PROGRAMS: [&str; 2] = ["vault", "vault-key"];
const ANSWERS_THE_FOLDERS_OF_WINDOWS: &str = r#"cat > /dev/null
printf '%s\n' "$*" >> "$ROOT/asked-of-cmd"
case "$3" in
  "echo %LOCALAPPDATA%") printf '%s\r\n' "$ROOT/local app's data" ;;
  "echo %SystemRoot%") printf '%s\r\n' "$ROOT/windows" ;;
esac
"#;
const TURNS_A_PATH_AS_WSL_DOES: &str = r#"cat > /dev/null
if [ "$1" = -w ]; then printf 'W:%s\n' "$2"; else printf '%s\n' "$1"; fi
"#;
const BUILDS_AS_CARGO_DOES: &str = r#"cat > /dev/null
printf '%s\n' "$*" > "$ROOT/asked-of-cargo"
mkdir -p target/release
printf 'the built vault' > target/release/vault
printf 'the built vault-key' > target/release/vault-key
"#;
const FAILS_AS_A_BUILD_DOES: &str = "exit 101";
const NOTES_THAT_AN_ADMINISTRATOR_WAS_ASKED: &str = r#"printf '%s\n' "$*" > "$ROOT/asked-of-sudo"
"#;
const NOTES_THAT_THE_POWERSHELL_OF_THE_PATH_WAS_STARTED: &str = r#"printf '%s\n' "$*" > "$ROOT/asked-of-the-powershell-of-the-path"
"#;
const NOTES_WHAT_POWERSHELL_GETS: &str = r#"printf '%s\n' "$@" > "$ROOT/arguments-of-powershell"
cat > "$ROOT/input-of-powershell"
exit 7
"#;

struct LinuxUnderWsl {
    root: PathBuf,
}

impl Drop for LinuxUnderWsl {
    fn drop(&mut self) {
        remove(&self.root);
    }
}

fn write_a_program(path: &Path, script: &str) {
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    written_program::write_a_program(path, script);
}

impl LinuxUnderWsl {
    fn without_powershell() -> Self {
        let root = new_folder_in(&env::temp_dir(), "vk-wsl-");
        write_a_program(&root.join("bin/cmd.exe"), ANSWERS_THE_FOLDERS_OF_WINDOWS);
        write_a_program(&root.join("bin/wslpath"), TURNS_A_PATH_AS_WSL_DOES);
        write_a_program(&root.join("bin/cargo"), BUILDS_AS_CARGO_DOES);
        fs::create_dir_all(root.join("checkout/scripts")).unwrap();
        fs::create_dir_all(root.join("checkout/vault-key-presence")).unwrap();
        fs::copy(
            INSTALL_SCRIPT,
            root.join("checkout/scripts/install-in-wsl.sh"),
        )
        .unwrap();
        fs::copy(
            HELPER_OF_WINDOWS,
            root.join("checkout/vault-key-presence/main.ps1"),
        )
        .unwrap();
        Self { root }
    }

    fn new() -> Self {
        let linux = Self::without_powershell();
        write_a_program(
            &linux.root.join(FOLDER_OF_POWERSHELL).join("powershell.exe"),
            NOTES_WHAT_POWERSHELL_GETS,
        );
        linux
    }

    fn command(&self, program: &Path) -> Command {
        let mut command = Command::new(program);
        command
            .env_clear()
            .env("ROOT", &self.root)
            .env("HOME", self.root.join("home"))
            .env(
                "PATH",
                format!("{}:/usr/bin:/bin", self.root.join("bin").display()),
            );
        command
    }

    fn install_into(&self, folder_of_programs: Option<&Path>) -> Command {
        let mut install = self.command(Path::new("/bin/sh"));
        install.arg(self.root.join("checkout/scripts/install-in-wsl.sh"));
        if let Some(folder) = folder_of_programs {
            install.env("VAULT_KEY_BIN_DIR", folder);
        }
        install
    }

    fn installed_into(&self, folder_of_programs: Option<&Path>) -> Output {
        self.install_into(folder_of_programs).output().unwrap()
    }

    fn text_of(&self, file: &str) -> String {
        fs::read_to_string(self.root.join(file)).unwrap()
    }
}

fn said(output: &Output) -> String {
    String::from_utf8_lossy(&output.stdout).into_owned()
}

fn assert_holds_the_built_programs(folder: &Path) {
    for name in PROGRAMS {
        let program = folder.join(name);
        assert_eq!(
            fs::read_to_string(&program).unwrap(),
            format!("the built {name}")
        );
        assert_eq!(
            fs::metadata(&program).unwrap().permissions().mode() & 0o777,
            0o755,
            "{name}"
        );
    }
}

#[test]
fn it_builds_both_programs_and_puts_them_and_the_helper_where_each_system_finds_them() {
    let linux = LinuxUnderWsl::new();

    let installed = linux.installed_into(None);

    assert_eq!(installed.status.code(), Some(0));
    assert_eq!(
        linux.text_of("asked-of-cargo"),
        "build --release --locked --package vault --package vault-key\n"
    );
    assert_holds_the_built_programs(&linux.root.join("home/.local/bin"));
    assert_eq!(
        linux.text_of(HELPER_AS_INSTALLED),
        fs::read_to_string(HELPER_OF_WINDOWS).unwrap()
    );
    assert!(said(&installed).contains("PATH 에 없습니다"));
}

#[test]
fn the_installed_helper_gives_powershell_the_script_the_act_and_the_input_and_ends_as_it_does() {
    let linux = LinuxUnderWsl::new();
    write_a_program(
        &linux.root.join("bin/powershell.exe"),
        NOTES_THAT_THE_POWERSHELL_OF_THE_PATH_WAS_STARTED,
    );
    linux.installed_into(None);
    let mut helper = linux
        .command(&linux.root.join("home/.local/bin/vault-key-presence"))
        .arg("open")
        .stdin(Stdio::piped())
        .spawn()
        .unwrap();

    helper
        .stdin
        .take()
        .unwrap()
        .write_all(b"what is asked")
        .unwrap();
    let ended = helper.wait().unwrap();

    assert_eq!(ended.code(), Some(7));
    assert_eq!(
        linux.text_of("arguments-of-powershell"),
        format!(
            "-NoLogo\n-NoProfile\n-NonInteractive\n-ExecutionPolicy\nBypass\n-File\nW:{}\nopen\n",
            linux.root.join(HELPER_AS_INSTALLED).display()
        )
    );
    assert_eq!(linux.text_of("input-of-powershell"), "what is asked");
    assert!(!linux
        .root
        .join("asked-of-the-powershell-of-the-path")
        .exists());
}

#[test]
fn a_shell_that_reads_its_commands_from_its_input_runs_the_command_after_the_install() {
    let linux = LinuxUnderWsl::new();
    let mut shell = linux
        .command(Path::new("/bin/sh"))
        .arg("-s")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();

    shell
        .stdin
        .take()
        .unwrap()
        .write_all(
            b"sh \"$ROOT/checkout/scripts/install-in-wsl.sh\"\necho the command after the install\n",
        )
        .unwrap();
    let ended = shell.wait_with_output().unwrap();

    assert_eq!(ended.status.code(), Some(0));
    assert!(said(&ended).contains("설치했습니다."));
    assert!(said(&ended).ends_with("the command after the install\n"));
}

#[test]
fn a_named_folder_takes_the_programs_and_one_on_the_path_is_not_asked_for() {
    let linux = LinuxUnderWsl::new();
    let on_the_path = linux.root.join("bin");

    let installed = linux.installed_into(Some(&on_the_path));

    assert_eq!(installed.status.code(), Some(0));
    assert_holds_the_built_programs(&on_the_path);
    assert!(on_the_path.join("vault-key-presence").is_file());
    assert!(!linux.root.join("home/.local").exists());
    assert!(!said(&installed).contains("PATH"));
}

#[test]
fn files_of_the_names_of_the_programs_are_replaced() {
    let linux = LinuxUnderWsl::new();
    let folder = linux.root.join("programs");
    for name in PROGRAMS {
        write_a_program(&folder.join(name), "exit 9");
    }

    let installed = linux.installed_into(Some(&folder));

    assert_eq!(installed.status.code(), Some(0));
    assert_holds_the_built_programs(&folder);
}

#[test]
fn another_vault_that_the_path_gives_first_is_named() {
    let linux = LinuxUnderWsl::new();
    let another = linux.root.join("bin/vault");
    write_a_program(&another, "exit 9");
    let folder = linux.root.join("programs");
    let search_path = format!(
        "{}:{}:/usr/bin:/bin",
        linux.root.join("bin").display(),
        folder.display()
    );

    let installed = linux
        .install_into(Some(&folder))
        .env("PATH", search_path)
        .output()
        .unwrap();

    assert_eq!(installed.status.code(), Some(0));
    assert_holds_the_built_programs(&folder);
    let warning = format!("PATH 에서 먼저 찾는 vault 는 {} 입니다", another.display());
    assert!(said(&installed).contains(&warning), "{}", said(&installed));
    assert!(!said(&installed).contains("PATH 에 없습니다"));
}

#[test]
fn without_powershell_it_ends_with_1_and_builds_and_installs_nothing() {
    let linux = LinuxUnderWsl::without_powershell();

    let installed = linux.installed_into(None);

    assert_eq!(installed.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&installed.stderr).contains("Windows PowerShell"));
    assert!(!linux.root.join("asked-of-cargo").exists());
    assert!(!linux.root.join("home").exists());
    assert!(!linux.root.join("local app's data").exists());
}

#[test]
fn a_build_that_fails_ends_the_install_with_its_status_and_an_older_build_is_not_installed() {
    let linux = LinuxUnderWsl::new();
    write_a_program(&linux.root.join("bin/cargo"), FAILS_AS_A_BUILD_DOES);
    for name in PROGRAMS {
        write_a_program(
            &linux.root.join("checkout/target/release").join(name),
            "exit 9",
        );
    }

    let installed = linux.installed_into(None);

    assert_eq!(installed.status.code(), Some(101));
    assert!(!said(&installed).contains("설치했습니다"));
    assert!(!linux.root.join("home").exists());
    assert!(!linux.root.join("local app's data").exists());
}

#[test]
fn a_folder_that_the_person_may_not_write_ends_the_install_and_no_administrator_is_asked() {
    let linux = LinuxUnderWsl::new();
    write_a_program(
        &linux.root.join("bin/sudo"),
        NOTES_THAT_AN_ADMINISTRATOR_WAS_ASKED,
    );
    fs::write(linux.root.join("a-file"), "").unwrap();

    let installed = linux.installed_into(Some(&linux.root.join("a-file/programs")));

    assert_ne!(installed.status.code(), Some(0));
    assert!(!said(&installed).contains("설치했습니다"));
    assert!(!linux.root.join("asked-of-sudo").exists());
}

#[test]
fn a_folder_of_windows_that_cannot_be_written_ends_the_install_and_asks_windows_for_no_administrator(
) {
    let linux = LinuxUnderWsl::new();
    write_a_program(
        &linux.root.join("bin/powershell.exe"),
        NOTES_THAT_THE_POWERSHELL_OF_THE_PATH_WAS_STARTED,
    );
    let folder_of_windows = linux.root.join("local app's data");
    fs::create_dir(&folder_of_windows).unwrap();
    fs::set_permissions(&folder_of_windows, Permissions::from_mode(0o555)).unwrap();

    let installed = linux.installed_into(None);
    fs::set_permissions(&folder_of_windows, Permissions::from_mode(0o755)).unwrap();

    assert_ne!(installed.status.code(), Some(0));
    assert!(!said(&installed).contains("설치했습니다"));
    assert!(!folder_of_windows.join("vault").exists());
    for name in PROGRAMS {
        assert!(!linux.root.join("home/.local/bin").join(name).exists());
    }
    assert_eq!(
        linux.text_of("asked-of-cmd"),
        "/d /c echo %LOCALAPPDATA%\n/d /c echo %SystemRoot%\n"
    );
    for asked_of_powershell in [
        "arguments-of-powershell",
        "asked-of-the-powershell-of-the-path",
    ] {
        assert!(!linux.root.join(asked_of_powershell).exists());
    }
}
