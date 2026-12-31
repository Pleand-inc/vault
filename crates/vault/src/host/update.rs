use super::messages::Message;
use crate::surroundings::Surroundings;
use crate::updates_of_this_computer::{download, installed_program, updates_for, Failure};
use vault_update::asking::Installation;
use vault_update::build::Build;
use vault_update::downloading::Downloaded;
use vault_update::updates::Status;

const ERROR_OF_AN_UPDATE: &str = "update";
const STAGE_OF_A_STARTED_INSTALLATION: &str = "launched";

pub struct UpdateOfTheHost {
    pub build: Build,
}

fn message_on(status: Result<Status, Failure>) -> Message {
    match status {
        Ok(status) => Message {
            update: Some(status),
            ..Message::success()
        },
        Err(cause) => Message::failure(ERROR_OF_AN_UPDATE, cause.to_string()),
    }
}

impl UpdateOfTheHost {
    pub fn status(&self, surroundings: &Surroundings, asks_again: bool) -> Message {
        message_on(updates_for(surroundings, &self.build).map(|updates| updates.status(asks_again)))
    }

    fn install(&self, downloaded: &Downloaded) -> Result<Installation, Failure> {
        let wait = self.build.times.for_the_administrator_in_the_host;
        let program = installed_program(&self.build)?;
        let by_a_rule = program
            .install_by_a_rule(downloaded, wait)
            .map_err(Failure::NotInstalled)?;
        match by_a_rule {
            Some(installation) => Ok(installation),
            None => program
                .install_after_a_question(downloaded, wait)
                .map_err(Failure::NotInstalled),
        }
    }

    fn started(&self, surroundings: &Surroundings) -> Result<Status, Failure> {
        let updates = updates_for(surroundings, &self.build)?;
        let downloaded = download(&updates)?;
        self.install(&downloaded)?;
        Ok(Status {
            stage: Some(STAGE_OF_A_STARTED_INSTALLATION),
            ..updates.status(false)
        })
    }

    pub fn start(&self, surroundings: &Surroundings) -> Message {
        message_on(self.started(surroundings))
    }
}
