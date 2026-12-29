use super::{Failure, Installation};
use crate::administrator::Administrator;
use crate::downloading::Downloaded;
use std::ffi::OsString;
use std::fs;
use std::io;
use std::os::unix::fs::MetadataExt;
use std::os::unix::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, ExitStatus, Stdio};
use std::thread;
use std::time::{Duration, Instant};
use vault_file::access::{new_file, FOR_THE_USER_ALONE};

const WRITABLE_BY_OTHERS: u32 = 0o022;
const PLACES_WHOSE_OWNER_IS_READ: usize = 3;
const TIME_BETWEEN_TWO_LOOKS: Duration = Duration::from_millis(50);
const NAME_OF_THE_RECORD: &str = "osascript.log";
const DECLINED: &str = "(-128)";

pub struct InstalledProgram {
    path: PathBuf,
    program_that_asks: PathBuf,
}

fn for_the_shell(text: &str) -> String {
    format!("'{}'", text.replace('\'', r"'\''"))
}

fn for_apple_script(text: &str) -> String {
    format!("\"{}\"", text.replace('\\', r"\\").replace('"', r#"\""#))
}

fn command_for_the_administrator(program: &Path, downloaded: &Downloaded) -> String {
    let [program, file, latest_json] = [program, &downloaded.file, &downloaded.latest_json]
        .map(|path| for_the_shell(&path.to_string_lossy()));
    format!("{program} update --apply {file} {latest_json}")
}

fn script_for(command: &str, version: &str) -> String {
    format!(
        "do shell script {} with prompt {} with administrator privileges",
        for_apple_script(command),
        for_apple_script(&format!("vault {version} 업데이트를 설치합니다."))
    )
}

fn end_within(asked: &mut Child, wait: Duration) -> io::Result<Option<ExitStatus>> {
    let end = Instant::now() + wait;
    loop {
        let ended = asked.try_wait()?;
        if ended.is_some() || Instant::now() >= end {
            return Ok(ended);
        }
        thread::sleep(TIME_BETWEEN_TWO_LOOKS);
    }
}

fn said_in(record: &Path) -> String {
    fs::read(record).map_or_else(
        |cause| cause.to_string(),
        |said| String::from_utf8_lossy(&said).trim().replace('\r', "\n"),
    )
}

impl InstalledProgram {
    pub fn of(program: &Path, administrator: &Administrator) -> Result<Self, Failure> {
        let path = fs::canonicalize(program)
            .map_err(|cause| Failure::PlaceNotRead(program.to_owned(), cause))?;
        for place in path.ancestors().take(PLACES_WHOSE_OWNER_IS_READ) {
            let metadata = fs::metadata(place)
                .map_err(|cause| Failure::PlaceNotRead(place.to_owned(), cause))?;
            if metadata.uid() != administrator.user || metadata.mode() & WRITABLE_BY_OTHERS != 0 {
                return Err(Failure::ChangeableByTheUser(place.to_owned()));
            }
        }
        Ok(Self {
            path,
            program_that_asks: administrator.program_that_asks.clone(),
        })
    }

    fn ask(&self, script: String, record: &Path) -> io::Result<Child> {
        let output = new_file(record, FOR_THE_USER_ALONE)?;
        Command::new(&self.program_that_asks)
            .args([OsString::from("-e"), OsString::from(script)])
            .stdin(Stdio::null())
            .stdout(output.try_clone()?)
            .stderr(output)
            .process_group(0)
            .spawn()
    }

    pub fn install(
        &self,
        downloaded: &Downloaded,
        wait: Duration,
    ) -> Result<Installation, Failure> {
        let record = downloaded.folder.join(NAME_OF_THE_RECORD);
        let command = command_for_the_administrator(&self.path, downloaded);
        let ended = self
            .ask(script_for(&command, &downloaded.version), &record)
            .and_then(|mut asked| end_within(&mut asked, wait))
            .map_err(|cause| Failure::NotAsked(self.program_that_asks.clone(), cause))?;
        match ended {
            None => Ok(Installation::Started),
            Some(status) if status.success() => Ok(Installation::Ended(said_in(&record))),
            Some(_failed) => {
                let said = said_in(&record);
                Err(if said.contains(DECLINED) {
                    Failure::Declined
                } else {
                    Failure::NotInstalled(said)
                })
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{command_for_the_administrator, script_for, InstalledProgram};
    use crate::administrator::Administrator;
    use crate::downloading::Downloaded;
    use crate::folder_of_a_test::FolderOfATest;
    use rustix::process::geteuid;
    use std::env;
    use std::os::unix::fs::symlink;
    use std::path::{Path, PathBuf};
    use std::process::Command;

    const FOLDER: &str = r#"/it's a "test" $HOME \ 금고"#;

    fn downloaded() -> Downloaded {
        let folder = PathBuf::from(FOLDER);
        Downloaded {
            version: String::from("1.1.9"),
            name: String::from("vault.tar.gz"),
            file: folder.join("vault.tar.gz"),
            latest_json: folder.join("latest.json"),
            folder,
        }
    }

    #[test]
    fn the_shell_reads_each_path_as_it_was() {
        let program = "/usr/bin/printf";
        let command = command_for_the_administrator(Path::new(program), &downloaded());

        let shown = command.replacen(program, &format!("{program}' '%s\\n"), 1);
        let output = Command::new("/bin/sh")
            .args(["-c", &shown])
            .output()
            .unwrap();

        assert_eq!(
            String::from_utf8(output.stdout).unwrap(),
            format!("update\n--apply\n{FOLDER}/vault.tar.gz\n{FOLDER}/latest.json\n")
        );
    }

    #[test]
    fn apple_script_hands_the_command_to_the_shell_as_it_was() {
        let command = command_for_the_administrator(Path::new("/bin/echo"), &downloaded());
        let script = script_for(&command, "1.1.9");
        let without_an_administrator = script.replace(" with administrator privileges", "");
        assert_ne!(without_an_administrator, script);

        let output = Command::new("/usr/bin/osascript")
            .args(["-e", &without_an_administrator])
            .output()
            .unwrap();

        assert_eq!(
            String::from_utf8(output.stdout).unwrap(),
            format!("update --apply {FOLDER}/vault.tar.gz {FOLDER}/latest.json\n")
        );
    }

    fn sentence_on(program: &Path, administrator: &Administrator) -> String {
        InstalledProgram::of(program, administrator)
            .err()
            .unwrap()
            .to_string()
    }

    #[test]
    fn a_link_in_a_folder_of_the_user_is_followed_to_the_program_of_root() {
        let folder = FolderOfATest::new();
        let link = folder.path.join("vault");
        symlink("/bin/ls", &link).unwrap();

        let taken = InstalledProgram::of(&link, &Administrator::of_the_computer()).unwrap();

        assert_eq!(taken.path, Path::new("/bin/ls"));
    }

    #[test]
    fn a_program_in_a_folder_of_another_user_or_one_below_it_is_refused_with_that_folder() {
        let home = PathBuf::from(env::var_os("HOME").unwrap());
        let folder_of_root = home.parent().unwrap();
        let administrator = Administrator {
            user: geteuid().as_raw(),
            ..Administrator::of_the_computer()
        };

        for in_the_place_of_the_program in [home.clone(), home.join("Library")] {
            let sentence = sentence_on(&in_the_place_of_the_program, &administrator);

            assert!(
                sentence.contains(&format!("실행할 {} 이(가)", folder_of_root.display())),
                "{sentence}"
            );
        }
    }

    #[test]
    fn a_program_of_the_user_is_refused_and_both_ways_to_install_are_named() {
        let folder = FolderOfATest::new();
        let program = folder.write("vault", "");

        let sentence = sentence_on(&program, &Administrator::of_the_computer());

        for said in [program.to_str().unwrap(), "설치 파일", "scripts/install.sh"] {
            assert!(sentence.contains(said), "{said} in {sentence}");
        }
    }
}
