#![cfg(target_os = "macos")]

mod account;
mod adopting;
mod adopting_from_the_account;
#[path = "../../src/otp/part_code/code.rs"]
mod code;
mod enrolled_user_alone;
mod enrolling;
mod enrollment_file;
mod finishing_an_install;
#[path = "../../../vault-key/tests/scenarios/folder_of_a_test.rs"]
mod folder_of_a_test;
mod forgetting;
mod home_of_the_user;
mod linking_the_command;
mod links;
mod mac;
mod once;
mod one_at_a_time;
mod output;
mod paths_in_the_rules;
#[path = "../../src/otp/part_code/qr.rs"]
mod qr;
mod replaceable;
mod rule_of_the_update;
mod rules;
mod showing_the_secret;
mod starting_hold;
mod steps;
mod support;
mod the_word_of_open;
mod user_of_each_act;
mod user_of_sudo;
#[path = "../../../vault-key/tests/scenarios/vault_on_disk.rs"]
mod vault_on_disk;
mod vault_otp;
mod vaults_without_a_master_password;
mod what_to_type;
#[path = "../../../vault-key/tests/scenarios/written_program.rs"]
mod written_program;
mod wrong_codes;
