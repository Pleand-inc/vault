#![cfg(all(test, target_os = "macos"))]

use std::env;
use std::fs;
use std::path::Path;
use std::process::Command;
use vault_file::sealed::random_bytes;
use vault_update::administrator::PlacesOfTheVault;
use vault_update::bundle::Bundle;
use vault_update::replacing::Replacement;

const FILES_OF_THE_EXTENSION: [&str; 3] = [
    "manifest.json",
    "src/background.js",
    "THIRD-PARTY-NOTICES.txt",
];

#[test]
#[ignore = "needs the path of a bundle of scripts/bundle-macos.sh in VAULT_TEST_BUNDLE"]
fn the_bundle_of_a_build_is_installed_into_a_folder() {
    let bundle = env::var_os("VAULT_TEST_BUNDLE").unwrap();
    let number = u64::from_be_bytes(random_bytes().unwrap());
    let folder = env::temp_dir().join(format!("vault-bundle-of-a-build-{number:016x}"));
    fs::create_dir(&folder).unwrap();
    let places = PlacesOfTheVault {
        folder_of_the_program: folder.join("bin"),
        extension: folder.join("extension"),
    };
    let mut steps = Vec::new();

    let taken = Bundle::taken_from(Path::new(&bundle), &folder.join("bundle")).unwrap();
    Replacement {
        places: places.clone(),
        owner: None,
    }
    .install(&taken, &mut steps)
    .unwrap();

    for file in FILES_OF_THE_EXTENSION {
        assert!(places.extension.join(file).is_file(), "{file}");
    }
    let manifest = fs::read_to_string(places.extension.join("manifest.json")).unwrap();
    let version = Command::new(places.folder_of_the_program.join("vault"))
        .arg("version")
        .output()
        .unwrap();
    let version = String::from_utf8(version.stdout).unwrap();
    assert!(
        manifest.contains(&format!("\"version\": \"{}\"", version.trim())),
        "{version}"
    );
    fs::remove_dir_all(&folder).unwrap();
}
