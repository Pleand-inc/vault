use crate::command_line::ChangeOfTheSource;
use crate::on_the_terminal::{self, until_the_end_or_a_signal};
use crate::sentences;
use crate::surroundings::{self, Surroundings};
use crate::terminal;
use crate::updates_of_this_computer::{self as of_this_computer, surroundings_of_an_update};
use std::fmt;
use std::io::{self, Write};
use std::path::PathBuf;
use vault_file::configuration::{self, Configuration};
use vault_file::settings;
use vault_update::build::Build;
use vault_update::source::{self, Source};
use vault_update::updates::Token;

const WORD_FOR_THE_DEFAULT_SOURCE: &str = "default";
const PROMPT_FOR_A_TOKEN: &str =
    "토큰 (https 출처는 클라이언트ID:비밀, github 출처는 GitHub 토큰. 비우면 지움): ";

#[derive(Debug)]
pub enum Failure {
    NotASource(source::Failure),
    Surroundings(surroundings::Failure),
    NotSet(settings::Failure, PathBuf),
    NotAsked(on_the_terminal::Failure),
    NoToken(terminal::Failure),
    NotKnown(of_this_computer::Failure),
    NotPrinted(io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotASource(cause) => cause.fmt(formatter),
            Self::Surroundings(cause) => cause.fmt(formatter),
            Self::NotSet(cause, folder) => {
                formatter.write_str(&sentences::of_a_setting(cause, folder))
            }
            Self::NotAsked(on_the_terminal::Failure::NoTerminal(_)) => formatter.write_str(
                "토큰은 터미널에서만 입력받습니다 (명령 인자·표준입력으로 받지 않습니다).",
            ),
            Self::NotAsked(cause) => cause.fmt(formatter),
            Self::NoToken(cause) => cause.fmt(formatter),
            Self::NotKnown(cause) => cause.fmt(formatter),
            Self::NotPrinted(cause) => {
                write!(formatter, "표준 출력에 쓰지 못했습니다 ({cause})")
            }
        }
    }
}

pub struct SourceOfUpdates<Output> {
    pub surroundings: Surroundings,
    pub build: Build,
    pub output: Output,
}

impl<Output: Write> SourceOfUpdates<Output> {
    fn print(&mut self, line: &str) -> Result<(), Failure> {
        writeln!(self.output, "{line}").map_err(Failure::NotPrinted)
    }

    fn change(&self, change: impl FnOnce(&mut Configuration)) -> Result<(), Failure> {
        let folders = self.surroundings.folders().map_err(Failure::Surroundings)?;
        settings::change(&folders, change)
            .map_err(|cause| Failure::NotSet(cause, folders.of_the_configuration))
    }

    fn set(&self, written: &str) -> Result<(), Failure> {
        let source = if written == WORD_FOR_THE_DEFAULT_SOURCE {
            None
        } else {
            let source = Source::read(written).map_err(Failure::NotASource)?;
            Some(source.to_string())
        };
        self.change(|configuration| configuration.update_source = source)
    }

    fn ask_for_a_token(&mut self) -> Result<(), Failure> {
        let asked =
            until_the_end_or_a_signal(|mut terminal| terminal.ask_for_a_secret(PROMPT_FOR_A_TOKEN))
                .map_err(Failure::NotAsked)?;
        if let Err(cancelled @ terminal::Failure::Cancelled) = &asked {
            self.print(&format!("{cancelled}."))?;
        }
        let typed = asked.map_err(Failure::NoToken)?;
        let token = Some(typed.trim())
            .filter(|token| !token.is_empty())
            .map(ToOwned::to_owned);
        let done = if token.is_some() {
            "토큰을 저장했습니다. 설정 파일은 같은 사용자 권한의 프로그램이 읽을 수 있으므로, 업데이트 파일 읽기만 되는 토큰만 쓰세요."
        } else {
            "토큰을 지웠습니다."
        };
        self.change(|configuration| configuration.update_token = token)?;
        self.print(done)
    }

    fn tell(&mut self) -> Result<(), Failure> {
        let surroundings =
            surroundings_of_an_update(&self.surroundings).map_err(Failure::NotKnown)?;
        let file = configuration::file_in(&surroundings.folders.of_the_configuration);
        let file = file.display();
        let default = self.build.default_source.as_ref();
        let source = match (surroundings.source_of_the_configuration(), default) {
            (Some(source), _) => format!("{source} (설정 파일 {file})"),
            (None, Some(source)) => format!("{source} (기본값)"),
            (None, None) => String::from("없음"),
        };
        let token = match surroundings.token_in(&self.build) {
            Token::OfTheEnvironment(_) => String::from("VAULT_UPDATE_TOKEN 환경변수"),
            Token::OfTheConfiguration(_) => format!("있음 (설정 파일 {file})"),
            Token::OfTheBuild(_) => String::from("이 빌드에 들어 있음 (기본 출처용)"),
            Token::None => String::from("없음 (출처가 막혀 있으면 vault update-source --token)"),
        };
        self.print(&format!("업데이트 출처: {source}\n토큰: {token}"))
    }

    pub fn change_and_tell(&mut self, change: &ChangeOfTheSource) -> Result<(), Failure> {
        if let Some(source) = &change.source {
            self.set(source)?;
        }
        if change.asks_for_a_token {
            self.ask_for_a_token()?;
        }
        self.tell()
    }
}
