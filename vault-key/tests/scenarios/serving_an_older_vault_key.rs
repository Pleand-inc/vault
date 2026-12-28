#![cfg(test)]

use crate::support::{
    asked, granted_on, key_entry, key_entry_in, names_of, no_service, request, send, service,
    value_of, Recorded, Reply, World,
};
use vault_key::protocol::{Answer, Ask, Why};

const AN_ADDRESS: &str = "https://localhost:1/";
const PORT_OF_THE_STANDING_ADDRESS: u16 = 18100;
const HOST_OF_THE_STANDING_ADDRESS: &str = "127.0.0.1:18100";

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "the answer of the service")
}

#[test]
fn a_run_of_an_older_vault_key_is_given_the_keys_without_an_environment_after_one_approval() {
    let service = service(ok);
    let address = service.address("/");
    let world = World::with_keys(&[
        key_entry_in("production", "records", &address),
        asked(&key_entry("records", &address, "bearer")),
        key_entry_in("production", "second", &address),
        key_entry("second", &address, "bearer"),
    ]);
    world.start_agent_for(&service);
    drop(world.grant_of(&names_of(&["second"])).unwrap());

    for then in [&[][..], &["second"]] {
        let run = world.grant_of_keys("records", then);
        let got = run.sends_after_bearer("/v1/models").unwrap();

        assert_eq!(got.status, 200);
        assert_eq!(
            service.received().header("authorization"),
            format!("Bearer {}", value_of("records"))
        );
    }

    let prompts = world.prompts();
    assert_eq!(prompts.len(), 2);
    assert!(prompts[1].contains("records"), "{prompts:?}");
}

#[test]
fn a_run_of_an_older_vault_key_of_a_name_whose_keys_all_have_an_environment_is_refused() {
    let world = World::with_keys(&[
        key_entry_in("production", "records", AN_ADDRESS),
        key_entry("first", AN_ADDRESS, "bearer"),
    ]);
    world.start_agent(no_service());
    drop(world.grant_of(&names_of(&["first"])).unwrap());

    let answer = world.ask(&Ask::Run {
        name: String::from("records"),
    });

    assert!(matches!(answer, Answer::Refused { .. }), "{answer:?}");
}

fn stand_of(name: &str) -> Ask {
    Ask::Stand {
        name: name.to_owned(),
        then: Vec::new(),
        port: PORT_OF_THE_STANDING_ADDRESS,
        token: "t".repeat(32),
    }
}

#[test]
fn a_standing_address_of_an_older_vault_key_stands_without_an_environment_and_no_asked_key_does() {
    let service = service(ok);
    let address = service.address("/");
    let world = World::with_keys(&[
        key_entry_in("production", "first", &address),
        key_entry("first", &address, "bearer"),
        asked(&key_entry("asked", &address, "bearer")),
    ]);
    world.start_agent_for(&service);
    drop(world.grant_of(&names_of(&["first"])).unwrap());

    let of_first = granted_on(world.connect(), &stand_of("first")).unwrap();
    let got = send(
        &of_first.address,
        &request(
            "GET",
            "/v1/models",
            &[
                ("host", HOST_OF_THE_STANDING_ADDRESS),
                ("authorization", &format!("Bearer {}", of_first.token)),
            ],
        ),
    )
    .unwrap();
    let of_the_asked_key = world.ask(&stand_of("asked"));

    assert_eq!(got.status, 200);
    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_of("first"))
    );
    let Answer::Refused {
        why: Why::Trouble { message },
    } = of_the_asked_key
    else {
        panic!("not refused in words that an older vault-key reads: {of_the_asked_key:?}");
    };
    assert!(message.contains("asked"), "{message}");
    assert_eq!(world.prompts().len(), 1);
}
