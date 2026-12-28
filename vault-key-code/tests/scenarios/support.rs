#![cfg(test)]

use crate::folder_of_a_test;
use crate::home_of_the_user::{copy_the_built_program_to, Home};
use crate::vault_on_disk::VAULT_THAT_GO_WROTE_WITHOUT_A_MASTER_PASSWORD;
use crate::written_program::write_a_program;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use serde::Deserialize;
use std::env;
use std::fs::{self, File, Permissions};
use std::os::unix::fs::{MetadataExt, PermissionsExt};
use std::path::{Path, PathBuf};
use std::process::{Command, Output, Stdio};
use vault_key::sealed::{seal, Sealed};
use vault_key::vault_file::{self, SecretOfThePerson};
use vault_key_code::code::{base32_of, code_of_the_step};
use vault_key_code::enrollment::{self, Enrollment};
use vault_key_code::places::{places_beside, Places};
use vault_key_code::qr::{character_of, END_OF_A_LINE, START_OF_A_LINE};
use vault_key_code::rule::NAME_OF_THE_RULE;
use zeroize::Zeroizing;

pub const PASSWORD: &str = "correct horse battery";
pub const RECOVERY_KEY_OF_THE_VAULT_THAT_GO_WROTE: &str = "QD50-5XKP-EEWD-RV2C-QJHE-M8HJ-9N7N-98E2";
pub const RECOVERY_KEY_OF_ANOTHER_VAULT: &str = "0123-4567-89AB-CDEF-GHJK-MNPQ-RSTV-WXYZ";
pub const SECRET: &[u8; 20] = b"12345678901234567890";
pub const ANOTHER_SECRET: &[u8; 20] = b"abcdefghijabcdefghij";
pub const SECONDS_IN_THE_STEP_100: u64 = 3000;
pub const STEP_100: u64 = 100;
pub const VAULT_KEY_OF_A_WRITTEN_ENROLLMENT: [u8; 32] = [42; 32];

pub const FIXTURE_OF_THE_VAULT: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../vault/tests/fixtures/a-vault.json"
);
pub const FIXTURE_OF_ANOTHER_VAULT: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../vault/tests/fixtures/another-vault.json"
);

pub struct World {
    pub folder: PathBuf,
    pub code_folder: PathBuf,
    pub program: PathBuf,
    pub rule_folder: PathBuf,
    pub vault_file: PathBuf,
    pub me: u32,
}

pub struct UserOfSudo {
    pub id: u32,
    pub name: String,
}

pub fn dana() -> UserOfSudo {
    UserOfSudo {
        id: 501,
        name: String::from("dana"),
    }
}

pub fn eve() -> UserOfSudo {
    UserOfSudo {
        id: 502,
        name: String::from("eve"),
    }
}

pub fn code_of(secret: &[u8], step: u64) -> String {
    code_of_the_step(secret, step).unwrap()
}

pub fn step_at(seconds: u64) -> u64 {
    seconds / 30
}

pub fn text_of(bytes: &[u8]) -> String {
    String::from_utf8_lossy(bytes).into_owned()
}

pub fn mode_of(path: &Path) -> u32 {
    fs::symlink_metadata(path).unwrap().mode() & 0o7777
}

pub fn set_mode(path: &Path, mode: u32) {
    fs::set_permissions(path, Permissions::from_mode(mode)).unwrap();
}

pub fn key_of_the_vault_in(path: &str) -> [u8; 32] {
    let vault = vault_file::read(&fs::read_to_string(path).unwrap()).unwrap();
    let typed = match vault.secret_of_the_person() {
        SecretOfThePerson::MasterPassword => PASSWORD,
        SecretOfThePerson::RecoveryKey => RECOVERY_KEY_OF_THE_VAULT_THAT_GO_WROTE,
    };
    vault.key_from(typed).unwrap().bytes().try_into().unwrap()
}

#[derive(Deserialize)]
struct FileWithItsEntries {
    data: Sealed,
}

pub fn write_the_entries_of_the_vault_in(path: &str, entries: &str) {
    write_entries_sealed_with(&key_of_the_vault_in(path), path, entries);
}

pub fn write_entries_sealed_with(vault_key: &[u8; 32], path: &str, entries: &str) {
    let aad = format!("chrome-vault/v1/{}/data", id_of_the_vault_in(path));
    let new = seal(vault_key, entries.as_bytes(), &aad).unwrap();
    let text = fs::read_to_string(path).unwrap();
    let FileWithItsEntries { data: old } = serde_json::from_str(&text).unwrap();
    fs::write(
        path,
        text.replacen(&old.iv, &new.iv, 1)
            .replacen(&old.ct, &new.ct, 1),
    )
    .unwrap();
}

pub fn id_of_the_vault_in(path: &str) -> String {
    vault_file::read(&fs::read_to_string(path).unwrap())
        .unwrap()
        .id()
        .to_owned()
}

pub fn address_for(name: &str, secret: &[u8]) -> String {
    format!(
        "otpauth://totp/vault:{name}?secret={}&issuer=vault&algorithm=SHA1&digits=6&period=30",
        base32_of(secret)
    )
}

pub fn modules_of_the_first_drawing_in(terminal: &str) -> Vec<Vec<bool>> {
    let pairs = [(true, true), (true, false), (false, true), (false, false)];
    terminal
        .split_inclusive('\n')
        .skip_while(|line| !line.contains(START_OF_A_LINE))
        .take_while(|line| line.contains(START_OF_A_LINE))
        .flat_map(|line| {
            let drawn = line
                .split(START_OF_A_LINE)
                .last()
                .unwrap()
                .strip_suffix(END_OF_A_LINE)
                .unwrap();
            let characters: Vec<(bool, bool)> = drawn
                .chars()
                .map(|character| {
                    *pairs
                        .iter()
                        .find(|(top, bottom)| character_of(*top, *bottom) == character)
                        .unwrap()
                })
                .collect();
            [
                characters
                    .iter()
                    .map(|(top, _)| *top)
                    .collect::<Vec<bool>>(),
                characters.iter().map(|(_, bottom)| *bottom).collect(),
            ]
        })
        .collect()
}

pub fn modules_of_a_code_for(text: &str) -> Vec<Vec<bool>> {
    let code = qrcodegen::QrCode::encode_text(text, qrcodegen::QrCodeEcc::Medium).unwrap();
    let span = code.size() + 8;
    (-4..=span - 4)
        .map(|y| (-4..span - 4).map(|x| code.get_module(x, y)).collect())
        .collect()
}

pub fn parts_of_8_characters(secret: &str) -> Vec<String> {
    let characters: Vec<char> = secret.chars().collect();
    characters
        .windows(8)
        .map(|part| part.iter().collect())
        .collect()
}

pub fn assert_tells_to_type(world: &World, message: &[u8], command: &str) {
    let message = text_of(message);
    assert!(message.contains(command), "{command} in {message}");
    for word in ["sudo", &world.program.display().to_string()] {
        assert!(!message.contains(word), "{word} in {message}");
    }
}

pub fn base64_of(bytes: &[u8]) -> String {
    STANDARD.encode(bytes)
}

impl Drop for World {
    fn drop(&mut self) {
        folder_of_a_test::remove(&self.folder);
    }
}

impl World {
    pub fn new() -> Self {
        let folder =
            folder_of_a_test::new_folder_in(&env::temp_dir().canonicalize().unwrap(), "vkc-");
        let code_folder = folder
            .join("Application Support")
            .join("vault")
            .join("code");
        fs::create_dir_all(&code_folder).unwrap();
        for made in code_folder.ancestors().take(4) {
            set_mode(made, 0o755);
        }
        let rule_folder = folder.join("sudoers.d");
        fs::create_dir(&rule_folder).unwrap();
        let world = Self {
            program: code_folder.join("vault-key-code"),
            vault_file: folder.join("vault.json"),
            me: fs::metadata(&folder).unwrap().uid(),
            folder,
            code_folder,
            rule_folder,
        };
        world.write_the_stand_ins();
        fs::copy(FIXTURE_OF_THE_VAULT, &world.vault_file).unwrap();
        world
    }

    pub fn with_the_built_program_for(home: &Home) -> Self {
        let mut world = Self::new();
        copy_the_built_program_to(&world.program);
        fs::write(
            world.path_of("home-of-the-user"),
            home.folder.display().to_string(),
        )
        .unwrap();
        world.vault_file.clone_from(&home.vault_file);
        world
    }

    pub fn without_a_master_password() -> Self {
        let world = Self::new();
        fs::write(
            &world.vault_file,
            VAULT_THAT_GO_WROTE_WITHOUT_A_MASTER_PASSWORD,
        )
        .unwrap();
        world
    }

    fn at(&self, name: &str) -> String {
        self.folder.join(name).display().to_string()
    }

    fn write_the_stand_ins(&self) {
        write_a_program(
            &self.folder.join("sudo"),
            &format!(
                "{{ printf 'args:'; printf ' %s' \"$@\"; printf '\\n'; /usr/bin/env | /usr/bin/sed 's/^/env: /'; }} >> '{log}'\n\
                 [ \"$1\" = -n ] && [ \"$2\" = -H ] && [ \"$3\" = -u ] || exit 64\n\
                 shift 4\n\
                 if [ -e '{home}' ]; then HOME=\"$(/bin/cat '{home}')\"; export HOME; fi\n\
                 exec /usr/bin/env \"$@\"",
                log = self.at("sudo.log"),
                home = self.at("home-of-the-user"),
            ),
        );
        write_a_program(
            &self.program,
            &format!(
                "{{ printf 'act: %s\\n' \"$*\"; /usr/bin/env | /usr/bin/sed 's/^/env: /'; }} >> '{log}'\n\
                 printf '%s %s\\n' \"$*\" \"$VAULT_FILE\" >> '{started}'\n\
                 if [ \"$*\" = 'part lock' ]; then /bin/cat > '{input}'; fi\n\
                 if [ \"$*\" = 'part hold' ]; then\n\
                 IFS= read -r key\n\
                 printf '%s\\n' \"$key\" > '{key}'\n\
                 /bin/sleep \"$(/bin/cat '{silence}' 2>/dev/null || echo 0)\"\n\
                 if [ -e '{refuses}' ]; then echo '금고 파일을 읽지 못해 키를 열지 않았습니다' >&2; exit 1; fi\n\
                 echo $$ > '{pid}'\n\
                 echo '키를 열었습니다'\n\
                 exec /bin/sleep \"$(/bin/cat '{seconds}' 2>/dev/null || echo 0)\"\n\
                 fi",
                log = self.at("parts.log"),
                started = self.at("started"),
                input = self.at("input-of-lock"),
                key = self.at("key-given-to-hold"),
                silence = self.at("seconds-before-the-answer-of-hold"),
                refuses = self.at("hold-refuses"),
                pid = self.at("hold.pid"),
                seconds = self.at("seconds-of-hold"),
            ),
        );
        write_a_program(
            &self.folder.join("visudo"),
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

    pub fn places(&self) -> Places {
        places_beside(&self.program)
    }

    pub fn terminal(&self) -> String {
        fs::read_to_string(self.folder.join("terminal")).unwrap_or_default()
    }

    pub fn terminal_was_opened(&self) -> bool {
        self.folder.join("terminal").exists()
    }

    pub fn type_at_the_terminal(&self, lines: &[&str]) {
        fs::write(
            self.folder.join("terminal-input"),
            format!("{}\n", lines.join("\n")),
        )
        .unwrap();
    }

    pub fn command_as(&self, user: &UserOfSudo, seconds: u64) -> Command {
        let mut command = Command::new(env!("CARGO_BIN_EXE_vault-key-code"));
        command
            .env("VAULT_KEY_CODE_USER", "0")
            .env("VAULT_KEY_CODE_TRUSTED_OWNER", self.me.to_string())
            .env("VAULT_KEY_CODE_PROGRAM", &self.program)
            .env("VAULT_KEY_CODE_RULE_FOLDER", &self.rule_folder)
            .env("VAULT_KEY_CODE_SUDO", self.folder.join("sudo"))
            .env("VAULT_KEY_CODE_VISUDO", self.folder.join("visudo"))
            .env(
                "VAULT_KEY_CODE_TERMINAL_INPUT",
                self.folder.join("terminal-input"),
            )
            .env(
                "VAULT_KEY_CODE_TERMINAL_OUTPUT",
                self.folder.join("terminal"),
            )
            .env("VAULT_KEY_CODE_SECONDS", seconds.to_string())
            .env("VAULT_KEY_CODE_SECRET", text_of(SECRET))
            .env("SUDO_UID", user.id.to_string())
            .env("SUDO_USER", &user.name)
            .stdin(Stdio::null());
        command
    }

    pub fn command(&self, seconds: u64, words: &[&str]) -> Command {
        let mut command = self.command_as(&dana(), seconds);
        command.args(words);
        command
    }

    pub fn run(&self, seconds: u64, words: &[&str]) -> Output {
        self.command(seconds, words).output().unwrap()
    }

    pub fn open_at(&self, seconds: u64, code: &str) -> Output {
        self.run(seconds, &["open", code])
    }

    pub fn enroll_command(&self, user: &UserOfSudo, seconds: u64) -> Command {
        self.type_at_the_terminal(&[PASSWORD, &code_of(SECRET, step_at(seconds))]);
        let mut command = self.command_as(user, seconds);
        command.arg("enroll").arg(&self.vault_file);
        command
    }

    pub fn enroll_at(&self, seconds: u64) -> Output {
        self.enroll_command(&dana(), seconds).output().unwrap()
    }

    pub fn write_an_enrollment(&self, last_step: u64, wrong_codes: u32) {
        let places = self.places();
        let lock = enrollment::lock_for_writing(&places).unwrap();
        enrollment::write(
            &places,
            &Enrollment {
                user: 501,
                vault_file: self.vault_file.clone(),
                vault_id: String::from("the id of the vault"),
                vault_key: Zeroizing::new(VAULT_KEY_OF_A_WRITTEN_ENROLLMENT),
                secret: Zeroizing::new(*SECRET),
                last_step,
                wrong_codes,
            },
            &lock,
        )
        .unwrap();
    }

    pub fn enrollment(&self) -> Enrollment {
        serde_json::from_slice(&fs::read(&self.places().enrollment_file).unwrap()).unwrap()
    }

    pub fn enrollment_file_exists(&self) -> bool {
        self.places().enrollment_file.exists()
    }

    pub fn rule_file(&self) -> PathBuf {
        self.rule_folder.join(NAME_OF_THE_RULE)
    }

    pub fn started(&self) -> Vec<String> {
        fs::read_to_string(self.folder.join("started"))
            .unwrap_or_default()
            .lines()
            .map(str::to_owned)
            .collect()
    }

    pub fn key_given_to_hold(&self) -> String {
        fs::read_to_string(self.folder.join("key-given-to-hold"))
            .unwrap()
            .trim_end()
            .to_owned()
    }

    pub fn log_of(&self, name: &str) -> String {
        fs::read_to_string(self.folder.join(name)).unwrap_or_default()
    }

    pub fn file_at(&self, name: &str) -> File {
        File::create(self.folder.join(name)).unwrap()
    }

    pub fn make_hold_refuse(&self) {
        fs::write(self.folder.join("hold-refuses"), "").unwrap();
    }

    pub fn path_of(&self, name: &str) -> PathBuf {
        self.folder.join(name)
    }
}
