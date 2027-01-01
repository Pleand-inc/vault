use crate::help;
use crate::old_words::{
    self, old_option_in, OldOption, LINE_OF_THE_OLD_CHECK, LINE_OF_THE_OLD_OPTION,
    LINE_OF_THE_OLD_YES,
};
use crate::own_file::PART;
use std::collections::{BTreeMap, BTreeSet};
use std::ffi::{OsStr, OsString};
use std::fmt;
use std::iter;
use vault_update::applying::FilesToApply;

const DIGITS_OF_A_CODE: usize = 6;
const OPTION_OF_THE_VAULT: &str = "--vault";
const HELP: &str = "help";
const VERSION: &str = "version";
const OPTIONS_FOR_THE_VERSION: [&str; 2] = ["--version", "-V"];
const OPTIONS_OF_THE_ACTS_ON_THE_KEYS_ALONE: [&str; 4] =
    ["--until", "--access-key-id", "--then", "--last"];
const WORD_OF_AN_ADD_ALONE: &str = "--only-here";

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Group {
    File,
    Logins,
    Master,
    Chrome,
    Update,
    Codes,
    Keys,
}

impl Group {
    const EACH: [Self; 7] = [
        Self::File,
        Self::Logins,
        Self::Master,
        Self::Chrome,
        Self::Update,
        Self::Codes,
        Self::Keys,
    ];

    pub fn word(self) -> &'static str {
        match self {
            Self::File => "file",
            Self::Logins => "login",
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
            Self::File | Self::Logins | Self::Master | Self::Chrome | Self::Update => false,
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
    Scheme,
    Environment,
    Type,
    Dir,
    KeyFile,
}

impl OptionWithAValue {
    const EACH: [Self; 6] = [
        Self::Url,
        Self::Scheme,
        Self::Environment,
        Self::Type,
        Self::Dir,
        Self::KeyFile,
    ];

    fn name(self) -> &'static str {
        match self {
            Self::Url => "--url",
            Self::Scheme => "--scheme",
            Self::Environment => "--environment",
            Self::Type => "--type",
            Self::Dir => "--dir",
            Self::KeyFile => "--key-file",
        }
    }

    fn takes_its_value_in_the_same_word(self) -> bool {
        match self {
            Self::Url | Self::Scheme | Self::Environment | Self::Type => true,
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
    TheOldOption,
    NotAnActOf { group: Group, word: String },
    NotOnePath,
    WordAtTheCheck,
    WordAtTheInstall,
    NotTwoFiles,
    MoreThanOneSource,
    NotAnActOfTheCodes,
    NotAnActOnTheKeys,
    KeyWithoutAScheme,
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
                    OptionWithAValue::Scheme => "방식이",
                    OptionWithAValue::Environment => "환경이",
                    OptionWithAValue::Type => "종류가",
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
            Self::TheOldOption => formatter.write_str(LINE_OF_THE_OLD_OPTION),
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
            Self::KeyWithoutAScheme => formatter.write_str(
                "사용법: vault key add <이름> --vault --scheme <방식> --url <주소> [--environment <환경>] [--type <종류>] [--asked | --open | --maker]",
            ),
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum OptionOfAKey {
    Scheme,
    Environment,
    Type,
    Level,
}

#[derive(Debug, PartialEq, Eq)]
pub struct LoginToAdd {
    pub name: Option<String>,
    pub url: Option<String>,
    pub option_of_a_key: Option<OptionOfAKey>,
}

#[derive(Debug, PartialEq, Eq)]
pub struct LoginToRemove {
    pub name: Option<String>,
    pub option_of_a_key: Option<OptionOfAKey>,
    pub environment: Option<String>,
}

#[derive(Debug, PartialEq, Eq)]
pub struct KeyToAdd {
    pub name: Option<String>,
    pub scheme: String,
    pub url: Option<String>,
    pub environment: Option<String>,
    pub key_type: Option<String>,
    pub levels: Vec<LevelToGive>,
}

#[derive(Debug, PartialEq, Eq)]
pub struct KeyToRemove {
    pub name: Option<String>,
    pub environment: Option<String>,
}

#[derive(Debug, PartialEq, Eq)]
pub enum CommandOfTheVault {
    Init,
    AddALogin(LoginToAdd),
    ListTheLogins,
    RemoveALogin(LoginToRemove),
    AddAKey(KeyToAdd),
    ListTheKeys,
    RemoveAKey(KeyToRemove),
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

    fn options(self) -> &'static [&'static str] {
        match self {
            Self::Add => &[
                "--scheme",
                "--url",
                "--environment",
                "--until",
                "--access-key-id",
                WORD_OF_AN_ADD_ALONE,
            ],
            Self::Remove => &["--environment"],
            Self::Run | Self::Stand => &["--environment", "--then"],
            Self::Record => &["--last"],
            Self::List | Self::State | Self::Lock | Self::Enroll => &[],
        }
    }

    fn words_before_its_options(self) -> usize {
        match self {
            Self::Add | Self::Remove | Self::Run | Self::Stand => 1,
            Self::List | Self::Record | Self::State | Self::Lock | Self::Enroll => 0,
        }
    }

    fn words_with(
        self,
        options: Vec<WrittenOption>,
        words: &[OsString],
    ) -> Result<Vec<OsString>, Failure> {
        if let Some(option) = options
            .iter()
            .find(|option| !self.options().contains(&option.name.as_str()))
        {
            return Err(Failure::UnknownOption(option.name.clone()));
        }
        let Some((before, after)) = words.split_at_checked(self.words_before_its_options()) else {
            return Ok(words.to_owned());
        };
        Ok(before
            .iter()
            .cloned()
            .chain(options.into_iter().flat_map(WrittenOption::into_words))
            .chain(after.iter().cloned())
            .collect())
    }
}

#[derive(Clone, Copy)]
enum ActOnTheKeysOfTheVault {
    Add,
    List,
    Remove,
}

impl ActOnTheKeysOfTheVault {
    fn of(word: &str) -> Option<Self> {
        match word {
            "add" => Some(Self::Add),
            "list" => Some(Self::List),
            "remove" => Some(Self::Remove),
            _ => None,
        }
    }

    fn with_its_words(rest: &[OsString]) -> Option<(Self, &[OsString])> {
        let (act, words) = rest.split_first()?;
        let act = Self::of(act.to_str()?)?;
        words
            .iter()
            .any(|word| word == OPTION_OF_THE_VAULT)
            .then_some((act, words))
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

struct WrittenOption {
    name: String,
    value: Option<String>,
}

impl WrittenOption {
    fn into_words(self) -> impl Iterator<Item = OsString> {
        iter::once(self.name).chain(self.value).map(Into::into)
    }
}

fn is_refused_at_other_commands_alone(refusal: &Failure) -> bool {
    matches!(refusal, Failure::UnknownOption(option)
        if option == WORD_OF_AN_ADD_ALONE
            || OPTIONS_OF_THE_ACTS_ON_THE_KEYS_ALONE.contains(&option.as_str()))
}

#[derive(Default)]
struct Written {
    command: String,
    words: Vec<String>,
    flags: BTreeSet<Flag>,
    values: BTreeMap<OptionWithAValue, String>,
    options_in_their_order: Vec<WrittenOption>,
    has_the_old_option: bool,
    refusals: Vec<Failure>,
}

impl Written {
    fn read_as_far_as_a_group_that_reads_its_own_words(
        arguments: &mut impl Iterator<Item = OsString>,
    ) -> Self {
        let mut written = Self::default();
        while let Some(argument) = arguments.next() {
            let is_text = argument.to_str().is_some();
            written.read(argument, arguments);
            if written.group().is_some_and(Group::reads_its_own_words)
                || (!is_text && written.command.is_empty())
            {
                break;
            }
        }
        written
    }

    fn read_the_words_on_the_vault(&mut self, words: &[OsString]) {
        let mut words = words
            .iter()
            .filter(|word| *word != OPTION_OF_THE_VAULT)
            .cloned();
        while let Some(word) = words.next() {
            self.read(word, &mut words);
        }
    }

    fn read(&mut self, argument: OsString, rest: &mut impl Iterator<Item = OsString>) {
        match argument.into_string() {
            Ok(argument) => self.take(argument, rest),
            Err(argument) => self.refuse(Failure::NotUnicode(argument)),
        }
    }

    fn take(&mut self, argument: String, rest: &mut impl Iterator<Item = OsString>) {
        if let Some(flag) = Flag::of(&argument) {
            self.flags.insert(flag);
            self.options_in_their_order.push(WrittenOption {
                name: argument,
                value: None,
            });
        } else if let Some(option) = old_option_in(&argument) {
            self.has_the_old_option = true;
            match option {
                OldOption::Alone => drop(rest.next()),
                OldOption::WithItsValue => {}
            }
        } else if let Some(option) = OptionWithAValue::of(&argument) {
            match rest.next().map(OsString::into_string) {
                Some(Ok(value)) => self.take_the_value(option, value),
                Some(Err(value)) => self.refuse(Failure::NotUnicode(value)),
                None => self.refuse(Failure::NoValueOf(option)),
            }
        } else if let Some((option, value)) = OptionWithAValue::with_its_value(&argument) {
            self.take_the_value(option, value);
        } else if self.command.is_empty()
            && OPTIONS_OF_THE_ACTS_ON_THE_KEYS_ALONE.contains(&argument.as_str())
        {
            self.refuse(Failure::UnknownOption(argument.clone()));
            match rest.next().map(OsString::into_string) {
                Some(Ok(value)) => self.options_in_their_order.push(WrittenOption {
                    name: argument,
                    value: Some(value),
                }),
                Some(Err(value)) => self.refuse(Failure::NotUnicode(value)),
                None => {}
            }
        } else if self.command.is_empty() && argument == WORD_OF_AN_ADD_ALONE {
            self.refuse(Failure::UnknownOption(argument.clone()));
            self.options_in_their_order.push(WrittenOption {
                name: argument,
                value: None,
            });
        } else if argument.starts_with('-') {
            self.refuse(Failure::UnknownOption(argument));
        } else if self.command.is_empty() {
            self.command = argument;
        } else {
            self.words.push(argument);
        }
    }

    fn take_the_value(&mut self, option: OptionWithAValue, value: String) {
        self.options_in_their_order.push(WrittenOption {
            name: option.name().to_owned(),
            value: Some(value.clone()),
        });
        self.values.insert(option, value);
    }

    fn refuse(&mut self, failure: Failure) {
        self.refusals.push(failure);
    }

    fn before_an_act_on_the_keys(mut self) -> Self {
        self.refusals
            .retain(|refusal| !is_refused_at_other_commands_alone(refusal));
        self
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

    fn unless_refused(mut self) -> Result<Self, Failure> {
        if let Some(line) = self.line_of_an_old_word() {
            return Err(Failure::OldWord { line });
        }
        if self.has_the_old_option {
            return Err(Failure::TheOldOption);
        }
        if self.refusals.is_empty() {
            Ok(self)
        } else {
            Err(self.refusals.remove(0))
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

    fn levels(&self) -> Vec<LevelToGive> {
        self.flags.iter().copied().filter_map(Flag::level).collect()
    }

    fn option_of_a_key(&self) -> Option<OptionOfAKey> {
        if self.values.contains_key(&OptionWithAValue::Scheme) {
            Some(OptionOfAKey::Scheme)
        } else if self.values.contains_key(&OptionWithAValue::Environment) {
            Some(OptionOfAKey::Environment)
        } else if self.values.contains_key(&OptionWithAValue::Type) {
            Some(OptionOfAKey::Type)
        } else if self.levels().is_empty() {
            None
        } else {
            Some(OptionOfAKey::Level)
        }
    }

    fn login_to_add(&mut self) -> LoginToAdd {
        LoginToAdd {
            name: self.first_word(),
            url: self.value_of(OptionWithAValue::Url),
            option_of_a_key: self.option_of_a_key(),
        }
    }

    fn login_to_remove(&mut self) -> LoginToRemove {
        LoginToRemove {
            name: self.first_word(),
            option_of_a_key: self.option_of_a_key(),
            environment: self.value_of(OptionWithAValue::Environment),
        }
    }

    fn key_to_add(&mut self) -> Result<KeyToAdd, Failure> {
        Ok(KeyToAdd {
            scheme: self
                .value_of(OptionWithAValue::Scheme)
                .ok_or(Failure::KeyWithoutAScheme)?,
            name: self.first_word(),
            url: self.value_of(OptionWithAValue::Url),
            environment: self.value_of(OptionWithAValue::Environment),
            key_type: self.value_of(OptionWithAValue::Type),
            levels: self.levels(),
        })
    }

    fn key_to_remove(&mut self) -> KeyToRemove {
        KeyToRemove {
            name: self.first_word(),
            environment: self.value_of(OptionWithAValue::Environment),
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

    fn act_on_the_keys_of_the_vault(mut self, act: ActOnTheKeysOfTheVault) -> Result<Act, Failure> {
        if self.has(Flag::Help) {
            return Ok(Act::PrintTheHelpOf(Group::Keys));
        }
        Ok(Act::OnTheVault(match act {
            ActOnTheKeysOfTheVault::Add => CommandOfTheVault::AddAKey(self.key_to_add()?),
            ActOnTheKeysOfTheVault::List => CommandOfTheVault::ListTheKeys,
            ActOnTheKeysOfTheVault::Remove => CommandOfTheVault::RemoveAKey(self.key_to_remove()),
        }))
    }

    fn act_without_a_group(self) -> Result<Act, Failure> {
        match self.command.as_str() {
            "" => Ok(Act::PrintTheHelp),
            HELP => Ok(self
                .words
                .first()
                .and_then(|word| Group::of(word))
                .map_or(Act::PrintTheHelp, Act::PrintTheHelpOf)),
            VERSION => Ok(Act::PrintTheVersion),
            _ if self.has(Flag::Help) => Ok(Act::PrintTheHelp),
            _ => Err(Failure::UnknownCommand(self.command)),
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
            (_, HELP) => Ok(Act::PrintTheHelpOf(group)),
            (Group::File, "init") => Ok(Act::OnTheVault(CommandOfTheVault::Init)),
            (Group::File, "where") => Ok(Act::TellWhereTheFileIs),
            (Group::File, "use") => self.file_to_use().map(Act::UseTheFile),
            (Group::Logins, "add") => Ok(Act::OnTheVault(CommandOfTheVault::AddALogin(
                self.login_to_add(),
            ))),
            (Group::Logins, "list") => Ok(Act::OnTheVault(CommandOfTheVault::ListTheLogins)),
            (Group::Logins, "remove") => Ok(Act::OnTheVault(CommandOfTheVault::RemoveALogin(
                self.login_to_remove(),
            ))),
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

fn act_of_the_codes(written: &Written, rest: &[OsString]) -> Result<Act, Failure> {
    if written.has(Flag::Help) {
        return Ok(Act::PrintTheHelpOf(Group::Codes));
    }
    let words: Vec<&str> = rest
        .iter()
        .map(|word| word.to_str().unwrap_or_default())
        .collect();
    match words.as_slice() {
        [] | [HELP, ..] => Ok(Act::PrintTheHelpOf(Group::Codes)),
        _ if words.iter().copied().any(asks_for_the_help) => Ok(Act::PrintTheHelpOf(Group::Codes)),
        ["enroll"] => Ok(Act::OnTheCodes(CommandOfTheCodes::Enroll)),
        ["open", code] if is_a_code(code) => Ok(Act::OnTheCodes(CommandOfTheCodes::Open {
            code: (*code).to_owned(),
        })),
        ["forget"] => Ok(Act::OnTheCodes(CommandOfTheCodes::Forget)),
        _ => Err(Failure::NotAnActOfTheCodes),
    }
}

fn has_the_old_option_and_no_act_on_the_keys(rest: &[OsString]) -> bool {
    let has_an_act = rest
        .first()
        .is_some_and(|word| ActOnTheKeys::of(word).is_some());
    !has_an_act
        && rest
            .iter()
            .filter_map(|word| word.to_str())
            .any(|word| old_option_in(word).is_some())
}

fn act_on_the_keys(mut written: Written, rest: &[OsString]) -> Result<Act, Failure> {
    if let Some((act, words)) = ActOnTheKeysOfTheVault::with_its_words(rest) {
        written.read_the_words_on_the_vault(words);
        return written.unless_refused()?.act_on_the_keys_of_the_vault(act);
    }
    if has_the_old_option_and_no_act_on_the_keys(rest) {
        written.has_the_old_option = true;
    }
    if written.has(Flag::Help) || words_after_key_ask_for_the_help(rest) {
        written.unless_refused()?;
        return Ok(Act::PrintTheHelpOf(Group::Keys));
    }
    act_of_vault_key(written, rest)
}

fn words_after_key_ask_for_the_help(rest: &[OsString]) -> bool {
    let is_of_the_help = |word: &OsString| word.to_str().is_some_and(asks_for_the_help);
    match rest {
        [] => true,
        [word, ..] if word == HELP || is_of_the_help(word) => true,
        [act, word, ..] => ActOnTheKeys::of(act).is_some() && is_of_the_help(word),
        [_] => false,
    }
}

fn act_of_vault_key(written: Written, rest: &[OsString]) -> Result<Act, Failure> {
    let act_and_its_words = rest
        .split_first()
        .and_then(|(act, words)| Some((ActOnTheKeys::of(act)?, words)));
    let Some((act, words)) = act_and_its_words else {
        written.unless_refused()?;
        return Err(Failure::NotAnActOnTheKeys);
    };
    let options = written
        .before_an_act_on_the_keys()
        .unless_refused()?
        .options_in_their_order;
    Ok(Act::OnTheKeys(CommandOfTheKeys {
        act,
        words: act.words_with(options, words)?,
    }))
}

fn command_of_an_option_for_the_version(word: OsString) -> OsString {
    if OPTIONS_FOR_THE_VERSION.iter().any(|option| word == *option) {
        VERSION.into()
    } else {
        word
    }
}

pub fn act_of(mut arguments: impl Iterator<Item = OsString>) -> Result<Act, Failure> {
    let first = arguments.next().map(command_of_an_option_for_the_version);
    let mut arguments = first.into_iter().chain(arguments);
    let written = Written::read_as_far_as_a_group_that_reads_its_own_words(&mut arguments);
    let rest: Vec<OsString> = arguments.collect();
    match written.group() {
        None if written.command == PART => written.act_without_a_group(),
        None => written.unless_refused()?.act_without_a_group(),
        Some(Group::Codes) => act_of_the_codes(&written.unless_refused()?, &rest),
        Some(Group::Keys) => act_on_the_keys(written, &rest),
        Some(
            group @ (Group::File | Group::Logins | Group::Master | Group::Chrome | Group::Update),
        ) => written.unless_refused()?.act_of_the_group(group),
    }
}

#[cfg(test)]
mod tests {
    use super::{
        act_of, Act, CommandOfTheVault, Failure, Group, KeyToAdd, KeyToRemove, LoginToAdd,
        LoginToRemove,
    };
    use std::ffi::OsString;

    fn act(line: &[&str]) -> Result<Act, Failure> {
        act_of(line.iter().map(Into::into))
    }

    #[test]
    fn the_word_help_after_an_act_is_a_name_or_a_path() {
        assert_eq!(
            act(&["login", "remove", "help"]),
            Ok(Act::OnTheVault(CommandOfTheVault::RemoveALogin(
                LoginToRemove {
                    name: Some("help".to_owned()),
                    option_of_a_key: None,
                    environment: None,
                }
            )))
        );
        assert_eq!(
            act(&["file", "use", "help"]),
            Ok(Act::UseTheFile("help".to_owned()))
        );
    }

    #[test]
    fn an_option_stands_before_or_after_the_command_and_its_last_value_counts() {
        for line in [
            ["--url", "a", "login", "add", "Mail", "--url", "b"].as_slice(),
            &["--url=a", "login", "--url", "c", "add", "--url=b", "Mail"],
            &["", "login", "add", "Mail", "extra", "--url", "a", "--url=b"],
        ] {
            assert_eq!(
                act(line),
                Ok(Act::OnTheVault(CommandOfTheVault::AddALogin(LoginToAdd {
                    name: Some("Mail".to_owned()),
                    url: Some("b".to_owned()),
                    option_of_a_key: None,
                }))),
                "{line:?}"
            );
        }
    }

    #[test]
    fn a_value_may_be_empty_or_look_like_an_option() {
        assert_eq!(
            act(&[
                "key",
                "add",
                "Mail",
                "--vault",
                "--url=",
                "--scheme",
                "--open",
                "--environment",
                "",
                "--type",
                "--asked",
            ]),
            Ok(Act::OnTheVault(CommandOfTheVault::AddAKey(KeyToAdd {
                name: Some("Mail".to_owned()),
                scheme: "--open".to_owned(),
                url: Some(String::new()),
                environment: Some(String::new()),
                key_type: Some("--asked".to_owned()),
                levels: Vec::new(),
            })))
        );
    }

    #[test]
    fn a_removal_of_a_key_reads_vault_at_each_place_after_the_act_and_an_environment_anywhere() {
        for line in [
            &[
                "key",
                "remove",
                "records",
                "--vault",
                "--environment",
                "staging",
                "--url",
                "x",
            ][..],
            &[
                "key",
                "remove",
                "--vault",
                "records",
                "--environment=staging",
            ],
            &[
                "key",
                "remove",
                "records",
                "--environment",
                "--vault",
                "staging",
            ],
            &[
                "--environment",
                "staging",
                "key",
                "remove",
                "records",
                "--vault",
            ],
        ] {
            assert_eq!(
                act(line),
                Ok(Act::OnTheVault(CommandOfTheVault::RemoveAKey(
                    KeyToRemove {
                        name: Some("records".to_owned()),
                        environment: Some("staging".to_owned()),
                    }
                ))),
                "{line:?}"
            );
        }
    }

    #[test]
    fn the_options_before_key_stand_where_the_act_reads_them_and_before_those_after_it() {
        for (line, words) in [
            (
                &[
                    "--then",
                    "b",
                    "--environment=staging",
                    "--then",
                    "c",
                    "key",
                    "run",
                    "a",
                    "--then",
                    "d",
                    "X",
                    "--",
                    "y",
                ][..],
                &[
                    "a",
                    "--then",
                    "b",
                    "--environment",
                    "staging",
                    "--then",
                    "c",
                    "--then",
                    "d",
                    "X",
                    "--",
                    "y",
                ][..],
            ),
            (
                &["--last", "1", "key", "record", "--last", "2"],
                &["--last", "1", "--last", "2"],
            ),
            (
                &[
                    "--environment",
                    "x",
                    "--environment",
                    "y",
                    "key",
                    "remove",
                    "a",
                ],
                &["a", "--environment", "x", "--environment", "y"],
            ),
            (&["--environment", "staging", "key", "stand"], &[]),
        ] {
            let words: Vec<OsString> = words.iter().map(Into::into).collect();
            assert!(
                matches!(act(line), Ok(Act::OnTheKeys(command)) if command.words == words),
                "{line:?}"
            );
        }
    }

    #[test]
    fn the_first_option_before_key_that_the_act_does_not_take_is_refused() {
        for (options, act_on_the_keys) in [
            (&["--yes"][..], "add"),
            (&["--environment", "x", "--yes", "--scheme", "y"], "remove"),
            (&["--yes", "--until", "x"], "list"),
        ] {
            let line = [options, &["key", act_on_the_keys, "a"]].concat();
            assert_eq!(
                act(&line),
                Err(Failure::UnknownOption("--yes".to_owned())),
                "{line:?}"
            );
        }
    }

    #[test]
    fn an_option_that_no_command_has_is_told_before_one_that_the_act_does_not_take() {
        assert_eq!(
            act(&["--yes", "--until", "x", "--show", "key", "lock"]),
            Err(Failure::UnknownOption("--show".to_owned()))
        );
    }

    #[test]
    fn the_old_option_is_told_before_a_word_after_key_that_is_no_act_and_its_help() {
        for line in [
            &["key", "--key", "bearer"][..],
            &["key", "show", "--key=bearer"],
            &["key", "--help", "--key", "bearer"],
            &["key", "--vault", "list", "--key", "bearer"],
        ] {
            assert_eq!(act(line), Err(Failure::TheOldOption), "{line:?}");
        }
    }

    #[test]
    fn an_old_word_is_told_before_the_old_option_and_its_value_is_no_old_word() {
        assert!(matches!(
            act(&["add", "records", "--key", "bearer"]),
            Err(Failure::OldWord { .. })
        ));
        assert_eq!(act(&["--key", "add"]), Err(Failure::TheOldOption));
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
        use std::os::unix::ffi::OsStringExt;

        let argument = OsString::from_vec(vec![0xff]);

        assert_eq!(
            act_of([argument.clone()].into_iter()),
            Err(Failure::NotUnicode(argument))
        );
    }
}
