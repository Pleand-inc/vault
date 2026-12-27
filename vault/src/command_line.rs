use crate::help;
use crate::old_words::{self, LINE_OF_THE_OLD_CHECK, LINE_OF_THE_OLD_YES};
use std::collections::{BTreeMap, BTreeSet};
use std::ffi::{OsStr, OsString};
use std::fmt;
use vault_update::applying::FilesToApply;

const DIGITS_OF_A_CODE: usize = 6;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Group {
    File,
    Master,
    Chrome,
    Update,
    Codes,
    Keys,
}

impl Group {
    const EACH: [Self; 6] = [
        Self::File,
        Self::Master,
        Self::Chrome,
        Self::Update,
        Self::Codes,
        Self::Keys,
    ];

    pub fn word(self) -> &'static str {
        match self {
            Self::File => "file",
            Self::Master => "master",
            Self::Chrome => "chrome",
            Self::Update => "update",
            Self::Codes => "otp",
            Self::Keys => "key",
        }
    }

    fn of(word: &str) -> Option<Self> {
        Self::EACH.into_iter().find(|group| group.word() == word)
    }

    fn reads_its_own_words(self) -> bool {
        match self {
            Self::Codes | Self::Keys => true,
            Self::File | Self::Master | Self::Chrome | Self::Update => false,
        }
    }
}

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
    OldWord { line: &'static str },
    NotAnActOf { group: Group, word: String },
    NotOnePath,
    WordAtTheCheck,
    WordAtTheInstall,
    NotTwoFiles,
    MoreThanOneSource,
    NotAnActOfTheCodes,
    NotAnActOnTheKeys,
}

fn write_below(formatter: &mut fmt::Formatter<'_>, lines: Vec<&str>) -> fmt::Result {
    lines
        .into_iter()
        .try_for_each(|line| write!(formatter, "\n{line}"))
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
            Self::OldWord { line } => formatter.write_str(line),
            Self::NotAnActOf { group, word } => {
                let command = format!("{} {word}", group.word());
                write!(formatter, "알 수 없는 명령 {command:?}.")?;
                write_below(formatter, help::lines_of(*group))
            }
            Self::NotOnePath => formatter.write_str("사용법: vault file use <금고 파일 경로>"),
            Self::WordAtTheCheck => formatter.write_str("사용법: vault update check"),
            Self::WordAtTheInstall => formatter.write_str("사용법: vault update install [--yes]"),
            Self::NotTwoFiles => formatter.write_str(
                "사용법: vault update --apply <파일> <latest.json>  (vault update install 이 관리자 권한으로 실행합니다)",
            ),
            Self::MoreThanOneSource => formatter.write_str(
                "사용법: vault update source [github:소유자/저장소 | https://…/ | default] [--token]",
            ),
            Self::NotAnActOfTheCodes => formatter.write_str(
                "사용법:\n  vault otp enroll\n  vault otp open <6자리 코드>\n  vault otp forget",
            ),
            Self::NotAnActOnTheKeys => {
                formatter.write_str("사용법:")?;
                write_below(formatter, help::forms_of(Group::Keys))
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
    PrintTheHelpOf(Group),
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
    first_refusal: Option<Failure>,
}

impl Written {
    fn read_as_far_as_a_group_that_reads_its_own_words(
        arguments: &mut impl Iterator<Item = OsString>,
    ) -> Self {
        let mut written = Self::default();
        while let Some(argument) = arguments.next() {
            match argument.into_string() {
                Ok(argument) => written.take(argument, arguments),
                Err(argument) => {
                    written.refuse(Failure::NotUnicode(argument));
                    if written.command.is_empty() {
                        break;
                    }
                }
            }
            if written.group().is_some_and(Group::reads_its_own_words) {
                break;
            }
        }
        written
    }

    fn take(&mut self, argument: String, rest: &mut impl Iterator<Item = OsString>) {
        if let Some(flag) = Flag::of(&argument) {
            self.flags.insert(flag);
        } else if let Some(option) = OptionWithAValue::of(&argument) {
            match rest.next().map(OsString::into_string) {
                Some(Ok(value)) => {
                    self.values.insert(option, value);
                }
                Some(Err(value)) => self.refuse(Failure::NotUnicode(value)),
                None => self.refuse(Failure::NoValueOf(option)),
            }
        } else if let Some((option, value)) = OptionWithAValue::with_its_value(&argument) {
            self.values.insert(option, value);
        } else if argument.starts_with('-') {
            self.refuse(Failure::UnknownOption(argument));
        } else if self.command.is_empty() {
            self.command = argument;
        } else {
            self.words.push(argument);
        }
    }

    fn refuse(&mut self, failure: Failure) {
        self.first_refusal.get_or_insert(failure);
    }

    fn group(&self) -> Option<Group> {
        Group::of(&self.command)
    }

    fn line_of_an_old_word(&self) -> Option<&'static str> {
        if self.group() != Some(Group::Update) {
            old_words::line_of(&self.command)
        } else if self.has(Flag::Apply) {
            None
        } else if self.has(Flag::Check) {
            Some(LINE_OF_THE_OLD_CHECK)
        } else if self.has(Flag::Yes) && self.words.is_empty() {
            Some(LINE_OF_THE_OLD_YES)
        } else {
            None
        }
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

    fn check_for_an_update(&self) -> Result<HowToUpdate, Failure> {
        if !self.words.is_empty() {
            return Err(Failure::WordAtTheCheck);
        }
        Ok(HowToUpdate {
            only_checks: true,
            is_agreed: false,
        })
    }

    fn install_of_an_update(&self) -> Result<HowToUpdate, Failure> {
        if !self.words.is_empty() {
            return Err(Failure::WordAtTheInstall);
        }
        Ok(HowToUpdate {
            only_checks: false,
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

    fn recovery(&mut self) -> CommandOfTheVault {
        CommandOfTheVault::Recover {
            key_file: self
                .value_of(OptionWithAValue::KeyFile)
                .filter(|path| !path.is_empty()),
        }
    }

    fn command_on_the_entries(&mut self) -> Option<CommandOfTheVault> {
        match self.command.as_str() {
            "add" => Some(CommandOfTheVault::Add(self.entry_to_add())),
            "list" => Some(CommandOfTheVault::List),
            "rm" => Some(CommandOfTheVault::Remove(EntryToRemove {
                name: self.first_word(),
                environment: self.value_of(OptionWithAValue::Environment),
            })),
            _ => None,
        }
    }

    fn act_without_a_group(mut self) -> Result<Act, Failure> {
        match self.command.as_str() {
            "" | "help" => Ok(Act::PrintTheHelp),
            "version" => Ok(Act::PrintTheVersion),
            _ if self.has(Flag::Help) => Ok(Act::PrintTheHelp),
            _ => self
                .command_on_the_entries()
                .map(Act::OnTheVault)
                .ok_or(Failure::UnknownCommand(self.command)),
        }
    }

    fn act_of_the_group(mut self, group: Group) -> Result<Act, Failure> {
        if group == Group::Update && self.has(Flag::Apply) {
            return self.files_to_apply().map(Act::ApplyAnUpdate);
        }
        if self.words.is_empty() || self.has(Flag::Help) {
            return Ok(Act::PrintTheHelpOf(group));
        }
        let word = self.words.remove(0);
        match (group, word.as_str()) {
            (Group::File, "init") => Ok(Act::OnTheVault(CommandOfTheVault::Init)),
            (Group::File, "where") => Ok(Act::TellWhereTheFileIs),
            (Group::File, "use") => self.file_to_use().map(Act::UseTheFile),
            (Group::Master, "change") => Ok(Act::OnTheVault(CommandOfTheVault::ChangeThePassword)),
            (Group::Master, "recover") => Ok(Act::OnTheVault(self.recovery())),
            (Group::Master, "recovery-key") => {
                Ok(Act::OnTheVault(CommandOfTheVault::ChangeTheRecoveryKey))
            }
            (Group::Chrome, "connect") => Ok(Act::ConnectChrome {
                folder: self.folder_of_the_registration(),
            }),
            (Group::Chrome, "disconnect") => Ok(Act::DisconnectChrome {
                folder: self.folder_of_the_registration(),
            }),
            (Group::Update, "check") => self.check_for_an_update().map(Act::Update),
            (Group::Update, "install") => self.install_of_an_update().map(Act::Update),
            (Group::Update, "source") => self.change_of_the_source().map(Act::ChangeTheSource),
            _ => Err(Failure::NotAnActOf { group, word }),
        }
    }
}

fn is_a_code(word: &str) -> bool {
    word.len() == DIGITS_OF_A_CODE && word.bytes().all(|byte| byte.is_ascii_digit())
}

fn asks_for_the_help(word: &str) -> bool {
    Flag::of(word) == Some(Flag::Help)
}

fn act_of_the_codes(rest: &[OsString]) -> Result<Act, Failure> {
    let words: Vec<&str> = rest
        .iter()
        .map(|word| word.to_str().unwrap_or_default())
        .collect();
    match words.as_slice() {
        [] => Ok(Act::PrintTheHelpOf(Group::Codes)),
        _ if words.iter().copied().any(asks_for_the_help) => Ok(Act::PrintTheHelpOf(Group::Codes)),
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
        return Ok(Act::PrintTheHelpOf(Group::Keys));
    };
    let is_of_the_help = |word: &OsString| word.to_str().is_some_and(asks_for_the_help);
    if is_of_the_help(act) {
        return Ok(Act::PrintTheHelpOf(Group::Keys));
    }
    let act = ActOnTheKeys::of(act).ok_or(Failure::NotAnActOnTheKeys)?;
    if words.first().is_some_and(is_of_the_help) {
        return Ok(Act::PrintTheHelpOf(Group::Keys));
    }
    Ok(Act::OnTheKeys(CommandOfTheKeys {
        act,
        words: words.to_owned(),
    }))
}

pub fn act_of(mut arguments: impl Iterator<Item = OsString>) -> Result<Act, Failure> {
    let mut written = Written::read_as_far_as_a_group_that_reads_its_own_words(&mut arguments);
    if let Some(line) = written.line_of_an_old_word() {
        return Err(Failure::OldWord { line });
    }
    if let Some(refusal) = written.first_refusal.take() {
        return Err(refusal);
    }
    let rest: Vec<OsString> = arguments.collect();
    match written.group() {
        None => written.act_without_a_group(),
        Some(group @ (Group::Codes | Group::Keys)) if written.has(Flag::Help) => {
            Ok(Act::PrintTheHelpOf(group))
        }
        Some(Group::Codes) => act_of_the_codes(&rest),
        Some(Group::Keys) => act_on_the_keys(&rest),
        Some(group @ (Group::File | Group::Master | Group::Chrome | Group::Update)) => {
            written.act_of_the_group(group)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{act_of, Act, CommandOfTheVault, EntryToAdd, EntryToRemove, Failure, Group};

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
            act(&["master", "recover", "--key-file", ""]),
            Ok(Act::OnTheVault(CommandOfTheVault::Recover {
                key_file: None
            }))
        );
    }

    #[test]
    fn an_empty_folder_of_a_registration_names_none() {
        assert_eq!(
            act(&["chrome", "connect", "--dir", ""]),
            Ok(Act::ConnectChrome { folder: None })
        );
        assert_eq!(
            act(&["--dir", "hosts", "chrome", "disconnect", "extra"]),
            Ok(Act::DisconnectChrome {
                folder: Some("hosts".to_owned())
            })
        );
    }

    #[test]
    fn an_old_word_is_told_before_an_option_that_is_refused() {
        for line in [
            &["--show", "init"][..],
            &["init", "--show"],
            &["init", "--dir"],
            &["init", "--dir=hosts"],
        ] {
            assert!(
                matches!(act(line), Err(Failure::OldWord { .. })),
                "{line:?}"
            );
        }
    }

    #[test]
    fn a_word_that_an_option_takes_as_its_value_is_no_old_word() {
        assert_eq!(act(&["--dir", "init"]), Ok(Act::PrintTheHelp));
        assert_eq!(
            act(&["--dir", "init", "chrome", "connect"]),
            Ok(Act::ConnectChrome {
                folder: Some("init".to_owned())
            })
        );
    }

    #[test]
    fn an_act_is_named_as_it_was_written_when_it_is_empty() {
        let refused = act(&["master", ""]);

        assert!(
            matches!(&refused, Err(Failure::NotAnActOf { group: Group::Master, word }) if word.is_empty()),
            "{refused:?}"
        );
        assert!(refused
            .unwrap_err()
            .to_string()
            .starts_with("알 수 없는 명령 \"master \".\n  vault master change "));
    }

    #[test]
    fn the_word_of_a_program_at_an_update_counts_before_the_old_options_and_the_help() {
        let line = ["update", "--check", "--yes", "--help", "--apply", "a", "b"];

        assert!(matches!(act(&line), Ok(Act::ApplyAnUpdate(_))));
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
