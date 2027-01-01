#![cfg(test)]

use crate::command_that_goes_on::Command;
use crate::device_that_answers::key_from_a_device;
use crate::mac_with_added_keys::bearer;
use crate::run_that_asks::{as_always, ConnectedMac};
use crate::server_of_approvals::{Kept, Recorded, ServerOfTheTests};
use crate::support::{asker_in, names_of, Service};
use serde::Deserialize;
use vault_key::added_keys::{self, AddedKey, AddedKeys, Fields, Offer};
use vault_key::adding::{self, AddedKeysHere, Adder, Named};
use vault_key::asking_a_device::Asker;
use vault_key::keys_of_a_device::KeyOfADevice;
use vault_key::offers::Moment;
use vault_key::protocol::Names;
use vault_key::question::NamedKey;
use zeroize::Zeroizing;

pub const THE_VALUE: &str = "the-value";

#[derive(Debug, PartialEq, Eq)]
pub struct EndedAct {
    pub line: String,
    pub news: Vec<String>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct OfferedKey {
    name: String,
    environment: Option<String>,
    scheme: String,
    url: String,
    username: Option<String>,
    password: Zeroizing<String>,
}

fn key_that_was_offered(opened: &str) -> KeyOfADevice {
    let offered: OfferedKey = serde_json::from_str(opened).unwrap();
    KeyOfADevice {
        environment: offered.environment,
        scheme: offered.scheme,
        username: offered.username,
        password: offered.password,
        ..key_from_a_device(&offered.name, &offered.url)
    }
}

impl Kept {
    pub fn end_each_offer(&mut self) {
        for offer in &mut self.offers {
            offer.stands = false;
        }
    }

    pub fn allow_the_last_offer_as(&mut self, changed: impl FnOnce(KeyOfADevice) -> KeyOfADevice) {
        let id = self.offers.last().unwrap().id.clone();
        self.allow_the_last_offer_under(&id, changed);
    }

    pub fn allow_the_last_offer_under(
        &mut self,
        permission: &str,
        changed: impl FnOnce(KeyOfADevice) -> KeyOfADevice,
    ) {
        let offer = self.offers.last().unwrap();
        let key = changed(key_that_was_offered(&self.device.offered_by(offer)));
        let permission = self.device.permission_of(&key, (permission, &offer.id, 1));
        self.allowed.push(permission);
        self.end_each_offer();
    }
}

pub fn is_about_an_offer(request: &Recorded) -> bool {
    request.target.contains("/offered-keys/")
}

impl ServerOfTheTests {
    pub fn takes_the_offer(&self) {
        self.with(|kept| kept.allow_the_last_offer_as(|key| key));
    }

    pub fn answers_again(&self) {
        self.does(as_always);
    }
}

impl ConnectedMac {
    pub fn asker(&self) -> Asker {
        Asker {
            helper: self.screen.presence(),
            ..asker_in(&self.world.folder)
        }
    }

    fn keys_here(&self) -> AddedKeysHere {
        let places = self.world.places();
        AddedKeysHere {
            file: places.added_keys_file,
            record_file: places.record_file,
            now: self.world.now(),
            program: None,
        }
    }

    pub fn ends_an_add(
        &self,
        offer: Option<&Offer>,
        (fields, value): (&Fields, &str),
    ) -> Result<EndedAct, adding::Failure> {
        let adder = Adder {
            keys: self.keys_here(),
            helper: self.screen.presence(),
            offer: offer.cloned(),
        };
        let written = adder.add(fields, &mut value.as_bytes())?;
        let moment = Moment::OfAnAdd(NamedKey {
            name: fields.name.clone(),
            environment: fields.environment.clone(),
        });
        let sent = self.asker().send_the_offers(&moment);
        Ok(EndedAct {
            line: written.line((offer, &sent)),
            news: sent.news.iter().map(ToString::to_string).collect(),
        })
    }

    pub fn adds_for_the_vault(&self, fields: &Fields, value: &str) -> EndedAct {
        let offer = self.asker().new_offer_of(fields);
        self.ends_an_add(offer.as_ref(), (fields, value)).unwrap()
    }

    pub fn adds_only_here(&self, fields: &Fields, value: &str) -> EndedAct {
        self.ends_an_add(None, (fields, value)).unwrap()
    }

    pub fn offers(&self, name: &str) -> EndedAct {
        self.adds_for_the_vault(&bearer(name, &self.address_of_the_keys), THE_VALUE)
    }

    pub fn removes(&self, name: &str) -> EndedAct {
        let named = Named {
            name: name.to_owned(),
            environment: None,
        };
        let removed = self.keys_here().remove(&named).unwrap();
        let moment = Moment::OfARemoval(NamedKey {
            name: name.to_owned(),
            environment: None,
        });
        let sent = self.asker().send_the_offers(&moment);
        EndedAct {
            line: removed.line(&sent),
            news: sent.news.iter().map(ToString::to_string).collect(),
        }
    }

    pub fn added_keys(&self) -> AddedKeys {
        added_keys::of_the_form_in(&self.world.places().added_keys_file)
    }

    pub fn added_key(&self, name: &str) -> Option<AddedKey> {
        let keys = self.added_keys().each_of_the_form();
        keys.into_iter().find(|key| key.fields.name == name)
    }

    pub fn offer_of(&self, name: &str) -> String {
        self.added_key(name).unwrap().offer.unwrap().id
    }

    pub fn waits(&self, name: &str) -> bool {
        self.added_key(name).unwrap().offer.is_some()
    }

    pub fn is_ten_minutes_later(&self) {
        self.world.set_minutes_after_the_start(10);
    }

    pub fn serves_the(&self, names: Names, (value, service): (&str, &Service)) -> Vec<String> {
        let command = Command::started_after(|_mac| {}, (self, names));
        command.at.sends_with(value, service);
        let ended = command.ended();
        ended.succeeded();
        ended.lines
    }

    pub fn serves(&self, name: &str, (value, service): (&str, &Service)) -> Vec<String> {
        self.serves_the(names_of(&[name]), (value, service))
    }

    pub fn runs(&self, name: &str) -> Vec<String> {
        let ended = self.starts(&[name]).ended();
        ended.succeeded();
        ended.lines
    }
}
