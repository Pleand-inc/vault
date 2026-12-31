#![cfg(test)]

use crate::computer::{paths_in, Computer, Release};
use crate::support::World;
use flate2::write::GzEncoder;
use flate2::Compression;
use std::collections::BTreeMap;
use std::fs::{self, Permissions};
use std::os::unix::fs::{MetadataExt, PermissionsExt};
use std::path::{Path, PathBuf};
use tar::{Builder, EntryType, Header};
use vault_update::administrator::{Administrator, PlacesOfTheVault};

pub const THE_NEW_PROGRAM: &str = r#"#!/bin/sh
if [ "$1" = part ]; then echo "$*" >>"${0%/*}/../parts.txt"; exit 0; fi
echo 1.1.9
"#;

pub struct Bundle {
    packed: Builder<GzEncoder<Vec<u8>>>,
}

impl Bundle {
    pub fn new() -> Self {
        Self {
            packed: Builder::new(GzEncoder::new(Vec::new(), Compression::fast())),
        }
    }

    pub fn and(mut self, path: &str, content: impl AsRef<[u8]>) -> Self {
        let mut header = Header::new_ustar();
        header.set_size(u64::try_from(content.as_ref().len()).unwrap());
        header.set_mode(0o600);
        self.packed
            .append_data(&mut header, path, content.as_ref())
            .unwrap();
        self
    }

    pub fn and_a_link(mut self, path: &str) -> Self {
        let mut header = Header::new_ustar();
        header.set_entry_type(EntryType::Symlink);
        header.set_size(0);
        self.packed
            .append_link(&mut header, path, "/private/etc/hosts")
            .unwrap();
        self
    }

    pub fn bytes(self) -> Vec<u8> {
        self.packed.into_inner().unwrap().finish().unwrap()
    }
}

pub fn new_bundle() -> Bundle {
    new_bundle_with(THE_NEW_PROGRAM)
}

pub fn new_bundle_with(program: &str) -> Bundle {
    Bundle::new()
        .and("vault", program)
        .and("extension/manifest.json", "{\"version\":\"1.1.9\"}")
        .and("extension/pages/popup.js", "new popup")
}

pub fn texts_under(folder: &Path) -> BTreeMap<String, String> {
    fn add(folder: &Path, start: &Path, texts: &mut BTreeMap<String, String>) {
        for entry in fs::read_dir(folder).unwrap() {
            let path = entry.unwrap().path();
            if path.is_dir() {
                add(&path, start, texts);
            } else {
                let name = path.strip_prefix(start).unwrap().to_str().unwrap();
                texts.insert(name.to_owned(), fs::read_to_string(&path).unwrap());
            }
        }
    }
    let mut texts = BTreeMap::new();
    add(folder, folder, &mut texts);
    texts
}

pub struct Installation {
    pub computer: Computer,
}

impl Installation {
    pub fn on(computer: Computer) -> Self {
        let mut installation = Self { computer };
        let folder = installation.world().folder.clone();
        let metadata = fs::metadata(&folder).unwrap();
        installation.computer.build.administrator = Administrator {
            user: metadata.uid(),
            group: metadata.gid(),
            sudo: folder.join("sudo.sh"),
            wait_for_sudo: installation.computer.build.administrator.wait_for_sudo,
            program_that_asks: folder.join("asks.sh"),
            folder_of_the_copies: folder.join("copies"),
            places: PlacesOfTheVault {
                folder_of_the_program: folder.join("installed/bin"),
                extension: folder.join("installed/vault/extension"),
            },
        };
        for (path, text) in [
            ("vault/extension/manifest.json", "{\"version\":\"1.1.7\"}"),
            ("vault/extension/old/page.js", "old page"),
        ] {
            let file = folder.join("installed").join(path);
            fs::create_dir_all(file.parent().unwrap()).unwrap();
            fs::write(file, text).unwrap();
        }
        let program = folder.join("installed/bin/vault");
        fs::create_dir_all(program.parent().unwrap()).unwrap();
        fs::copy(&installation.computer.program, &program).unwrap();
        for path in [program.parent().unwrap(), &program] {
            fs::set_permissions(path, Permissions::from_mode(0o755)).unwrap();
        }
        installation.computer.program = program;
        installation.is_asked_by(AGREES);
        installation
    }

    pub fn world(&self) -> &World {
        &self.computer.world
    }

    pub fn put_a_program(&self, name: &str, script: &str) -> PathBuf {
        let program = self.world().folder.join(name);
        fs::create_dir_all(program.parent().unwrap()).unwrap();
        fs::write(&program, script).unwrap();
        fs::set_permissions(&program, Permissions::from_mode(0o755)).unwrap();
        program
    }

    pub fn is_asked_by(&self, script: &str) {
        self.put_a_program("asks.sh", script);
    }

    pub fn has_the_sudo(&self, script: &str) {
        self.put_a_program("sudo.sh", script);
    }

    pub fn starts_of_sudo(&self) -> String {
        fs::read_to_string(self.world().folder.join("sudo.txt")).unwrap_or_default()
    }

    pub fn questions(&self) -> String {
        fs::read_to_string(self.world().folder.join("questions.txt")).unwrap_or_default()
    }

    pub fn answer_the_question(&self) {
        fs::write(self.world().folder.join("answer"), "").unwrap();
    }

    pub fn extension(&self) -> PathBuf {
        self.world().folder.join("installed/vault/extension")
    }

    pub fn version(&self) -> String {
        let said = self.computer.said(&["version"]);
        said.output.trim_end().to_owned()
    }

    pub fn assert_that_nothing_was_installed(&self) {
        assert_eq!(self.version(), "1.1.7");
        self.assert_that_the_extension_is_as_it_was();
    }

    pub fn assert_that_the_extension_is_as_it_was(&self) {
        assert_eq!(
            texts_under(&self.extension()),
            BTreeMap::from([
                (
                    "manifest.json".to_owned(),
                    "{\"version\":\"1.1.7\"}".to_owned()
                ),
                ("old/page.js".to_owned(), "old page".to_owned()),
            ])
        );
    }

    pub fn assert_that_the_new_version_was_installed(&self) {
        assert_eq!(self.version(), "1.1.9");
        assert_eq!(
            texts_under(&self.extension()),
            BTreeMap::from([
                (
                    "manifest.json".to_owned(),
                    "{\"version\":\"1.1.9\"}".to_owned()
                ),
                ("pages/popup.js".to_owned(), "new popup".to_owned()),
            ])
        );
    }

    pub fn copies(&self) -> Vec<PathBuf> {
        paths_in(&self.world().folder.join("copies"))
    }

    pub fn record(&self) -> Vec<String> {
        let copies = self.copies();
        assert_eq!(copies.len(), 1, "{copies:?}");
        fs::read_to_string(copies[0].join("apply.log"))
            .unwrap()
            .lines()
            .map(|line| line.split_once(' ').unwrap().1.to_owned())
            .collect()
    }

    pub fn files_of(&self, release: &Release) -> [String; 2] {
        [
            ("downloaded.tar.gz", &release.file),
            ("downloaded.json", &release.latest_json),
        ]
        .map(|(name, bytes)| {
            let file = self.world().folder.join(name);
            fs::write(&file, bytes).unwrap();
            file.to_str().unwrap().to_owned()
        })
    }
}

pub const AGREES: &str = r#"#!/bin/sh
cd "${0%/*}" || exit 9
printf '%s\n' "$*" >>questions.txt
exec /usr/bin/osascript -e "${2%% with prompt *}"
"#;

pub const AGREES_LATER: &str = r#"#!/bin/sh
cd "${0%/*}" || exit 9
printf '%s\n' "$*" >>questions.txt
until test -e answer; do test -e "$0" || exit 9; sleep 0.05; done
/usr/bin/osascript -e "${2%% with prompt *}"
echo "$?" >ended.txt
"#;

pub const DECLINES: &str = r#"#!/bin/sh
cd "${0%/*}" || exit 9
printf '%s\n' "$*" >>questions.txt
echo "0:99: execution error: User canceled. (-128)" >&2
exit 1
"#;
