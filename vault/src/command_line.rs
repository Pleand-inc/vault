use crate::{HELP, START_OF_A_FORM_OF_THE_KEYS};
use std::collections::{BTreeMap, BTreeSet};
use std::ffi::{OsStr, OsString};
use std::fmt;
use vault_update::applying::FilesToApply;

const GROUP_OF_THE_CODES: &str = "otp";
const GROUP_OF_THE_KEYS: &str = "key";
const DIGITS_OF_A_CODE: usize = 6;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum LevelToGive {
    Asked,
    Open,
    Maker,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
enum Flag {
    Help,
    Level(LevelToGive),
    Check,
    Yes,
    Apply,
    Token,
}

impl Flag {
    fn of(argument: &str) -> Option<Self> {
        match argument {
            "-h" | "--help" => Some(Self::Help),
            "--asked" => Some(Self::Level(LevelToGive::Asked)),
            "--open" => Some(Self::Level(LevelToGive::Open)),
            "--maker" => Some(Self::Level(LevelToGive::Maker)),
            "--check" => Some(Self::Check),
            "--yes" => Some(Self::Yes),
            "--apply" => Some(Self::Apply),
            "--token" => Some(Self::Token),
            _ => None,
        }
    }

    fn level(self) -> Option<LevelToGive> {
        match self {
            Self::Level(level) => Some(level),
            Self::Help | Self::Check | Self::Yes | Self::Apply | Self::Token => None,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum OptionWithAValue {
    Url,
    Key,
    Environment,
    Dir,
    KeyFile,
}

impl OptionWithAValue {
    const EACH: [Self; 5] = [
        Self::Url,
        Self::Key,
        Self::Environment,
        Self::Dir,
        Self::KeyFile,
    ];

    fn name(self) -> &'static str {
        match self {
            Self::Url => "--url",
            Self::Key => "--key",
            Self::Environment => "--environment",
            Self::Dir => "--dir",
            Self::KeyFile => "--key-file",
        }
    }

    fn takes_its_value_in_the_same_word(self) -> bool {
        match self {
            Self::Url | Self::Key | Self::Environment => true,
            Self::Dir | Self::KeyFile => false,
        }
    }

    fn of(argument: &str) -> Option<Self> {
        Self::EACH
            .into_iter()
            .find(|option| option.name() == argument)
    }

    fn with_its_value(argument: &str) -> Option<(Self, String)> {
        let (name, value) = argument.split_once('=')?;
        Self::of(name)
            .filter(|option| option.takes_its_value_in_the_same_word())
            .map(|option| (option, value.to_owned()))
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Failure {
    NotUnicode(OsString),
    NoValueOf(OptionWithAValue),
    UnknownOption(String),
    UnknownCommand(String),
    NotOnePath,
    WordAtTheUpdate,
    NotTwoFiles,
    MoreThanOneSource,
    NotAnActOfTheCodes,
    NotAnActOnTheKeys,
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotUnicode(argument) => {
                write!(
                    formatter,
                    "글자로 읽을 수 없는 인자입니다: {}",
                    argument.display()
                )
            }
            Self::NoValueOf(option) => {
                let value = match option {
                    OptionWithAValue::Url => "주소가",
                    OptionWithAValue::Key => "방식이",
                    OptionWithAValue::Environment => "환경이",
                    OptionWithAValue::Dir => "디렉터리가",
                    OptionWithAValue::KeyFile => "복구 키 파일 경로가",
                };
                write!(formatter, "{} 뒤에 {value} 필요합니다", option.name())
            }
            Self::UnknownOption(argument) => write!(formatter, "알 수 없는 옵션: {argument}"),
            Self::UnknownCommand(command) => write!(
                formatter,
                "알 수 없는 명령 {command:?}. vault help 를 보세요."
            ),
            Self::NotOnePath => formatter.write_str("사용법: vault use <금고 파일 경로>"),
            Self::WordAtTheUpdate => formatter.write_str("사용법: vault update [--check] [--yes]"),
            Self::NotTwoFiles => formatter.write_str(
                "사용법: vault update --apply <파일> <latest.json>  (vault update 가 관리자 권한으로 실행합니다)",
            ),
            Self::MoreThanOneSource => formatter.write_str(
                "사용법: vault update-source [github:소유자/저장소 | https://…/ | default] [--token]",
            ),
            Self::NotAnActOfTheCodes => formatter.write_str(
                "사용법:\n  vault otp enroll\n  vault otp open <6자리 코드>\n  vault otp forget",
            ),
            Self::NotAnActOnTheKeys => {
                formatter.write_str("사용법:")?;
                HELP.lines()
                    .filter(|line| line.starts_with(START_OF_A_FORM_OF_THE_KEYS))
                    .try_for_each(|form| write!(formatter, "\n{form}"))
            }
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub struct EntryToAdd {
    pub name: Option<String>,
    pub url: Option<String>,
    pub scheme: Option<String>,
    pub environment: Option<String>,
    pub levels: Vec<LevelToGive>,
}

#[derive(Debug, PartialEq, Eq)]
pub struct EntryToRemove {
    pub name: Option<String>,
    pub environment: Option<String>,
}

#[derive(Debug, PartialEq, Eq)]
pub enum CommandOfTheVault {
    Init,
    Add(EntryToAdd),
    List,
    Remove(EntryToRemove),
    ChangeThePassword,
    Recover { key_file: Option<String> },
    ChangeTheRecoveryKey,
}

#[derive(Debug, PartialEq, Eq)]
pub enum CommandOfTheCodes {
    Enroll,
    Open { code: String },
    Forget,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ActOnTheKeys {
    Add,
    List,
    Remove,
    Run,
    Stand,
    Record,
    State,
    Lock,
    Enroll,
}

impl ActOnTheKeys {
    const EACH: [Self; 9] = [
        Self::Add,
        Self::List,
        Self::Remove,
        Self::Run,
        Self::Stand,
        Self::Record,
        Self::State,
        Self::Lock,
        Self::Enroll,
    ];

    pub fn word(self) -> &'static str {
        match self {
            Self::Add => "add",
            Self::List => "list",
            Self::Remove => "remove",
            Self::Run => "run",
            Self::Stand => "stand",
            Self::Record => "record",
            Self::State => "state",
            Self::Lock => "lock",
            Self::Enroll => "enroll",
        }
    }

    fn of(word: &OsStr) -> Option<Self> {
        Self::EACH.into_iter().find(|act| act.word() == word)
    }
}

#[derive(Debug, PartialEq, Eq)]
pub struct CommandOfTheKeys {
    pub act: ActOnTheKeys,
    pub words: Vec<OsString>,
}

#[derive(Debug, PartialEq, Eq)]
pub struct HowToUpdate {
    pub only_checks: bool,
    pub is_agreed: bool,
}

#[derive(Debug, PartialEq, Eq)]
pub struct ChangeOfTheSource {
    pub source: Option<String>,
    pub asks_for_a_token: bool,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Act {
    PrintTheHelp,
    PrintTheHelpOfTheCodes,
    PrintTheHelpOfTheKeys,
    PrintTheVersion,
    TellWhereTheFileIs,
    UseTheFile(String),
    ConnectChrome { folder: Option<String> },
    DisconnectChrome { folder: Option<String> },
    Update(HowToUpdate),
    ApplyAnUpdate(FilesToApply),
    ChangeTheSource(ChangeOfTheSource),
    OnTheVault(CommandOfTheVault),
    OnTheCodes(CommandOfTheCodes),
    OnTheKeys(CommandOfTheKeys),
}

#[derive(Default)]
struct Written {
    command: String,
    words: Vec<String>,
    flags: BTreeSet<Flag>,
    values: BTreeMap<OptionWithAValue, String>,
}

impl Written {
    fn read_as_far_as_a_group(arguments: impl Iterator<Item = OsString>) -> Result<Self, Failure> {
        let mut written = Self::default();
        let mut arguments =
            arguments.map(|argument| argument.into_string().map_err(Failure::NotUnicode));
        while let Some(argument) = arguments.next().transpose()? {
            if let Some(flag) = Flag::of(&argument) {
                written.flags.insert(flag);
            } else if let Some(option) = OptionWithAValue::of(&argument) {
                let value = arguments
                    .next()
                    .transpose()?
                    .ok_or(Failure::NoValueOf(option))?;
                written.values.insert(option, value);
            } else if let Some((option, value)) = OptionWithAValue::with_its_value(&argument) {
                written.values.insert(option, value);
            } else if argument.starts_with('-') {
                return Err(Failure::UnknownOption(argument));
            } else if written.command.is_empty() {
                written.command = argument;
                if written.is_of_the_codes() || written.is_of_the_keys() {
                    break;
                }
            } else {
                written.words.push(argument);
            }
        }
        Ok(written)
    }

    fn is_of_the_codes(&self) -> bool {
        self.command == GROUP_OF_THE_CODES
    }

    fn is_of_the_keys(&self) -> bool {
        self.command == GROUP_OF_THE_KEYS
    }

    fn has(&self, flag: Flag) -> bool {
        self.flags.contains(&flag)
    }

    fn value_of(&mut self, option: OptionWithAValue) -> Option<String> {
        self.values.remove(&option)
    }

    fn first_word(&mut self) -> Option<String> {
        self.words.drain(..).next()
    }

    fn file_to_use(&mut self) -> Result<String, Failure> {
        if self.words.len() == 1 {
            self.first_word().ok_or(Failure::NotOnePath)
        } else {
            Err(Failure::NotOnePath)
        }
    }

    fn entry_to_add(&mut self) -> EntryToAdd {
        EntryToAdd {
            name: self.first_word(),
            url: self.value_of(OptionWithAValue::Url),
            scheme: self.value_of(OptionWithAValue::Key),
            environment: self.value_of(OptionWithAValue::Environment),
            levels: self.flags.iter().copied().filter_map(Flag::level).collect(),
        }
    }

    fn folder_of_the_registration(&mut self) -> Option<String> {
        self.value_of(OptionWithAValue::Dir)
            .filter(|folder| !folder.is_empty())
    }

    fn files_to_apply(self) -> Result<FilesToApply, Failure> {
        match <[String; 2]>::try_from(self.words) {
            Ok([file, latest_json]) => Ok(FilesToApply {
                file: file.into(),
                latest_json: latest_json.into(),
            }),
            Err(_another_count) => Err(Failure::NotTwoFiles),
        }
    }

    fn how_to_update(&self) -> Result<HowToUpdate, Failure> {
        if !self.words.is_empty() {
            return Err(Failure::WordAtTheUpdate);
        }
        Ok(HowToUpdate {
            only_checks: self.has(Flag::Check),
            is_agreed: self.has(Flag::Yes),
        })
    }

    fn change_of_the_source(&mut self) -> Result<ChangeOfTheSource, Failure> {
        if self.words.len() > 1 {
            return Err(Failure::MoreThanOneSource);
        }
        Ok(ChangeOfTheSource {
            source: self.first_word(),
            asks_for_a_token: self.has(Flag::Token),
        })
    }

    fn command_of_the_vault(&mut self) -> Option<CommandOfTheVault> {
        match self.command.as_str() {
            "init" => Some(CommandOfTheVault::Init),
            "add" => Some(CommandOfTheVault::Add(self.entry_to_add())),
            "list" => Some(CommandOfTheVault::List),
            "rm" => Some(CommandOfTheVault::Remove(EntryToRemove {
                name: self.first_word(),
                environment: self.value_of(OptionWithAValue::Environment),
            })),
            "passwd" => Some(CommandOfTheVault::ChangeThePassword),
            "recover" => Some(CommandOfTheVault::Recover {
                key_file: self
                    .value_of(OptionWithAValue::KeyFile)
                    .filter(|path| !path.is_empty()),
            }),
            "recovery-key" => Some(CommandOfTheVault::ChangeTheRecoveryKey),
            _ => None,
        }
    }

    fn act(mut self) -> Result<Act, Failure> {
        match self.command.as_str() {
            "" | "help" => Ok(Act::PrintTheHelp),
            "version" => Ok(Act::PrintTheVersion),
            "where" => Ok(Act::TellWhereTheFileIs),
            "use" => self.file_to_use().map(Act::UseTheFile),
            "update" if self.has(Flag::Apply) => self.files_to_apply().map(Act::ApplyAnUpdate),
            "update" => self.how_to_update().map(Act::Update),
            "update-source" => self.change_of_the_source().map(Act::ChangeTheSource),
            "connect-chrome" => Ok(Act::ConnectChrome {
                folder: self.folder_of_the_registration(),
            }),
            "disconnect-chrome" => Ok(Act::DisconnectChrome {
                folder: self.folder_of_the_registration(),
            }),
            _ if self.has(Flag::Help) => Ok(Act::PrintTheHelp),
            _ => self
                .command_of_the_vault()
                .map(Act::OnTheVault)
                .ok_or(Failure::UnknownCommand(self.command)),
        }
    }
}

fn is_a_code(word: &str) -> bool {
    word.len() == DIGITS_OF_A_CODE && word.bytes().all(|byte| byte.is_ascii_digit())
}

fn asks_for_the_help(word: &str) -> bool {
    Flag::of(word) == Some(Flag::Help)
}

fn act_of_the_codes(words: &[&str]) -> Result<Act, Failure> {
    match words {
        [] => Ok(Act::PrintTheHelpOfTheCodes),
        _ if words.iter().copied().any(asks_for_the_help) => Ok(Act::PrintTheHelpOfTheCodes),
        ["enroll"] => Ok(Act::OnTheCodes(CommandOfTheCodes::Enroll)),
        ["open", code] if is_a_code(code) => Ok(Act::OnTheCodes(CommandOfTheCodes::Open {
            code: (*code).to_owned(),
        })),
        ["forget"] => Ok(Act::OnTheCodes(CommandOfTheCodes::Forget)),
        _ => Err(Failure::NotAnActOfTheCodes),
    }
}

fn act_on_the_keys(words: &[OsString]) -> Result<Act, Failure> {
    let Some((act, words)) = words.split_first() else {
        return Ok(Act::PrintTheHelpOfTheKeys);
    };
    let is_of_the_help = |word: &OsString| word.to_str().is_some_and(asks_for_the_help);
    if is_of_the_help(act) {
        return Ok(Act::PrintTheHelpOfTheKeys);
    }
    let act = ActOnTheKeys::of(act).ok_or(Failure::NotAnActOnTheKeys)?;
    if words.first().is_some_and(is_of_the_help) {
        return Ok(Act::PrintTheHelpOfTheKeys);
    }
    Ok(Act::OnTheKeys(CommandOfTheKeys {
        act,
        words: words.to_owned(),
    }))
}

pub fn act_of(mut arguments: impl Iterator<Item = OsString>) -> Result<Act, Failure> {
    let written = Written::read_as_far_as_a_group(&mut arguments)?;
    let rest: Vec<OsString> = arguments.collect();
    if written.is_of_the_keys() {
        return if written.has(Flag::Help) {
            Ok(Act::PrintTheHelpOfTheKeys)
        } else {
            act_on_the_keys(&rest)
        };
    }
    if !written.is_of_the_codes() {
        return written.act();
    }
    if written.has(Flag::Help) {
        return Ok(Act::PrintTheHelpOfTheCodes);
    }
    let words: Vec<&str> = rest
        .iter()
        .map(|word| word.to_str().unwrap_or_default())
        .collect();
    act_of_the_codes(&words)
}

#[cfg(test)]
mod tests {
    use super::{act_of, Act, CommandOfTheVault, EntryToAdd, EntryToRemove, Failure};

    fn act(line: &[&str]) -> Result<Act, Failure> {
        act_of(line.iter().map(Into::into))
    }

    fn login(name: &str) -> EntryToAdd {
        EntryToAdd {
            name: Some(name.to_owned()),
            url: None,
            scheme: None,
            environment: None,
            levels: Vec::new(),
        }
    }

    #[test]
    fn an_option_stands_before_or_after_the_command_and_its_last_value_counts() {
        let expected = EntryToAdd {
            url: Some("b".to_owned()),
            ..login("Mail")
        };

        for line in [
            ["--url", "a", "add", "Mail", "--url", "b"].as_slice(),
            &["--url=a", "add", "--url=b", "Mail"],
            &["", "add", "Mail", "extra", "--url", "a", "--url=b"],
        ] {
            let read = act(line).unwrap();

            assert!(
                matches!(&read, Act::OnTheVault(CommandOfTheVault::Add(entry)) if *entry == expected),
                "{line:?}: {read:?}"
            );
        }
    }

    #[test]
    fn a_value_may_be_empty_or_look_like_an_option() {
        let read = act(&[
            "add",
            "Mail",
            "--url=",
            "--key",
            "--open",
            "--environment",
            "",
        ])
        .unwrap();

        assert_eq!(
            read,
            Act::OnTheVault(CommandOfTheVault::Add(EntryToAdd {
                url: Some(String::new()),
                scheme: Some("--open".to_owned()),
                environment: Some(String::new()),
                ..login("Mail")
            }))
        );
    }

    #[test]
    fn a_removal_has_the_name_and_the_environment_alone() {
        assert_eq!(
            act(&["rm", "Mail", "--environment", "staging", "--url", "x"]),
            Ok(Act::OnTheVault(CommandOfTheVault::Remove(EntryToRemove {
                name: Some("Mail".to_owned()),
                environment: Some("staging".to_owned()),
            })))
        );
    }

    #[test]
    fn an_empty_path_of_a_key_file_names_no_file() {
        assert_eq!(
            act(&["recover", "--key-file", ""]),
            Ok(Act::OnTheVault(CommandOfTheVault::Recover {
                key_file: None
            }))
        );
    }

    #[test]
    fn an_empty_folder_of_a_registration_names_none() {
        assert_eq!(
            act(&["connect-chrome", "--dir", ""]),
            Ok(Act::ConnectChrome { folder: None })
        );
        assert_eq!(
            act(&["--dir", "hosts", "disconnect-chrome", "extra"]),
            Ok(Act::DisconnectChrome {
                folder: Some("hosts".to_owned())
            })
        );
    }

    #[test]
    fn a_wrong_option_is_told_before_the_help_is_given() {
        for line in [["--help", "--show"], ["--show", "--help"]] {
            assert_eq!(
                act(&line),
                Err(Failure::UnknownOption("--show".to_owned())),
                "{line:?}"
            );
        }
    }

    #[cfg(unix)]
    #[test]
    fn an_argument_that_is_no_text_is_refused() {
        use std::ffi::OsString;
        use std::os::unix::ffi::OsStringExt;

        let argument = OsString::from_vec(vec![0xff]);

        assert_eq!(
            act_of([argument.clone()].into_iter()),
            Err(Failure::NotUnicode(argument))
        );
    }
}
