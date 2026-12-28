#![cfg(test)]

mod as_root;
mod asking_a_device;
mod code_folder;
mod enrolled_user_alone;
mod enrolling;
mod enrollment_file;
#[path = "../../../vault-key/tests/scenarios/folder_of_a_test.rs"]
mod folder_of_a_test;
mod forgetting;
mod holding;
mod holding_beside_a_login;
mod home_of_the_user;
#[path = "../../../vault-key/tests/scenarios/older_process.rs"]
mod older_process;
mod once;
mod one_at_a_time;
mod output;
mod parts_of_the_user;
mod presence_of_the_user;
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
