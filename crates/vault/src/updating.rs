use crate::command_line::HowToUpdate;
use crate::console::{self, Console};
use crate::surroundings::Surroundings;
use crate::terminal::{self, Terminal};
use crate::updates_of_this_computer::{self as of_this_computer, download, install, updates_for};
use std::fmt;
use std::io::{self, Write};
use vault_update::applying::{Applied, FilesToApply, NotApplied};
use vault_update::asking::{self, Installation};
use vault_update::build::Build;
use vault_update::updates::{Status, Updates};

const START_OF_A_STEP_THAT_WRITES: &str = "쓰기 extension/";
const START_OF_A_STEP_THAT_DELETES: &str = "지우기 extension/";

#[derive(Debug)]
pub enum Failure {
    CheckFailed,
    NoTerminal(console::Failure),
    Cancelled,
    OfThisComputer(of_this_computer::Failure),
    NotApplied(NotApplied),
    NotPrinted(io::Error),
}

impl Failure {
    pub fn is_of_a_person_who_declined(&self) -> bool {
        matches!(
            self,
            Self::OfThisComputer(of_this_computer::Failure::NotInstalled(
                asking::Failure::Declined
            ))
        )
    }
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::CheckFailed => formatter.write_str("새 버전을 확인하지 못했습니다"),
            Self::NoTerminal(_) => formatter.write_str(
                "터미널이 없어 설치 여부를 물을 수 없습니다. 묻지 않고 설치하려면: vault update install --yes",
            ),
            Self::Cancelled => terminal::Failure::Cancelled.fmt(formatter),
            Self::OfThisComputer(cause) => cause.fmt(formatter),
            Self::NotApplied(cause) => cause.fmt(formatter),
            Self::NotPrinted(cause) => {
                write!(formatter, "표준 출력에 쓰지 못했습니다 ({cause})")
            }
        }
    }
}

fn text_of(status: &Status) -> String {
    let latest = if status.latest.is_empty() {
        String::from("(모름)")
    } else if status.available {
        format!("{} (업데이트 있음)", status.latest)
    } else {
        status.latest.clone()
    };
    let source = if status.source.is_empty() {
        "없음"
    } else {
        &status.source
    };
    [
        ("현재 버전", status.current.as_str()),
        ("최신 버전", &latest),
        ("출처", source),
        ("확인", &status.checked_at),
        ("오류", &status.error),
    ]
    .into_iter()
    .filter(|(_label, value)| !value.is_empty())
    .flat_map(|(label, value)| [label, ": ", value, "\n"])
    .collect()
}

fn text_of_the_installed(applied: &Applied) -> String {
    let count_of = |start: &str| {
        applied
            .steps
            .iter()
            .filter(|step| step.starts_with(start))
            .count()
    };
    let written = count_of(START_OF_A_STEP_THAT_WRITES);
    let deleted = count_of(START_OF_A_STEP_THAT_DELETES);
    let mut text = format!(
        "vault {}: 서명과 SHA-256 을 확인했습니다.\n",
        applied.version
    );
    for step in &applied.steps {
        let is_counted = step.starts_with(START_OF_A_STEP_THAT_WRITES)
            || step.starts_with(START_OF_A_STEP_THAT_DELETES);
        if !is_counted {
            text.push_str("  ");
            text.push_str(step);
            text.push('\n');
        }
    }
    let of_the_extension = if written + deleted > 0 {
        format!("  확장: 파일 {written}개 쓰기, {deleted}개 지우기 (manifest.json 은 마지막에)\n")
    } else {
        String::new()
    };
    format!(
        "{text}{of_the_extension}  기록: {}\n",
        applied.record.display()
    )
}

pub struct Updating<Output> {
    pub surroundings: Surroundings,
    pub build: Build,
    pub output: Output,
}

impl<Output: Write> Updating<Output> {
    fn print(&mut self, text: &str) -> Result<(), Failure> {
        self.output
            .write_all(text.as_bytes())
            .and_then(|()| self.output.flush())
            .map_err(Failure::NotPrinted)
    }

    fn ask_for(&mut self, version: &str) -> Result<(), Failure> {
        let console = Console::open().map_err(Failure::NoTerminal)?;
        let (mut terminal, _shows_no_other_screen) = Terminal::on(console);
        let answer = terminal.confirm(&format!("{version} 로 업데이트할까요?"));
        if matches!(answer, Ok(true)) {
            return Ok(());
        }
        self.print(&format!("{}.\n", Failure::Cancelled))?;
        Err(Failure::Cancelled)
    }

    fn install(&mut self, updates: &Updates) -> Result<(), Failure> {
        self.print("\n내려받는 중…\n")?;
        let downloaded = download(updates).map_err(Failure::OfThisComputer)?;
        self.print(&format!(
            "내려받고 서명과 SHA-256 을 확인했습니다: {}\n관리자 확인 창이 뜨면 허용하세요. 설치가 끝나면 Chrome 확장은 다음에 쓰일 때 스스로 다시 로드됩니다.\n",
            downloaded.name
        ))?;
        let wait = self.build.times.for_the_administrator_in_a_terminal;
        match install(&downloaded, &self.build, wait).map_err(Failure::OfThisComputer)? {
            Installation::Ended(said) if said.is_empty() => Ok(()),
            Installation::Ended(said) => self.print(&format!("{said}\n")),
            Installation::Started => self.print(&format!(
                "설치를 시작했습니다. 끝나면 vault version 이 {} 를 보여줍니다.\n",
                downloaded.version
            )),
        }
    }

    pub fn update(&mut self, how: &HowToUpdate) -> Result<(), Failure> {
        let updates =
            updates_for(&self.surroundings, &self.build).map_err(Failure::OfThisComputer)?;
        let status = updates.status(true);
        self.print(&text_of(&status))?;
        if !status.error.is_empty() {
            return Err(Failure::CheckFailed);
        }
        if how.only_checks {
            return Ok(());
        }
        if !status.available {
            return self.print("이미 최신 버전입니다.\n");
        }
        if !how.is_agreed {
            self.ask_for(&status.latest)?;
        }
        self.install(&updates)
    }

    pub fn apply(&mut self, files: &FilesToApply) -> Result<(), Failure> {
        let applied = files
            .apply(&self.build, self.surroundings.value_of)
            .map_err(Failure::NotApplied)?;
        self.print(&text_of_the_installed(&applied))
    }
}
