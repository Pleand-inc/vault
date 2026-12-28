#![cfg(test)]

use crate::mac_with_added_keys::{
    a_value, bearer, key_of, of_the, order_of_a_value, script_that_marks, until, written_key, Mac,
};
use crate::support::names_of;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fs;
use time::macros::datetime;
use vault_key::added_keys::{self, Fields};
use vault_key::adding::Failure;
use vault_key::escapes::hex_of;
use vault_key::record::{ActOnAnAddedKey, LineOfAnAddedKey};

const ADDRESS: &str = "https://api.example.com/v1";
const WORDS_OF_A_REPLACED_KEY: &str = "바꿨습니다";
const WORD_OF_AN_ENDED_KEY: &str = "끝남";

fn parts_of_the_base64_of(value: &str) -> Vec<String> {
    (0..3)
        .map(|shift| {
            let shifted = [vec![0_u8; shift], value.as_bytes().to_vec()].concat();
            let encoded = STANDARD.encode(&shifted);
            let start = if shift == 0 { 0 } else { 4 };
            let end = shifted.len() / 3 * 4;
            encoded.chars().take(end).skip(start).collect()
        })
        .collect()
}

fn sigv4(name: &str) -> Fields {
    Fields {
        access_key_id: Some(String::from("AKIDEXAMPLE")),
        ..key_of("sigv4", name, ADDRESS)
    }
}

fn mac_with_a_full_file(day_of_the_end_of_one: Option<&str>) -> Mac {
    let mac = Mac::new();
    mac.add(&a_value("held"), "the-value").unwrap();
    let mut written: Vec<String> = (0..254)
        .map(|number| written_key(&format!("key-{number}"), None))
        .collect();
    written.push(written_key("old", day_of_the_end_of_one));
    mac.put_into_the_file(&written);
    mac
}

#[test]
fn the_first_add_makes_the_one_key_of_the_mac_that_asks_no_person() {
    let mac = Mac::new();

    mac.add(&a_value("first"), "one").unwrap();
    mac.add(&a_value("second"), "two").unwrap();

    assert_eq!(
        mac.acts_of_the_helper(),
        ["make-asking-keys", "open", "open"]
    );
    assert_eq!(mac.value_that_opens("first", None).as_deref(), Some("one"));
    assert_eq!(mac.value_that_opens("second", None).as_deref(), Some("two"));
}

#[test]
fn the_file_holds_the_fields_of_a_key_and_its_value_in_no_encoding() {
    let mac = Mac::new();
    mac.world.set_the_time(datetime!(2026-12-27 09:00 UTC));

    mac.add(&of_the("staging", bearer("records", ADDRESS)), "the-value")
        .unwrap();

    let text = mac.text_of_the_file();
    for word in ["records", "staging", "bearer", ADDRESS, "2026-12-27"] {
        assert!(text.contains(word), "{word}");
    }
    let hexadecimal = hex_of(b"the-value");
    let encodings = [
        vec![
            String::from("the-value"),
            hexadecimal.to_uppercase(),
            hexadecimal,
        ],
        parts_of_the_base64_of("the-value"),
    ]
    .concat();
    for encoded in encodings {
        assert!(!text.contains(&encoded), "{encoded}");
    }
}

#[test]
fn a_key_may_end_today_in_utc_and_not_before() {
    let mac = Mac::new();
    mac.world.set_the_time(datetime!(2026-12-27 12:00 UTC));

    mac.add(&until("2026-12-27", a_value("today")), "the-value")
        .unwrap();
    let failure = mac
        .add(&until("2026-12-26", a_value("yesterday")), "the-value")
        .unwrap_err();

    assert!(failure.is_a_misuse());
    assert!(failure.to_string().contains("2026-12-26"));
    assert_eq!(mac.labels_in_the_file(), ["today"]);
}

#[test]
fn a_value_that_cannot_be_taken_is_refused_with_what_it_is_and_no_part_of_it() {
    let mac = Mac::new();
    let too_long = "long".repeat(2048) + "!";
    let refused: [(&[u8], &str); 5] = [
        (b"", "비어"),
        (b"\n", "비어"),
        (too_long.as_bytes(), "너무 깁니다"),
        (b"caf\xff", "UTF-8"),
        (b"nul\0inside", "받지 않는 문자"),
    ];

    for (input, words) in refused {
        let failure = mac
            .add_the_bytes(&a_value("signer"), input)
            .unwrap_err()
            .to_string();

        assert!(failure.contains(words), "{failure}");
        for part in ["long", "caf", "nul", "inside"] {
            assert!(!failure.contains(part), "{failure}");
        }
    }
    assert!(!mac.file().exists());
}

#[test]
fn a_value_with_a_control_character_is_refused_for_each_scheme_of_a_service() {
    let mac = Mac::new();
    let of_each_scheme = [
        key_of("x-api-key", "records", ADDRESS),
        key_of("apikey-and-bearer", "records", ADDRESS),
        sigv4("records"),
        bearer("records", ADDRESS),
    ];

    for fields in of_each_scheme {
        for input in ["two\nlines", "carriage\rreturn", "escape\u{1b}character"] {
            let failure = mac.add(&fields, input).unwrap_err();

            assert!(!failure.is_a_misuse());
            let message = failure.to_string();
            assert!(message.contains("받지 않는 문자"), "{message}");
            assert!(message.contains(fields.scheme.name()), "{message}");
            for part in ["two", "lines", "carriage", "escape"] {
                assert!(!message.contains(part), "{message}");
            }
        }
    }
    assert!(!mac.file().exists());
}

#[test]
fn the_longest_value_has_8192_bytes() {
    let mac = Mac::new();
    let longest = "v".repeat(8192);

    mac.add(&a_value("signer"), &format!("{longest}\n"))
        .unwrap();

    assert_eq!(mac.value_that_opens("signer", None), Some(longest));
}

#[test]
fn a_value_of_the_scheme_variable_keeps_its_lines() {
    let mac = Mac::new();
    let seen = mac.world.folder.join("seen");
    mac.add(&a_value("signer"), "one\ntwo\nthree\n").unwrap();

    let script = format!(r#"printf '%s' "$VALUE" > '{}'"#, seen.display());
    let (status, _told) =
        mac.run_of_a_value(&order_of_a_value(names_of(&["signer"]), "VALUE", &script));

    assert_eq!(status.unwrap(), 0);
    assert_eq!(fs::read_to_string(seen).unwrap(), "one\ntwo\nthree");
}

#[test]
fn an_add_to_a_file_of_another_mac_ends_with_the_path_of_the_file() {
    let mac = Mac::new();
    mac.add(&a_value("first"), "the-value").unwrap();
    mac.take_the_file_to_another_mac();
    let before = mac.text_of_the_file();

    let failure = mac.add(&a_value("second"), "the-value").unwrap_err();

    assert!(matches!(failure, Failure::MacDoesNotOpen { .. }));
    assert!(!failure.is_a_misuse());
    assert!(failure
        .to_string()
        .contains(&mac.file().display().to_string()));
    assert_eq!(mac.text_of_the_file(), before);
}

#[test]
fn an_add_on_a_mac_that_makes_no_key_writes_no_file() {
    let mac = Mac::new();
    mac.makes_no_key();

    let failure = mac.add(&a_value("first"), "the-value").unwrap_err();

    assert!(matches!(failure, Failure::MacDoesNotOpen { .. }));
    assert!(failure.to_string().contains("열지 못합니다"));
    let path = mac.file().display().to_string();
    assert!(failure.to_string().contains(&path), "{failure}");
    assert!(!mac.file().exists());
}

#[test]
fn an_add_while_the_screen_is_locked_says_so_and_writes_nothing() {
    let mac = Mac::new();
    mac.add(&a_value("first"), "the-value").unwrap();
    let before = mac.text_of_the_file();
    mac.screen.locks();

    let failure = mac.add(&a_value("second"), "the-value").unwrap_err();

    assert!(matches!(failure, Failure::ScreenLocked));
    assert!(!failure.is_a_misuse());
    assert!(failure.to_string().contains("화면이 잠겨"));
    assert_eq!(mac.text_of_the_file(), before);
}

#[test]
fn a_write_that_fails_leaves_the_old_file_and_its_keys() {
    let mac = Mac::new();
    let started = mac.world.folder.join("started");
    mac.add(&a_value("third"), "the-value").unwrap();
    let before = mac.text_of_the_file();
    mac.keep_the_file_from_being_replaced();

    let added = mac.add(&a_value("first"), "the-value").unwrap_err();
    let removed = mac.remove("third", None).unwrap_err();

    for failure in [added, removed] {
        assert!(matches!(
            failure,
            Failure::File {
                cause: added_keys::Failure::NotWritten(_),
                ..
            }
        ));
        assert!(!failure.is_a_misuse());
    }
    assert_eq!(mac.text_of_the_file(), before);
    mac.let_the_file_be_replaced();
    let (status, _told) = mac.run_of_a_value(&order_of_a_value(
        names_of(&["third"]),
        "VALUE",
        &script_that_marks(&started),
    ));
    assert_eq!(status.unwrap(), 0);
    assert!(started.exists());
}

#[test]
fn an_add_and_a_removal_of_a_file_that_is_not_of_the_form_name_its_path() {
    let mac = Mac::new();
    fs::write(mac.file(), "{").unwrap();

    let added = mac.add(&a_value("first"), "the-value").unwrap_err();
    let removed = mac.remove("first", None).unwrap_err();

    for failure in [added, removed] {
        assert!(!failure.is_a_misuse());
        assert!(failure
            .to_string()
            .contains(&mac.file().display().to_string()));
    }
    assert_eq!(mac.text_of_the_file(), "{");
    assert_eq!(
        mac.lines_of_the_added_keys(mac.world.now()),
        ["이 Mac 에 넣은 키가 없습니다."]
    );
}

#[test]
fn a_full_file_takes_no_new_name_and_still_takes_the_place_of_a_key() {
    let mac = mac_with_a_full_file(None);
    let before = mac.text_of_the_file();

    let failure = mac.add(&a_value("new"), "the-value").unwrap_err();

    assert!(matches!(failure, Failure::Full));
    assert!(!failure.is_a_misuse());
    let message = failure.to_string();
    assert!(message.contains("vault key list") && message.contains("vault key remove"));
    assert_eq!(mac.text_of_the_file(), before);
    let line = mac.add(&a_value("held"), "another").unwrap();
    assert!(line.contains(WORDS_OF_A_REPLACED_KEY));
    assert_eq!(mac.labels_in_the_file().len(), 256);
}

#[test]
fn a_full_file_with_a_key_that_ended_40_days_ago_takes_a_new_name_in_its_place() {
    let mac = Mac::new();
    let day = mac.day_before(40);
    drop(mac);
    let mac = mac_with_a_full_file(Some(&day));

    mac.add(&a_value("new"), "the-value").unwrap();

    let labels = mac.labels_in_the_file();
    assert_eq!(labels.len(), 256);
    assert!(labels.contains(&String::from("new")));
    assert!(!labels.contains(&String::from("old")));
}

#[test]
fn an_add_and_a_removal_take_out_a_key_that_ended_30_days_ago_and_leave_no_line_for_it() {
    for removes in [false, true] {
        let mac = Mac::new();
        mac.add(&a_value("held"), "the-value").unwrap();
        mac.put_into_the_file(&[
            written_key("thirty", Some(&mac.day_before(30))),
            written_key("twenty-nine", Some(&mac.day_before(29))),
        ]);

        if removes {
            mac.remove("held", None).unwrap();
        } else {
            mac.add(&a_value("another"), "the-value").unwrap();
        }

        let labels = mac.labels_in_the_file();
        assert!(labels.contains(&String::from("twenty-nine")));
        assert!(!labels.contains(&String::from("thirty")));
        assert_eq!(mac.world.lines_of_the_record().len(), 2);
    }
}

#[test]
fn a_key_that_ended_a_year_ago_stays_while_nothing_is_added_or_removed() {
    let mac = Mac::new();
    let started = mac.world.folder.join("started");
    mac.add(&a_value("held"), "the-value").unwrap();
    mac.put_into_the_file(&[written_key("old", Some(&mac.day_before(365)))]);
    let before = mac.text_of_the_file();

    let lines = mac.lines_of_the_added_keys(mac.world.now());
    let (status, _told) = mac.run_of_a_value(&order_of_a_value(
        names_of(&["held"]),
        "VALUE",
        &script_that_marks(&started),
    ));

    assert_eq!(status.unwrap(), 0);
    assert_eq!(mac.text_of_the_file(), before);
    let of_the_old = lines.iter().find(|line| line.starts_with("old")).unwrap();
    assert!(of_the_old.contains(WORD_OF_AN_ENDED_KEY));
}

#[test]
fn the_added_keys_are_listed_by_name_and_environment_without_a_value_and_without_the_helper() {
    let mac = Mac::new();
    mac.world.set_the_time(datetime!(2026-12-01 10:00 UTC));
    let ended = until("2026-12-26", of_the("staging", bearer("records", ADDRESS)));
    mac.add(&ended, "the-value").unwrap();
    let ends_tomorrow = until("2026-12-28", a_value("database"));
    mac.add(&ends_tomorrow, "the-value").unwrap();
    mac.add(
        &of_the("development", bearer("records", ADDRESS)),
        "the-value",
    )
    .unwrap();
    mac.world.set_the_time(datetime!(2026-12-27 10:00 UTC));
    fs::remove_file(mac.helper().program).unwrap();

    let lines = mac.lines_of_the_added_keys(mac.world.now());

    assert_eq!(lines.len(), 3);
    assert!(lines[0].starts_with("database"), "{}", lines[0]);
    for word in ["variable", "2026-12-28"] {
        assert!(lines[0].contains(word), "{word} in {}", lines[0]);
    }
    assert!(!lines[0].contains(WORD_OF_AN_ENDED_KEY), "{}", lines[0]);
    assert!(lines[1].starts_with("records (development)"));
    assert!(!lines[1].contains(WORD_OF_AN_ENDED_KEY));
    for word in [
        "records (staging)",
        "bearer",
        "api.example.com",
        "2026-12-01",
        "2026-12-26",
        WORD_OF_AN_ENDED_KEY,
    ] {
        assert!(lines[2].contains(word), "{word} in {}", lines[2]);
    }
    assert!(!lines.concat().contains("the-value"));
}

#[test]
fn a_removal_without_an_environment_takes_the_key_that_has_none() {
    let mac = Mac::new();
    mac.add(&a_value("records"), "the-value").unwrap();
    mac.add(&of_the("staging", a_value("records")), "the-value")
        .unwrap();

    let line = mac.remove("records", None).unwrap();

    assert!(line.contains("records") && !line.contains("staging"));
    assert_eq!(mac.labels_in_the_file(), ["records (staging)"]);
}

#[test]
fn a_removal_of_a_name_that_no_added_key_has_names_the_environments_of_that_name() {
    let mac = Mac::new();
    mac.add(&of_the("staging", a_value("records")), "the-value")
        .unwrap();
    mac.add(&of_the("development", a_value("records")), "the-value")
        .unwrap();
    let before = mac.text_of_the_file();

    let failure = mac.remove("records", None).unwrap_err();

    assert!(!failure.is_a_misuse());
    let message = failure.to_string();
    assert!(message.contains("staging") && message.contains("development"));
    assert_eq!(mac.text_of_the_file(), before);
}

#[test]
fn an_add_and_a_removal_each_leave_a_line_without_a_value() {
    let mac = Mac::new();
    mac.world.set_the_time(datetime!(2026-12-27 09:00 UTC));
    let records = of_the("staging", bearer("records", ADDRESS));

    mac.adder_started_by(Some("/usr/local/bin/claude"))
        .add(&records, &mut "the-value".as_bytes())
        .unwrap();
    mac.adder_started_by(Some("/usr/local/bin/claude"))
        .keys
        .remove(&vault_key::adding::Named {
            name: String::from("records"),
            environment: Some(String::from("staging")),
        })
        .unwrap();
    mac.add(&a_value("plain"), "the-value").unwrap();

    let line_of = |act, id: &str| LineOfAnAddedKey {
        id: id.to_owned(),
        time: String::from("2026-12-27T09:00:00Z"),
        act,
        name: String::from("records"),
        environment: Some(String::from("staging")),
        scheme: String::from("bearer"),
        program: Some(String::from("claude")),
    };
    let lines = mac.lines_of_its_adds_and_removals();
    assert_eq!(lines.len(), 3);
    for line in &lines {
        assert_eq!(line.id.len(), 16);
        assert!(line.id.chars().all(|digit| digit.is_ascii_hexdigit()));
    }
    assert_eq!(lines[0], line_of(ActOnAnAddedKey::Add, &lines[0].id));
    assert_eq!(lines[1], line_of(ActOnAnAddedKey::Remove, &lines[1].id));
    let written = mac.world.lines_of_the_record();
    assert!(written[2].contains(r#""name":"plain""#));
    assert!(written[2].contains(r#""environment":null"#));
    assert!(written[2].contains(r#""program":null"#));
    assert!(!written.concat().contains("the-value"));
}

#[test]
fn an_add_and_a_removal_change_nothing_when_the_record_cannot_be_written() {
    let mac = Mac::new();
    mac.add(&a_value("held"), "the-value").unwrap();
    let before = mac.text_of_the_file();
    let record_file = mac.world.places().record_file;
    fs::remove_file(&record_file).unwrap();
    fs::create_dir(&record_file).unwrap();

    let added = mac.add(&a_value("first"), "the-value").unwrap_err();
    let removed = mac.remove("held", None).unwrap_err();

    for failure in [added, removed] {
        assert!(matches!(failure, Failure::Record(_)));
        assert!(!failure.is_a_misuse());
    }
    assert_eq!(mac.text_of_the_file(), before);
}

#[test]
fn the_line_of_an_add_stays_when_the_write_of_the_file_fails_after_it() {
    let mac = Mac::new();
    mac.add(&a_value("held"), "the-value").unwrap();
    mac.keep_the_file_from_being_replaced();

    mac.add(&a_value("first"), "the-value").unwrap_err();

    let last = mac.lines_of_its_adds_and_removals().pop().unwrap();
    assert_eq!(
        (last.act, last.name.as_str()),
        (ActOnAnAddedKey::Add, "first")
    );
}
