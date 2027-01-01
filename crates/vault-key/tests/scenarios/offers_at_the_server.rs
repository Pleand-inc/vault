#![cfg(test)]

use crate::asking_device::AskingDevice;
use crate::server_of_approvals::{bytes_opened, Kept, Recorded, Reply, ServerOfTheTests};
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use serde::Deserialize;

const NAME_OF_AN_OFFER: &str = "pleand-vault/offered-key/v1";

pub struct OfferAtTheServer {
    pub id: String,
    pub sealed: Vec<u8>,
    pub stands: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct BodyOfAnOffer {
    sealed_key: String,
}

impl AskingDevice {
    pub fn offered_by(&self, offer: &OfferAtTheServer) -> String {
        assert_eq!(offer.sealed[0], 1);
        let bound = [NAME_OF_AN_OFFER, &self.person, &self.device, &offer.id].join("\n");
        let opened = bytes_opened(
            &self.bytes_of_the_key_of_the_questions(),
            &offer.sealed[1..],
            bound.as_bytes(),
        );
        str::from_utf8(&opened.unwrap()).unwrap().to_owned()
    }
}

impl Kept {
    fn path_of_the_offers(&self) -> String {
        format!("/api/asking-devices/{}/offered-keys/", self.device.device)
    }

    fn add_the_offer(&mut self, id: &str, body: &[u8]) -> Reply {
        let standing = self.offers.iter().find(|offer| offer.id == id);
        match standing.map(|offer| offer.stands) {
            Some(true) => Reply::of(200, r#"{"offeredAt":"2027-01-01T00:00:00Z"}"#),
            Some(false) => Reply::of(409, r#"{"reason":"another-state"}"#),
            None => {
                let body: BodyOfAnOffer = serde_json::from_slice(body).unwrap();
                self.offers.push(OfferAtTheServer {
                    id: id.to_owned(),
                    sealed: URL_SAFE_NO_PAD.decode(body.sealed_key).unwrap(),
                    stands: true,
                });
                Reply::of(201, r#"{"offeredAt":"2027-01-01T00:00:00Z"}"#)
            }
        }
    }

    pub fn reply_about_the_offers(&mut self, request: &Recorded) -> Option<Reply> {
        let id = request.target.strip_prefix(&self.path_of_the_offers())?;
        match request.method.as_str() {
            "PUT" => Some(self.add_the_offer(id, &request.body)),
            "DELETE" => {
                for offer in self.offers.iter_mut().filter(|offer| offer.id == id) {
                    offer.stands = false;
                }
                Some(Reply::of(204, ""))
            }
            _another_method => None,
        }
    }
}

impl ServerOfTheTests {
    pub fn requests_for_offers(&self) -> Vec<String> {
        self.with(|kept| {
            let path = kept.path_of_the_offers();
            kept.received
                .iter()
                .filter_map(|received| {
                    let id = received.request.target.strip_prefix(&path)?;
                    Some(format!("{} {id}", received.request.method))
                })
                .collect()
        })
    }

    pub fn offered_keys(&self) -> Vec<String> {
        self.with(|kept| {
            kept.offers
                .iter()
                .map(|offer| kept.device.offered_by(offer))
                .collect()
        })
    }
}
