use std::fs::{self, Permissions};
use std::io;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;

const MODE_OF_A_FOLDER_THAT_EACH_USER_READS: u32 = 0o755;

pub fn none_when_missing<Value>(result: io::Result<Value>) -> io::Result<Option<Value>> {
    match result {
        Ok(value) => Ok(Some(value)),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(cause) => Err(cause),
    }
}

pub fn delete_what_is_there(path: &Path) -> io::Result<bool> {
    none_when_missing(fs::remove_file(path)).map(|deleted| deleted.is_some())
}

pub fn make_a_missing_folder(folder: &Path) -> io::Result<()> {
    if none_when_missing(fs::metadata(folder))?.is_some() {
        return Ok(());
    }
    folder.parent().map_or(Ok(()), make_a_missing_folder)?;
    fs::create_dir(folder)?;
    fs::set_permissions(
        folder,
        Permissions::from_mode(MODE_OF_A_FOLDER_THAT_EACH_USER_READS),
    )
}
