#![cfg(test)]

use crate::mac_with_added_keys::{bearer, Mac};
use crate::support::{key_entry, names_of, order_of, sender_to, service, Recorded, Reply, Service};

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "ok")
}

fn value_sent_to(service: &Service) -> String {
    service.received().header("authorization")
}

#[test]
fn a_standing_address_serves_with_an_added_key_while_no_process_holds_keys() {
    let service = service(ok);
    let mac = Mac::new();
    mac.add(&bearer("records", &service.address("/v1/")), "the-value")
        .unwrap();

    let stood = mac.stand(names_of(&["records"]), sender_to(&service));
    stood.until_it_stands();
    let answer = stood.send_with_the_token("/v1/models").unwrap();

    assert_eq!(answer.status, 200);
    assert_eq!(value_sent_to(&service), "Bearer the-value");
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
}

#[test]
fn a_standing_address_takes_an_added_key_before_an_open_key_of_the_vault_with_its_name() {
    let service = service(ok);
    let address = service.address("/v1/");
    let mac = Mac::with_keys_of_the_vault(&[key_entry("records", &address, "bearer")]);
    mac.world.start_agent_for(&service);
    mac.world
        .run(&order_of(names_of(&["records"]), "true"))
        .unwrap();
    mac.add(&bearer("records", &address), "added-value")
        .unwrap();

    let stood = mac.stand(names_of(&["records"]), sender_to(&service));
    stood.until_it_stands();
    let answer = stood.send_with_the_token("/v1/models").unwrap();

    assert_eq!(answer.status, 200);
    assert_eq!(value_sent_to(&service), "Bearer added-value");
    assert_eq!(mac.world.prompts().len(), 1);
}

#[test]
fn a_standing_address_keeps_the_added_key_of_its_start_when_it_is_replaced_and_removed() {
    let service = service(ok);
    let records = bearer("records", &service.address("/v1/"));
    let mac = Mac::new();
    mac.add(&records, "first").unwrap();
    let stood = mac.stand(names_of(&["records"]), sender_to(&service));
    stood.until_it_stands();

    let at_the_start = stood.send_with_the_token("/v1/models").unwrap();
    mac.add(&records, "second").unwrap();
    let after_the_add = stood.send_with_the_token("/v1/models").unwrap();
    mac.remove("records", None).unwrap();
    let after_the_removal = stood.send_with_the_token("/v1/models").unwrap();

    for answer in [at_the_start, after_the_add, after_the_removal] {
        assert_eq!(answer.status, 200);
        assert_eq!(value_sent_to(&service), "Bearer first");
    }
}
