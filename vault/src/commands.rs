mod adding;
mod adding_a_key;
mod failure;
mod listing;
mod naming;
mod new_recovery_key;
mod refusal;
mod removing;
mod secrets;
mod session;

pub use failure::Failure;

use crate::command_line::CommandOfTheVault;
use crate::surroundings::Surroundings;
use crate::terminal::{self, Terminal};
use session::Session;

pub fn run(
    command: &CommandOfTheVault,
    surroundings: Surroundings,
    terminal: Terminal,
) -> Result<(), Failure> {
    let mut session = Session {
        terminal,
        file: surroundings.location().map_err(Failure::Surroundings)?.file,
        surroundings,
    };
    let ended = match command {
        CommandOfTheVault::Init => secrets::init(&mut session),
        CommandOfTheVault::Add(entry) => adding::add(&mut session, entry),
        CommandOfTheVault::List => listing::list(&mut session),
        CommandOfTheVault::Remove(entry) => removing::remove(&mut session, entry),
        CommandOfTheVault::ChangeThePassword => secrets::change_the_password(&mut session),
        CommandOfTheVault::Recover { key_file } => {
            secrets::recover(&mut session, key_file.as_deref())
        }
        CommandOfTheVault::ChangeTheRecoveryKey => secrets::change_the_recovery_key(&mut session),
    };
    if let Err(Failure::Terminal(cancelled @ terminal::Failure::Cancelled)) = &ended {
        session.terminal.say(&format!("{cancelled}."));
    }
    ended
}
