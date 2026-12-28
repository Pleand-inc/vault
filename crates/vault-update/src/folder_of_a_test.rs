#![cfg(test)]

use std::env;
use std::fs;
use std::path::PathBuf;
use std::thread;
use vault_file::sealed::random_bytes;

pub struct FolderOfATest {
    pub path: PathBuf,
}

impl FolderOfATest {
    pub fn new() -> Self {
        let number = u64::from_be_bytes(random_bytes().unwrap());
        let path = env::temp_dir()
            .canonicalize()
            .unwrap()
            .join(format!("vault-update-of-a-test-{number:016x}"));
        fs::create_dir(&path).unwrap();
        Self { path }
    }

    pub fn write(&self, path: &str, text: &str) -> PathBuf {
        let file = self.path.join(path);
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        fs::write(&file, text).unwrap();
        file
    }
}

impl Drop for FolderOfATest {
    fn drop(&mut self) {
        let removed = fs::remove_dir_all(&self.path);
        assert!(removed.is_ok() || thread::panicking(), "{removed:?}");
    }
}
