use super::account::{self, NAME_OF_THE_ACCOUNT};
use super::act::{Act, VaultOtp};
use super::check::{check, step_of_a_right_code, Verdict, MOST_WRONG_CODES};
use super::code::{self, base32_of, in_groups_of_four, is_a_code, step_at};
use super::enrollment::{self, Enrollment, Lock};
use super::machine::{self, Machine, Secret, UserOfSudo};
use super::places::{places_in, Places, NAME_OF_THE_LINK};
use super::qr::{self, drawing_of};
use super::replaceable;
use super::rule::{self, paths_of_the_rules, text_of_the_rules};
use super::starter::{self, open_the_keys, Programs};
use super::terminal::{self, Terminal};
use std::ffi::{OsStr, OsString};
use std::fmt;
use std::fs;
use std::io;
use std::num::ParseIntError;
use std::os::unix::ffi::OsStrExt;
use std::path::{Path, PathBuf};
use vault_key::escapes::escaped;
use vault_key::sealed;
use vault_key::vault_file::{self, KEY_BYTES};
use zeroize::Zeroizing;

pub const NAME_OF_ROOT: &str = "root";
const ID_OF_ROOT: u32 = 0;

#[derive(Debug)]
pub enum Failure {
    UserNotKnown(machine::Failure),
    OfAnotherUser(VaultOtp),
    NoUserOfSudo,
    UserOfSudoNotANumber(ParseIntError),
    ItsOwnFileNotResolved(io::Error),
    Replaceable(replaceable::Failure),
    Rules(rule::Failure),
    RulesNotDeleted(rule::Failure),
    NoTerminal(io::Error),
    Terminal(terminal::Failure),
    VaultNotRead(io::Error),
    Vault(vault_file::Failure),
    NoSecret(sealed::Failure),
    QrNotMade(qr::Failure),
    Code(code::Failure),
    WrongFirstCode,
    AccountNotMade(account::Failure),
    AccountNotDeleted(account::Failure),
    Enrollment(enrollment::Failure),
    NoEnrollment,
    EnrollmentOfAnotherUser(u32),
    EnrollmentWithoutItsRules,
    Used(u32),
    Wrong(u32),
    Ended,
    Starter(starter::Failure),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::UserNotKnown(cause) => write!(formatter, "{cause}."),
            Self::OfAnotherUser(command) => write!(
                formatter,
                "이 명령은 직접 실행하지 않습니다. 이렇게 실행하세요: {command}"
            ),
            Self::NoUserOfSudo => write!(
                formatter,
                "등록할 사용자를 알 수 없거나 그 사용자가 root 입니다. 금고를 쓰는 사용자로 로그인한 터미널에서 {} 을 실행하세요.",
                VaultOtp::Enroll
            ),
            Self::UserOfSudoNotANumber(cause) => write!(
                formatter,
                "SUDO_UID 가 사용자 id 가 아닙니다: {cause}. 금고를 쓰는 사용자로 로그인한 터미널에서 {} 을 실행하세요.",
                VaultOtp::Enroll
            ),
            Self::ItsOwnFileNotResolved(cause) => {
                write!(formatter, "vault 파일의 경로를 풀지 못했습니다: {cause}.")
            }
            Self::Replaceable(cause) => write!(formatter, "{cause}."),
            Self::Rules(cause) => write!(formatter, "{cause}."),
            Self::RulesNotDeleted(cause) => {
                write!(formatter, "{cause}. 등록 파일도 지우지 않았습니다.")
            }
            Self::NoTerminal(cause) => write!(
                formatter,
                "터미널이 없어 마스터 비밀번호나 복구 키를 받지 못했습니다. 터미널에서 직접 실행하세요: {cause}."
            ),
            Self::Terminal(cause) => write!(formatter, "등록하지 못했습니다. {cause}."),
            Self::VaultNotRead(cause) => write!(
                formatter,
                "등록하지 못했습니다. 금고 파일을 읽지 못했습니다: {cause}. vault file where 로 금고 파일의 위치를 확인하세요."
            ),
            Self::Vault(cause) => write!(
                formatter,
                "등록하지 못했습니다. {cause}. 다시 실행하세요."
            ),
            Self::NoSecret(cause) => write!(formatter, "등록하지 못했습니다. {cause}."),
            Self::QrNotMade(cause) => write!(formatter, "등록하지 못했습니다. {cause}."),
            Self::Code(cause) => write!(formatter, "{cause}."),
            Self::WrongFirstCode => formatter.write_str(
                "등록하지 못했습니다. 첫 코드가 맞지 않습니다. 인증 앱에 방금 추가한 항목을 지우고 다시 실행하세요.",
            ),
            Self::AccountNotMade(cause @ account::Failure::NumberNotKept(_)) => write!(
                formatter,
                "등록하지 못했습니다. {cause}. {} 으로 그 사용자를 지운 뒤 다시 등록하세요.",
                VaultOtp::Forget
            ),
            Self::AccountNotMade(cause) => write!(
                formatter,
                "등록하지 못했습니다. 코드를 확인할 계정을 만들지 못했습니다: {cause}."
            ),
            Self::AccountNotDeleted(cause) => write!(
                formatter,
                "등록과 sudo 규칙은 지웠지만 코드를 확인하던 계정을 지우지 못했습니다: {cause}. 다시 실행하세요."
            ),
            Self::Enrollment(cause) => write!(formatter, "{cause}. 키는 열지 않았습니다."),
            Self::NoEnrollment => write!(
                formatter,
                "이 Mac 은 코드로 키를 열도록 등록되지 않았습니다. 터미널에서 {} 을 실행해 등록하세요.",
                VaultOtp::Enroll
            ),
            Self::EnrollmentOfAnotherUser(user) => write!(
                formatter,
                "코드를 확인하지 않았습니다. 이 등록은 id {user} 사용자의 것입니다. 그 사용자로 {} 를 실행하세요.",
                VaultOtp::Open
            ),
            Self::EnrollmentWithoutItsRules => write!(
                formatter,
                "등록 파일의 사용자와 금고 파일이 sudo 규칙과 맞지 않아 아무것도 바꾸지 않았습니다. 터미널에서 {} 을 실행해 다시 등록하세요.",
                VaultOtp::Enroll
            ),
            Self::Used(left) => write!(
                formatter,
                "이미 쓴 코드입니다. 인증 앱에 다음 코드가 나오면 그 코드로 다시 실행하세요. 틀린 코드는 {left}번 더 받습니다."
            ),
            Self::Wrong(left) => write!(
                formatter,
                "코드가 맞지 않습니다. 인증 앱의 vault 항목에 나온 코드로 다시 실행하세요. 틀린 코드는 {left}번 더 받습니다."
            ),
            Self::Ended => write!(
                formatter,
                "틀린 코드가 {MOST_WRONG_CODES}번이 되어 이 등록으로는 더 코드를 받지 않습니다. 터미널에서 {} 을 실행해 다시 등록하세요.",
                VaultOtp::Enroll
            ),
            Self::Starter(cause) => write!(
                formatter,
                "키를 열지 못했습니다. {cause}. 이 코드는 쓴 것으로 남았으니, 문제를 고친 뒤 인증 앱의 다음 코드로 다시 실행하세요."
            ),
        }
    }
}

struct EnrolledUser {
    id: u32,
    name: OsString,
}

fn as_the_user_of(command: VaultOtp, machine: &Machine) -> Result<(), Failure> {
    let user = match command {
        VaultOtp::Enroll | VaultOtp::Forget => NAME_OF_ROOT,
        VaultOtp::Open => NAME_OF_THE_ACCOUNT,
    };
    if (machine.name_of_the_user)().map_err(Failure::UserNotKnown)? == user {
        Ok(())
    } else {
        Err(Failure::OfAnotherUser(command))
    }
}

fn enrolled_user(user_of_sudo: &UserOfSudo) -> Result<EnrolledUser, Failure> {
    let (Some(id), Some(name)) = (&user_of_sudo.id, &user_of_sudo.name) else {
        return Err(Failure::NoUserOfSudo);
    };
    let id: u32 = id
        .to_string_lossy()
        .parse()
        .map_err(Failure::UserOfSudoNotANumber)?;
    if id == ID_OF_ROOT {
        return Err(Failure::NoUserOfSudo);
    }
    Ok(EnrolledUser {
        id,
        name: name.clone(),
    })
}

fn is_the_enrolled_user(user_of_sudo: &UserOfSudo, enrollment: &Enrollment) -> bool {
    user_of_sudo.id.as_deref().and_then(OsStr::to_str) == Some(enrollment.user.to_string().as_str())
}

pub fn own_file_of(machine: &Machine) -> Result<PathBuf, Failure> {
    fs::canonicalize(&machine.vault).map_err(Failure::ItsOwnFileNotResolved)
}

pub fn check_who_can_replace(vault: &Path, machine: &Machine) -> Result<(), Failure> {
    machine
        .trust
        .check_the_program(vault, &machine.installed_vault)
        .map_err(Failure::Replaceable)
}

pub fn check_the_paths_of_the_rules(vault: &Path, vault_file: &Path) -> Result<(), Failure> {
    paths_of_the_rules(vault, vault_file)
        .map(drop)
        .map_err(Failure::Rules)
}

fn vault_that_root_alone_can_replace(machine: &Machine) -> Result<PathBuf, Failure> {
    let vault = own_file_of(machine)?;
    check_who_can_replace(&vault, machine)?;
    machine
        .trust
        .check_the_code_folder(&machine.code_folder, &machine.installed_vault)
        .map_err(Failure::Replaceable)?;
    Ok(vault)
}

fn step_of_now(machine: &Machine) -> Result<u64, Failure> {
    step_at((machine.clock)()).map_err(Failure::Code)
}

fn address_for(user: &EnrolledUser, secret: &Secret) -> Zeroizing<String> {
    Zeroizing::new(format!(
        "otpauth://totp/vault:{}?secret={}&issuer=vault&algorithm=SHA1&digits=6&period=30",
        escaped(user.name.as_bytes()),
        Zeroizing::new(base32_of(secret)).as_str()
    ))
}

fn screen_of_the_secret(
    user: &EnrolledUser,
    secret: &Secret,
) -> Result<Zeroizing<String>, Failure> {
    let drawing = drawing_of(&address_for(user, secret)).map_err(Failure::QrNotMade)?;
    Ok(Zeroizing::new(format!(
        "인증 앱으로 이 QR 코드를 찍거나, 아래 설정 키를 입력하세요.\n\n{drawing}{}\n\n인증 앱에 나온 6자리 코드: ",
        in_groups_of_four(&base32_of(secret))
    )))
}

fn step_of_the_first_code(machine: &Machine, secret: &Secret, code: &str) -> Result<u64, Failure> {
    if !is_a_code(code) {
        return Err(Failure::WrongFirstCode);
    }
    step_of_a_right_code(secret, code, step_of_now(machine)?)
        .map_err(Failure::Code)?
        .ok_or(Failure::WrongFirstCode)
}

struct OpenedVault {
    id: String,
    key: Zeroizing<[u8; KEY_BYTES]>,
}

fn opened_with_what_is_typed(
    vault_file: &Path,
    terminal: &mut Terminal,
) -> Result<OpenedVault, Failure> {
    let text = fs::read_to_string(vault_file).map_err(Failure::VaultNotRead)?;
    let vault = vault_file::read(&text).map_err(Failure::Vault)?;
    let typed = terminal
        .ask_without_echo(vault.secret_of_the_person().prompt())
        .map_err(Failure::Terminal)?;
    let key = vault.key_from(&typed).map_err(Failure::Vault)?;
    let vault_key = <[u8; KEY_BYTES]>::try_from(key.bytes()).map_err(|_length| {
        Failure::Vault(vault_file::Failure::KeyOfAnotherLength(key.bytes().len()))
    })?;
    Ok(OpenedVault {
        id: vault.id().to_owned(),
        key: Zeroizing::new(vault_key),
    })
}

fn checked_rules(vault_file: &Path, user: u32, machine: &Machine) -> Result<String, Failure> {
    let vault = vault_that_root_alone_can_replace(machine)?;
    if !vault_file.is_absolute() {
        return Err(Failure::VaultNotRead(io::Error::other(
            "절대 경로가 아닙니다",
        )));
    }
    let rules = text_of_the_rules(user, &vault, vault_file).map_err(Failure::Rules)?;
    rule::check_with(&machine.visudo, &rules).map_err(Failure::Rules)?;
    Ok(rules)
}

fn write_for_the_account(enrollment: &Enrollment, machine: &Machine) -> Result<(), Failure> {
    let number = account::make(&machine.dscl).map_err(Failure::AccountNotMade)?;
    let places = places_in(&machine.code_folder);
    enrollment::lock_for_writing(&places)
        .and_then(|lock| {
            enrollment::write(&places, enrollment, &lock)?;
            enrollment::give_with(|file| (machine.give_to)(file, number), &places, &lock)
        })
        .map_err(Failure::Enrollment)
}

fn enroll(vault_file: &Path, machine: &Machine) -> Result<String, Failure> {
    as_the_user_of(VaultOtp::Enroll, machine)?;
    let user = enrolled_user(&machine.user_of_sudo)?;
    let rules = checked_rules(vault_file, user.id, machine)?;
    let mut terminal = Terminal::open(&machine.terminal).map_err(Failure::NoTerminal)?;
    let vault = opened_with_what_is_typed(vault_file, &mut terminal)?;
    let secret = Zeroizing::new((machine.new_secret)().map_err(Failure::NoSecret)?);
    let code = terminal
        .ask_on_the_alternate_screen(&screen_of_the_secret(&user, &secret)?)
        .map_err(Failure::Terminal)?;
    let enrollment = Enrollment {
        user: user.id,
        vault_file: vault_file.to_owned(),
        vault_id: vault.id,
        vault_key: vault.key,
        last_step: step_of_the_first_code(machine, &secret, &code)?,
        secret,
        wrong_codes: 0,
    };
    write_for_the_account(&enrollment, machine)?;
    rule::write(&machine.folder_of_the_rules, &rules).map_err(Failure::Rules)?;
    Ok(format!(
        "등록했습니다. 이제 {} 사용자는 {} 로 키를 엽니다.",
        user.name.display(),
        VaultOtp::Open
    ))
}

fn enrollment_that_took_the_code(
    places: &Places,
    code: &str,
    machine: &Machine,
) -> Result<Enrollment, Failure> {
    let lock = enrollment::lock_if_enrolled(places)
        .map_err(Failure::Enrollment)?
        .ok_or(Failure::NoEnrollment)?;
    let enrollment = enrollment::read(places, &lock)
        .map_err(Failure::Enrollment)?
        .ok_or(Failure::NoEnrollment)?;
    if !is_the_enrolled_user(&machine.user_of_sudo, &enrollment) {
        return Err(Failure::EnrollmentOfAnotherUser(enrollment.user));
    }
    let (enrollment, verdict) =
        check(enrollment, code, step_of_now(machine)?).map_err(Failure::Code)?;
    enrollment::write(places, &enrollment, &lock).map_err(Failure::Enrollment)?;
    match verdict {
        Verdict::Taken => Ok(enrollment),
        Verdict::Used { left } => Err(Failure::Used(left)),
        Verdict::Wrong { left } => Err(Failure::Wrong(left)),
        Verdict::Ended => Err(Failure::Ended),
    }
}

fn open(code: &str, machine: &Machine) -> Result<String, Failure> {
    as_the_user_of(VaultOtp::Open, machine)?;
    let programs = Programs {
        sudo: machine.sudo.clone(),
        vault: vault_that_root_alone_can_replace(machine)?,
    };
    let places = places_in(&machine.code_folder);
    let enrollment = enrollment_that_took_the_code(&places, code, machine)?;
    open_the_keys(&programs, &enrollment).map_err(Failure::Starter)?;
    Ok(String::from(
        "키를 열었습니다. 언제 닫히는지는 vault key state 로 볼 수 있습니다.",
    ))
}

fn forget(machine: &Machine) -> Result<String, Failure> {
    as_the_user_of(VaultOtp::Forget, machine)?;
    let places = places_in(&machine.code_folder);
    rule::delete(&machine.folder_of_the_rules).map_err(Failure::RulesNotDeleted)?;
    if let Some(lock) = enrollment::lock_if_enrolled(&places).map_err(Failure::Enrollment)? {
        enrollment::delete(&places, &lock).map_err(Failure::Enrollment)?;
    }
    account::delete(&machine.dscl).map_err(Failure::AccountNotDeleted)?;
    Ok(String::from(
        "등록과 sudo 규칙을 지웠습니다. 이미 열린 키는 닫지 않았으니, 바로 닫으려면 vault key lock 을 실행하세요.",
    ))
}

fn give_to_the_account(
    enrollment: &Enrollment,
    lock: &Lock,
    machine: &Machine,
) -> Result<(), Failure> {
    if enrollment.user == ID_OF_ROOT {
        return Err(Failure::NoUserOfSudo);
    }
    let rules = checked_rules(&enrollment.vault_file, enrollment.user, machine)?;
    let number = account::make(&machine.dscl).map_err(Failure::AccountNotMade)?;
    enrollment::give_with(
        |file| (machine.give_to)(file, number),
        &places_in(&machine.code_folder),
        lock,
    )
    .map_err(Failure::Enrollment)?;
    rule::write(&machine.folder_of_the_rules, &rules).map_err(Failure::Rules)
}

fn name_this_vault_in_the_rules(enrollment: &Enrollment, machine: &Machine) -> Result<(), Failure> {
    let folder = &machine.folder_of_the_rules;
    let are_written_for = |vault: &Path| {
        text_of_the_rules(enrollment.user, vault, &enrollment.vault_file)
            .and_then(|rules| rule::is_written_as(&rules, folder))
            .map_err(Failure::Rules)
    };
    if are_written_for(&own_file_of(machine)?)? {
        return Ok(());
    }
    if !are_written_for(&machine.folder_of_the_link.join(NAME_OF_THE_LINK))? {
        return Err(Failure::EnrollmentWithoutItsRules);
    }
    let rules = checked_rules(&enrollment.vault_file, enrollment.user, machine)?;
    rule::write(folder, &rules).map_err(Failure::Rules)
}

fn adopt(machine: &Machine) -> Result<(), Failure> {
    as_the_user_of(VaultOtp::Enroll, machine)?;
    let places = places_in(&machine.code_folder);
    if !enrollment::is_there(&places).map_err(Failure::Enrollment)? {
        return Ok(());
    }
    vault_that_root_alone_can_replace(machine)?;
    let Some(lock) = enrollment::lock_if_enrolled(&places).map_err(Failure::Enrollment)? else {
        return Ok(());
    };
    let Some(enrollment) = enrollment::read(&places, &lock).map_err(Failure::Enrollment)? else {
        return Ok(());
    };
    let is_of_root = machine
        .trust
        .is_of_root(&places.enrollment_folder)
        .map_err(Failure::Replaceable)?;
    if is_of_root {
        give_to_the_account(&enrollment, &lock, machine)
    } else {
        name_this_vault_in_the_rules(&enrollment, machine)
    }
}

pub fn run(act: &Act, machine: &Machine) -> Result<Option<String>, Failure> {
    match act {
        Act::Enroll(vault_file) => enroll(vault_file, machine).map(Some),
        Act::Open(code) => open(code, machine).map(Some),
        Act::Forget => forget(machine).map(Some),
        Act::Adopt => adopt(machine).map(|()| None),
    }
}
