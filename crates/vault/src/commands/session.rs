use super::failure::Failure;
use crate::sentences;
use crate::surroundings::Surroundings;
use crate::terminal::Terminal;
use std::path::PathBuf;
use vault_file::asked_keys::Importance;
use vault_file::changing::{check_the_length_of, with_entries};
use vault_file::entry::{entries_in_use, Entry};
use vault_file::form::Vault;
use vault_file::lock;
use vault_file::opening::{self, entries_of, key_from_password, key_from_recovery_key};
use vault_file::place::Folders;
use vault_file::stored::{vault_in, write_the_vault};
use vault_file::unlocking::{self, VaultKey};
use zeroize::Zeroizing;

pub const TRIES: usize = 3;
const PROMPT_FOR_THE_PASSWORD: &str = "마스터 비밀번호: ";
pub const PROMPT_FOR_A_RECOVERY_KEY: &str = "복구 키 (입력은 화면에 보이지 않음): ";

pub struct Session {
    pub terminal: Terminal,
    pub file: PathBuf,
    pub surroundings: Surroundings,
}

pub struct Unlocked {
    pub vault: Vault,
    pub key: VaultKey,
    pub entries: Vec<Entry>,
    pub importance: Importance,
}

pub fn is_a_wrong_secret(failure: &opening::Failure) -> bool {
    matches!(
        failure,
        opening::Failure::Key(
            unlocking::Failure::WrongPassword(_)
                | unlocking::Failure::WrongRecoveryKey(_)
                | unlocking::Failure::NotARecoveryKey
        )
    )
}

impl Session {
    pub fn folders(&self) -> Result<Folders, Failure> {
        self.surroundings.folders().map_err(Failure::Surroundings)
    }

    pub fn ask_for_a_secret(&mut self, prompt: &str) -> Result<Zeroizing<String>, Failure> {
        self.terminal
            .ask_for_a_secret(prompt)
            .map_err(Failure::Terminal)
    }

    pub fn ask(&mut self, prompt: &str) -> Result<String, Failure> {
        self.terminal.ask(prompt).map_err(Failure::Terminal)
    }

    pub fn confirm(&mut self, question: &str) -> Result<bool, Failure> {
        self.terminal.confirm(question).map_err(Failure::Terminal)
    }

    pub fn vault(&self) -> Result<Vault, Failure> {
        vault_in(&self.file)
            .map_err(|cause| Failure::Stored(cause, self.file.clone()))?
            .ok_or_else(|| Failure::NoVault(self.file.clone()))
    }

    fn key_of(&mut self, vault: &Vault) -> Result<VaultKey, Failure> {
        let (prompt, given_up) = if vault.has_a_master_password() {
            (PROMPT_FOR_THE_PASSWORD, Failure::WrongPasswords)
        } else {
            (PROMPT_FOR_A_RECOVERY_KEY, Failure::WrongRecoveryKeys)
        };
        for attempt in 1..=TRIES {
            let typed = self.ask_for_a_secret(prompt)?;
            let opened = if vault.has_a_master_password() {
                key_from_password(vault, &typed)
            } else {
                key_from_recovery_key(vault, &typed)
            };
            match opened {
                Ok(key) => return Ok(key),
                Err(cause) if !is_a_wrong_secret(&cause) => return Err(Failure::Opening(cause)),
                Err(cause) if attempt < TRIES => self.say_what_is_wrong(&cause),
                Err(_wrong_again) => {}
            }
        }
        Err(given_up)
    }

    pub fn say_what_is_wrong(&mut self, cause: &opening::Failure) {
        self.terminal
            .say(&format!("{}.", sentences::of_an_opening(cause)));
    }

    pub fn unlock(&mut self) -> Result<Unlocked, Failure> {
        let vault = self.vault()?;
        let key = self.key_of(&vault)?;
        let entries = entries_of(&vault, &key).map_err(Failure::Opening)?;
        Ok(Unlocked {
            entries: entries_in_use(&entries).into_iter().cloned().collect(),
            importance: Importance::of_the_six_types(),
            vault,
            key,
        })
    }

    pub fn write(&self, vault: &Vault) -> Result<(), Failure> {
        write_the_vault(&self.file, vault)
            .map_err(|cause| Failure::Stored(cause, self.file.clone()))
    }

    pub fn holding_the_lock(
        &self,
        work: impl FnOnce() -> Result<(), Failure>,
    ) -> Result<(), Failure> {
        lock::holding(&self.file, work).map_err(|cause| Failure::Lock(cause, self.file.clone()))?
    }

    pub fn save_the_entries(
        &self,
        key: &VaultKey,
        change: impl FnOnce(Vec<Entry>) -> Result<Vec<Entry>, Failure>,
    ) -> Result<(), Failure> {
        self.holding_the_lock(|| {
            let latest = self.vault()?;
            let entries = change(entries_of(&latest, key).map_err(Failure::Opening)?)?;
            self.write(&with_entries(latest, key, &entries).map_err(Failure::Changing)?)
        })
    }

    pub fn save_the_secrets(
        &self,
        changed: &Vault,
        take_them: impl FnOnce(&Vault, Vault) -> Vault,
    ) -> Result<(), Failure> {
        self.holding_the_lock(|| {
            let latest = self.vault()?;
            if latest.id() != changed.id() {
                return Err(Failure::AnotherVaultMeanwhile);
            }
            self.write(&take_them(changed, latest))
        })
    }

    fn has_the_same_text_again(
        &mut self,
        label: &str,
        text: &Zeroizing<String>,
    ) -> Result<bool, Failure> {
        let is_the_same = self.ask_for_a_secret(&format!("{label} 확인: "))? == *text;
        if !is_the_same {
            self.terminal.say("두 번 입력한 값이 다릅니다.");
        }
        Ok(is_the_same)
    }

    pub fn new_master_password(&mut self, label: &str) -> Result<Zeroizing<String>, Failure> {
        for _ in 0..TRIES {
            let password = self.ask_for_a_secret(&format!("{label}: "))?;
            if let Err(cause) = check_the_length_of(&password) {
                self.terminal
                    .say(&format!("{}.", sentences::of_a_change(&cause)));
            } else if self.has_the_same_text_again(label, &password)? {
                return Ok(password);
            }
        }
        Err(Failure::NoNewMasterPassword)
    }

    pub fn new_value(&mut self, label: &'static str) -> Result<Zeroizing<String>, Failure> {
        for _ in 0..TRIES {
            let value = self.ask_for_a_secret(&format!("{label}: "))?;
            if value.is_empty() {
                self.terminal.say("비어 있을 수 없습니다.");
            } else if self.has_the_same_text_again(label, &value)? {
                return Ok(value);
            }
        }
        Err(Failure::NoNewValue(label))
    }

    pub fn new_value_unless_kept(
        &mut self,
        label: &'static str,
    ) -> Result<Option<Zeroizing<String>>, Failure> {
        for _ in 0..TRIES {
            let value = self.ask_for_a_secret(&format!("{label} (Enter: 기존 값 유지): "))?;
            if value.is_empty() {
                return Ok(None);
            }
            if self.has_the_same_text_again(label, &value)? {
                return Ok(Some(value));
            }
        }
        Err(Failure::NoNewValue(label))
    }
}
