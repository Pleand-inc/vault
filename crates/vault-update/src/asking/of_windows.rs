use super::{Failure, Installation};
use crate::administrator::Administrator;
use crate::command_lines_of_windows::arguments_for_the_administrator;
use crate::downloading::Downloaded;
use crate::system_of_windows::{as_a_failure_of_the_system, folder_of_the_vault};
use std::path::{Path, PathBuf};
use std::time::Duration;
use winsafe::{co, ShellExecuteEx, HWND, SHELLEXECUTEINFO};

const AS_AN_ADMINISTRATOR: &str = "runas";

pub struct InstalledProgram {
    path: PathBuf,
}

impl InstalledProgram {
    pub fn of(program: &Path, _administrator: &Administrator) -> Result<Self, Failure> {
        let folder = folder_of_the_vault()
            .map_err(|cause| Failure::PlaceNotRead(program.to_owned(), cause))?;
        let lies_in_it = program
            .parent()
            .is_some_and(|parent| parent.as_os_str().eq_ignore_ascii_case(&folder));
        if lies_in_it {
            Ok(Self {
                path: program.to_owned(),
            })
        } else {
            Err(Failure::NotInTheFolderOfTheVault {
                program: program.to_owned(),
                folder,
            })
        }
    }

    pub fn install_by_a_rule(
        &self,
        _downloaded: &Downloaded,
        _wait: Duration,
    ) -> Result<Option<Installation>, Failure> {
        Ok(None)
    }

    pub fn install_after_a_question(
        &self,
        downloaded: &Downloaded,
        _wait: Duration,
    ) -> Result<Installation, Failure> {
        let arguments = arguments_for_the_administrator(&downloaded.file, &downloaded.latest_json);
        let window_in_front = HWND::GetForegroundWindow();
        let asked = ShellExecuteEx(&SHELLEXECUTEINFO {
            mask: co::SEE_MASK::NOASYNC | co::SEE_MASK::FLAG_NO_UI,
            hwnd: window_in_front.as_ref(),
            verb: Some(AS_AN_ADMINISTRATOR),
            file: &self.path.to_string_lossy(),
            parameters: Some(&arguments),
            show: co::SW::HIDE,
            ..SHELLEXECUTEINFO::default()
        });
        match asked {
            Ok(()) => Ok(Installation::Started),
            Err(cause) if cause == co::ERROR::CANCELLED => Err(Failure::Declined),
            Err(cause) => Err(Failure::NotAsked(
                self.path.clone(),
                as_a_failure_of_the_system(cause),
            )),
        }
    }
}
