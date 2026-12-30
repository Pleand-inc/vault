#![cfg(test)]

use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use serde::Deserialize;
use serde_json::value::RawValue;
use std::time::Duration;
use vault_file::asked_keys::{Importance, KeyType};
use vault_file::sealed::Sealed;
use vault_file::settings_of_the_keys::{
    settings_in_the_copy, SettingsOfAnOwner, SettingsOfTheOwners, TimeOfAnImportantKey,
};
use vault_file::unlocking::VaultKey;

const HOUR: &str = r#"{"count":1,"unit":"hour"}"#;
const EACH_USE: &str = r#"{"each":"use"}"#;
const COMPANY: &str = "bbbbbbbb-0000-4000-8000-000000000001";
const COMPANY_OF_THE_SHARED_COPY: &str = "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff";
const MINUTES_OF_A_DAY: u64 = 24 * 60;
const SHARED_WITH_THE_EXTENSION: &str =
    include_str!("../../../../test-vectors/settings-on-a-mac.json");

#[derive(Deserialize)]
struct SharedPeriod {
    period: Box<RawValue>,
    minutes: u64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SharedCopy {
    key_of_the_vault: String,
    vault: String,
    asking_device: String,
    copy: Sealed,
    settings: Box<RawValue>,
    periods: Vec<SharedPeriod>,
}

fn shared_copy() -> SharedCopy {
    serde_json::from_str(SHARED_WITH_THE_EXTENSION).unwrap()
}

fn parts(usual: &str, important: &str, types: &str) -> String {
    format!(r#""usual":{usual},"important":{important},"importantTypes":{types}"#)
}

fn settings_with(person: &str, companies: &str) -> Option<SettingsOfTheOwners> {
    let text = format!(r#"{{"person":{{{person}}},"companies":{companies},"further":1}}"#);
    SettingsOfTheOwners::read(text.as_bytes())
}

fn settings_of_a_person(person: &str) -> Option<SettingsOfTheOwners> {
    settings_with(person, "[]")
}

#[test]
fn the_copy_that_the_extension_reads_too_opens_to_the_settings_beside_it() {
    let shared = shared_copy();
    let key = VaultKey::from_bytes(&STANDARD.decode(&shared.key_of_the_vault).unwrap()).unwrap();
    let opened_for =
        |vault: &str, device: &str| settings_in_the_copy(&shared.copy, &key, (vault, device));

    let of_the_copy = opened_for(&shared.vault, &shared.asking_device).unwrap();

    let beside_it = SettingsOfTheOwners::read(shared.settings.get().as_bytes()).unwrap();
    for owner in [None, Some(COMPANY_OF_THE_SHARED_COPY)] {
        assert_eq!(of_the_copy.of(owner), beside_it.of(owner));
    }
    assert_eq!(
        of_the_copy.of(None),
        SettingsOfAnOwner {
            usual: Duration::from_mins(30 * MINUTES_OF_A_DAY),
            important: TimeOfAnImportantKey::EachUse,
            importance: Importance::of(vec![KeyType::CustomerData, KeyType::UsageFees]),
        }
    );
    assert_eq!(
        of_the_copy.of(Some(COMPANY_OF_THE_SHARED_COPY)),
        SettingsOfAnOwner {
            usual: Duration::from_mins(60),
            important: TimeOfAnImportantKey::For(Duration::from_mins(90)),
            importance: Importance::of(Vec::new()),
        }
    );
    assert!(opened_for(&shared.vault, "another-asking-device").is_none());
    assert!(opened_for("another-vault", &shared.asking_device).is_none());
}

#[test]
fn a_period_of_each_unit_has_the_minutes_that_the_extension_gives_it() {
    for SharedPeriod { period, minutes } in shared_copy().periods {
        let settings = settings_of_a_person(&parts(HOUR, period.get(), "[]")).unwrap();

        assert_eq!(
            settings.of(None).important,
            TimeOfAnImportantKey::For(Duration::from_mins(minutes)),
            "{period}"
        );
    }
}

#[test]
fn a_further_field_and_an_unknown_type_are_passed_over() {
    let of_the_person = parts(
        r#"{"count":1,"unit":"hour","further":1}"#,
        r#"{"each":"use","further":1}"#,
        r#"["usage-fees","of-tomorrow"]"#,
    );

    let settings = settings_of_a_person(&format!(r#"{of_the_person},"further":1"#)).unwrap();

    let of_the_person = settings.of(None);
    assert_eq!(of_the_person.usual, Duration::from_mins(60));
    assert_eq!(of_the_person.important, TimeOfAnImportantKey::EachUse);
    assert_eq!(
        of_the_person.importance,
        Importance::of(vec![KeyType::UsageFees])
    );
}

#[test]
fn an_owner_that_the_settings_do_not_name_has_those_of_the_start() {
    let of_the_company = parts(HOUR, EACH_USE, "[]");
    let settings = settings_with(
        &parts(r#"{"count":30,"unit":"day"}"#, HOUR, "[]"),
        &format!(r#"[{{"company":"{COMPANY}",{of_the_company}}}]"#),
    )
    .unwrap();

    let of_another = settings.of(Some("bbbbbbbb-0000-4000-8000-000000000002"));

    assert_eq!(settings.of(None).usual, Duration::from_hours(720));
    assert_eq!(settings.of(Some(COMPANY)).usual, Duration::from_mins(60));
    assert_eq!(of_another, SettingsOfTheOwners::from_the_start().of(None));
    assert_eq!(of_another.usual, Duration::from_mins(480));
    assert_eq!(
        of_another.important,
        TimeOfAnImportantKey::For(Duration::from_mins(15))
    );
    assert_eq!(of_another.importance, Importance::of_the_six_types());
}

#[test]
fn one_fault_leaves_no_settings_of_any_owner() {
    let whole = parts(HOUR, HOUR, "[]");
    let with_the_usual_time = |usual: &str| settings_of_a_person(&parts(usual, HOUR, "[]"));
    let with_the_important_time =
        |important: &str| settings_of_a_person(&parts(HOUR, important, "[]"));
    let with_a_company = |company: &str| settings_with(&whole, &format!("[{{{company},{whole}}}]"));
    let of_a_zero = parts(r#"{"count":0,"unit":"hour"}"#, HOUR, "[]");

    assert!(settings_of_a_person(&whole).is_some());
    for usual in [
        r#"{"count":0,"unit":"hour"}"#,
        r#"{"count":-1,"unit":"hour"}"#,
        r#"{"count":1.5,"unit":"hour"}"#,
        r#"{"count":"1","unit":"hour"}"#,
        r#"{"count":90,"unit":"minute"}"#,
        r#"{"count":1,"unit":"week"}"#,
        r#"{"count":3651,"unit":"day"}"#,
        r#"{"count":11,"unit":"year"}"#,
        r#"{"count":18446744073709551615,"unit":"year"}"#,
        r#"{"count":1}"#,
        EACH_USE,
        "null",
    ] {
        assert!(with_the_usual_time(usual).is_none(), "{usual}");
    }
    for important in [
        r#"{"count":0,"unit":"minute"}"#,
        r#"{"count":5256001,"unit":"minute"}"#,
        r#"{"each":"day"}"#,
        "null",
    ] {
        assert!(with_the_important_time(important).is_none(), "{important}");
    }
    assert!(settings_of_a_person(&parts(HOUR, HOUR, r#""usage-fees""#)).is_none());
    assert!(settings_of_a_person(&parts(HOUR, HOUR, "[1]")).is_none());
    assert!(with_a_company(r#""company":"""#).is_none());
    assert!(with_a_company(r#""company":null"#).is_none());
    assert!(with_a_company(r#""name":"a""#).is_none());
    assert!(settings_with(
        &whole,
        &format!(r#"[{{"company":"{COMPANY}",{of_a_zero}}}]"#)
    )
    .is_none());
    assert!(settings_with(&whole, "null").is_none());
    assert!(SettingsOfTheOwners::read(br#"{"companies":[]}"#).is_none());
    assert!(SettingsOfTheOwners::read(b"").is_none());
}

#[test]
fn a_key_that_changes_by_itself_has_7_days_at_the_most() {
    let changing = |usual: &str, important: &str| {
        settings_of_a_person(&parts(usual, important, "[]"))
            .unwrap()
            .of(None)
            .for_a_key_that_changes_by_itself()
    };
    let month = r#"{"count":1,"unit":"month"}"#;
    let most = Duration::from_mins(7 * MINUTES_OF_A_DAY);

    let of_a_month = changing(month, month);
    let of_an_hour = changing(HOUR, HOUR);

    assert_eq!(of_a_month.usual, most);
    assert_eq!(of_a_month.important, TimeOfAnImportantKey::For(most));
    assert_eq!(of_an_hour.usual, Duration::from_mins(60));
    assert_eq!(
        of_an_hour.important,
        TimeOfAnImportantKey::For(Duration::from_mins(60))
    );
    assert_eq!(
        changing(month, EACH_USE).important,
        TimeOfAnImportantKey::EachUse
    );
}
