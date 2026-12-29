#![cfg(test)]

use super::{each_under, Owner, Replacement};
use crate::administrator::PlacesOfTheVault;
use crate::bundle::Bundle;
use crate::folder_of_a_test::FolderOfATest;
use rustix::process::{getegid, geteuid};
use std::fs::{self, Permissions};
use std::os::unix::fs::{symlink, MetadataExt, PermissionsExt};
use std::path::PathBuf;
use std::sync::mpsc::{self, TryRecvError};
use std::thread;

struct Installed {
    folder: FolderOfATest,
}

impl Installed {
    fn with(files: &[(&str, &str)]) -> Self {
        let folder = FolderOfATest::new();
        for (path, text) in files {
            folder.write(&format!("installed/{path}"), text);
        }
        Self { folder }
    }

    fn replacement(&self) -> Replacement {
        Replacement {
            places: PlacesOfTheVault {
                folder_of_the_program: self.folder.path.join("installed/bin"),
                extension: self.extension(),
            },
            owner: Some(Owner {
                user: geteuid().as_raw(),
                group: getegid().as_raw(),
            }),
        }
    }

    fn extension(&self) -> PathBuf {
        self.folder.path.join("installed/vault/extension")
    }

    fn install(&self, files: &[&str]) -> Vec<String> {
        let folder = self.folder.path.join("bundle");
        for path in files {
            let file = self.folder.write(&format!("bundle/{path}"), &new(path));
            fs::set_permissions(file, Permissions::from_mode(0o600)).unwrap();
        }
        let mut steps = Vec::new();
        self.replacement()
            .install(&Bundle { folder }, &mut steps)
            .unwrap();
        steps
    }
}

const THE_NEW_VAULT: &str = "#!/bin/sh\necho \"told by $*\"\n";

fn new(path: &str) -> String {
    match path {
        "vault" => THE_NEW_VAULT.to_owned(),
        another => format!("new {another}").repeat(1000),
    }
}

#[test]
fn the_installed_files_become_those_of_the_bundle_with_the_manifest_last() {
    let installed = Installed::with(&[
        ("bin/vault", "old"),
        ("vault/extension/manifest.json", "old"),
        ("vault/extension/kept.js", "old"),
        ("vault/extension/gone.js", "old"),
        ("vault/extension/gone/a.js", "old"),
        ("vault/extension/gone/b.js", "old"),
        ("vault/extension/was-a-file", "old"),
        ("vault/extension/was-a-folder/a.js", "old"),
    ]);

    let steps = installed.install(&[
        "vault",
        "extension/manifest.json",
        "extension/kept.js",
        "extension/pages/manifest.json",
        "extension/was-a-file/a.js",
        "extension/was-a-folder",
    ]);

    let program = installed.folder.path.join("installed/bin/vault");
    assert_eq!(
        steps,
        [
            format!("쓰기 {}", program.display()),
            "told by part install".to_owned(),
            "쓰기 extension/kept.js".to_owned(),
            "쓰기 extension/pages/manifest.json".to_owned(),
            "쓰기 extension/was-a-file/a.js".to_owned(),
            "쓰기 extension/was-a-folder".to_owned(),
            "지우기 extension/gone".to_owned(),
            "지우기 extension/gone.js".to_owned(),
            "쓰기 extension/manifest.json".to_owned(),
        ]
    );
    let there: Vec<_> = each_under(&installed.extension())
        .unwrap()
        .into_iter()
        .map(|found| found.path.display().to_string())
        .collect();
    assert_eq!(
        there,
        [
            "kept.js",
            "manifest.json",
            "pages",
            "pages/manifest.json",
            "was-a-file",
            "was-a-file/a.js",
            "was-a-folder",
        ]
    );
    assert_eq!(fs::read_to_string(program).unwrap(), new("vault"));
    assert_eq!(
        fs::read_to_string(installed.extension().join("kept.js")).unwrap(),
        new("extension/kept.js")
    );
}

#[test]
fn each_reader_can_read_what_the_owner_alone_can_write() {
    let installed = Installed::with(&[("vault/extension/pages/a.js", "old")]);
    let extension = installed.extension();
    let root = installed.folder.path.join("installed");
    for (folder, mode) in [
        (&extension, 0o700),
        (&extension.join("pages"), 0o700),
        (&root, 0o777),
    ] {
        fs::set_permissions(folder, Permissions::from_mode(mode)).unwrap();
    }

    installed.install(&["vault", "extension/manifest.json", "extension/pages/a.js"]);

    for (path, mode) in [
        ("", 0o755),
        ("bin", 0o755),
        ("bin/vault", 0o755),
        ("vault/extension", 0o755),
        ("vault/extension/pages", 0o755),
        ("vault/extension/manifest.json", 0o644),
        ("vault/extension/pages/a.js", 0o644),
    ] {
        let metadata = fs::metadata(root.join(path)).unwrap();
        assert_eq!(metadata.mode() & 0o7777, mode, "{path}");
        assert_eq!(metadata.uid(), geteuid().as_raw(), "{path}");
        assert_eq!(metadata.gid(), getegid().as_raw(), "{path}");
    }
}

#[test]
fn a_link_is_replaced_and_what_it_leads_to_stays() {
    let installed = Installed::with(&[
        ("vault/extension/manifest.json", "old"),
        ("elsewhere/a.js", "elsewhere"),
    ]);
    let elsewhere = installed.folder.path.join("installed/elsewhere");
    let extension = installed.extension();
    symlink(elsewhere.join("a.js"), extension.join("a.js")).unwrap();
    symlink(&elsewhere, extension.join("pages")).unwrap();

    installed.install(&[
        "vault",
        "extension/manifest.json",
        "extension/a.js",
        "extension/pages/a.js",
    ]);

    for path in ["a.js", "pages/a.js"] {
        assert_eq!(
            fs::read_to_string(extension.join(path)).unwrap(),
            new(&format!("extension/{path}"))
        );
    }
    assert!(!fs::symlink_metadata(extension.join("pages"))
        .unwrap()
        .is_symlink());
    assert_eq!(each_under(&elsewhere).unwrap().len(), 1);
    assert_eq!(
        fs::read_to_string(elsewhere.join("a.js")).unwrap(),
        "elsewhere"
    );
}

#[test]
fn a_link_in_the_place_of_the_program_or_of_its_folder_is_replaced_and_what_it_leads_to_stays() {
    for link in ["bin/vault", "bin"] {
        let installed = Installed::with(&[("elsewhere/vault", "elsewhere")]);
        let root = installed.folder.path.join("installed");
        let elsewhere = root.join("elsewhere");
        let target = if link == "bin" {
            elsewhere.clone()
        } else {
            fs::create_dir(root.join("bin")).unwrap();
            elsewhere.join("vault")
        };
        symlink(target, root.join(link)).unwrap();

        installed.install(&["vault", "extension/manifest.json"]);

        assert!(!fs::symlink_metadata(root.join(link)).unwrap().is_symlink());
        assert_eq!(
            fs::read_to_string(root.join("bin/vault")).unwrap(),
            THE_NEW_VAULT
        );
        assert_eq!(each_under(&elsewhere).unwrap().len(), 1);
        assert_eq!(
            fs::read_to_string(elsewhere.join("vault")).unwrap(),
            "elsewhere"
        );
    }
}

#[test]
fn a_reader_meets_the_whole_old_file_or_the_whole_new_one() {
    let old = "old".repeat(5000);
    let installed = Installed::with(&[
        ("bin/vault", &old),
        ("vault/extension/manifest.json", &old),
        ("vault/extension/a.js", &old),
    ]);
    let files = [
        "bin/vault",
        "vault/extension/a.js",
        "vault/extension/manifest.json",
    ]
    .map(|path| installed.folder.path.join("installed").join(path));
    let (stop, stopped) = mpsc::channel::<()>();
    let reader = thread::spawn(move || {
        let mut read = Vec::new();
        while stopped.try_recv() == Err(TryRecvError::Empty) {
            read.extend(files.iter().map(|file| fs::read_to_string(file).unwrap()));
        }
        read
    });

    for _again in 0..20 {
        installed.install(&["vault", "extension/manifest.json", "extension/a.js"]);
    }
    drop(stop);

    let whole = [
        old,
        new("vault"),
        new("extension/a.js"),
        new("extension/manifest.json"),
    ];
    let read = reader.join().unwrap();
    assert!(read.len() > 3);
    assert!(read.iter().all(|text| whole.contains(text)));
}
