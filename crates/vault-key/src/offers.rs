use crate::added_keys::{
    self, AddedKey, Fields, Offer, OfferToTakeBack, OpenedAddedKey, SchemeOfAnAddedKey,
};
use crate::adding::{Added, AddedKeysHere, Removed};
use crate::allowed_keys::{FoundKeys, Look};
use crate::approvals::{
    AnswerToATakingBack, AnswerToAnOffer, Approvals, EndOfALook, SigningDevice,
};
use crate::asking_a_device::{Asker, Ending, Failure};
use crate::asking_keys::AskingKey;
use crate::connection::{self, key_of_the_questions, ConnectedAccount, KeyOfTheQuestions};
use crate::enclave;
use crate::news::News;
use crate::open::unix_time_of;
use crate::question::NamedKey;
use crate::sealed;
use ::vault_file::entry::new_id;
use serde::Serialize;
use zeroize::Zeroizing;

const NAME_OF_AN_OFFER: &str = "pleand-vault/offered-key/v1";

pub enum Moment {
    OfARun,
    OfAnAdd(NamedKey),
    OfARemoval(NamedKey),
}

#[derive(Default)]
pub struct Sent {
    arrived: Vec<String>,
    taken_back: Vec<String>,
    devices_that_ended: Vec<String>,
    pub news: Vec<News>,
}

struct Due {
    accounts: Vec<ConnectedAccount>,
    devices_without_a_connection: Vec<String>,
    keys: Vec<(AddedKey, Offer)>,
    to_take_back: Vec<OfferToTakeBack>,
    of_the_mac: Option<AskingKey>,
}

struct EndedOffer {
    id: String,
    key: AddedKey,
    value: Zeroizing<String>,
}

#[derive(Serialize)]
struct Offered {
    name: String,
    environment: Option<String>,
    scheme: &'static str,
    url: String,
    username: Option<String>,
    password: Zeroizing<String>,
}

impl Moment {
    fn is_about(&self, name: &str, environment: Option<&str>) -> bool {
        match self {
            Self::OfARun => false,
            Self::OfAnAdd(key) | Self::OfARemoval(key) => {
                key.name == name && key.environment.as_deref() == environment
            }
        }
    }

    fn sends_each_offer(&self) -> bool {
        match self {
            Self::OfARun | Self::OfAnAdd(_) => true,
            Self::OfARemoval(_) => false,
        }
    }
}

impl Added {
    #[must_use]
    pub fn line(&self, (offer, sent): (Option<&Offer>, &Sent)) -> String {
        let label = &self.label;
        let arrived = offer.is_some_and(|offer| sent.arrived.contains(&offer.id));
        let done = match (self.takes_the_place_of_one, arrived) {
            (false, false) => format!("{label} 키를 넣었습니다."),
            (false, true) => format!("{label} 키를 넣고 금고로 보냈습니다."),
            (true, false) => format!("{label} 키를 새 값으로 바꿨습니다."),
            (true, true) => format!("{label} 키를 새 값으로 바꾸고 금고로 보냈습니다."),
        };
        let waits = offer.is_some_and(|offer| !arrived && !sent.has_ended(offer));
        if waits {
            format!("{done} 금고로는 아직 보내지 못했습니다. 나중에 vault key run 을 실행할 때 다시 보냅니다.")
        } else {
            done
        }
    }
}

impl Removed {
    #[must_use]
    pub fn line(&self, sent: &Sent) -> String {
        let done = format!("{} 키를 뺐습니다.", self.label);
        let Some(offer) = &self.offer else {
            return done;
        };
        if sent.taken_back.contains(&offer.id) || sent.has_ended(offer) {
            format!("{done} 금고가 이미 받은 키는 금고에 남습니다.")
        } else {
            format!("{done} 금고로 보낸 것은 아직 거두지 못했습니다. 나중에 vault key run 을 실행할 때 다시 거둡니다. 금고가 이미 받은 키는 금고에 남습니다.")
        }
    }
}

impl Sent {
    fn has_ended(&self, offer: &Offer) -> bool {
        self.devices_that_ended.contains(&offer.device)
    }

    fn settles(&self, offer: &Offer) -> bool {
        self.taken_back.contains(&offer.id) || self.has_ended(offer)
    }
}

fn may_be_offered(fields: &Fields) -> bool {
    let is_of_a_service = match fields.scheme {
        SchemeOfAnAddedKey::OfAService(_) => true,
        SchemeOfAnAddedKey::Variable => false,
    };
    is_of_a_service && fields.until.is_none()
}

fn sealed_offer(
    key: &KeyOfTheQuestions,
    (id, fields, value): (&str, &Fields, &Zeroizing<String>),
) -> Option<Vec<u8>> {
    let plaintext = Zeroizing::new(
        serde_json::to_vec(&Offered {
            name: fields.name.clone(),
            environment: fields.environment.clone(),
            scheme: fields.scheme.name(),
            url: fields.address.clone().unwrap_or_default(),
            username: fields.access_key_id.clone(),
            password: value.clone(),
        })
        .ok()?,
    );
    let bound = [NAME_OF_AN_OFFER, &key.person, &key.device, id].join("\n");
    let sealed = sealed::seal(&key.bytes, &plaintext, &bound).ok()?;
    sealed::bytes_of_the_layout(&sealed).ok()
}

impl EndedOffer {
    fn is_the_same_key_as(&self, given: &OpenedAddedKey) -> bool {
        let here = self.key.opened_with(self.value.clone());
        (
            &here.scheme,
            &here.address,
            &here.access_key_id,
            &*here.value,
        ) == (
            &given.scheme,
            &given.address,
            &given.access_key_id,
            &*given.value,
        )
    }

    fn is_given_in(&self, found: &FoundKeys) -> bool {
        let fields = &self.key.fields;
        found
            .keys
            .iter()
            .filter(|given| given.is_named(&fields.name, fields.environment.as_deref()))
            .any(|given| {
                given
                    .allowed
                    .as_ref()
                    .and_then(|allowed| allowed.given_now_by.as_ref())
                    .is_some_and(|permission| {
                        *permission == self.id || self.is_the_same_key_as(given)
                    })
            })
    }
}

impl Asker {
    #[must_use]
    pub fn new_offer_of(&self, fields: &Fields) -> Option<Offer> {
        if !may_be_offered(fields) {
            return None;
        }
        let account = self.accounts().ok()?.into_iter().next()?;
        Some(Offer {
            id: new_id().ok()?,
            device: account.connection.device,
        })
    }

    fn change_the_offers(&self, is_let_go: impl Fn(&Offer) -> bool) -> Option<()> {
        let file = &self.places.added_keys_file;
        added_keys::alone_with(file, || {
            let mut keys = added_keys::read(file).ok()?;
            if keys.let_go_of_the_offers(is_let_go).ok()? {
                added_keys::write(file, &keys).ok()?;
            }
            Some(())
        })
        .ok()?
    }

    fn due_at(&self, moment: &Moment) -> Option<Due> {
        let file = &self.places.added_keys_file;
        let now = unix_time_of((self.clock)()).ok()?;
        added_keys::alone_with(file, || {
            let mut keys = added_keys::read(file).ok()?;
            let accounts = self.accounts().ok()?;
            let devices_without_a_connection: Vec<String> = keys
                .devices_of_the_offers()
                .into_iter()
                .filter(|device| {
                    !accounts
                        .iter()
                        .any(|account| account.connection.device == *device)
                })
                .collect();
            let has_changed = keys
                .let_go_of_the_offers(|offer| devices_without_a_connection.contains(&offer.device))
                .ok()?;
            let sends_each = moment.sends_each_offer() && keys.are_to_be_offered_at(now);
            if sends_each {
                keys.are_offered_at(now);
            }
            if has_changed || sends_each {
                added_keys::write(file, &keys).ok()?;
            }
            let is_due = |name: &str, environment: Option<&str>| {
                sends_each || moment.is_about(name, environment)
            };
            Some(Due {
                keys: keys
                    .each_of_the_form()
                    .into_iter()
                    .filter(|key| is_due(&key.fields.name, key.fields.environment.as_deref()))
                    .filter_map(|key| key.offer.clone().map(|offer| (key, offer)))
                    .collect(),
                to_take_back: keys
                    .offers_to_take_back()
                    .iter()
                    .filter(|offer| is_due(&offer.name, offer.environment.as_deref()))
                    .cloned()
                    .collect(),
                of_the_mac: keys.key_of_the_mac().cloned(),
                devices_without_a_connection,
                accounts,
            })
        })
        .ok()?
    }

    #[must_use]
    pub fn send_the_offers(&self, moment: &Moment) -> Sent {
        let mut sent = Sent::default();
        if !added_keys::of_the_form_in(&self.places.added_keys_file).has_an_offer() {
            return sent;
        }
        let Some(due) = self.due_at(moment) else {
            return sent;
        };
        sent.devices_that_ended
            .clone_from(&due.devices_without_a_connection);
        for account in &due.accounts {
            match self.send_to(account, (&due, &mut sent)) {
                Ok(()) => {}
                Err(EndOfALook::ScreenLocked) => break,
                Err(EndOfALook::DeviceNotRecognized) => {
                    if self.take_away(account).is_ok() {
                        sent.devices_that_ended
                            .push(account.connection.device.clone());
                        sent.news.push(News::ConnectionEnded {
                            account: account.connection.account.clone(),
                            asks_at_the_mac: false,
                        });
                    }
                }
            }
        }
        if !sent.taken_back.is_empty() || !sent.devices_that_ended.is_empty() {
            self.change_the_offers(|offer| sent.settles(offer));
        }
        sent
    }

    fn send_to(
        &self,
        account: &ConnectedAccount,
        (due, sent): (&Due, &mut Sent),
    ) -> Result<(), EndOfALook> {
        let device = &account.connection.device;
        let is_of_the_account = |offer: &Offer| offer.device == *device;
        let has_work = due.keys.iter().any(|(_, offer)| is_of_the_account(offer))
            || due
                .to_take_back
                .iter()
                .any(|to_take_back| is_of_the_account(&to_take_back.offer));
        if !has_work {
            return Ok(());
        }
        let key = match key_of_the_questions(&account.connection, &self.helper) {
            Ok(key) => key,
            Err(connection::Failure::Helper(enclave::Failure::ScreenLocked(_))) => {
                return Err(EndOfALook::ScreenLocked);
            }
            Err(_another_failure) => return Ok(()),
        };
        let mut approvals = Approvals::of(SigningDevice::of(
            &account.connection,
            self.helper.clone(),
            self.sender.clone(),
        ));
        if !self.take_back((&key, &mut approvals), (due, sent))? {
            return Ok(());
        }
        let ended = self.offer_the_keys((&key, &mut approvals), (due, sent))?;
        self.settle(account, (&ended, sent))
    }

    fn take_back(
        &self,
        (key, approvals): (&KeyOfTheQuestions, &mut Approvals),
        (due, sent): (&Due, &mut Sent),
    ) -> Result<bool, EndOfALook> {
        for to_take_back in &due.to_take_back {
            let offer = &to_take_back.offer;
            if offer.device != key.device {
                continue;
            }
            match approvals.take_back_the_offer(&offer.id, (self.clock.as_ref(), &|| true))? {
                AnswerToATakingBack::TakenBack => sent.taken_back.push(offer.id.clone()),
                AnswerToATakingBack::OfNoUse => {}
                AnswerToATakingBack::ServerAway => return Ok(false),
            }
        }
        Ok(true)
    }

    fn value_of(&self, key: &AddedKey, due: &Due) -> Result<Option<Zeroizing<String>>, EndOfALook> {
        let Some(of_the_mac) = &due.of_the_mac else {
            return Ok(None);
        };
        match key.value_opened_by(&self.helper, of_the_mac) {
            Ok(value) => Ok(Some(value)),
            Err(enclave::Failure::ScreenLocked(_)) => Err(EndOfALook::ScreenLocked),
            Err(_another_failure) => Ok(None),
        }
    }

    fn offer_the_keys(
        &self,
        (of_the_questions, approvals): (&KeyOfTheQuestions, &mut Approvals),
        (due, sent): (&Due, &mut Sent),
    ) -> Result<Vec<EndedOffer>, EndOfALook> {
        let mut ended = Vec::new();
        for (key, offer) in &due.keys {
            let fields = &key.fields;
            let waits_for_the_one_before = due.to_take_back.iter().any(|before| {
                fields.is_named(&before.name, before.environment.as_deref())
                    && !sent.taken_back.contains(&before.offer.id)
            });
            if offer.device != of_the_questions.device || waits_for_the_one_before {
                continue;
            }
            let Some(value) = self.value_of(key, due)? else {
                continue;
            };
            let Some(sealed) = sealed_offer(of_the_questions, (&offer.id, fields, &value)) else {
                continue;
            };
            let around: (&dyn Fn() -> _, &dyn Fn() -> bool) = (self.clock.as_ref(), &|| true);
            match approvals.offer((&offer.id, &sealed), around)? {
                AnswerToAnOffer::Stands => sent.arrived.push(offer.id.clone()),
                AnswerToAnOffer::Ended => ended.push(EndedOffer {
                    id: offer.id.clone(),
                    key: key.clone(),
                    value,
                }),
                AnswerToAnOffer::OfNoUse => {}
                AnswerToAnOffer::ServerAway => return Ok(Vec::new()),
            }
        }
        Ok(ended)
    }

    fn settle(
        &self,
        account: &ConnectedAccount,
        (ended, sent): (&[EndedOffer], &mut Sent),
    ) -> Result<(), EndOfALook> {
        if ended.is_empty() {
            return Ok(());
        }
        let asked: Vec<NamedKey> = ended
            .iter()
            .map(|ended| NamedKey {
                name: ended.key.fields.name.clone(),
                environment: ended.key.fields.environment.clone(),
            })
            .collect();
        let found = match self.allowed_keys_of(account, &asked) {
            Ok(Look::Found(found)) => found,
            Ok(Look::DeviceEnded) => return Err(EndOfALook::DeviceNotRecognized),
            Err(Failure::Ended(Ending::ScreenLocked)) => return Err(EndOfALook::ScreenLocked),
            Err(_another_failure) => return Ok(()),
        };
        let (given, not_given): (Vec<&EndedOffer>, Vec<&EndedOffer>) =
            ended.iter().partition(|ended| ended.is_given_in(&found));
        let here = AddedKeysHere {
            file: self.places.added_keys_file.clone(),
            record_file: self.places.record_file.clone(),
            now: (self.clock)(),
            program: None,
        };
        for ended in given {
            if let Ok(Some(key)) = here.hand_over(&ended.id) {
                sent.news.push(News::KeyHandedOver { key });
            }
        }
        if !found.server_was_away && !not_given.is_empty() {
            self.change_the_offers(|offer| not_given.iter().any(|ended| ended.id == offer.id));
        }
        Ok(())
    }
}
