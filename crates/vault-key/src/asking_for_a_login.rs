use crate::asking_a_device::{self, Asker, Ending, Fault, Progress, Reply};
use crate::client::{self, Surroundings};
use crate::connection::ConnectedAccount;
use crate::givers::accounts_in_order;
use crate::login_of_a_device::{answer_to_a_page, AnswerWithALogin, HandedLogin, LoginToFill};
use crate::news::News;
use crate::places::{self, minutes_in, Places};
use crate::protocol::Why;
use crate::question::LoginThatIsAsked;
use crate::record::{self, AccountOfALine, By, LineOfALogin, Refusal};
use crate::serving::new_id;
use crate::signals::Heard;
use serde::Serialize;
use std::fmt;

#[derive(Debug)]
enum Cause {
    Asking(Fault),
    Process(client::Failure),
    Settings(places::Failure),
    LineOfTheRecord(record::Failure),
    IdOfTheLine(Why),
}

#[derive(Debug)]
enum Failure {
    NotConnected,
    ServerNotReached,
    OfTheApproval(Ending),
    NoLogin,
    MinutesOutOfRange,
    OlderProcess,
    NotRecorded,
    Failed(Cause),
}

#[derive(Serialize)]
#[serde(untagged)]
pub enum LastLine {
    WithALogin {
        ok: bool,
        #[serde(flatten)]
        login: LoginToFill,
    },
    WithAnError {
        ok: bool,
        error: Refusal,
        message: String,
    },
}

pub struct EndOfAnAsking {
    pub last_line: Option<LastLine>,
    pub faults: Vec<String>,
}

struct ProgressOfALogin {
    asking: Progress,
    is_recorded: bool,
}

enum EndToRecord {
    GivenByADevice { account: Option<String> },
    Refused(Refusal),
}

impl fmt::Display for Cause {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Asking(cause) => write!(formatter, "{cause}"),
            Self::Process(cause) => write!(formatter, "{cause}"),
            Self::Settings(cause) => write!(formatter, "{cause}"),
            Self::LineOfTheRecord(cause) => write!(formatter, "{cause}"),
            Self::IdOfTheLine(cause) => write!(formatter, "{cause}"),
        }
    }
}

impl From<asking_a_device::Failure> for Failure {
    fn from(failure: asking_a_device::Failure) -> Self {
        match failure {
            asking_a_device::Failure::Ended(ending) => Self::OfTheApproval(ending),
            asking_a_device::Failure::Fault(fault) => Self::Failed(Cause::Asking(fault)),
        }
    }
}

impl From<client::Failure> for Failure {
    fn from(failure: client::Failure) -> Self {
        if let client::Failure::Refused(Why::NotRecorded { .. }) = failure {
            return Self::NotRecorded;
        }
        if let client::Failure::OlderProcessGoesOn = failure {
            return Self::OlderProcess;
        }
        Self::Failed(Cause::Process(failure))
    }
}

impl From<&Failure> for Refusal {
    fn from(failure: &Failure) -> Self {
        match failure {
            Failure::NotConnected => Self::NotConnected,
            Failure::ServerNotReached => Self::ServerNotReached,
            Failure::OfTheApproval(ending) => Self::from(*ending),
            Failure::NoLogin => Self::DeviceCannotGive,
            Failure::MinutesOutOfRange => Self::MinutesOutOfRange,
            Failure::OlderProcess => Self::OlderProcess,
            Failure::NotRecorded => Self::NotRecorded,
            Failure::Failed(_) => Self::Failed,
        }
    }
}

const MESSAGE_OF_ANOTHER_FAULT: &str = "계정을 받지 못했어요. 다시 눌러 주세요";

const fn message_of_an_ending(ending: Ending) -> Option<&'static str> {
    match ending {
        Ending::Refused => Some("승인이 거절됐어요"),
        Ending::NotAnswered => {
            Some("10분 안에 승인을 받지 못했어요. 확장을 열어 둔 뒤 다시 눌러 주세요")
        }
        Ending::AnswerNotOpened => Some("받은 승인을 열 수 없어요. 다시 눌러 승인을 청해 주세요"),
        Ending::AskedTooOften => {
            Some("승인은 한 시간에 30번까지, 거절된 뒤에는 10분이 지나야 청할 수 있어요")
        }
        Ending::AnotherRequestAsks => Some(
            "이 Mac의 다른 요청이 아직 승인을 기다리고 있어요. 그 요청이 끝난 뒤 다시 눌러 주세요",
        ),
        Ending::ConnectionEnded => Some(
            "이 Mac의 명령 연결이 끊겼어요. 다시 연결하려면 확장의 회사 계정 페이지를 열어 주세요",
        ),
        Ending::ScreenLocked => Some(
            "이 Mac의 화면이 잠겨 있어 다른 기기에 승인을 청하지 못했어요. 화면 잠금을 풀고 다시 눌러 주세요",
        ),
        Ending::Withdrawn => None,
    }
}

impl Failure {
    fn message(&self, places: &Places) -> Option<String> {
        let sentence = match self {
            Self::NotConnected => {
                "이 Mac의 명령 연결이 끊겼어요. 금고를 잠금 해제해 채워 주세요"
            }
            Self::ServerNotReached => {
                "승인을 청할 서버에 연결하지 못했어요. 금고를 잠금 해제해 채워 주세요"
            }
            Self::OfTheApproval(ending) => message_of_an_ending(*ending)?,
            Self::NoLogin => "답한 기기의 금고에 이 사이트의 계정이 없어요",
            Self::MinutesOutOfRange => {
                return Some(format!(
                    "{}: {}",
                    places::Failure::LoginOutOfRange,
                    places.settings_file.display()
                ))
            }
            Self::OlderProcess => {
                "업데이트하기 전의 vault가 아직 키를 열어 두고 있어요. 터미널에서 vault key lock을 실행해 키를 닫은 뒤 다시 눌러 주세요"
            }
            Self::NotRecorded => {
                return Some(format!(
                    "기록 파일에 쓰지 못해 계정을 받지 않았어요: {}",
                    places.record_file.display()
                ))
            }
            Self::Failed(_) => MESSAGE_OF_ANOTHER_FAULT,
        };
        Some(sentence.to_owned())
    }

    fn fault(&self) -> Option<String> {
        if let Self::Failed(cause) = self {
            return Some(cause.to_string());
        }
        None
    }
}

impl EndOfAnAsking {
    #[must_use]
    pub fn by_the_fault(fault: &impl fmt::Display) -> Self {
        Self {
            last_line: Some(LastLine::WithAnError {
                ok: false,
                error: Refusal::Failed,
                message: MESSAGE_OF_ANOTHER_FAULT.to_owned(),
            }),
            faults: vec![fault.to_string()],
        }
    }

    #[must_use]
    pub fn has_given_a_login(&self) -> bool {
        matches!(self.last_line, Some(LastLine::WithALogin { .. }))
    }
}

impl ProgressOfALogin {
    fn failure_of(&self, failure: client::Failure) -> Failure {
        match self.asking.check_that_it_goes_on() {
            Ok(()) => failure.into(),
            Err(withdrawn) => withdrawn.into(),
        }
    }
}

impl Asker {
    pub fn ask_for_the_login_of(
        &self,
        page: &str,
        (surroundings, heard): (&dyn Surroundings, Heard),
    ) -> EndOfAnAsking {
        let mut progress = ProgressOfALogin {
            asking: Progress::until(heard),
            is_recorded: false,
        };
        let failure = match self.login_of(page, (surroundings, &mut progress)) {
            Ok(login) => {
                return EndOfAnAsking {
                    last_line: Some(LastLine::WithALogin { ok: true, login }),
                    faults: Vec::new(),
                }
            }
            Err(failure) => failure,
        };
        let not_recorded = if progress.is_recorded || matches!(failure, Failure::NotRecorded) {
            None
        } else {
            self.write_the_line_of(page, EndToRecord::Refused(Refusal::from(&failure)))
                .err()
        };
        EndOfAnAsking {
            last_line: failure
                .message(&self.places)
                .map(|message| LastLine::WithAnError {
                    ok: false,
                    error: Refusal::from(&failure),
                    message,
                }),
            faults: failure
                .fault()
                .into_iter()
                .chain(not_recorded.map(|cause| cause.to_string()))
                .collect(),
        }
    }

    fn write_the_line_of(&self, page: &str, end: EndToRecord) -> Result<(), Cause> {
        let (by, account, refused) = match end {
            EndToRecord::GivenByADevice { account } => (Some(By::Device), account, None),
            EndToRecord::Refused(refusal) => (None, None, Some(refusal)),
        };
        let line = LineOfALogin {
            id: new_id().map_err(Cause::IdOfTheLine)?,
            time: record::utc_of((self.clock)()).map_err(Cause::LineOfTheRecord)?,
            page: page.to_owned(),
            by,
            account,
            refused,
        };
        record::write_a_login(&self.places.record_file, &line).map_err(Cause::LineOfTheRecord)
    }

    fn login_of(
        &self,
        page: &str,
        (surroundings, progress): (&dyn Surroundings, &mut ProgressOfALogin),
    ) -> Result<LoginToFill, Failure> {
        let (_accounts, held) = self.accounts_and_held_login(page, progress)?;
        if let Some(login) = held {
            return Ok(login);
        }
        self.what_is_asked_for(page)?;
        let tell_that_it_waits = || surroundings.tell(&News::LoginWaitsForItsTurn);
        let turn = self.turn_to_ask((surroundings, &tell_that_it_waits), &mut progress.asking)?;
        let (accounts, held) = self.accounts_and_held_login(page, progress)?;
        if let Some(login) = held {
            return Ok(login);
        }
        let gave_the_last_time = self.account_that_gave_the_login(page, &accounts)?;
        for account in accounts_in_order(accounts, gave_the_last_time.as_ref()) {
            let given = self.login_of_a_device((page, &account), (surroundings, progress))?;
            if let Some(login) = given {
                return Ok(login);
            }
        }
        drop(turn);
        Err(Failure::NoLogin)
    }

    fn account_that_gave_the_login(
        &self,
        page: &str,
        accounts: &[ConnectedAccount],
    ) -> Result<Option<AccountOfALine>, Failure> {
        if accounts.len() < 2 {
            return Ok(None);
        }
        record::account_that_gave_the_login(&self.places.record_file, page)
            .map_err(|cause| Failure::Failed(Cause::LineOfTheRecord(cause)))
    }

    fn accounts_and_held_login(
        &self,
        page: &str,
        progress: &mut ProgressOfALogin,
    ) -> Result<(Vec<ConnectedAccount>, Option<LoginToFill>), Failure> {
        let accounts = self.accounts()?;
        if accounts.is_empty() {
            return Err(Failure::NotConnected);
        }
        let held = client::held_login(&self.places.socket, page, &|| progress.asking.goes_on())
            .map_err(|failure| progress.failure_of(failure))?;
        progress.is_recorded = held.is_some();
        progress.asking.check_that_it_goes_on()?;
        Ok((accounts, held))
    }

    fn what_is_asked_for(&self, page: &str) -> Result<LoginThatIsAsked, Failure> {
        record::check_that_it_can_be_written(&self.places.record_file)
            .map_err(|_not_opened| Failure::NotRecorded)?;
        match places::time_of_a_login(&self.places.settings_file) {
            Ok(time) => Ok(LoginThatIsAsked {
                page: page.to_owned(),
                minutes: minutes_in(time),
            }),
            Err(places::Failure::LoginOutOfRange) => Err(Failure::MinutesOutOfRange),
            Err(another_failure) => Err(Failure::Failed(Cause::Settings(another_failure))),
        }
    }

    fn login_of_a_device(
        &self,
        (page, account): (&str, &ConnectedAccount),
        (surroundings, progress): (&dyn Surroundings, &mut ProgressOfALogin),
    ) -> Result<Option<LoginToFill>, Failure> {
        let asked = self.what_is_asked_for(page)?;
        let tell_that_it_waits = || surroundings.tell(&News::LoginWaitsForAnApproval);
        let reply = self.reply_of_a_device(
            (account, &asked),
            ((surroundings, &tell_that_it_waits), &mut progress.asking),
        )?;
        let login = match answer_in(reply, page)? {
            AnswerWithALogin::Login(login) => login,
            AnswerWithALogin::NoLogin => return Ok(None),
        };
        progress.asking.check_that_it_goes_on()?;
        let given = EndToRecord::GivenByADevice {
            account: account.connection.account.clone(),
        };
        self.write_the_line_of(page, given)
            .map_err(|_not_written| Failure::NotRecorded)?;
        progress.is_recorded = true;
        let to_fill = login.to_fill();
        let handed = HandedLogin {
            page: asked.page,
            login,
            minutes: asked.minutes.into(),
            device: account.connection.device.clone(),
        };
        client::hand_over_a_login(
            &self.places.socket,
            handed,
            (surroundings, &|| progress.asking.goes_on()),
        )
        .map_err(|failure| progress.failure_of(failure))?;
        progress.asking.check_that_it_goes_on()?;
        Ok(Some(to_fill))
    }
}

fn answer_in(reply: Reply, page: &str) -> Result<AnswerWithALogin, Failure> {
    match reply {
        Reply::Opened(opened) => opened
            .and_then(|opened| answer_to_a_page(&opened, page))
            .ok_or(Failure::OfTheApproval(Ending::AnswerNotOpened)),
        Reply::ServerNotReached => Err(Failure::ServerNotReached),
        Reply::DeviceEnded => Err(Failure::NotConnected),
    }
}
