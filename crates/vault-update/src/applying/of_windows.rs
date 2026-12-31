use super::{name_in, Failure, Proven};
use crate::administrator::Administrator;
use crate::command_lines_of_windows::arguments_of_the_installer;
use crate::folders::{delete_folders_in, new_folder};
use crate::system_of_windows::{as_a_failure_of_the_system, folder_of_the_vault};
use std::ffi::OsString;
use std::io;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use winsafe::{co, TokenInfo, HPROCESS};

const NAME_OF_THE_RECORD_OF_THE_INSTALLER: &str = "setup.log";
const IN_A_GROUP_OF_ITS_OWN: u32 = 0x0000_0200;

pub struct Workplace {
    folder: PathBuf,
    is_of_an_administrator: bool,
}

fn is_an_administrator() -> io::Result<bool> {
    let token = HPROCESS::GetCurrentProcess()
        .OpenProcessToken(co::TOKEN::QUERY)
        .map_err(as_a_failure_of_the_system)?;
    let told = token
        .GetTokenInformation(co::TOKEN_INFORMATION_CLASS::Elevation)
        .map_err(as_a_failure_of_the_system)?;
    Ok(matches!(told, TokenInfo::Elevation(elevation) if elevation.TokenIsElevated()))
}

impl Workplace {
    pub fn of(
        _administrator: &Administrator,
        _value_of: fn(&str) -> Option<OsString>,
    ) -> Result<Self, Failure> {
        let is_of_an_administrator = is_an_administrator().map_err(Failure::PlaceNotRead)?;
        if !is_of_an_administrator {
            return Err(Failure::NoAdministratorOfWindows);
        }
        let updates = folder_of_the_vault()
            .map_err(Failure::PlaceNotRead)?
            .join("update");
        delete_folders_in(&updates, |_of_an_earlier_update| true);
        new_folder(&updates, "")
            .map(|folder| Self {
                folder,
                is_of_an_administrator,
            })
            .map_err(Failure::Folder)
    }

    pub fn folder(&self) -> &Path {
        &self.folder
    }

    pub fn is_of_an_administrator(&self) -> bool {
        self.is_of_an_administrator
    }

    pub fn install(&self, proven: &Proven, steps: &mut Vec<String>) -> Result<(), Failure> {
        let file = &proven.file;
        let is_an_installer = file
            .extension()
            .is_some_and(|extension| extension.eq_ignore_ascii_case("exe"));
        if !is_an_installer {
            return Err(Failure::NotAnInstaller(name_in(file)));
        }
        let record = self.folder.join(NAME_OF_THE_RECORD_OF_THE_INSTALLER);
        let installer = Command::new(file)
            .raw_arg(arguments_of_the_installer(&record))
            .current_dir(&self.folder)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(IN_A_GROUP_OF_ITS_OWN)
            .spawn()
            .map_err(Failure::InstallerNotStarted)?;
        steps.push(format!(
            "설치 프로그램을 띄웠습니다 (pid {}): {}",
            installer.id(),
            file.display()
        ));
        steps.push(format!("설치 기록: {}", record.display()));
        Ok(())
    }
}
