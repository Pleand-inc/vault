#![cfg(test)]

use crate::folder_of_a_test;
use crate::home_of_the_user::Home;
use crate::support::{
    code_of, set_mode, text_of, FIXTURE_OF_THE_VAULT, PASSWORD, SECONDS_IN_THE_STEP_100, SECRET,
    VAULT_KEY_OF_A_WRITTEN_ENROLLMENT,
};
use crate::vault_on_disk::VAULT_THAT_GO_WROTE_WITHOUT_A_MASTER_PASSWORD;
use crate::written_program::write_a_program;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::env;
use std::fs::{self, DirBuilder};
use std::os::unix::fs::{DirBuilderExt, MetadataExt};
use std::path::{Path, PathBuf};
use std::process::{Command, Output, Stdio};

const BUILT_VAULT: &str = env!("CARGO_BIN_EXE_vault");
const PLACE_OF_VAULT: &str = "Library/Application Support/vault/bin/vault";
const FOLDER_OF_THE_LINK: &str = "usr/local/bin";
const NAME_OF_THE_VAULT_FILE: &str = "vault.json";
const SUDO_ASKS_FOR_A_PASSWORD: &str = "sudo-asks-for-a-password";

pub struct UserOfSudo {
    pub id: u32,
    name: &'static str,
}

impl UserOfSudo {
    pub fn variables(&self) -> [(&'static str, String); 2] {
        [
            ("SUDO_UID", self.id.to_string()),
            ("SUDO_USER", self.name.to_owned()),
        ]
    }
}

pub fn owned_by(owner: u32, places: &[&Path]) -> (&'static str, String) {
    let places = env::join_paths(places).unwrap();
    (
        "VAULT_OTP_OWNER_OF_PLACES",
        format!("{owner} {}", places.display()),
    )
}

pub const DANA: UserOfSudo = UserOfSudo {
    id: 501,
    name: "dana",
};
pub const EVE: UserOfSudo = UserOfSudo {
    id: 502,
    name: "eve",
};
pub const USER_WHO_RUNS_NO_TEST: UserOfSudo = UserOfSudo {
    id: 7001,
    name: "mina",
};

#[derive(Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Enrollment {
    pub user: u32,
    pub vault_file: PathBuf,
    pub vault_id: String,
    pub vault_key: Vec<u8>,
    pub secret: Vec<u8>,
    pub last_step: u64,
    pub wrong_codes: u32,
}

pub struct Mac {
    pub folder: PathBuf,
    pub vault: PathBuf,
    pub code_folder: PathBuf,
    pub rule_folder: PathBuf,
    pub vault_file: PathBuf,
    pub me: u32,
}

impl Drop for Mac {
    fn drop(&mut self) {
        folder_of_a_test::remove(&self.folder);
    }
}

fn make_folders_that_root_alone_can_write(folder: &Path, upmost: &Path) {
    fs::create_dir_all(folder).unwrap();
    for made in folder.ancestors().take_while(|made| *made != upmost) {
        set_mode(made, 0o755);
    }
    set_mode(upmost, 0o755);
}

impl Mac {
    pub fn new() -> Self {
        Self::with_the_paths(PLACE_OF_VAULT, NAME_OF_THE_VAULT_FILE)
    }

    pub fn with_the_paths(vault: &str, vault_file: &str) -> Self {
        let folder =
            folder_of_a_test::new_folder_in(&env::temp_dir().canonicalize().unwrap(), "vault-");
        let mac = Self {
            vault: folder.join(vault),
            code_folder: folder.join("Library/Application Support/vault/code"),
            rule_folder: folder.join("sudoers.d"),
            vault_file: folder.join(vault_file),
            me: fs::metadata(&folder).unwrap().uid(),
            folder,
        };
        for made in [
            mac.vault.parent().unwrap(),
            &mac.code_folder,
            &mac.folder_of_the_link(),
        ] {
            make_folders_that_root_alone_can_write(made, &mac.folder);
        }
        fs::create_dir(&mac.rule_folder).unwrap();
        fs::create_dir(mac.accounts()).unwrap();
        fs::hard_link(BUILT_VAULT, &mac.vault)
            .or_else(|_on_another_volume| fs::copy(BUILT_VAULT, &mac.vault).map(|_bytes| ()))
            .unwrap();
        mac.write_the_stand_in_of_sudo();
        mac.write_the_stand_in_of_a_part();
        mac.write_the_stand_in_of_visudo();
        mac.write_the_stand_in_of_dscl();
        fs::create_dir_all(mac.vault_file.parent().unwrap()).unwrap();
        fs::copy(FIXTURE_OF_THE_VAULT, &mac.vault_file).unwrap();
        mac
    }

    pub fn whose_parts_are_those_of_vault_for(home: &Home) -> Self {
        let mut mac = Self::new();
        fs::write(
            mac.path_of("home-of-the-user"),
            home.folder.display().to_string(),
        )
        .unwrap();
        mac.vault_file.clone_from(&home.vault_file);
        mac
    }

    pub fn with_a_vault_of_its_own() -> Self {
        let mac = Self::new();
        fs::remove_file(&mac.vault).unwrap();
        fs::copy(BUILT_VAULT, &mac.vault).unwrap();
        mac
    }

    pub fn without_a_master_password() -> Self {
        let mac = Self::new();
        fs::write(
            &mac.vault_file,
            VAULT_THAT_GO_WROTE_WITHOUT_A_MASTER_PASSWORD,
        )
        .unwrap();
        mac
    }

    pub fn path_of(&self, name: &str) -> PathBuf {
        self.folder.join(name)
    }

    pub fn folder_of_the_link(&self) -> PathBuf {
        self.path_of(FOLDER_OF_THE_LINK)
    }

    pub fn link(&self) -> PathBuf {
        self.folder_of_the_link().join("vault")
    }

    fn at(&self, name: &str) -> String {
        self.path_of(name).display().to_string()
    }

    fn write_the_stand_in_of_sudo(&self) {
        write_a_program(
            &self.path_of("sudo"),
            &format!(
                "case \"$*\" in\n\
                 '-n -u _vaultotp '*) shift 3; exec /usr/bin/env VAULT_OTP_USER=_vaultotp \"$@\" ;;\n\
                 '{vault} part code '*) exec /usr/bin/env VAULT_OTP_USER=root \"$@\" ;;\n\
                 esac\n\
                 {{ printf 'args:'; printf ' %s' \"$@\"; printf '\\n'; /usr/bin/env | /usr/bin/sed 's/^/env: /'; }} >> '{log}'\n\
                 [ \"$1\" = -n ] && [ \"$2\" = -H ] && [ \"$3\" = -u ] || exit 64\n\
                 shift 4\n\
                 if [ -e '{asks_for_a_password}'\"-$3\" ]; then echo 'sudo: a password is required' >&2; exit 1; fi\n\
                 if [ -e '{home}' ]; then HOME=\"$(/bin/cat '{home}')\"; export HOME; exec \"$@\"; fi\n\
                 shift\n\
                 exec '{part}' \"$@\"",
                vault = self.vault.display(),
                log = self.at("sudo.log"),
                asks_for_a_password = self.at(SUDO_ASKS_FOR_A_PASSWORD),
                home = self.at("home-of-the-user"),
                part = self.at("stand-in-of-a-part"),
            ),
        );
    }

    fn write_the_stand_in_of_a_part(&self) {
        write_a_program(
            &self.path_of("stand-in-of-a-part"),
            &format!(
                "/usr/bin/env >> '{environment}'\n\
                 printf '%s\\n' \"$*\" >> '{started}'\n\
                 if [ \"$2\" = lock ]; then\n\
                 /bin/cat > '{input}'\n\
                 if [ -e '{lock_refuses}' ]; then echo 'lock refused' >&2; exit 1; fi\n\
                 fi\n\
                 if [ \"$2\" = hold ]; then\n\
                 IFS= read -r key\n\
                 printf '%s\\n' \"$key\" > '{key}'\n\
                 /bin/sleep \"$(/bin/cat '{silence}' 2>/dev/null || echo 0)\"\n\
                 if [ -e '{hold_refuses}' ]; then echo '금고 파일을 읽지 못해 키를 열지 않았습니다' >&2; exit 1; fi\n\
                 echo $$ > '{pid}'\n\
                 echo '키를 열었습니다'\n\
                 exec /bin/sleep \"$(/bin/cat '{seconds}' 2>/dev/null || echo 0)\"\n\
                 fi",
                environment = self.at("environment-of-the-parts"),
                started = self.at("started"),
                input = self.at("input-of-lock"),
                lock_refuses = self.at("lock-refuses"),
                key = self.at("key-given-to-hold"),
                silence = self.at("seconds-before-the-answer-of-hold"),
                hold_refuses = self.at("hold-refuses"),
                pid = self.at("hold.pid"),
                seconds = self.at("seconds-of-hold"),
            ),
        );
    }

    fn write_the_stand_in_of_visudo(&self) {
        write_a_program(
            &self.path_of("visudo"),
            &format!(
                "printf '%s\\n' \"$*\" >> '{arguments}'\n\
                 /bin/cat > '{text}'\n\
                 exit \"$(/bin/cat '{status}' 2>/dev/null || echo 0)\"",
                arguments = self.at("visudo.args"),
                text = self.at("text-checked-by-visudo"),
                status = self.at("status-of-visudo"),
            ),
        );
    }

    fn write_the_stand_in_of_dscl(&self) {
        write_a_program(
            &self.path_of("dscl"),
            &format!(
                "printf '%s\\n' \"$*\" >> '{arguments}'\n\
                 [ \"$1\" = . ] || exit 64\n\
                 if [ -e \"{refused}$2\" ]; then echo 'DS Error: -14120 (eDSPermissionError)' >&2; exit 40; fi\n\
                 cd '{accounts}' || exit 1\n\
                 record=\"${{3#/Users/}}\"\n\
                 case \"$2\" in\n\
                 -list) for user in *; do\n\
                 [ -d \"$user\" ] || continue\n\
                 if [ -z \"$4\" ]; then echo \"$user\"\n\
                 elif [ -e \"$user/$4\" ]; then echo \"$user   $(/bin/cat \"$user/$4\")\"; fi\n\
                 done ;;\n\
                 -create) /bin/mkdir -p \"$record\"\n\
                 if [ -n \"$4\" ]; then printf '%s' \"$5\" > \"$record/$4\"; fi ;;\n\
                 -delete) /bin/rm -r \"$record\" ;;\n\
                 *) exit 64 ;;\n\
                 esac",
                arguments = self.at("dscl.args"),
                refused = self.at("dscl-refuses"),
                accounts = self.accounts().display(),
            ),
        );
    }

    fn accounts(&self) -> PathBuf {
        self.path_of("accounts")
    }

    pub fn dscl_refuses(&self, option: &str) {
        fs::write(self.path_of(&format!("dscl-refuses{option}")), "").unwrap();
    }

    pub fn dscl_takes(&self, option: &str) {
        fs::remove_file(self.path_of(&format!("dscl-refuses{option}"))).unwrap();
    }

    pub fn add_a_user(&self, name: &str, values: &[(&str, &str)]) {
        let user = self.accounts().join(name);
        fs::create_dir(&user).unwrap();
        for (key, value) in values {
            fs::write(user.join(key), value).unwrap();
        }
    }

    pub fn account(&self) -> Option<BTreeMap<String, String>> {
        let values = fs::read_dir(self.accounts().join("_vaultotp")).ok()?;
        Some(
            values
                .map(|value| value.unwrap())
                .map(|value| {
                    (
                        value.file_name().into_string().unwrap(),
                        fs::read_to_string(value.path()).unwrap(),
                    )
                })
                .collect(),
        )
    }

    pub fn number_that_was_given(&self, path: &Path) -> Option<u32> {
        let inode = fs::symlink_metadata(path).unwrap().ino().to_string();
        fs::read_to_string(self.path_of("dscl.given"))
            .unwrap_or_default()
            .lines()
            .filter_map(|line| line.split_once(' '))
            .filter(|(given, _)| *given == inode)
            .map(|(_, number)| number.parse().unwrap())
            .next_back()
    }

    pub fn enrollment_folder(&self) -> PathBuf {
        self.code_folder.join("enrollment")
    }

    pub fn enrollment_file(&self) -> PathBuf {
        self.enrollment_folder().join("enrollment.json")
    }

    pub fn lock(&self) -> PathBuf {
        self.enrollment_folder().join("enrollment.lock")
    }

    pub fn rule_file(&self) -> PathBuf {
        self.rule_folder.join("vault-key-code")
    }

    pub fn has_neither_an_enrollment_nor_a_rule(&self) -> bool {
        !self.enrollment_file().exists() && !self.rule_file().exists()
    }

    pub fn terminal(&self) -> String {
        fs::read_to_string(self.path_of("terminal")).unwrap_or_default()
    }

    pub fn terminal_was_opened(&self) -> bool {
        self.path_of("terminal").exists()
    }

    pub fn type_at_the_terminal(&self, lines: &[&str]) {
        fs::write(
            self.path_of("terminal-input"),
            format!("{}\n", lines.join("\n")),
        )
        .unwrap();
    }

    fn vault_at(&self, seconds: u64) -> Command {
        let mut command = Command::new(&self.vault);
        command
            .env("VAULT_OTP_TRUSTED_OWNER", self.me.to_string())
            .env("VAULT_OTP_INSTALLED_VAULT", self.path_of(PLACE_OF_VAULT))
            .env("VAULT_OTP_FOLDER_OF_THE_LINK", self.folder_of_the_link())
            .env("VAULT_OTP_CODE_FOLDER", &self.code_folder)
            .env("VAULT_OTP_RULE_FOLDER", &self.rule_folder)
            .env("VAULT_OTP_SUDO", self.path_of("sudo"))
            .env("VAULT_OTP_VISUDO", self.path_of("visudo"))
            .env("VAULT_OTP_DSCL", self.path_of("dscl"))
            .env("VAULT_OTP_TERMINAL_INPUT", self.path_of("terminal-input"))
            .env("VAULT_OTP_TERMINAL_OUTPUT", self.path_of("terminal"))
            .env("VAULT_OTP_SECONDS", seconds.to_string())
            .env("VAULT_OTP_SECRET", text_of(SECRET))
            .envs(DANA.variables())
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        command
    }

    pub fn command(&self, seconds: u64, words: &[&str]) -> Command {
        let user_of_the_act = if words.first() == Some(&"open") {
            "_vaultotp"
        } else {
            "root"
        };
        let mut command = self.vault_at(seconds);
        command
            .args(["part", "code"])
            .args(words)
            .env("VAULT_OTP_USER", user_of_the_act);
        command
    }

    pub fn install_command(&self, words: &[&str]) -> Command {
        let mut command = self.vault_at(SECONDS_IN_THE_STEP_100);
        command
            .args(["part", "install"])
            .args(words)
            .env("VAULT_OTP_USER", "root")
            .env_remove("SUDO_UID")
            .env_remove("SUDO_USER");
        command
    }

    pub fn install(&self) -> Output {
        self.install_command(&[]).output().unwrap()
    }

    pub fn vault_otp_command(&self, seconds: u64, words: &[&str]) -> Command {
        let mut command = self.vault_at(seconds);
        command
            .arg("otp")
            .args(words)
            .env("VAULT_FILE", &self.vault_file);
        command
    }

    pub fn vault_otp_at(&self, seconds: u64, words: &[&str]) -> Output {
        self.vault_otp_command(seconds, words).output().unwrap()
    }

    pub fn run(&self, seconds: u64, words: &[&str]) -> Output {
        self.command(seconds, words).output().unwrap()
    }

    pub fn open_at(&self, seconds: u64, code: &str) -> Output {
        self.run(seconds, &["open", code])
    }

    pub fn enroll_command(&self, seconds: u64) -> Command {
        self.type_at_the_terminal(&[PASSWORD, &code_of(SECRET, seconds / 30)]);
        let mut command = self.command(seconds, &["enroll"]);
        command.arg(&self.vault_file);
        command
    }

    pub fn enroll_at(&self, seconds: u64) -> Output {
        self.enroll_command(seconds).output().unwrap()
    }

    pub fn enroll_typing(&self, seconds: u64, lines: &[&str]) -> Output {
        let mut enroll = self.enroll_command(seconds);
        self.type_at_the_terminal(lines);
        enroll.output().unwrap()
    }

    pub fn write_the_enrollment(&self, enrollment: &Enrollment) {
        if !self.enrollment_folder().exists() {
            DirBuilder::new()
                .mode(0o700)
                .create(self.enrollment_folder())
                .unwrap();
        }
        if !self.lock().exists() {
            fs::write(self.lock(), "").unwrap();
        }
        fs::write(
            self.enrollment_file(),
            serde_json::to_vec(enrollment).unwrap(),
        )
        .unwrap();
    }

    pub fn write_an_enrollment(&self, last_step: u64, wrong_codes: u32) {
        self.write_the_enrollment(&Enrollment {
            user: DANA.id,
            vault_file: self.vault_file.clone(),
            vault_id: String::from("the id of the vault"),
            vault_key: VAULT_KEY_OF_A_WRITTEN_ENROLLMENT.to_vec(),
            secret: SECRET.to_vec(),
            last_step,
            wrong_codes,
        });
    }

    pub fn enrollment(&self) -> Enrollment {
        serde_json::from_slice(&fs::read(self.enrollment_file()).unwrap()).unwrap()
    }

    pub fn log_of(&self, name: &str) -> String {
        fs::read_to_string(self.path_of(name)).unwrap_or_default()
    }

    pub fn started(&self) -> Vec<String> {
        self.log_of("started").lines().map(str::to_owned).collect()
    }

    pub fn has_started_no_part(&self) -> bool {
        self.log_of("sudo.log").is_empty()
    }

    pub fn lock_and_hold(&self) -> [String; 2] {
        [
            String::from("part lock"),
            format!("part hold {}", self.vault_file.display()),
        ]
    }

    pub fn key_given_to_hold(&self) -> String {
        self.log_of("key-given-to-hold").trim_end().to_owned()
    }

    pub fn makes_sudo_ask_for_a_password_at(&self, part: &str) {
        fs::write(
            self.path_of(&format!("{SUDO_ASKS_FOR_A_PASSWORD}-{part}")),
            "",
        )
        .unwrap();
    }

    pub fn makes_it_refuse(&self, part: &str) {
        fs::write(self.path_of(&format!("{part}-refuses")), "").unwrap();
    }
}
