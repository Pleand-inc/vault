#![cfg(test)]

use crate::mac_of_two_accounts::{
    given, given_by_the_further_account, mac_of_two_accounts, FurtherAccount,
};
use crate::run_that_asks::{ConnectedMac, EACH_USE};
use vault_key::record::{By, KeyOfALine};

fn keys_of_the_last_run(mac: &ConnectedMac) -> Vec<KeyOfALine> {
    mac.world.first_lines().pop().unwrap().keys
}

fn is_given_both_after(answer: impl Fn(&FurtherAccount)) -> ConnectedMac {
    let (mac, further) = mac_of_two_accounts();
    let run = mac.starts(&["first", "private"]);
    mac.press_yes_at(&["first", "private"]);
    further.until_an_approval_of(&["private"]);
    answer(&further);
    mac.press_yes_at(&["first"]);
    run.ended().succeeded();
    mac
}

#[test]
fn the_line_of_a_run_names_the_further_account_beside_the_key_that_it_gave_alone() {
    let mac = is_given_both_after(|further| further.press_yes_at(&["private"]));

    assert_eq!(
        keys_of_the_last_run(&mac),
        [
            given("first", By::Device),
            given_by_the_further_account("private")
        ]
    );

    mac.starts(&["private"]).ended().succeeded();
    assert_eq!(
        keys_of_the_last_run(&mac),
        [given_by_the_further_account("private")]
    );
}

#[test]
fn the_line_of_a_run_names_the_further_account_beside_a_key_that_it_gave_for_each_use() {
    let mac = is_given_both_after(|further| {
        let fields = serde_json::to_string(&further.key("private")).unwrap();
        let fields = fields.strip_suffix('}').unwrap();
        let answer = format!(r#"{{"keys":[{fields},"opensFor":{EACH_USE}}}]}}"#);
        further.server.with(move |kept| kept.answer_with(&answer));
    });

    assert_eq!(
        keys_of_the_last_run(&mac),
        [
            given("first", By::Device),
            given_by_the_further_account("private")
        ]
    );
}
