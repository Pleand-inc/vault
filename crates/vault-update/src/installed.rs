use crate::waiting::end_within;
use std::fs;
use std::io::{self, Read};
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::Duration;

const WRITABLE_BY_OTHERS: u32 = 0o022;

pub struct Installed {
    pub program: PathBuf,
}

fn is_of(user: u32, place: &Path) -> bool {
    fs::symlink_metadata(place).is_ok_and(|there| {
        !there.is_symlink() && there.uid() == user && there.mode() & WRITABLE_BY_OTHERS == 0
    })
}

impl Installed {
    fn is_of_the_user_alone(&self, user: u32) -> bool {
        is_of(user, &self.program)
            && self
                .program
                .parent()
                .is_some_and(|folder| is_of(user, folder))
    }

    fn told_within(&self, wait: Duration) -> io::Result<Option<String>> {
        let mut started = Command::new(&self.program)
            .arg("version")
            .env_clear()
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()?;
        let Some(status) = end_within(&mut started, wait)? else {
            started.kill()?;
            started.wait()?;
            return Ok(None);
        };
        let mut told = String::new();
        if let Some(mut output) = started.stdout.take() {
            output.read_to_string(&mut told)?;
        }
        Ok(status.success().then(|| told.trim().to_owned()))
    }

    #[must_use]
    pub fn version_within(&self, wait: Duration, user: u32) -> Option<String> {
        if !self.is_of_the_user_alone(user) {
            return None;
        }
        self.told_within(wait).ok().flatten()
    }
}

#[cfg(test)]
mod tests {
    use super::Installed;
    use crate::folder_of_a_test::FolderOfATest;
    use rustix::process::geteuid;
    use std::fs::{self, Permissions};
    use std::os::unix::fs::{symlink, PermissionsExt};
    use std::path::{Path, PathBuf};
    use std::time::{Duration, Instant};

    const TELLS: &str = "#!/bin/sh\n/usr/bin/touch \"${0%/*}/../started\"\necho \"1.1.7 $*\"\n";
    const LONG: Duration = Duration::from_secs(60);

    struct Mac {
        folder: FolderOfATest,
    }

    impl Mac {
        fn with(program: &str) -> Self {
            let folder = FolderOfATest::new();
            let file = folder.write("bin/vault", program);
            let mac = Self { folder };
            mac.give_the_mode(0o755, &file);
            mac.give_the_mode(0o755, file.parent().unwrap());
            mac
        }

        fn program(&self) -> PathBuf {
            self.folder.path.join("bin/vault")
        }

        fn give_the_mode(&self, mode: u32, place: &Path) {
            assert!(place.starts_with(&self.folder.path));
            fs::set_permissions(place, Permissions::from_mode(mode)).unwrap();
        }

        fn was_started(&self) -> bool {
            self.folder.path.join("started").exists()
        }
    }

    fn version_of(program: PathBuf) -> Option<String> {
        Installed { program }.version_within(LONG, geteuid().as_raw())
    }

    #[test]
    fn the_installed_program_tells_its_version() {
        let mac = Mac::with(TELLS);

        assert_eq!(version_of(mac.program()).as_deref(), Some("1.1.7 version"));
    }

    #[test]
    fn a_program_that_another_user_could_have_put_there_is_not_started() {
        for (mode_of_the_program, mode_of_the_folder) in [
            (0o775, 0o755),
            (0o757, 0o755),
            (0o755, 0o775),
            (0o755, 0o757),
        ] {
            let mac = Mac::with(TELLS);
            mac.give_the_mode(mode_of_the_program, &mac.program());
            mac.give_the_mode(mode_of_the_folder, mac.program().parent().unwrap());

            assert_eq!(version_of(mac.program()), None);
            assert!(!mac.was_started());
        }

        let mac = Mac::with(TELLS);
        let of_another = Installed {
            program: mac.program(),
        }
        .version_within(LONG, geteuid().as_raw() + 1);
        assert_eq!(of_another, None);
        assert!(!mac.was_started());
    }

    #[test]
    fn a_link_in_the_place_of_the_program_or_of_its_folder_is_not_followed() {
        let elsewhere = Mac::with(TELLS);
        let folder = FolderOfATest::new();
        let bin = folder.path.join("bin");
        symlink(elsewhere.program().parent().unwrap(), &bin).unwrap();
        assert_eq!(version_of(bin.join("vault")), None);

        fs::remove_file(&bin).unwrap();
        fs::create_dir(&bin).unwrap();
        symlink(elsewhere.program(), bin.join("vault")).unwrap();
        assert_eq!(version_of(bin.join("vault")), None);
        assert!(!elsewhere.was_started());
    }

    #[test]
    fn a_program_that_fails_or_does_not_start_or_is_missing_tells_none() {
        for program in ["#!/bin/sh\necho 1.1.7\nexit 1\n", "#!/no/such/program\n"] {
            assert_eq!(version_of(Mac::with(program).program()), None);
        }
        let mac = Mac::with(TELLS);
        fs::remove_file(mac.program()).unwrap();
        assert_eq!(version_of(mac.program()), None);
    }

    #[test]
    fn a_program_that_does_not_end_is_ended_and_tells_none() {
        let mac = Mac::with("#!/bin/sh\necho 1.1.7\nexec /bin/sleep 600\n");
        let start = Instant::now();

        let version = Installed {
            program: mac.program(),
        }
        .version_within(Duration::from_millis(300), geteuid().as_raw());

        assert_eq!(version, None);
        assert!(start.elapsed() < LONG);
    }
}
