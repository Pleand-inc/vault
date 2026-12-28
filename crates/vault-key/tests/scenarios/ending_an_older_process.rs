#![cfg(test)]

use crate::older_process::{OlderProcess, REQUESTS_BEFORE_THE_ENVIRONMENTS};
use crate::standing::{standing_of, Told};
use crate::support::{key_entry, service, Recorded, Reply, World};

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "the answer of the service")
}

#[test]
fn a_standing_address_ends_such_a_process_says_so_and_serves() {
    let service = service(ok);
    let world = World::with_keys(&[key_entry("first", &service.address("/"), "bearer")]);
    let older = OlderProcess::that_ends_at_once(REQUESTS_BEFORE_THE_ENVIRONMENTS)
        .holds_the_keys_at(&world.places().socket);

    let (stood, watch) = standing_of(&world, &["first"], &service);
    let told_first = watch.told.recv().unwrap();
    watch.until_it_stands();
    let got = stood.send_with_the_token("/v1/models").unwrap();

    assert!(matches!(told_first, Told::KeysClosedByTheUpdate));
    assert!(older.has_ended());
    assert_eq!(world.prompts().len(), 1);
    assert_eq!(got.status, 200);
}
