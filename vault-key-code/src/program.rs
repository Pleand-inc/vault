use crate::act::{self, act_from, Act, USAGE};
use crate::check::{check, step_of_a_right_code, Verdict, MOST_WRONG_CODES};
use crate::code::{self, base32_of, in_groups_of_four, is_a_code, step_at};
use crate::code_folder;
use crate::enrollment::{self, Enrollment};
use crate::machine::{Machine, Secret, UserOfSudo};
use crate::places::{places_beside, Places};
use crate::qr::{self, drawing_of};
use crate::rule::{self, text_of_the_rule};
use crate::starter::{self, open_the_keys, Programs};
use crate::terminal::{Terminal, CLEAR_AND_LEAVE_THE_ALTERNATE_SCREEN, ENTER_THE_ALTERNATE_SCREEN};
use std::ffi::{OsStr, OsString};
use std::fmt;
use std::fs;
use std::io;
use std::num::ParseIntError;
use std::os::unix::ffi::OsStrExt;
use std::path::{self, Path, PathBuf};
use vault_key::escapes::escaped;
use vault_key::sealed;
use vault_key::vault_file::{self, KEY_BYTES};
use zeroize::Zeroizing;

const ID_OF_ROOT: u32 = 0;

#[derive(Debug)]
pub enum Failure {
    Misuse(act::Failure),
    NotRoot,
    NoUserOfSudo,
    UserOfSudoNotANumber(ParseIntError),
    ItsOwnFileNotResolved(io::Error),
    Replaceable(code_folder::Failure),
    Rule(rule::Failure),
    NoTerminal(io::Error),
    Terminal(io::Error),
    VaultNotRead(io::Error),
    Vault(vault_file::Failure),
    NoSecret(sealed::Failure),
    QrNotMade(qr::Failure),
    Code(code::Failure),
    WrongFirstCode,
    Enrollment(enrollment::Failure),
    NoEnrollment(PathBuf),
    AnotherUser(u32),
    Used(u32),
    Wrong(u32),
    Ended(PathBuf),
    Starter(starter::Failure),
}

fn written_with_the_program(program: &Path) -> String {
    format!("이 vault-key-code 의 경로는 {} 입니다", program.display())
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Misuse(cause) => write!(formatter, "{cause}.\n\n{USAGE}"),
            Self::NotRoot => formatter.write_str(
                "vault-key-code 는 root 로만 일합니다. 앞에 sudo 를 붙여 실행하세요.",
            ),
            Self::NoUserOfSudo => formatter.write_str(
                "sudo 가 알려 준 사용자가 없거나 root 입니다. 금고를 쓰는 사용자로 로그인한 터미널에서 sudo 로 실행하세요.",
            ),
            Self::UserOfSudoNotANumber(cause) => write!(
                formatter,
                "SUDO_UID 가 사용자 id 가 아닙니다: {cause}. 금고를 쓰는 사용자로 로그인한 터미널에서 sudo 로 실행하세요."
            ),
            Self::ItsOwnFileNotResolved(cause) => {
                write!(formatter, "vault-key-code 파일의 경로를 풀지 못했습니다: {cause}.")
            }
            Self::Replaceable(cause) => write!(formatter, "{cause}."),
            Self::Rule(cause) => write!(formatter, "{cause}."),
            Self::NoTerminal(cause) => write!(
                formatter,
                "터미널이 없어 마스터 비밀번호나 복구 키를 받지 못했습니다. 터미널에서 직접 실행하세요: {cause}."
            ),
            Self::Terminal(cause) => write!(
                formatter,
                "등록하지 못했습니다. 터미널에서 읽거나 터미널에 쓰지 못했습니다: {cause}."
            ),
            Self::VaultNotRead(cause) => write!(
                formatter,
                "등록하지 못했습니다. 금고 파일을 읽지 못했습니다: {cause}. vault where 의 첫 줄이 금고 파일의 경로입니다. 그 한 줄만 적으세요."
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
            Self::Enrollment(cause) => write!(formatter, "{cause}. 키는 열지 않았습니다."),
            Self::NoEnrollment(program) => write!(
                formatter,
                "이 Mac 은 코드로 키를 열도록 등록되지 않았습니다. 터미널에서 sudo 로 vault-key-code enroll 을 실행해 등록하세요. {}.",
                written_with_the_program(program)
            ),
            Self::AnotherUser(user) => write!(
                formatter,
                "코드를 확인하지 않았습니다. 이 등록은 id {user} 사용자의 것입니다. 그 사용자로 sudo 를 실행하세요."
            ),
            Self::Used(left) => write!(
                formatter,
                "이미 쓴 코드입니다. 인증 앱에 다음 코드가 나오면 그 코드로 다시 실행하세요. 틀린 코드는 {left}번 더 받습니다."
            ),
            Self::Wrong(left) => write!(
                formatter,
                "코드가 맞지 않습니다. 인증 앱의 vault 항목에 나온 코드로 다시 실행하세요. 틀린 코드는 {left}번 더 받습니다."
            ),
            Self::Ended(program) => write!(
                formatter,
                "틀린 코드가 {MOST_WRONG_CODES}번이 되어 이 등록으로는 더 코드를 받지 않습니다. 터미널에서 sudo 로 vault-key-code enroll 을 실행해 다시 등록하세요. {}.",
                written_with_the_program(program)
            ),
            Self::Starter(cause) => write!(
                formatter,
                "키를 열지 못했습니다. {cause}. 이 코드는 쓴 것으로 남았으니, 문제를 고친 뒤 인증 앱의 다음 코드로 다시 실행하세요."
            ),
        }
    }
}

#[must_use]
pub fn is_a_misuse(failure: &Failure) -> bool {
    match failure {
        Failure::Misuse(_) | Failure::NoTerminal(_) => true,
        Failure::NotRoot
        | Failure::NoUserOfSudo
        | Failure::UserOfSudoNotANumber(_)
        | Failure::ItsOwnFileNotResolved(_)
        | Failure::Replaceable(_)
        | Failure::Rule(_)
        | Failure::Terminal(_)
        | Failure::VaultNotRead(_)
        | Failure::Vault(_)
        | Failure::NoSecret(_)
        | Failure::QrNotMade(_)
        | Failure::Code(_)
        | Failure::WrongFirstCode
        | Failure::Enrollment(_)
        | Failure::NoEnrollment(_)
        | Failure::AnotherUser(_)
        | Failure::Used(_)
        | Failure::Wrong(_)
        | Failure::Ended(_)
        | Failure::Starter(_) => false,
    }
}

struct EnrolledUser {
    id: u32,
    name: OsString,
}

fn as_root(machine: &Machine) -> Result<(), Failure> {
    if machine.user == ID_OF_ROOT {
        Ok(())
    } else {
        Err(Failure::NotRoot)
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

fn places_of_the_program(machine: &Machine) -> Result<Places, Failure> {
    fs::canonicalize(&machine.program)
        .map(|program| places_beside(&program))
        .map_err(Failure::ItsOwnFileNotResolved)
}

fn checked_places(machine: &Machine) -> Result<Places, Failure> {
    let places = places_of_the_program(machine)?;
    code_folder::check(&places, machine.trusted_owner).map_err(Failure::Replaceable)?;
    Ok(places)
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
        "인증 앱으로 이 QR 코드를 찍거나, 아래 설정 키를 입력하세요.\n\n{drawing}{}\n\n",
        in_groups_of_four(&base32_of(secret))
    )))
}

fn first_code_on_the_alternate_screen(
    terminal: &mut Terminal,
    screen: &str,
) -> Result<Zeroizing<String>, Failure> {
    terminal
        .say(ENTER_THE_ALTERNATE_SCREEN)
        .map_err(Failure::Terminal)?;
    let code = terminal
        .say(screen)
        .and_then(|()| terminal.ask("인증 앱에 나온 6자리 코드: "));
    let left = terminal.say(CLEAR_AND_LEAVE_THE_ALTERNATE_SCREEN);
    let code = code.map_err(Failure::Terminal)?;
    left.map_err(Failure::Terminal)?;
    Ok(code)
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
    file: PathBuf,
    id: String,
    key: Zeroizing<[u8; KEY_BYTES]>,
}

fn opened_with_what_is_typed(
    vault_file: &Path,
    terminal: &mut Terminal,
) -> Result<OpenedVault, Failure> {
    let vault_file = path::absolute(vault_file).map_err(Failure::VaultNotRead)?;
    let text = fs::read_to_string(&vault_file).map_err(Failure::VaultNotRead)?;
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
        file: vault_file,
    })
}

fn write_the_enrollment(places: &Places, enrollment: &Enrollment) -> Result<(), Failure> {
    let lock = enrollment::lock_for_writing(places).map_err(Failure::Enrollment)?;
    enrollment::write(places, enrollment, &lock).map_err(Failure::Enrollment)
}

fn enroll(vault_file: &Path, machine: &Machine) -> Result<String, Failure> {
    as_root(machine)?;
    let user = enrolled_user(&machine.user_of_sudo)?;
    let places = checked_places(machine)?;
    let rule = text_of_the_rule(user.id, &places.program);
    rule::check_with(&machine.visudo, &rule).map_err(Failure::Rule)?;
    let mut terminal = Terminal::open(&machine.terminal).map_err(Failure::NoTerminal)?;
    let vault = opened_with_what_is_typed(vault_file, &mut terminal)?;
    let secret = Zeroizing::new((machine.new_secret)().map_err(Failure::NoSecret)?);
    let screen = screen_of_the_secret(&user, &secret)?;
    let code = first_code_on_the_alternate_screen(&mut terminal, &screen)?;
    let enrollment = Enrollment {
        user: user.id,
        vault_file: vault.file,
        vault_id: vault.id,
        vault_key: vault.key,
        last_step: step_of_the_first_code(machine, &secret, &code)?,
        secret,
        wrong_codes: 0,
    };
    write_the_enrollment(&places, &enrollment)?;
    rule::write(&machine.folder_of_the_rule, &rule).map_err(Failure::Rule)?;
    Ok(format!(
        "등록했습니다. 이제 {} 사용자는 sudo -n '{}' open <6자리 코드> 로 키를 엽니다.",
        user.name.display(),
        places.program.display()
    ))
}

fn enrollment_that_took_the_code(
    places: &Places,
    code: &str,
    machine: &Machine,
) -> Result<Enrollment, Failure> {
    let no_enrollment = || Failure::NoEnrollment(places.program.clone());
    let lock = enrollment::lock_if_enrolled(places)
        .map_err(Failure::Enrollment)?
        .ok_or_else(no_enrollment)?;
    let enrollment = enrollment::read(places, &lock)
        .map_err(Failure::Enrollment)?
        .ok_or_else(no_enrollment)?;
    if !is_the_enrolled_user(&machine.user_of_sudo, &enrollment) {
        return Err(Failure::AnotherUser(enrollment.user));
    }
    let (enrollment, verdict) =
        check(enrollment, code, step_of_now(machine)?).map_err(Failure::Code)?;
    enrollment::write(places, &enrollment, &lock).map_err(Failure::Enrollment)?;
    match verdict {
        Verdict::Taken => Ok(enrollment),
        Verdict::Used { left } => Err(Failure::Used(left)),
        Verdict::Wrong { left } => Err(Failure::Wrong(left)),
        Verdict::Ended => Err(Failure::Ended(places.program.clone())),
    }
}

fn open(code: &str, machine: &Machine) -> Result<String, Failure> {
    as_root(machine)?;
    let places = checked_places(machine)?;
    let enrollment = enrollment_that_took_the_code(&places, code, machine)?;
    let programs = Programs {
        sudo: machine.sudo.clone(),
        vault_key: places.vault_key,
    };
    open_the_keys(&programs, &enrollment).map_err(Failure::Starter)?;
    Ok(String::from(
        "키를 열었습니다. 언제 닫히는지는 vault-key state 로 볼 수 있습니다.",
    ))
}

fn forget(machine: &Machine) -> Result<String, Failure> {
    as_root(machine)?;
    let places = places_of_the_program(machine)?;
    rule::delete(&machine.folder_of_the_rule).map_err(Failure::Rule)?;
    if let Some(lock) = enrollment::lock_if_enrolled(&places).map_err(Failure::Enrollment)? {
        enrollment::delete(&places, &lock).map_err(Failure::Enrollment)?;
    }
    Ok(String::from(
        "등록과 sudo 규칙을 지웠습니다. 이미 열린 키는 닫지 않았으니, 바로 닫으려면 vault-key lock 을 실행하세요.",
    ))
}

pub fn run(arguments: &[OsString], machine: &Machine) -> Result<String, Failure> {
    match act_from(arguments).map_err(Failure::Misuse)? {
        Act::Enroll(vault_file) => enroll(&vault_file, machine),
        Act::Open(code) => open(&code, machine),
        Act::Forget => forget(machine),
    }
}
