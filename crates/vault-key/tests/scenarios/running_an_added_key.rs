#![cfg(test)]

use crate::mac_with_added_keys::{
    a_value, bearer, key_of, of_the, order_of_a_value, script_that_marks, until, Mac,
    SENDS_ONE_REQUEST,
};
use crate::support::{
    asked, key_entry, key_entry_in, names_in, names_of, order_of, sender_to, service, value_in,
    value_of, when, Recorded, Reply, Service,
};
use std::fs;
use std::net::TcpStream;
use std::path::Path;
use std::thread;
use std::time::Duration;
use time::macros::datetime;
use vault_key::added_keys::Fields;
use vault_key::added_run::{Failure, Refused};
use vault_key::asking;
use vault_key::client::{self, Order, State};
use vault_key::keys::Level;
use vault_key::protocol::{Ask, Names, Why};
use vault_key::record::{By, KeyOfALine, Refusal};

const WORDS_OF_A_REPLACED_KEY: &str = "바꿨습니다";
const TENTHS_OF_A_SECOND_FOR_A_RUN: u32 = 200;

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "ok")
}

fn sends_one_request(names: &[&str]) -> Order {
    order_of(names_of(names), SENDS_ONE_REQUEST)
}

fn marks(names: Names, file: &Path) -> Order {
    order_of(names, &script_that_marks(file))
}

fn value_sent_to(service: &Service) -> String {
    service.received().header("authorization")
}

fn script_that_waits_and_notes_the_code_of_a_request(folder: &Path, status: u8) -> String {
    format!(
        r#"touch '{folder}/started'
while [ ! -e '{folder}/go' ]; do sleep 0.05; done
curl -s -o /dev/null -w '%{{http_code}}' -H "authorization: Bearer $TOKEN" "$ADDRESS/v1/models" > '{folder}/code'
exit {status}"#,
        folder = folder.display()
    )
}

fn let_the_command_go_on(folder: &Path) {
    fs::write(folder.join("go"), "").unwrap();
}

fn code_that_the_command_got(folder: &Path) -> String {
    fs::read_to_string(folder.join("code")).unwrap()
}

fn run_that_waits_while(
    mac: &Mac,
    (names, service): (&[&str], &Service),
    happens: impl FnOnce(),
) -> Result<u8, Failure> {
    let folder = &mac.world.folder;
    let order = order_of(
        names_of(names),
        &script_that_waits_and_notes_the_code_of_a_request(folder, 7),
    );
    let sender = sender_to(service);
    thread::scope(|runs| {
        let run = runs.spawn(|| mac.run(order, sender));
        when(|| folder.join("started").exists() || run.is_finished());
        happens();
        let_the_command_go_on(folder);
        run.join().unwrap()
    })
}

fn of_an_added_key(name: &str) -> KeyOfALine {
    KeyOfALine {
        name: name.to_owned(),
        level: Some(Level::Open),
        by: Some(By::Added),
        account: None,
    }
}

fn mac_whose_vault_holds(names: &[&str], service: &Service) -> Mac {
    let entries: Vec<String> = names
        .iter()
        .map(|name| key_entry(name, &service.address("/v1/"), "bearer"))
        .collect();
    let mac = Mac::with_keys_of_the_vault(&entries);
    mac.world.start_agent_for(service);
    mac
}

fn open_the_keys_of_the_vault_by(name: &str, mac: &Mac) {
    mac.world.run(&order_of(names_of(&[name]), "true")).unwrap();
}

fn store_at(service: &Service) -> Fields {
    Fields {
        access_key_id: Some(String::from("AKIDEXAMPLE")),
        ..key_of("sigv4", "store", &service.address("/v1/"))
    }
}

fn signature_of_a_request_with(value: &str) -> String {
    let service = service(ok);
    let mac = Mac::new();
    mac.add(&store_at(&service), value).unwrap();
    let script = r#"curl -s -o /dev/null -H "authorization: AWS4-HMAC-SHA256 Credential=$TOKEN/20260101/auto/s3/aws4_request, SignedHeaders=host, Signature=00" "$ADDRESS/v1/models""#;

    let status = mac.run(order_of(names_of(&["store"]), script), sender_to(&service));

    assert_eq!(status.unwrap(), 0);
    value_sent_to(&service)
}

fn refusal_of(run: Result<u8, Failure>) -> Refused {
    match run {
        Err(Failure::Refused(refused)) => refused,
        other => panic!("the run was not refused for an added key: {other:?}"),
    }
}

fn name_without_a_key_of(run: Result<u8, Failure>) -> String {
    match run {
        Err(Failure::Asking(asking::Failure::Client(client::Failure::Refused(Why::NoKey {
            name,
        })))) => name,
        other => panic!("the run was not refused for want of a key: {other:?}"),
    }
}

#[test]
fn a_run_of_an_added_key_starts_with_a_closed_vault_and_without_a_person() {
    let service = service(ok);
    let mac = Mac::new();
    fs::write(mac.world.places().vault_file, "{").unwrap();
    mac.add(&bearer("records", &service.address("/v1/")), "the-value")
        .unwrap();

    let status = mac.run(sends_one_request(&["records"]), sender_to(&service));

    assert_eq!(status.unwrap(), 0);
    assert_eq!(value_sent_to(&service), "Bearer the-value");
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
    assert_eq!(
        mac.acts_of_the_helper(),
        ["make-asking-keys", "open", "open"]
    );
    assert_eq!(
        mac.world.first_lines().pop().unwrap().keys,
        [of_an_added_key("records")]
    );
}

#[test]
fn a_run_takes_the_added_key_of_its_environment_also_of_production() {
    let service = service(ok);
    let mac = Mac::new();
    let records = bearer("records", &service.address("/v1/"));
    mac.add(&of_the("production", records.clone()), "of-production")
        .unwrap();
    mac.add(&of_the("staging", records), "of-staging").unwrap();

    let status = mac.run(
        order_of(names_in("production", &["records"]), SENDS_ONE_REQUEST),
        sender_to(&service),
    );

    assert_eq!(status.unwrap(), 0);
    assert_eq!(value_sent_to(&service), "Bearer of-production");
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
}

#[test]
fn a_run_finds_a_key_right_after_its_add_and_leaves_the_keys_of_the_vault_as_they_were() {
    let service = service(ok);
    let address = service.address("/v1/");
    let mac = Mac::with_keys_of_the_vault(&[
        key_entry("open", &address, "bearer"),
        asked(&key_entry("asked", &address, "bearer")),
    ]);
    mac.world.set_key_minutes(120);
    mac.world.start_agent_for(&service);
    open_the_keys_of_the_vault_by("open", &mac);
    mac.world.set_minutes_after_the_start(55);
    open_the_keys_of_the_vault_by("asked", &mac);
    mac.world.set_minutes_after_the_start(60);
    fs::remove_file(mac.world.places().vault_file).unwrap();
    let before = mac.world.ask(&Ask::StateOfEachKey);

    mac.add(&bearer("fresh", &address), "first-value").unwrap();
    mac.add(&bearer("fresh", &address), "second-value").unwrap();
    let status = mac.run(sends_one_request(&["fresh"]), sender_to(&service));

    assert_eq!(status.unwrap(), 0);
    assert_eq!(value_sent_to(&service), "Bearer second-value");
    assert_eq!(mac.world.ask(&Ask::StateOfEachKey), before);
    assert_eq!(mac.world.prompts().len(), 2);
}

#[test]
fn an_added_key_is_taken_before_an_open_key_of_the_vault_with_its_name() {
    let service = service(ok);
    let mac = mac_whose_vault_holds(&["records"], &service);
    mac.world.run(&sends_one_request(&["records"])).unwrap();
    assert_eq!(
        value_sent_to(&service),
        format!("Bearer {}", value_of("records"))
    );
    mac.add(&bearer("records", &service.address("/v1/")), "added-value")
        .unwrap();

    let status = mac.run(sends_one_request(&["records"]), sender_to(&service));

    assert_eq!(status.unwrap(), 0);
    assert_eq!(value_sent_to(&service), "Bearer added-value");
    assert_eq!(mac.world.prompts().len(), 1);
}

#[test]
fn a_run_of_an_added_key_and_two_of_the_vault_asks_presence_once_for_the_first_of_the_vault() {
    let service = service(ok);
    let mac = mac_whose_vault_holds(&["second", "third"], &service);
    mac.add(&bearer("first", &service.address("/v1/")), "added-value")
        .unwrap();

    let status = mac.run(
        sends_one_request(&["first", "second", "third"]),
        sender_to(&service),
    );

    assert_eq!(status.unwrap(), 0);
    assert_eq!(value_sent_to(&service), "Bearer added-value");
    let prompts = mac.world.prompts();
    assert_eq!(prompts.len(), 1);
    assert!(prompts[0].contains("second"), "{prompts:?}");
    for unnamed in ["first", "third"] {
        assert!(!prompts[0].contains(unnamed), "{prompts:?}");
    }
    let keys = mac.world.first_lines().pop().unwrap().keys;
    assert_eq!(keys[0], of_an_added_key("first"));
    let of_the_vault: Vec<_> = keys[1..]
        .iter()
        .map(|key| (key.name.as_str(), key.by))
        .collect();
    assert_eq!(
        of_the_vault,
        [("second", Some(By::Window)), ("third", Some(By::Window))]
    );
    let state = client::state(&mac.world.places().socket).unwrap();
    assert!(matches!(state, State::Open { .. }));
}

#[test]
fn a_run_of_added_keys_before_and_after_then_asks_no_person() {
    let service = service(ok);
    let mac = Mac::new();
    for name in ["first", "second"] {
        mac.add(&bearer(name, &service.address("/v1/")), "the-value")
            .unwrap();
    }

    let status = mac.run(sends_one_request(&["first", "second"]), sender_to(&service));

    assert_eq!(status.unwrap(), 0);
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
    assert_eq!(
        mac.world.first_lines().pop().unwrap().keys,
        [of_an_added_key("first"), of_an_added_key("second")]
    );
}

#[test]
fn an_added_key_without_an_environment_is_not_taken_for_a_run_of_an_environment() {
    let service = service(ok);
    let mac = mac_whose_vault_holds(&["vaulted"], &service);
    let started = mac.world.folder.join("started");
    open_the_keys_of_the_vault_by("vaulted", &mac);
    mac.add(&bearer("plain", &service.address("/v1/")), "the-value")
        .unwrap();

    let failure = mac
        .run(
            marks(names_in("staging", &["plain"]), &started),
            sender_to(&service),
        )
        .unwrap_err();

    assert!(
        matches!(failure, Failure::NoKeyBesideAddedKeys { .. }),
        "{failure:?}"
    );
    assert!(!started.exists());
}

#[test]
fn a_run_of_an_added_key_starts_while_the_prompt_for_a_key_of_another_run_is_shown() {
    let service = service(ok);
    let address = service.address("/v1/");
    let mac = Mac::with_keys_of_the_vault(&[
        asked(&key_entry("asked", &address, "bearer")),
        key_entry("open", &address, "bearer"),
    ]);
    mac.world.start_agent_for(&service);
    open_the_keys_of_the_vault_by("open", &mac);
    mac.add(&bearer("records", &address), "the-value").unwrap();
    mac.world.hold_the_next_prompts();

    let ended_while_the_prompt_was_shown = thread::scope(|scope| {
        let asking = scope.spawn(|| mac.world.run(&order_of(names_of(&["asked"]), "true")));
        when(|| mac.world.prompts().len() == 2);
        let sender = sender_to(&service);
        let of_the_added_key = &mac;
        let run =
            scope.spawn(move || of_the_added_key.run(sends_one_request(&["records"]), sender));
        for _ in 0..TENTHS_OF_A_SECOND_FOR_A_RUN {
            if run.is_finished() {
                break;
            }
            thread::sleep(Duration::from_millis(100));
        }
        let ended = run.is_finished() && !asking.is_finished();
        mac.world.let_the_held_prompts_end();
        assert_eq!(run.join().unwrap().unwrap(), 0);
        assert_eq!(asking.join().unwrap().unwrap(), 0);
        ended
    });

    assert!(ended_while_the_prompt_was_shown);
    assert_eq!(value_sent_to(&service), "Bearer the-value");
}

#[test]
fn a_lock_takes_no_added_key_away() {
    let service = service(ok);
    let mac = mac_whose_vault_holds(&["open"], &service);
    open_the_keys_of_the_vault_by("open", &mac);
    mac.add(&bearer("records", &service.address("/v1/")), "the-value")
        .unwrap();
    client::lock(&mac.world.places().socket).unwrap();

    let status = mac.run(sends_one_request(&["records"]), sender_to(&service));

    assert_eq!(status.unwrap(), 0);
    assert_eq!(value_sent_to(&service), "Bearer the-value");
    assert_eq!(mac.world.prompts().len(), 1);
}

#[test]
fn the_requests_of_a_run_of_an_added_key_are_judged_as_those_of_an_open_key() {
    let service = service(ok);
    let mac = Mac::new();
    let folder = &mac.world.folder;
    mac.add(&bearer("records", &service.address("/v1/")), "the-value")
        .unwrap();
    let script = format!(
        r#"printf '%s' "$ADDRESS" > '{folder}/address'
code() {{ curl -s -o /dev/null -w '%{{http_code}}\n' -H "authorization: Bearer $1" "$ADDRESS$2" >> '{folder}/codes'; }}
code "$TOKEN" /v1/models
code another-token /v1/models
code "$TOKEN" /v2/a
exit 3"#,
        folder = folder.display()
    );

    let status = mac.run(
        order_of(names_of(&["records"]), &script),
        sender_to(&service),
    );

    assert_eq!(status.unwrap(), 3);
    assert_eq!(
        fs::read_to_string(folder.join("codes")).unwrap(),
        "200\n403\n403\n"
    );
    assert_eq!(value_sent_to(&service), "Bearer the-value");
    assert!(service.received_nothing());
    let address = fs::read_to_string(folder.join("address")).unwrap();
    assert!(TcpStream::connect(address.trim_start_matches("http://")).is_err());
    let end = mac.world.end_lines().pop().unwrap();
    assert_eq!((end.requests, end.status), (1, Some(3)));
}

#[test]
fn a_request_that_a_service_answers_with_429_goes_again_with_the_next_added_key() {
    let service = service(|request| {
        if request.header("authorization") == "Bearer of-the-first" {
            Reply::of(429, "slow down")
        } else {
            Reply::of(200, "ok")
        }
    });
    let mac = Mac::new();
    let address = service.address("/v1/");
    mac.add(&bearer("first", &address), "of-the-first").unwrap();
    mac.add(&bearer("second", &address), "of-the-second")
        .unwrap();

    let status = mac.run(sends_one_request(&["first", "second"]), sender_to(&service));

    assert_eq!(status.unwrap(), 0);
    assert_eq!(value_sent_to(&service), "Bearer of-the-first");
    assert_eq!(value_sent_to(&service), "Bearer of-the-second");
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
}

#[test]
fn a_request_of_a_run_of_an_added_key_of_sigv4_is_signed_with_its_identifier_and_its_value() {
    let signed = signature_of_a_request_with("the-value");
    let signed_with_another_value = signature_of_a_request_with("another-value");

    assert!(
        signed.starts_with("AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/"),
        "{signed}"
    );
    assert!(!signed.contains("the-value"));
    assert_ne!(signed, signed_with_another_value);
}

#[test]
fn an_added_key_that_ended_ends_the_run_before_a_person_is_asked_for_another_key() {
    let service = service(ok);
    let mac = mac_whose_vault_holds(&["second"], &service);
    mac.world.set_the_time(datetime!(2026-12-27 12:00 UTC));
    let first = until("2026-12-27", bearer("first", &service.address("/v1/")));
    mac.add(&first, "the-value").unwrap();
    mac.world.set_the_time(datetime!(2026-12-28 00:00 UTC));

    for names in [["first", "second"], ["second", "first"]] {
        let run = mac.run(sends_one_request(&names), sender_to(&service));

        assert!(
            matches!(refusal_of(run), Refused::Ended { .. }),
            "{names:?}"
        );
    }
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
}

#[test]
fn an_added_key_that_does_not_open_ends_the_run_before_a_person_is_asked_for_another_key() {
    let service = service(ok);
    let mac = mac_whose_vault_holds(&["second"], &service);
    mac.add(&bearer("first", &service.address("/v1/")), "the-value")
        .unwrap();
    mac.take_the_file_to_another_mac();

    for names in [["first", "second"], ["second", "first"]] {
        let run = mac.run(sends_one_request(&names), sender_to(&service));

        assert!(
            matches!(refusal_of(run), Refused::NotOpen { .. }),
            "{names:?}"
        );
    }
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
}

#[test]
fn a_key_of_which_a_field_was_changed_in_the_file_opens_for_no_run() {
    let changes = [
        (
            r#""scheme":"bearer","address":"https://localhost"#,
            r#""scheme":"bearer","address":"https://other.example.com"#,
            names_in("staging", &["records"]),
        ),
        (
            r#""name":"records""#,
            r#""name":"renamed""#,
            names_in("staging", &["renamed"]),
        ),
        (
            r#""environment":"staging""#,
            r#""environment":"development""#,
            names_in("development", &["records"]),
        ),
        (
            r#""scheme":"bearer""#,
            r#""scheme":"x-api-key""#,
            names_in("staging", &["records"]),
        ),
        (
            r#""accessKeyId":"AKIDEXAMPLE""#,
            r#""accessKeyId":"AKIDOTHER""#,
            names_of(&["store"]),
        ),
        (
            r#""until":"2999-12-31""#,
            r#""until":"2999-12-30""#,
            names_in("staging", &["records"]),
        ),
    ];
    for (from, to, names) in changes {
        let service = service(ok);
        let mac = Mac::new();
        let started = mac.world.folder.join("started");
        let records = bearer("records", &service.address("/v1/"));
        mac.add(
            &until("2999-12-31", of_the("staging", records)),
            "the-value",
        )
        .unwrap();
        mac.add(&store_at(&service), "the-value").unwrap();
        mac.change_the_file(from, to);

        let refused = refusal_of(mac.run(marks(names, &started), sender_to(&service)));

        assert!(matches!(refused, Refused::NotOpen { .. }), "{from}");
        assert!(!refused.is_of_the_form_of_the_run());
        assert!(refused.to_string().contains("열리지 않습니다"));
        assert!(!started.exists());
    }
}

#[test]
fn a_changed_address_gets_no_request() {
    let other = service(ok);
    let service = service(ok);
    let mac = Mac::new();
    mac.add(&bearer("records", &service.address("/v1/")), "the-value")
        .unwrap();
    mac.change_the_file(&service.host(), &other.host());

    let run = mac.run(sends_one_request(&["records"]), sender_to(&other));

    assert!(matches!(refusal_of(run), Refused::NotOpen { .. }));
    assert!(service.received_nothing() && other.received_nothing());
}

#[test]
fn the_file_of_another_mac_opens_for_no_run() {
    let service = service(ok);
    let mac = Mac::new();
    let started = mac.world.folder.join("started");
    mac.add(&bearer("records", &service.address("/v1/")), "the-value")
        .unwrap();
    mac.take_the_file_to_another_mac();

    let run = mac.run(marks(names_of(&["records"]), &started), sender_to(&service));

    let refused = refusal_of(run);
    assert!(matches!(refused, Refused::NotOpen { .. }));
    assert!(!refused.is_of_the_form_of_the_run());
    assert!(!started.exists());
}

#[test]
fn a_file_that_is_not_of_the_form_stops_no_run_of_a_key_of_the_vault() {
    let service = service(ok);
    let mac = mac_whose_vault_holds(&["vaulted"], &service);
    fs::write(mac.file(), "{").unwrap();

    let status = mac.run(sends_one_request(&["vaulted"]), sender_to(&service));

    assert_eq!(status.unwrap(), 0);
    assert_eq!(
        value_sent_to(&service),
        format!("Bearer {}", value_of("vaulted"))
    );
}

#[test]
fn a_key_that_is_not_of_the_form_is_no_added_key_and_stays_in_the_file() {
    let service = service(ok);
    let address = service.address("/v1/");
    let mac = mac_whose_vault_holds(&["vaulted"], &service);
    mac.add(&bearer("first", &address), "the-value").unwrap();
    let written = |name: &str, scheme: &str, address: &str| {
        format!(
            r#"{{"name":{name},"environment":null,"scheme":"{scheme}","address":"{address}","accessKeyId":null,"until":null,"added":"2026-01-01","sealed":"AQ=="}}"#
        )
    };
    let not_of_the_form = [
        written("1", "bearer", &address),
        written(r#""second""#, "basic", &address),
        written(r#""third""#, "bearer", "http://localhost:1/v1/"),
    ];
    mac.put_into_the_file(&not_of_the_form);

    let first = mac.run(sends_one_request(&["first"]), sender_to(&service));
    assert_eq!(first.unwrap(), 0);
    assert_eq!(value_sent_to(&service), "Bearer the-value");
    for name in ["second", "third"] {
        let run = mac.run(sends_one_request(&[name]), sender_to(&service));
        assert_eq!(name_without_a_key_of(run), name);
    }
    assert!(mac.world.prompts()[0].contains("second"));
    let stood = mac.stand(names_of(&["first"]), sender_to(&service));
    stood.until_it_stands();
    assert_eq!(stood.send_with_the_token("/v1/models").unwrap().status, 200);
    assert_eq!(value_sent_to(&service), "Bearer the-value");
    drop(stood);
    let of_the_second = mac
        .stand(names_of(&["second"]), sender_to(&service))
        .ended();
    assert!(matches!(
        of_the_second,
        Failure::Asking(asking::Failure::Client(client::Failure::Refused(_)))
    ));
    let lines = mac.lines_of_the_added_keys(mac.world.now());
    assert_eq!(lines.len(), 1);
    assert!(lines[0].starts_with("first"));

    mac.add(&bearer("fourth", &address), "the-value").unwrap();
    mac.remove("first", None).unwrap();

    assert_eq!(mac.labels_in_the_file(), ["fourth"]);
    let text = mac.text_of_the_file();
    for kept in not_of_the_form {
        assert!(text.contains(&kept), "{kept}");
    }
}

#[test]
fn an_add_of_a_name_and_an_environment_that_a_key_has_takes_its_place() {
    let service = service(ok);
    let mac = Mac::new();
    let records = of_the("staging", bearer("records", &service.address("/v1/")));
    mac.add(&records, "first").unwrap();

    let line = mac.add(&records, "second").unwrap();

    assert!(line.contains(WORDS_OF_A_REPLACED_KEY), "{line}");
    assert_eq!(mac.labels_in_the_file(), ["records (staging)"]);
    let status = mac.run(
        order_of(names_in("staging", &["records"]), SENDS_ONE_REQUEST),
        sender_to(&service),
    );
    assert_eq!(status.unwrap(), 0);
    assert_eq!(value_sent_to(&service), "Bearer second");
}

#[test]
fn a_name_has_a_key_of_its_own_for_each_environment_and_for_none() {
    let mac = Mac::new();
    let seen = mac.world.folder.join("seen");
    let script = format!(r#"printf '%s ' "$VALUE" >> '{}'"#, seen.display());
    mac.add(&of_the("staging", a_value("records")), "of-staging")
        .unwrap();

    let first_of_development = mac
        .add(&of_the("development", a_value("records")), "of-development")
        .unwrap();
    let first_without = mac.add(&a_value("records"), "of-none").unwrap();

    assert!(!first_of_development.contains(WORDS_OF_A_REPLACED_KEY));
    assert!(!first_without.contains(WORDS_OF_A_REPLACED_KEY));
    assert_eq!(mac.labels_in_the_file().len(), 3);
    for names in [
        names_in("staging", &["records"]),
        names_in("development", &["records"]),
        names_of(&["records"]),
    ] {
        let (status, _told) = mac.run_of_a_value(&order_of_a_value(names, "VALUE", &script));
        assert_eq!(status.unwrap(), 0);
    }
    assert_eq!(
        fs::read_to_string(seen).unwrap(),
        "of-staging of-development of-none "
    );
}

#[test]
fn a_removed_key_is_asked_for_as_a_key_of_the_vault_again() {
    let service = service(ok);
    let address = service.address("/v1/");
    let mac = Mac::with_keys_of_the_vault(&[key_entry_in("staging", "records", &address)]);
    mac.world.start_agent_for(&service);
    mac.add(
        &of_the("staging", bearer("records", &address)),
        "added-value",
    )
    .unwrap();
    mac.add(
        &of_the("development", bearer("records", &address)),
        "added-value",
    )
    .unwrap();

    let line = mac.remove("records", Some("staging")).unwrap();

    assert!(line.contains("records") && line.contains("staging"));
    assert_eq!(mac.labels_in_the_file(), ["records (development)"]);
    let status = mac.run(
        order_of(names_in("staging", &["records"]), SENDS_ONE_REQUEST),
        sender_to(&service),
    );
    assert_eq!(status.unwrap(), 0);
    assert_eq!(
        value_sent_to(&service),
        format!("Bearer {}", value_in("staging", "records"))
    );
    assert_eq!(mac.world.prompts().len(), 1);
}

#[test]
fn a_refusal_for_want_of_a_key_names_the_environments_under_which_the_name_is_an_added_key() {
    let service = service(ok);
    let mac = mac_whose_vault_holds(&["vaulted"], &service);
    let started = mac.world.folder.join("started");
    mac.add(
        &of_the("staging", bearer("records", &service.address("/v1/"))),
        "the-value",
    )
    .unwrap();

    let failure = mac
        .run(marks(names_of(&["records"]), &started), sender_to(&service))
        .unwrap_err();

    assert!(matches!(failure, Failure::NoKeyBesideAddedKeys { .. }));
    let message = failure.to_string();
    assert!(message.contains("records") && message.contains("staging"));
    assert!(!started.exists());
}

#[test]
fn a_run_of_added_keys_goes_on_through_a_lock_the_end_of_the_window_and_a_locked_screen() {
    let events: [fn(&Mac); 3] = [
        |mac| client::lock(&mac.world.places().socket).unwrap(),
        |mac| mac.world.set_minutes_after_the_start(48 * 60),
        |mac| mac.screen.locks(),
    ];
    for event in events {
        let service = service(ok);
        let mac = mac_whose_vault_holds(&["open"], &service);
        open_the_keys_of_the_vault_by("open", &mac);
        mac.add(&bearer("records", &service.address("/v1/")), "the-value")
            .unwrap();

        let status = run_that_waits_while(&mac, (&["records"], &service), || event(&mac));

        assert_eq!(status.unwrap(), 7);
        assert_eq!(code_that_the_command_got(&mac.world.folder), "200");
        assert_eq!(value_sent_to(&service), "Bearer the-value");
    }
}

#[test]
fn a_lock_ends_a_run_that_also_names_a_key_of_the_vault_as_a_run_of_that_key_alone() {
    let codes: Vec<String> = [vec!["first", "second"], vec!["second"]]
        .iter()
        .map(|names| {
            let service = service(ok);
            let mac = mac_whose_vault_holds(&["second"], &service);
            mac.add(&bearer("first", &service.address("/v1/")), "the-value")
                .unwrap();

            let status = run_that_waits_while(&mac, (names, &service), || {
                client::lock(&mac.world.places().socket).unwrap();
            });

            assert_eq!(status.unwrap(), 7);
            assert!(service.received_nothing());
            code_that_the_command_got(&mac.world.folder)
        })
        .collect();

    assert_ne!(codes[0], "200");
    assert_eq!(codes[0], codes[1]);
}

#[test]
fn an_added_key_is_not_opened_while_the_screen_is_locked() {
    let service = service(ok);
    let mac = Mac::new();
    let started = mac.world.folder.join("started");
    mac.add(&bearer("records", &service.address("/v1/")), "the-value")
        .unwrap();
    mac.screen.locks();

    let run = mac.run(marks(names_of(&["records"]), &started), sender_to(&service));
    let stood = mac.stand(names_of(&["records"]), sender_to(&service));
    let address = stood.address();
    let of_the_standing = stood.ended();

    for refused in [refusal_of(run), refusal_of(Err(of_the_standing))] {
        assert!(matches!(refused, Refused::ScreenLocked { .. }));
        assert!(!refused.is_of_the_form_of_the_run());
        assert!(refused.to_string().contains("화면이 잠겨"));
    }
    assert!(!started.exists());
    assert!(TcpStream::connect(address).is_err());
}

#[test]
fn an_added_key_is_used_on_the_day_of_its_end_and_not_on_the_day_after() {
    let service = service(ok);
    let mac = Mac::new();
    let started = mac.world.folder.join("started");
    mac.world.set_the_time(datetime!(2026-12-27 12:00 UTC));
    let records = until("2026-12-27", bearer("records", &service.address("/v1/")));
    mac.add(&records, "the-value").unwrap();

    mac.world.set_the_time(datetime!(2026-12-27 23:59 UTC));
    let on_the_day = mac.run(marks(names_of(&["records"]), &started), sender_to(&service));
    mac.world.set_the_time(datetime!(2026-12-28 00:00 UTC));
    let after = mac.run(sends_one_request(&["records"]), sender_to(&service));
    let of_the_standing = mac
        .stand(names_of(&["records"]), sender_to(&service))
        .ended();

    assert_eq!(on_the_day.unwrap(), 0);
    assert!(started.exists());
    for refused in [refusal_of(after), refusal_of(Err(of_the_standing))] {
        assert!(matches!(refused, Refused::Ended { .. }));
        assert!(!refused.is_of_the_form_of_the_run());
        let message = refused.to_string();
        for word in ["records", "2026-12-27", "vault key add"] {
            assert!(message.contains(word), "{word} in {message}");
        }
    }
    assert!(service.received_nothing());
}

#[test]
fn a_run_and_a_standing_address_that_go_on_past_the_end_send_no_further_request() {
    let service = service(ok);
    let mac = Mac::new();
    mac.world.set_the_time(datetime!(2026-12-27 23:59 UTC));
    let records = until("2026-12-27", bearer("records", &service.address("/v1/")));
    mac.add(&records, "the-value").unwrap();
    let stood = mac.stand(names_of(&["records"]), sender_to(&service));
    stood.until_it_stands();
    assert_eq!(stood.send_with_the_token("/v1/models").unwrap().status, 200);
    assert_eq!(value_sent_to(&service), "Bearer the-value");

    let status = run_that_waits_while(&mac, (&["records"], &service), || {
        mac.world.set_the_time(datetime!(2026-12-28 00:00 UTC));
    });
    let at_the_standing_address = stood.send_with_the_token("/v1/models").unwrap();

    assert_eq!(status.unwrap(), 7);
    assert_eq!(code_that_the_command_got(&mac.world.folder), "403");
    assert_eq!(at_the_standing_address.status, 403);
    assert!(service.received_nothing());
}

#[test]
fn an_answer_that_began_before_the_end_of_the_key_is_finished() {
    let service = service(|_request| Reply {
        status: 200,
        headers: Vec::new(),
        parts: vec![b"began ".to_vec(), b"and ended".to_vec()],
        pause: Duration::from_millis(500),
    });
    let mac = Mac::new();
    let body = mac.world.folder.join("body");
    mac.world.set_the_time(datetime!(2026-12-27 23:59 UTC));
    let records = until("2026-12-27", bearer("records", &service.address("/v1/")));
    mac.add(&records, "the-value").unwrap();
    let script = format!(
        r#"curl -s -H "authorization: Bearer $TOKEN" "$ADDRESS/v1/models" > '{}'"#,
        body.display()
    );
    let order = order_of(names_of(&["records"]), &script);
    let sender = sender_to(&service);

    let status = thread::scope(|runs| {
        let run = runs.spawn(|| mac.run(order, sender));
        assert_eq!(value_sent_to(&service), "Bearer the-value");
        mac.world.set_the_time(datetime!(2026-12-28 00:00 UTC));
        run.join().unwrap()
    });

    assert_eq!(status.unwrap(), 0);
    assert_eq!(fs::read_to_string(body).unwrap(), "began and ended");
}

#[test]
fn a_key_without_a_day_of_its_end_has_none() {
    let service = service(ok);
    let mac = Mac::new();
    mac.add(&bearer("records", &service.address("/v1/")), "the-value")
        .unwrap();
    mac.set_days_after_the_start(400);

    let status = mac.run(sends_one_request(&["records"]), sender_to(&service));

    assert_eq!(status.unwrap(), 0);
    assert_eq!(value_sent_to(&service), "Bearer the-value");
}

#[test]
fn a_refused_run_of_an_added_key_leaves_a_line_with_the_word_of_its_refusal() {
    let service = service(ok);
    let address = service.address("/v1/");
    let mac = Mac::new();
    mac.world.set_the_time(datetime!(2026-12-26 12:00 UTC));
    mac.add(&until("2026-12-26", bearer("ended", &address)), "the-value")
        .unwrap();
    mac.add(&bearer("changed", &address), "the-value").unwrap();
    mac.add(&bearer("records", &address), "the-value").unwrap();
    mac.change_the_file(r#""name":"changed""#, r#""name":"other""#);
    mac.world.set_the_time(datetime!(2026-12-27 12:00 UTC));
    let curl = |name: &str| Order {
        command: vec![String::from("/usr/bin/curl")],
        ..sends_one_request(&[name])
    };
    let curl_with_one_variable = |name: &str| vault_key::added_run::OrderOfAValue {
        names: names_of(&[name]),
        variable: String::from("VALUE"),
        command: vec![String::from("/usr/bin/curl")],
    };

    mac.run(curl("ended"), sender_to(&service)).unwrap_err();
    mac.run(curl("other"), sender_to(&service)).unwrap_err();
    mac.screen.locks();
    mac.run(curl("records"), sender_to(&service)).unwrap_err();
    mac.screen.unlocks();
    let of_a_service = mac.run_of_a_value(&curl_with_one_variable("records")).0;
    let of_no_added_key = mac.run_of_a_value(&curl_with_one_variable("mistyped")).0;

    assert!(refusal_of(of_a_service).is_of_the_form_of_the_run());
    assert!(refusal_of(of_no_added_key).is_of_the_form_of_the_run());
    let lines = mac.world.first_lines();
    let words: Vec<Option<Refusal>> = lines.iter().map(|line| line.refused).collect();
    assert_eq!(
        words,
        [
            Some(Refusal::AddedKeyEnded),
            Some(Refusal::AddedKeyNotOpen),
            Some(Refusal::ScreenLocked),
            Some(Refusal::FormNotOfTheScheme),
            Some(Refusal::NoAddedKey),
        ]
    );
    for (line, name) in lines
        .iter()
        .zip(["ended", "other", "records", "records", "mistyped"])
    {
        let of_the_refused_key = KeyOfALine {
            name: name.to_owned(),
            level: None,
            by: None,
            account: None,
        };
        assert_eq!(line.keys, [of_the_refused_key]);
        assert_eq!(line.program.as_deref(), Some("curl"));
    }
    assert!(service.received_nothing());
}

#[test]
fn the_line_of_a_run_holds_an_added_key_as_open_and_added_also_after_a_code_opened_the_vault() {
    let service = service(ok);
    let mac =
        Mac::with_keys_of_the_vault(&[key_entry("vaulted", &service.address("/v1/"), "bearer")]);
    mac.world.start_holding(sender_to(&service));
    mac.add(&bearer("records", &service.address("/v1/")), "the-value")
        .unwrap();

    let status = mac.run(sends_one_request(&["records"]), sender_to(&service));

    assert_eq!(status.unwrap(), 0);
    assert_eq!(value_sent_to(&service), "Bearer the-value");
    let line = mac.world.first_lines().pop().unwrap();
    assert_eq!(line.keys, [of_an_added_key("records")]);
    assert_eq!(line.refused, None);
}

#[test]
fn the_line_of_a_run_holds_a_key_of_the_scheme_variable_as_added_as_a_value() {
    let mac = Mac::new();
    mac.add(&a_value("database"), "the-address").unwrap();

    let (status, told) = mac.run_of_a_value(&order_of_a_value(
        names_of(&["database"]),
        "DATABASE_URL",
        "exit 7",
    ));

    assert_eq!(status.unwrap(), 7);
    assert_eq!(told, Vec::<String>::new());
    let as_a_value = KeyOfALine {
        name: String::from("database"),
        level: Some(Level::Open),
        by: Some(By::AddedAsAValue),
        account: None,
    };
    assert_eq!(mac.world.first_lines().pop().unwrap().keys, [as_a_value]);
    let end = mac.world.end_lines().pop().unwrap();
    assert_eq!((end.requests, end.status), (0, Some(7)));
    assert!(!mac
        .world
        .lines_of_the_record()
        .concat()
        .contains("the-address"));
}
