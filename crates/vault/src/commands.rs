mod adding;
mod adding_a_key;
mod failure;
mod importance;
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
        CommandOfTheVault::AddALogin(login) => adding::add_a_login(&mut session, login),
        CommandOfTheVault::ListTheLogins => listing::list_the_logins(&mut session),
        CommandOfTheVault::RemoveALogin(login) => removing::remove_a_login(&mut session, login),
        CommandOfTheVault::AddAKey(key) => adding_a_key::add_a_key(&mut session, key),
        CommandOfTheVault::ListTheKeys => listing::list_the_keys(&mut session),
        CommandOfTheVault::RemoveAKey(key) => removing::remove_a_key(&mut session, key),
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
