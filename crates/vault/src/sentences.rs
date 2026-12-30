use std::path::Path;
use vault_file::changing::{self, FEWEST_CHARACTERS_OF_A_PASSWORD};
use vault_file::configuration;
use vault_file::fields;
use vault_file::form;
use vault_file::further;
use vault_file::lock;
use vault_file::opening;
use vault_file::place;
use vault_file::recovery_key_file;
use vault_file::sealed;
use vault_file::settings;
use vault_file::slots;
use vault_file::stored;
use vault_file::unlocking;
use vault_file::write;

const ANOTHER_FORM: &str = "금고 파일 형식이 올바르지 않습니다";
const NO_JSON: &str = "JSON 형식이 아닙니다";
const ITERATIONS_OUT_OF_RANGE: &str = "비밀번호 키 유도 설정이 허용 범위를 벗어났습니다";
const VERSION_OF_NO_VAULT: i64 = 0;

fn of_another_version(version: i64) -> String {
    format!("지원하지 않는 금고 버전입니다: {version}")
}

fn of_a_field(failure: &fields::Failure) -> &'static str {
    match failure {
        fields::Failure::Missing(name) | fields::Failure::OfAnotherKind(name, _)
            if name == "iterations" =>
        {
            ITERATIONS_OUT_OF_RANGE
        }
        fields::Failure::OfAnotherKind(name, _) if name == "password" => ANOTHER_FORM,
        fields::Failure::NotAnObject(_) | fields::Failure::OfAnotherKind(..) => NO_JSON,
        fields::Failure::Missing(_) | fields::Failure::Empty(_) => ANOTHER_FORM,
    }
}

pub fn of_the_form(failure: &form::Failure) -> String {
    match failure {
        form::Failure::NotAnObject(cause) | form::Failure::Field(cause) => {
            of_a_field(cause).to_owned()
        }
        form::Failure::NoFormat(
            fields::Failure::NotAnObject(_) | fields::Failure::OfAnotherKind(..),
        )
        | form::Failure::NoVersion(
            fields::Failure::NotAnObject(_) | fields::Failure::OfAnotherKind(..),
        ) => NO_JSON.to_owned(),
        form::Failure::NoFormat(fields::Failure::Missing(_) | fields::Failure::Empty(_))
        | form::Failure::AnotherFormat(_) => String::from("금고 파일이 아닙니다"),
        form::Failure::NoVersion(fields::Failure::Missing(_) | fields::Failure::Empty(_)) => {
            of_another_version(VERSION_OF_NO_VAULT)
        }
        form::Failure::AnotherVersion(version) => of_another_version(*version),
        form::Failure::Slot(slots::Failure::IterationsOutOfRange(_)) => {
            ITERATIONS_OUT_OF_RANGE.to_owned()
        }
        form::Failure::Slot(
            slots::Failure::AnotherPasswordKdf(_) | slots::Failure::AnotherRecoveryKdf(_),
        )
        | form::Failure::Passkeys(_)
        | form::Failure::NoPasswordAndNoPasskey => ANOTHER_FORM.to_owned(),
    }
}

pub fn of_a_further_file(failure: &further::Failure) -> String {
    match failure {
        further::Failure::NotRead(cause) => format!("계정 파일을 읽지 못했습니다 ({cause})"),
        further::Failure::Form(cause) => of_the_form(cause),
        further::Failure::AnotherIdentifier(_)
        | further::Failure::OpenedInAnotherWay(_)
        | further::Failure::NameOfAnotherVault => ANOTHER_FORM.to_owned(),
    }
}

fn of_a_write(failure: &write::Failure) -> String {
    match failure {
        write::Failure::NoPlaceOfAFile(path) => {
            format!("{} 는 파일의 경로가 아닙니다", path.display())
        }
        write::Failure::FolderNotMade(cause) => format!("폴더를 만들지 못했습니다 ({cause})"),
        write::Failure::NoNameOfANewFile(cause) => of_the_encryption(cause),
        write::Failure::NewFileNotMade(cause) => {
            format!("새 파일을 만들지 못했습니다 ({cause})")
        }
        write::Failure::NewFileNotWritten(cause) => {
            format!("새 파일을 쓰지 못했습니다 ({cause})")
        }
        write::Failure::NotReplaced(cause) => {
            format!("새 파일로 바꾸지 못했습니다 ({cause})")
        }
        write::Failure::NewFileLeft(failure, cause) => format!(
            "{}. 쓰던 새 파일을 지우지 못했습니다 ({cause})",
            of_a_write(failure)
        ),
    }
}

pub fn of_the_stored_file(failure: &stored::Failure, file: &Path) -> String {
    let file = file.display();
    match failure {
        stored::Failure::NotRead(cause) => format!("{file} 를 읽지 못했습니다 ({cause})"),
        stored::Failure::Form(cause) => of_the_form(cause),
        stored::Failure::NotJson(cause) => {
            format!("{file} 에 쓸 내용을 만들지 못했습니다 ({cause})")
        }
        stored::Failure::NotWritten(cause) => {
            format!("{file} 를 쓰지 못했습니다: {}", of_a_write(cause))
        }
    }
}

pub fn of_the_lock(failure: &lock::Failure, file: &Path) -> String {
    let file = file.display();
    match failure {
        lock::Failure::NoPlace(cause) => {
            format!("{file} 를 잠그지 못했습니다: {}", of_a_write(cause))
        }
        lock::Failure::NotOpened(cause) | lock::Failure::NotLocked(cause) => {
            format!("{file} 를 잠그지 못했습니다 ({cause})")
        }
    }
}

pub fn of_the_encryption(failure: &sealed::Failure) -> String {
    format!("암호화하지 못했습니다 ({failure:?})")
}

pub fn of_an_opening(failure: &opening::Failure) -> String {
    match failure {
        opening::Failure::NoMasterPassword
        | opening::Failure::Key(
            unlocking::Failure::SaltNotBase64(_) | unlocking::Failure::WrappingKeyNotDerived(_),
        ) => ANOTHER_FORM.to_owned(),
        opening::Failure::Key(unlocking::Failure::WrongPassword(_)) => {
            String::from("비밀번호가 올바르지 않습니다")
        }
        opening::Failure::Key(unlocking::Failure::WrongRecoveryKey(_)) => {
            String::from("복구 키가 올바르지 않습니다")
        }
        opening::Failure::Key(unlocking::Failure::NotARecoveryKey) => {
            String::from("복구 키 형식이 올바르지 않습니다 (XXXX-XXXX-… 8묶음, 32글자)")
        }
        opening::Failure::Key(unlocking::Failure::KeyOfAnotherLength(_)) => {
            String::from("금고 키 길이가 올바르지 않습니다")
        }
        opening::Failure::EntriesNotOpened(_) => {
            String::from("금고 데이터를 복호화할 수 없습니다. 데이터가 손상되었을 수 있습니다")
        }
        opening::Failure::NotEntries(_) => String::from("금고 데이터 구조가 올바르지 않습니다"),
    }
}

pub fn of_a_change(failure: &changing::Failure) -> String {
    match failure {
        changing::Failure::PasswordTooShort => {
            format!("마스터 비밀번호는 {FEWEST_CHARACTERS_OF_A_PASSWORD}자 이상이어야 합니다")
        }
        changing::Failure::Sealing(cause) => of_the_encryption(cause),
        changing::Failure::WrappingKeyNotDerived(cause) => {
            format!("복구 키에서 키를 만들지 못했습니다 ({cause})")
        }
        changing::Failure::EntriesNotWritten(cause) => {
            format!("항목을 쓸 내용으로 만들지 못했습니다 ({cause})")
        }
    }
}

pub fn of_the_configuration(failure: &configuration::Failure, folder: &Path) -> String {
    let file = configuration::file_in(folder);
    let file = file.display();
    match failure {
        configuration::Failure::NotRead(cause) => {
            format!("설정 파일을 읽을 수 없습니다 ({file}): {cause}")
        }
        configuration::Failure::NotAConfiguration(cause) => {
            format!("설정 파일을 읽을 수 없습니다 ({file}): {cause}")
        }
    }
}

pub fn of_a_place(failure: &place::Failure, folder_of_the_configuration: &Path) -> String {
    match failure {
        place::Failure::NoHome => {
            String::from("홈 폴더를 알 수 없습니다. HOME(Windows 는 USERPROFILE) 이 없습니다")
        }
        place::Failure::NoFolderOfConfigurations => {
            String::from("설정 폴더를 알 수 없습니다. AppData 가 없습니다")
        }
        place::Failure::Configuration(cause) => {
            of_the_configuration(cause, folder_of_the_configuration)
        }
        place::Failure::NotAbsolute(cause) => format!("절대 경로를 알 수 없습니다 ({cause})"),
    }
}

pub fn of_a_setting(failure: &settings::Failure, folder_of_the_configuration: &Path) -> String {
    match failure {
        settings::Failure::NoPath(cause) => of_a_place(cause, folder_of_the_configuration),
        settings::Failure::NotUnicode(path) => {
            format!("글자로 적을 수 없는 경로입니다: {}", path.display())
        }
        settings::Failure::NotRead(cause) => {
            of_the_configuration(cause, folder_of_the_configuration)
        }
        settings::Failure::NotJson(cause) => {
            format!("설정 파일에 쓸 내용을 만들지 못했습니다 ({cause})")
        }
        settings::Failure::NotWritten(cause) => {
            format!("설정 파일을 쓰지 못했습니다: {}", of_a_write(cause))
        }
    }
}

pub fn of_a_recovery_key_file(
    failure: &recovery_key_file::Failure,
    folder_of_the_configuration: &Path,
) -> String {
    match failure {
        recovery_key_file::Failure::NoPath(cause) => of_a_place(cause, folder_of_the_configuration),
        recovery_key_file::Failure::FolderNotMade(cause) => {
            format!("폴더를 만들지 못했습니다 ({cause})")
        }
        recovery_key_file::Failure::NoticeNotRead(cause) => {
            format!("README.md 를 읽지 못했습니다 ({cause})")
        }
        recovery_key_file::Failure::NoticeNotWritten(cause) => {
            format!("README.md 를 쓰지 못했습니다 ({cause})")
        }
        recovery_key_file::Failure::NotMade(cause) => {
            format!("파일을 만들지 못했습니다 ({cause})")
        }
        recovery_key_file::Failure::NotWritten(cause) => {
            format!("파일을 쓰지 못했습니다 ({cause})")
        }
        recovery_key_file::Failure::PartOfItLeft(cause, left) => {
            format!("파일을 쓰지 못했습니다 ({cause}). 쓰던 파일을 지우지 못했습니다 ({left})")
        }
        recovery_key_file::Failure::EachNameIsTaken(folder) => {
            format!("{} 에 같은 이름의 파일이 너무 많습니다", folder.display())
        }
    }
}
