#![cfg(test)]

use std::env;
use std::fs::File;
use std::path::PathBuf;
use std::thread;
use winsafe::{co, RegistryValue, HKEY};

const KEY: &str = r"Software\Google\Chrome\NativeMessagingHosts\com.pleand.vault";

pub fn file_that_the_registry_names() -> Option<PathBuf> {
    match HKEY::CURRENT_USER.RegGetValue(Some(KEY), None, co::RRF::RT_REG_SZ) {
        Ok(RegistryValue::Sz(file)) => Some(PathBuf::from(file)),
        Err(co::ERROR::FILE_NOT_FOUND) => None,
        other => panic!("{other:?}"),
    }
}

pub struct RegistryOfBefore {
    file: Option<PathBuf>,
    _held_by_one_test_at_a_time: File,
}

impl RegistryOfBefore {
    pub fn kept() -> Self {
        let lock = File::create(env::temp_dir().join("vault-registry-of-a-test.lock")).unwrap();
        lock.lock().unwrap();
        Self {
            file: file_that_the_registry_names(),
            _held_by_one_test_at_a_time: lock,
        }
    }
}

impl Drop for RegistryOfBefore {
    fn drop(&mut self) {
        let restored = match &self.file {
            Some(file) => HKEY::CURRENT_USER.RegSetKeyValue(
                Some(KEY),
                None,
                RegistryValue::Sz(file.to_str().unwrap().to_owned()),
            ),
            None => match HKEY::CURRENT_USER.RegDeleteKey(KEY) {
                Err(co::ERROR::FILE_NOT_FOUND) => Ok(()),
                deleted => deleted,
            },
        };
        assert!(restored.is_ok() || thread::panicking(), "{restored:?}");
    }
}
