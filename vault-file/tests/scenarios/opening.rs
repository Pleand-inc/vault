#![cfg(test)]

use crate::software_passkey::{list_of, Passkey};
use crate::support::{
    entries_from, fields_in, fields_of, json_of, json_of_entries, raw, vault_from, vault_with,
    FieldsAsWritten, ONE_LOGIN, PASSWORD,
};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use hkdf::Hkdf;
use sha2::Sha256;
use unicode_normalization::UnicodeNormalization;
use vault_file::changing::{new_vault, with_entries, NewVault};
use vault_file::opening::{entries_of, key_from_password, key_from_recovery_key, Failure};
use vault_file::recovery_key;
use vault_file::sealed::{self, seal};
use vault_file::unlocking;

fn with_the_data(made: &NewVault, plaintext: &str, purpose: &str) -> FieldsAsWritten {
    let aad = format!("chrome-vault/v1/{}/{purpose}", made.vault.id());
    let data = seal(made.key.bytes(), plaintext.as_bytes(), &aad).unwrap();
    let mut fields = fields_of(&made.vault);
    fields.insert(
        "data".to_owned(),
        raw(&serde_json::to_string(&data).unwrap()),
    );
    fields
}

fn is_not_opened(failure: &Failure) -> bool {
    matches!(
        failure,
        Failure::EntriesNotOpened(sealed::Failure::NotOpened(_))
    )
}

fn is_a_wrong_recovery_key(failure: &Failure) -> bool {
    matches!(
        failure,
        Failure::Key(unlocking::Failure::WrongRecoveryKey(_))
    )
}

fn is_a_wrong_password(failure: &Failure) -> bool {
    matches!(failure, Failure::Key(unlocking::Failure::WrongPassword(_)))
}

#[test]
fn a_password_opens_the_vault_composed_and_decomposed_whichever_form_it_was_set_in() {
    let composed: String = "고에서 만든 금고입니다".nfc().collect();
    let decomposed: String = composed.nfd().collect();
    assert_ne!(composed, decomposed);

    for set in [&composed, &decomposed] {
        let made = new_vault(set).unwrap();
        for typed in [&composed, &decomposed] {
            let key = key_from_password(&made.vault, typed).unwrap();
            assert_eq!(key.bytes(), made.key.bytes());
        }
    }
}

#[test]
fn a_wrong_password_a_wrong_recovery_key_and_a_text_that_is_none_are_told_apart() {
    let made = vault_with(ONE_LOGIN);
    let another_key = recovery_key::text_of(&[7; 20]);

    for wrong in ["", "wrong password!!", made.recovery_key.as_str()] {
        let failure = key_from_password(&made.vault, wrong).err().unwrap();
        assert!(is_a_wrong_password(&failure), "{failure:?}");
    }
    let failure = key_from_recovery_key(&made.vault, &another_key)
        .err()
        .unwrap();
    assert!(is_a_wrong_recovery_key(&failure), "{failure:?}");
    assert!(matches!(
        key_from_recovery_key(&made.vault, PASSWORD),
        Err(Failure::Key(unlocking::Failure::NotARecoveryKey))
    ));
}

#[test]
fn a_vault_without_a_master_password_opens_with_its_recovery_key_alone_and_stays_without_one() {
    let made = vault_with(ONE_LOGIN);
    let passkey = Passkey::new();
    let mut fields = fields_of(&made.vault);
    fields.remove("password").unwrap();
    fields.insert("passkeys".to_owned(), list_of(&[passkey.slot_in(&made)]));
    let vault = vault_from(&fields);

    let key = key_from_recovery_key(&vault, &made.recovery_key).unwrap();
    let no_password = key_from_password(&vault, PASSWORD).err().unwrap();
    let written = fields_of(&with_entries(vault, &key, &entries_from(ONE_LOGIN)).unwrap());

    assert_eq!(key.bytes(), made.key.bytes());
    assert!(matches!(no_password, Failure::NoMasterPassword));
    assert!(!written.contains_key("password"));
    assert_eq!(
        passkey.key_in(made.vault.id(), &written["passkeys"]),
        made.key.bytes()
    );
}

#[test]
fn a_vault_without_data_holds_no_entry() {
    let made = vault_with(ONE_LOGIN);
    let mut fields = fields_of(&made.vault);
    fields.remove("data").unwrap();

    assert!(entries_of(&vault_from(&fields), &made.key)
        .unwrap()
        .is_empty());
}

#[test]
fn a_byte_that_changed_in_the_entries_is_no_wrong_secret() {
    let made = vault_with(ONE_LOGIN);
    let mut fields = fields_of(&made.vault);
    let mut data: sealed::Sealed = serde_json::from_str(fields["data"].get()).unwrap();
    let mut bytes = STANDARD.decode(&data.ct).unwrap();
    bytes[0] ^= 1;
    data.ct = STANDARD.encode(bytes);
    fields.insert(
        "data".to_owned(),
        raw(&serde_json::to_string(&data).unwrap()),
    );
    let vault = vault_from(&fields);

    let key = key_from_password(&vault, PASSWORD).unwrap();

    assert!(is_not_opened(&entries_of(&vault, &key).err().unwrap()));
}

#[test]
fn data_that_is_no_list_of_objects_is_no_list_of_entries() {
    let made = vault_with(ONE_LOGIN);

    for plaintext in ["{}", "null", "[1]", "[null]", r#"[["id","a"]]"#, "not json"] {
        let vault = vault_from(&with_the_data(&made, plaintext, "data"));

        let failure = entries_of(&vault, &made.key).err().unwrap();

        assert!(matches!(failure, Failure::NotEntries(_)), "{plaintext}");
    }
}

#[test]
fn a_value_of_another_vault_or_of_another_slot_does_not_open() {
    let made = vault_with(ONE_LOGIN);
    let mut of_another_vault = fields_of(&made.vault);
    of_another_vault.insert("id".to_owned(), raw(r#""AQIDBAUGBwgJCgsMDQ4PEA==""#));
    let of_another_vault = vault_from(&of_another_vault);
    let mut swapped = fields_of(&made.vault);
    let password = fields_in(swapped["password"].get());
    let mut recovery = fields_in(swapped["recovery"].get());
    recovery.insert("wrapped".to_owned(), password["wrapped"].clone());
    swapped.insert("recovery".to_owned(), raw(&json_of(&recovery)));

    let entries = entries_of(&of_another_vault, &made.key).err().unwrap();
    let by_the_password = key_from_password(&of_another_vault, PASSWORD)
        .err()
        .unwrap();
    let by_the_recovery_key = key_from_recovery_key(&vault_from(&swapped), &made.recovery_key)
        .err()
        .unwrap();

    assert!(is_not_opened(&entries));
    assert!(is_a_wrong_password(&by_the_password));
    assert!(is_a_wrong_recovery_key(&by_the_recovery_key));
}

#[test]
fn a_value_that_was_encrypted_for_another_purpose_under_the_same_key_does_not_open() {
    let made = vault_with(ONE_LOGIN);
    let salt = [3_u8; 16];
    let mut wrapping_key = [0_u8; 32];
    Hkdf::<Sha256>::new(
        Some(&salt),
        &recovery_key::bytes_of(&made.recovery_key).unwrap(),
    )
    .expand(b"chrome-vault/recovery-kek/v1", &mut wrapping_key)
    .unwrap();
    let with_the_purpose = |purpose: &str| {
        let aad = format!("chrome-vault/v1/{}/{purpose}", made.vault.id());
        let wrapped = seal(&wrapping_key, made.key.bytes(), &aad).unwrap();
        let mut fields = fields_of(&made.vault);
        fields.insert(
            "recovery".to_owned(),
            raw(&format!(
                r#"{{"kdf":"HKDF-SHA256","salt":"{}","wrapped":{}}}"#,
                STANDARD.encode(salt),
                serde_json::to_string(&wrapped).unwrap()
            )),
        );
        key_from_recovery_key(&vault_from(&fields), &made.recovery_key)
    };

    assert_eq!(
        with_the_purpose("dek/recovery").unwrap().bytes(),
        made.key.bytes()
    );
    assert!(is_a_wrong_recovery_key(
        &with_the_purpose("dek/password").err().unwrap()
    ));

    let entries_with = |purpose: &str| {
        entries_of(
            &vault_from(&with_the_data(&made, ONE_LOGIN, purpose)),
            &made.key,
        )
    };
    assert_eq!(json_of_entries(&entries_with("data").unwrap()), ONE_LOGIN);
    assert!(is_not_opened(&entries_with("dek/recovery").err().unwrap()));
}
