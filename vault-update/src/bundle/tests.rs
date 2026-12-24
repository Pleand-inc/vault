#![cfg(test)]

use super::{Bundle, Failure};
use crate::folder_of_a_test::FolderOfATest;
use flate2::write::GzEncoder;
use flate2::Compression;
use std::fs::{self, File};
use std::io::{self, Write};
use std::path::Path;
use tar::{Builder, EntryType, Header};

type Packed = Builder<GzEncoder<File>>;

fn header(path: &str, kind: EntryType, size: u64) -> Header {
    let mut header = Header::new_ustar();
    header.as_old_mut().name[..path.len()].copy_from_slice(path.as_bytes());
    header.set_entry_type(kind);
    header.set_mode(0o600);
    header.set_size(size);
    header.set_cksum();
    header
}

fn pack(file: &Path) -> Packed {
    let packed = GzEncoder::new(File::create(file).unwrap(), Compression::fast());
    Builder::new(packed)
}

fn add_a_file(packed: &mut Packed, path: &str) {
    let content = path.as_bytes();
    let header = header(
        path,
        EntryType::Regular,
        u64::try_from(content.len()).unwrap(),
    );
    packed.append(&header, content).unwrap();
}

fn end(packed: Packed) {
    packed.into_inner().unwrap().finish().unwrap();
}

fn taken_with(add: impl FnOnce(&mut Packed)) -> (FolderOfATest, Result<Bundle, Failure>) {
    let folder = FolderOfATest::new();
    let file = folder.path.join("bundle.tar.gz");
    let mut packed = pack(&file);
    add(&mut packed);
    end(packed);
    let taken = Bundle::taken_from(&file, &folder.path.join("bundle"));
    (folder, taken)
}

fn refusal_with(add: impl FnOnce(&mut Packed)) -> String {
    let (folder, taken) = taken_with(|packed| {
        add_a_file(packed, "vault");
        add_a_file(packed, "extension/manifest.json");
        add(packed);
    });
    let outside: Vec<_> = fs::read_dir(&folder.path)
        .unwrap()
        .map(|entry| entry.unwrap().file_name())
        .collect();
    assert_eq!(outside.len(), 2, "{outside:?}");
    taken.err().unwrap().to_string()
}

#[test]
fn a_bundle_is_taken_with_a_dot_before_its_paths_and_a_header_for_all() {
    let (_folder, taken) = taken_with(|packed| {
        packed
            .append(&header("pax", EntryType::XGlobalHeader, 0), io::empty())
            .unwrap();
        for folder in ["./", "./extension/", "extension/empty/"] {
            packed
                .append(&header(folder, EntryType::Directory, 0), io::empty())
                .unwrap();
        }
        for file in ["./vault", "./extension/manifest.json", "extension/a/b.js"] {
            add_a_file(packed, file);
        }
    });

    let folder = taken.unwrap().folder;
    let text_of = |path: &str| fs::read_to_string(folder.join(path)).unwrap();
    assert_eq!(text_of("vault"), "./vault");
    assert_eq!(text_of("extension/a/b.js"), "extension/a/b.js");
    assert!(folder.join("extension/empty").is_dir());
}

#[test]
fn a_path_outside_of_the_program_and_the_extension_is_refused() {
    for path in [
        "/vault",
        "../vault",
        "extension/../../vault",
        r"extension\a",
        "extension/..",
    ] {
        assert_eq!(
            refusal_with(|packed| add_a_file(packed, path)),
            format!("묶음에 허용하지 않는 경로가 있습니다: {path:?}")
        );
    }
    for path in ["README.md", "extensions/a", "vault/a", "Vault"] {
        assert_eq!(
            refusal_with(|packed| add_a_file(packed, path)),
            format!("묶음에 vault·extension/ 이 아닌 항목이 있습니다: {path:?}")
        );
    }
}

#[test]
fn a_link_is_refused() {
    for kind in [EntryType::Symlink, EntryType::Link, EntryType::Fifo] {
        let refusal = refusal_with(|packed| {
            packed
                .append(&header("extension/link", kind, 0), io::empty())
                .unwrap();
        });

        assert_eq!(
            refusal,
            "묶음에 일반 파일·폴더가 아닌 항목이 있습니다: extension/link"
        );
    }
}

#[test]
fn a_file_that_comes_twice_is_refused() {
    let refusal = refusal_with(|packed| add_a_file(packed, "extension/manifest.json"));

    assert!(
        refusal.starts_with("묶음의 extension/manifest.json: "),
        "{refusal}"
    );
}

#[test]
fn a_bundle_holds_at_most_five_thousand_files() {
    let with_files = |count| {
        taken_with(|packed| {
            add_a_file(packed, "vault");
            add_a_file(packed, "extension/manifest.json");
            for number in 2..count {
                add_a_file(packed, &format!("extension/{number}"));
            }
        })
        .1
    };

    assert!(with_files(5000).is_ok());
    assert!(matches!(with_files(5001), Err(Failure::TooManyFiles)));
}

#[test]
fn a_bundle_holds_at_most_four_hundred_mebibytes() {
    let so_far = u64::try_from("vault".len() + "extension/manifest.json".len()).unwrap();
    let refusal_with_a_total_of = |total| {
        refusal_with(|packed| {
            let of_the_last = header("extension/large", EntryType::Regular, total - so_far);
            packed.get_mut().write_all(of_the_last.as_bytes()).unwrap();
        })
    };

    assert_eq!(
        refusal_with_a_total_of((400 << 20) + 1),
        "묶음을 풀면 너무 큽니다"
    );
    assert!(refusal_with_a_total_of(400 << 20).starts_with("묶음을 읽지 못했습니다: "));
}

#[test]
fn a_bundle_without_the_program_or_the_manifest_is_refused() {
    for (only, lacks) in [
        ("extension/manifest.json", "vault"),
        ("vault", "extension/manifest.json"),
    ] {
        let (_folder, taken) = taken_with(|packed| add_a_file(packed, only));

        assert_eq!(
            taken.err().unwrap().to_string(),
            format!("묶음에 {lacks} 이 없습니다")
        );
    }
    let (_folder, taken) = taken_with(|packed| {
        packed
            .append(&header("vault", EntryType::Directory, 0), io::empty())
            .unwrap();
    });
    assert!(matches!(taken, Err(Failure::ProgramNotAFile)));
}

#[test]
fn a_file_that_is_no_whole_bundle_is_refused() {
    let folder = FolderOfATest::new();
    let whole = folder.path.join("whole.tar.gz");
    let mut packed = pack(&whole);
    add_a_file(&mut packed, "vault");
    end(packed);
    let no_gzip = folder.write("plain", "vault");
    let cut = folder.path.join("cut.tar.gz");
    let bytes = fs::read(whole).unwrap();
    File::create(&cut)
        .unwrap()
        .write_all(&bytes[..bytes.len() / 2])
        .unwrap();

    let refusal_of = |file: &Path| {
        let taken = Bundle::taken_from(file, &folder.path.join("bundle"));
        taken.err().unwrap().to_string()
    };

    assert!(refusal_of(&no_gzip).starts_with("묶음이 gzip 이 아닙니다: "));
    let refusal = refusal_of(&cut);
    assert!(refusal.starts_with("묶음을 읽지 못했습니다: "), "{refusal}");
}
