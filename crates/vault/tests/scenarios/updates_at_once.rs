#![cfg(test)]

use crate::applying_updates::installation_and_release;
use crate::computer::{Computer, Release};
use crate::installation::{new_bundle, new_bundle_with, Installation, THE_NEW_PROGRAM};
use crate::support::{said_by, wait_for, Said};
use crate::taking_an_update::{both_of, taken, Taking};
use crate::updates_by_a_rule::PROGRAM_THAT_WAITS_IN_THE_LAST_STEP;
use std::fs::{self, Permissions};
use std::os::unix::fs::{symlink, PermissionsExt};
use std::path::{Path, PathBuf};

fn telling(version: &str) -> String {
    format!("#!/bin/sh\nif [ \"$1\" = part ]; then exit 0; fi\necho {version}\n")
}

impl Installation {
    fn installed_program(&self) -> PathBuf {
        self.world().folder.join("installed/bin/vault")
    }

    fn has_meanwhile(&self, program: &str) {
        let new = self.put_a_program("new-program", program);
        fs::rename(new, self.installed_program()).unwrap();
    }
}

#[test]
fn an_update_that_waited_while_a_newer_version_was_installed_is_refused() {
    let (installation, release) = installation_and_release("1.1.9");
    let mut taking = Taking::begun_on(&installation);
    installation.has_meanwhile(&telling("1.1.11"));

    taking.gets_the_whole(&release);
    let said = taking.said_at_the_end();

    assert_eq!(said.status, 1, "{said:?}");
    assert!(
        said.error
            .contains("설치된 버전(1.1.11)보다 오래된 1.1.9 은 설치하지 않습니다"),
        "{said:?}"
    );
    assert_eq!(installation.version(), "1.1.11");
    installation.assert_that_the_extension_is_as_it_was();
}

#[test]
fn an_update_that_waited_while_its_own_version_was_installed_installs_it() {
    let (installation, release) = installation_and_release("1.1.9");
    let mut taking = Taking::begun_on(&installation);
    installation.has_meanwhile(&telling("1.1.9"));

    taking.gets_the_whole(&release);
    let said = taking.said_at_the_end();

    assert_eq!((said.status, said.error.as_str()), (0, ""), "{said:?}");
    installation.assert_that_the_new_version_was_installed();
}

struct MacOfAnotherProgram {
    installation: Installation,
    release: Release,
}

impl MacOfAnotherProgram {
    fn new() -> Self {
        let computer = Computer::with_a_build_without_a_source();
        let release = computer.release_with("1.1.9", &new_bundle().bytes());
        let program = computer.program.clone();
        let mut installation = Installation::on(computer);
        installation.computer.program = program;
        Self {
            installation,
            release,
        }
    }

    fn whose_installed_program_is(program: &str) -> Self {
        let mac = Self::new();
        mac.installation.has_meanwhile(program);
        mac
    }

    fn of_the_user(&self) -> PathBuf {
        self.installation.put_a_program(
            "of-the-user/vault",
            "#!/bin/sh\n/usr/bin/touch \"${0%/*}/started\"\necho 1.1.11\n",
        )
    }

    fn give_the_mode(&self, mode: u32, place: &Path) {
        assert!(place.starts_with(&self.installation.world().folder));
        fs::set_permissions(place, Permissions::from_mode(mode)).unwrap();
    }

    fn assert_that_it_installs(&self) {
        let [file, latest_json] = self.installation.files_of(&self.release);
        let mut command =
            self.installation
                .computer
                .command(&["update", "--apply", &file, &latest_json]);

        let said = said_by(&mut command);

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{said:?}");
        let installed = self.installation.installed_program();
        assert!(fs::symlink_metadata(&installed).unwrap().is_file());
        assert_eq!(fs::read_to_string(installed).unwrap(), THE_NEW_PROGRAM);
    }
}

#[test]
fn a_program_that_a_user_put_there_is_not_asked_and_holds_no_update_back() {
    for (mode_of_the_program, mode_of_the_folder) in [
        (0o775, 0o755),
        (0o757, 0o755),
        (0o755, 0o775),
        (0o755, 0o757),
    ] {
        let mac = MacOfAnotherProgram::whose_installed_program_is(&telling("1.1.11"));
        let program = mac.installation.installed_program();
        mac.give_the_mode(mode_of_the_program, &program);
        mac.give_the_mode(mode_of_the_folder, program.parent().unwrap());

        mac.assert_that_it_installs();
    }

    let by_a_link = MacOfAnotherProgram::new();
    let of_the_user = by_a_link.of_the_user();
    let program = by_a_link.installation.installed_program();
    fs::remove_file(&program).unwrap();
    symlink(&of_the_user, &program).unwrap();
    by_a_link.assert_that_it_installs();
    assert!(!of_the_user.with_file_name("started").exists());

    let by_a_folder = MacOfAnotherProgram::new();
    let of_the_user = by_a_folder.of_the_user();
    let program = by_a_folder.installation.installed_program();
    let bin = program.parent().unwrap();
    fs::remove_dir_all(bin).unwrap();
    symlink(of_the_user.parent().unwrap(), bin).unwrap();
    by_a_folder.assert_that_it_installs();
    assert!(!of_the_user.with_file_name("started").exists());
}

#[test]
fn an_installed_program_that_tells_no_version_holds_no_update_back() {
    for program in [
        "#!/no/such/program\n",
        &telling("dev"),
        "#!/bin/sh\necho 1.1.11\nexit 1\n",
        "#!/bin/sh\necho 1.1.11\nexec /bin/sleep 600\n",
    ] {
        MacOfAnotherProgram::whose_installed_program_is(program).assert_that_it_installs();
    }

    let without_one = MacOfAnotherProgram::new();
    fs::remove_file(without_one.installation.installed_program()).unwrap();
    without_one.assert_that_it_installs();
}

struct MacInTheLastStep {
    installation: Installation,
    release: Release,
    first: Taking,
}

impl MacInTheLastStep {
    fn new() -> Self {
        let computer = Computer::with_a_build_without_a_source();
        let bundle = new_bundle_with(PROGRAM_THAT_WAITS_IN_THE_LAST_STEP);
        let release = computer.release_with("1.1.9", &bundle.bytes());
        let program = computer.program.clone();
        let mut installation = Installation::on(computer);
        installation.computer.program = program;
        let mut first = Taking::begun_on(&installation);
        first.gets_the_whole(&release);
        wait_for(
            || installation.is_in_the_last_step().then_some(()),
            || String::from("the first update did not come to its last step"),
        );
        Self {
            installation,
            release,
            first,
        }
    }

    fn another(&self) -> Said {
        taken(&self.installation, &both_of(&self.release))
    }

    fn assert_that_another_installs(&self) {
        let said = self.another();
        assert_eq!((said.status, said.error.as_str()), (0, ""), "{said:?}");
        let manifest = self.installation.extension().join("manifest.json");
        assert_eq!(
            fs::read_to_string(manifest).unwrap(),
            "{\"version\":\"1.1.9\"}"
        );
    }
}

#[test]
fn a_second_update_is_refused_while_the_first_one_replaces_files() {
    let mut mac = MacInTheLastStep::new();

    let said = mac.another();

    assert_eq!(said.status, 1, "{said:?}");
    assert!(
        said.error.contains("다른 업데이트를 설치하고 있습니다"),
        "{said:?}"
    );
    assert_eq!(
        mac.installation.words_of_the_new_program(),
        "part install\n"
    );
    mac.installation.assert_that_the_extension_is_as_it_was();

    mac.installation.let_the_last_step_go_on();
    assert_eq!(mac.first.said_at_the_end().status, 0);
    mac.assert_that_another_installs();
}

#[test]
fn an_update_that_was_ended_holds_no_other_one_back() {
    let mut mac = MacInTheLastStep::new();

    mac.first.is_killed();
    mac.installation.let_the_last_step_go_on();

    mac.assert_that_another_installs();
}

#[test]
fn an_update_that_waits_for_its_files_holds_no_other_one_back() {
    let (installation, release) = installation_and_release("1.1.9");
    let _waits = Taking::begun_on(&installation);

    let said = taken(&installation, &both_of(&release));

    assert_eq!((said.status, said.error.as_str()), (0, ""), "{said:?}");
    installation.assert_that_the_new_version_was_installed();
}
