#![cfg(test)]

mod as_root;
mod code_folder;
mod enrolled_user_alone;
mod enrolling;
mod enrollment_file;
#[path = "../../../vault-key/tests/scenarios/folder_of_a_test.rs"]
mod folder_of_a_test;
mod forgetting;
mod once;
mod one_at_a_time;
mod output;
mod showing_the_secret;
mod starting_hold;
mod steps;
mod support;
mod the_word_of_open;
mod user_of_sudo;
#[path = "../../../vault-key/tests/scenarios/vault_on_disk.rs"]
mod vault_on_disk;
mod vaults_without_a_master_password;
mod what_to_type;
mod writing_the_rule;
#[path = "../../../vault-key/tests/scenarios/written_program.rs"]
mod written_program;
mod wrong_codes;
