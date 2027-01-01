use crate::added_keys;
use crate::adding::lines_of_the_keys;
use crate::allowed_keys::LookForNames;
use crate::asking_a_device::Asker;
use crate::connection;
use crate::news::News;
use crate::question::NamedKey;

pub struct Listing {
    pub lines: Vec<String>,
    pub beside_the_lines: Vec<String>,
}

impl Asker {
    #[must_use]
    pub fn listing_of_the_keys(&self) -> Listing {
        let (allowed, beside_the_lines) = self.names_allowed_by_each_account();
        let keys = added_keys::of_the_form_in(&self.places.added_keys_file);
        Listing {
            lines: lines_of_the_keys(&keys, allowed, (self.clock)()),
            beside_the_lines,
        }
    }

    fn names_allowed_by_each_account(&self) -> (Vec<NamedKey>, Vec<String>) {
        let mut allowed = Vec::new();
        let accounts = match connection::of_each_account(&self.places) {
            Ok(accounts) => accounts,
            Err(failure) => return (allowed, vec![failure.to_string()]),
        };
        let mut beside_the_lines = Vec::new();
        for connected in &accounts {
            let account = connected.connection.account.clone();
            match self.names_allowed_by(connected) {
                Ok(LookForNames::Found(names)) => {
                    allowed.extend(names.keys);
                    if names.server_was_away {
                        beside_the_lines.push(News::KeptKeysNamed { account }.to_string());
                    }
                }
                Ok(LookForNames::DeviceEnded) => beside_the_lines.push(
                    News::ConnectionEnded {
                        account,
                        asks_at_the_mac: false,
                    }
                    .to_string(),
                ),
                Ok(LookForNames::ScreenLocked) => {
                    beside_the_lines.push(News::AllowedKeysNotSeen.to_string());
                    break;
                }
                Err(failure) => beside_the_lines.push(failure.to_string()),
            }
        }
        (allowed, beside_the_lines)
    }
}
