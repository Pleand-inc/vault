use std::fs::File;
use std::io;
use std::path::Path;

pub const FOR_THE_USER_ALONE: u32 = 0o600;
pub const FOR_EACH_READER: u32 = 0o644;

#[cfg(unix)]
mod of_the_platform {
    use std::fs::{self, DirBuilder, File, OpenOptions, Permissions};
    use std::io;
    use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt, PermissionsExt};
    use std::path::Path;

    const FOLDER_FOR_THE_USER_ALONE: u32 = 0o700;
    const OPEN_TO_OTHERS: u32 = 0o077;

    pub fn make_the_folder(folder: &Path) -> io::Result<()> {
        DirBuilder::new()
            .recursive(true)
            .mode(FOLDER_FOR_THE_USER_ALONE)
            .create(folder)
    }

    pub fn open_with(options: &mut OpenOptions, path: &Path, mode: u32) -> io::Result<File> {
        options.mode(mode).open(path)
    }

    pub fn give_the_mode(file: &File, mode: u32) -> io::Result<()> {
        file.set_permissions(Permissions::from_mode(mode))
    }

    pub fn is_open_to_others(file: &Path) -> io::Result<bool> {
        Ok(fs::metadata(file)?.permissions().mode() & OPEN_TO_OTHERS != 0)
    }
}

#[cfg(not(unix))]
mod of_the_platform {
    use std::fs::{self, File, OpenOptions};
    use std::io;
    use std::path::Path;

    pub fn make_the_folder(folder: &Path) -> io::Result<()> {
        fs::create_dir_all(folder)
    }

    pub fn open_with(options: &mut OpenOptions, path: &Path, _mode: u32) -> io::Result<File> {
        options.open(path)
    }

    pub fn give_the_mode(_file: &File, _mode: u32) -> io::Result<()> {
        Ok(())
    }

    pub fn is_open_to_others(file: &Path) -> io::Result<bool> {
        fs::metadata(file).map(|_without_a_mode| false)
    }
}

pub use of_the_platform::{is_open_to_others, make_the_folder};

pub fn new_file(path: &Path, mode: u32) -> io::Result<File> {
    let mut options = File::options();
    options.write(true).create_new(true);
    let file = of_the_platform::open_with(&mut options, path, mode)?;
    of_the_platform::give_the_mode(&file, mode)?;
    Ok(file)
}

pub fn file_of_a_lock(path: &Path) -> io::Result<File> {
    let mut options = File::options();
    options.read(true).write(true).create(true).truncate(false);
    of_the_platform::open_with(&mut options, path, FOR_THE_USER_ALONE)
}
