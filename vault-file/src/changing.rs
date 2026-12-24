use crate::entry::Entry;
use crate::form::Vault;
use crate::moment;
use crate::purpose::{Purpose, FORMAT, VERSION};
use crate::recovery_key::{self, RECOVERY_KEY_BYTES};
use crate::sealed::{self, random_bytes, seal};
use crate::slots::{PasswordSlot, RecoverySlot, PASSWORD_KDF, RECOVERY_KDF};
use crate::unlocking::{
    wrapping_key_of_a_password, wrapping_key_of_a_recovery_key, VaultKey, KEY_BYTES,
};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use zeroize::Zeroizing;

pub const ITERATIONS: u32 = 600_000;
pub const FEWEST_CHARACTERS_OF_A_PASSWORD: usize = 10;
const ID_BYTES: usize = 16;
const SALT_BYTES: usize = 16;

#[derive(Debug)]
pub enum Failure {
    PasswordTooShort,
    Sealing(sealed::Failure),
    WrappingKeyNotDerived(hkdf::InvalidLength),
    EntriesNotWritten(serde_json::Error),
}

pub struct NewVault {
    pub vault: Vault,
    pub key: VaultKey,
    pub recovery_key: Zeroizing<String>,
}

pub fn check_the_length_of(password: &str) -> Result<(), Failure> {
    if password.chars().count() < FEWEST_CHARACTERS_OF_A_PASSWORD {
        return Err(Failure::PasswordTooShort);
    }
    Ok(())
}

fn password_slot(id: &str, key: &VaultKey, password: &str) -> Result<PasswordSlot, Failure> {
    check_the_length_of(password)?;
    let salt = random_bytes::<SALT_BYTES>().map_err(Failure::Sealing)?;
    let wrapping_key = wrapping_key_of_a_password(password, &salt, ITERATIONS);
    Ok(PasswordSlot {
        kdf: PASSWORD_KDF.to_owned(),
        iterations: ITERATIONS,
        salt: STANDARD.encode(salt),
        wrapped: seal(
            wrapping_key.as_slice(),
            key.bytes(),
            &Purpose::KeyUnderThePassword.aad_in(id),
        )
        .map_err(Failure::Sealing)?,
    })
}

fn new_recovery_slot(
    id: &str,
    key: &VaultKey,
) -> Result<(RecoverySlot, Zeroizing<String>), Failure> {
    let recovery_key =
        Zeroizing::new(random_bytes::<RECOVERY_KEY_BYTES>().map_err(Failure::Sealing)?);
    let salt = random_bytes::<SALT_BYTES>().map_err(Failure::Sealing)?;
    let wrapping_key = wrapping_key_of_a_recovery_key(recovery_key.as_slice(), &salt)
        .map_err(Failure::WrappingKeyNotDerived)?;
    let slot = RecoverySlot {
        kdf: RECOVERY_KDF.to_owned(),
        salt: STANDARD.encode(salt),
        wrapped: seal(
            wrapping_key.as_slice(),
            key.bytes(),
            &Purpose::KeyUnderTheRecoveryKey.aad_in(id),
        )
        .map_err(Failure::Sealing)?,
    };
    Ok((slot, recovery_key::text_of(&recovery_key)))
}

pub fn new_vault(password: &str) -> Result<NewVault, Failure> {
    let id = STANDARD.encode(random_bytes::<ID_BYTES>().map_err(Failure::Sealing)?);
    let key = VaultKey::new(Zeroizing::new(
        random_bytes::<KEY_BYTES>().map_err(Failure::Sealing)?,
    ));
    let password = password_slot(&id, &key, password)?;
    let (recovery, recovery_key) = new_recovery_slot(&id, &key)?;
    let without_a_time = Vault {
        format: FORMAT.to_owned(),
        version: VERSION,
        id,
        created_at: None,
        updated_at: None,
        connected_at: None,
        password: Some(password),
        recovery,
        passkeys: None,
        data: None,
    };
    let written = with_entries(without_a_time, &key, &[])?;
    Ok(NewVault {
        vault: Vault {
            created_at: written.updated_at.clone(),
            ..written
        },
        key,
        recovery_key,
    })
}

pub fn with_entries(vault: Vault, key: &VaultKey, entries: &[Entry]) -> Result<Vault, Failure> {
    let text = serde_json::to_vec(entries)
        .map(Zeroizing::new)
        .map_err(Failure::EntriesNotWritten)?;
    let data =
        seal(key.bytes(), &text, &Purpose::Entries.aad_in(&vault.id)).map_err(Failure::Sealing)?;
    Ok(Vault {
        data: Some(data),
        updated_at: Some(moment::now()),
        ..vault
    })
}

pub fn with_password(vault: Vault, key: &VaultKey, password: &str) -> Result<Vault, Failure> {
    Ok(Vault {
        password: Some(password_slot(&vault.id, key, password)?),
        updated_at: Some(moment::now()),
        ..vault
    })
}

pub fn with_a_new_recovery_key(
    vault: Vault,
    key: &VaultKey,
) -> Result<(Vault, Zeroizing<String>), Failure> {
    let (recovery, recovery_key) = new_recovery_slot(&vault.id, key)?;
    let vault = Vault {
        recovery,
        updated_at: Some(moment::now()),
        ..vault
    };
    Ok((vault, recovery_key))
}

#[must_use]
pub fn with_the_password_of(changed: &Vault, latest: Vault) -> Vault {
    Vault {
        password: changed.password.clone(),
        updated_at: Some(moment::now()),
        ..latest
    }
}

#[must_use]
pub fn with_the_recovery_key_of(changed: &Vault, latest: Vault) -> Vault {
    Vault {
        recovery: changed.recovery.clone(),
        updated_at: Some(moment::now()),
        ..latest
    }
}

#[cfg(test)]
mod tests {
    use super::check_the_length_of;

    #[test]
    fn a_password_has_10_characters_or_more_however_many_bytes_they_take() {
        for (password, is_long_enough) in [
            ("", false),
            ("123456789", false),
            ("1234567890", true),
            ("가나다라마바사아자", false),
            ("가나다라마바사아자차", true),
        ] {
            assert_eq!(
                check_the_length_of(password).is_ok(),
                is_long_enough,
                "{password}"
            );
        }
    }
}
