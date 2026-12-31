use rustix::fs::{Mode, OFlags};
use std::fmt;
use std::fs::{self, File, Metadata, TryLockError};
use std::io;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};
use vault_file::access::FOR_THE_USER_ALONE;

const NAME_OF_THE_LOCK: &str = "update.lock";
const EACH_RIGHT: u32 = 0o7777;

#[derive(Debug)]
pub enum Failure {
    OfAnotherUpdate,
    NotTaken(PathBuf, io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::OfAnotherUpdate => {
                formatter.write_str("다른 업데이트를 설치하고 있습니다. 끝난 뒤 다시 실행하세요")
            }
            Self::NotTaken(lock, cause) => write!(
                formatter,
                "한 번에 하나만 설치하게 하는 {} 를 열지 못했습니다 ({cause})",
                lock.display()
            ),
        }
    }
}

pub struct Turn {
    _held_while_it_is_open: File,
}

fn is_a_lock_of(user: u32, there: &Metadata) -> bool {
    there.is_file()
        && there.nlink() == 1
        && there.uid() == user
        && there.mode() & EACH_RIGHT == FOR_THE_USER_ALONE
}

fn delete_what_is_no_lock_of(user: u32, lock: &Path) -> io::Result<()> {
    match fs::symlink_metadata(lock) {
        Ok(there) if is_a_lock_of(user, &there) => Ok(()),
        Ok(there) if there.is_dir() => fs::remove_dir_all(lock),
        Ok(_another_file) => fs::remove_file(lock),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(cause) => Err(cause),
    }
}

fn opened(lock: &Path) -> io::Result<File> {
    rustix::fs::open(
        lock,
        OFlags::RDWR | OFlags::CREATE | OFlags::NOFOLLOW | OFlags::CLOEXEC,
        Mode::RUSR | Mode::WUSR,
    )
    .map(File::from)
    .map_err(io::Error::from)
}

impl Turn {
    pub fn of(user: u32, folder: &Path) -> Result<Self, Failure> {
        let lock = folder.join(NAME_OF_THE_LOCK);
        let file = delete_what_is_no_lock_of(user, &lock)
            .and_then(|()| opened(&lock))
            .map_err(|cause| Failure::NotTaken(lock.clone(), cause))?;
        match file.try_lock() {
            Ok(()) => Ok(Self {
                _held_while_it_is_open: file,
            }),
            Err(TryLockError::WouldBlock) => Err(Failure::OfAnotherUpdate),
            Err(TryLockError::Error(cause)) => Err(Failure::NotTaken(lock, cause)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{Failure, Turn};
    use crate::folder_of_a_test::FolderOfATest;
    use rustix::process::geteuid;
    use std::fs::{self, File, Permissions};
    use std::os::unix::fs::{symlink, PermissionsExt};
    use std::path::PathBuf;

    struct Place {
        folder: FolderOfATest,
    }

    impl Place {
        fn new() -> Self {
            Self {
                folder: FolderOfATest::new(),
            }
        }

        fn turn(&self) -> Result<Turn, Failure> {
            Turn::of(geteuid().as_raw(), &self.folder.path)
        }

        fn lock(&self) -> PathBuf {
            self.folder.path.join("update.lock")
        }

        fn assert_that_the_lock_is_of_the_user_alone(&self) {
            let metadata = fs::symlink_metadata(self.lock()).unwrap();
            assert!(metadata.is_file());
            assert_eq!(metadata.permissions().mode() & 0o7777, 0o600);
        }
    }

    #[test]
    fn a_second_turn_is_refused_until_the_first_one_ended() {
        let place = Place::new();

        let first = place.turn().unwrap();
        let meanwhile = place.turn();
        drop(first);
        let after_it = place.turn();

        assert!(matches!(meanwhile, Err(Failure::OfAnotherUpdate)));
        assert!(after_it.is_ok());
        place.assert_that_the_lock_is_of_the_user_alone();
    }

    #[test]
    fn a_file_that_others_can_open_and_hold_gives_way() {
        let place = Place::new();
        fs::write(place.lock(), "").unwrap();
        fs::set_permissions(place.lock(), Permissions::from_mode(0o644)).unwrap();
        let held_by_another = File::open(place.lock()).unwrap();
        held_by_another.lock().unwrap();

        let turn = place.turn();

        assert!(turn.is_ok());
        place.assert_that_the_lock_is_of_the_user_alone();
    }

    #[test]
    fn a_link_and_a_folder_give_way_and_what_the_link_led_to_stays() {
        let place = Place::new();
        let elsewhere = place.folder.write("elsewhere", "of somebody else");
        symlink(&elsewhere, place.lock()).unwrap();
        assert!(place.turn().is_ok());
        place.assert_that_the_lock_is_of_the_user_alone();
        assert_eq!(fs::read_to_string(elsewhere).unwrap(), "of somebody else");

        fs::remove_file(place.lock()).unwrap();
        place.folder.write("update.lock/a-file", "");
        assert!(place.turn().is_ok());
        place.assert_that_the_lock_is_of_the_user_alone();
    }
}
