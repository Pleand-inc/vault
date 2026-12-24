#![cfg(test)]

use crate::other_program::{text_of_a_write, Work, WRITES};
use crate::support::{names_in, vault_with, World, ONE_LOGIN};
use std::fs;
use std::path::Path;
use vault_file::form;
use vault_file::stored::{bytes_in, vault_in, write_the_vault, Failure};
use vault_file::write::{self, write_whole};

#[test]
fn a_reader_finds_a_whole_file_during_each_of_200_writes_of_another_program() {
    let world = World::new();
    let file = world.vault_file();
    let texts: Vec<String> = (0..WRITES).map(text_of_a_write).collect();
    fs::write(&file, &texts[0]).unwrap();
    let mut writer = Work::write_again_and_again().start_on(&file);

    let mut reads = 0;
    while writer.try_wait().unwrap().is_none() {
        let read = fs::read_to_string(&file).unwrap();
        assert!(texts.contains(&read), "{} bytes", read.len());
        reads += 1;
    }

    assert!(reads > 0);
    assert!(writer.wait().unwrap().success());
    assert_eq!(&fs::read_to_string(&file).unwrap(), texts.last().unwrap());
    assert_eq!(names_in(&world.folder), ["vault.json"]);
}

#[test]
fn a_vault_that_is_written_into_a_folder_that_is_not_there_is_read_again() {
    let world = World::new();
    let file = world.folder.join("new").join("deeper").join("vault.json");
    let vault = vault_with(ONE_LOGIN).vault;

    write_the_vault(&file, &vault).unwrap();

    let read = vault_in(&file).unwrap().unwrap();
    assert_eq!(read.text().unwrap(), vault.text().unwrap());
    assert_eq!(fs::read_to_string(&file).unwrap(), vault.text().unwrap());
}

#[test]
fn a_file_that_is_not_there_is_no_vault_and_no_failure() {
    let world = World::new();

    assert!(bytes_in(&world.vault_file()).unwrap().is_none());
    assert!(vault_in(&world.vault_file()).unwrap().is_none());
}

#[test]
fn a_folder_in_the_place_of_the_file_and_a_file_of_another_form_are_told_apart() {
    let world = World::new();
    let of_another_form = world.vault_file();
    fs::write(&of_another_form, "{}").unwrap();

    assert!(matches!(vault_in(&world.folder), Err(Failure::NotRead(_))));
    assert!(matches!(
        vault_in(&of_another_form),
        Err(Failure::Form(form::Failure::NoFormat(_)))
    ));
    assert_eq!(fs::read_to_string(&of_another_form).unwrap(), "{}");
}

#[test]
fn a_write_that_cannot_replace_leaves_the_place_as_it_is_and_no_new_file() {
    let world = World::new();
    let taken_by_a_folder = world.folder.join("vault.json");
    fs::create_dir(&taken_by_a_folder).unwrap();
    fs::write(taken_by_a_folder.join("held"), "").unwrap();

    let failure = write_whole(&taken_by_a_folder, b"new").unwrap_err();

    assert!(
        matches!(failure, write::Failure::NotReplaced(_)),
        "{failure:?}"
    );
    assert_eq!(names_in(&world.folder), ["vault.json"]);
    assert_eq!(names_in(&taken_by_a_folder), ["held"]);
}

#[test]
fn a_path_without_a_name_of_a_file_is_refused() {
    let failure = write_whole(Path::new("/"), b"new").unwrap_err();

    assert!(matches!(failure, write::Failure::NoPlaceOfAFile(_)));
}

#[cfg(unix)]
mod with_the_modes_of_unix {
    use super::{names_in, write_whole, World};
    use crate::support::{vault_with, ONE_LOGIN};
    use std::fs::{self, Permissions};
    use std::os::unix::fs::PermissionsExt;
    use std::path::Path;
    use vault_file::lock;
    use vault_file::stored::{is_open_to_others, write_the_vault};
    use vault_file::write;

    fn mode_of(path: &Path) -> u32 {
        fs::metadata(path).unwrap().permissions().mode() & 0o777
    }

    fn set_the_mode(path: &Path, mode: u32) {
        fs::set_permissions(path, Permissions::from_mode(mode)).unwrap();
    }

    #[test]
    fn a_new_folder_and_each_file_that_is_written_are_open_to_the_user_alone() {
        let world = World::new();
        let folder = world.folder.join("new");
        let file = folder.join("vault.json");
        let vault = vault_with(ONE_LOGIN).vault;

        write_the_vault(&file, &vault).unwrap();
        assert_eq!([mode_of(&folder), mode_of(&file)], [0o700, 0o600]);

        set_the_mode(&file, 0o644);
        write_the_vault(&file, &vault).unwrap();
        assert_eq!(mode_of(&file), 0o600);
    }

    #[test]
    fn the_lock_is_made_for_the_user_alone_in_a_folder_that_is_too() {
        let world = World::new();
        let folder = world.folder.join("new");

        lock::holding(&folder.join("vault.json"), || ()).unwrap();

        assert_eq!(names_in(&folder), [".vault.json.lock"]);
        assert_eq!(
            [mode_of(&folder), mode_of(&folder.join(".vault.json.lock"))],
            [0o700, 0o600]
        );
    }

    #[test]
    fn a_file_is_open_to_others_when_the_group_or_anybody_else_has_a_right_to_it() {
        let world = World::new();
        let file = world.vault_file();
        fs::write(&file, "").unwrap();

        for (mode, is_open) in [
            (0o600, false),
            (0o400, false),
            (0o640, true),
            (0o604, true),
            (0o602, true),
        ] {
            set_the_mode(&file, mode);
            assert_eq!(is_open_to_others(&file).unwrap(), is_open, "{mode:o}");
        }
        assert!(is_open_to_others(&world.folder.join("missing")).is_err());
    }

    #[test]
    fn a_write_into_a_folder_that_takes_no_file_fails_and_leaves_the_file() {
        let world = World::new();
        let folder = world.folder.join("closed");
        let file = folder.join("vault.json");
        write_whole(&file, b"old").unwrap();
        set_the_mode(&folder, 0o500);

        let failure = write_whole(&file, b"new").unwrap_err();
        set_the_mode(&folder, 0o700);

        assert!(
            matches!(failure, write::Failure::NewFileNotMade(_)),
            "{failure:?}"
        );
        assert_eq!(fs::read_to_string(&file).unwrap(), "old");
        assert_eq!(names_in(&folder), ["vault.json"]);
    }
}

#[cfg(target_os = "macos")]
#[test]
fn a_file_that_the_system_keeps_from_being_replaced_stays_and_no_new_file_is_left() {
    let world = World::new();
    let file = world.vault_file();
    fs::write(&file, "old").unwrap();
    let set_the_flag = |flag: &str| {
        let status = std::process::Command::new("/usr/bin/chflags")
            .arg(flag)
            .arg(&file)
            .status()
            .unwrap();
        assert!(status.success());
    };
    set_the_flag("uchg");

    let failure = write_whole(&file, b"new").unwrap_err();
    set_the_flag("nouchg");

    assert!(
        matches!(failure, write::Failure::NotReplaced(_)),
        "{failure:?}"
    );
    assert_eq!(fs::read_to_string(&file).unwrap(), "old");
    assert_eq!(names_in(&world.folder), ["vault.json"]);
}

#[cfg(windows)]
#[test]
fn a_write_waits_for_a_reader_that_keeps_the_file_from_being_replaced() {
    use std::fs::File;
    use std::os::windows::fs::OpenOptionsExt;
    use std::thread;
    use std::time::Duration;

    const READ_AND_WRITE_WITHOUT_DELETE: u32 = 0b11;
    let world = World::new();
    let file = world.vault_file();
    fs::write(&file, "old").unwrap();
    let reader = File::options()
        .read(true)
        .share_mode(READ_AND_WRITE_WITHOUT_DELETE)
        .open(&file)
        .unwrap();
    let end_of_the_read = thread::spawn(move || {
        thread::sleep(Duration::from_millis(200));
        drop(reader);
    });

    write_whole(&file, b"new").unwrap();

    end_of_the_read.join().unwrap();
    assert_eq!(fs::read_to_string(&file).unwrap(), "new");
}
