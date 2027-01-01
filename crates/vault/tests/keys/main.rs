#![cfg(unix)]

mod acts;
mod adding;
#[path = "../../../vault-key/tests/scenarios/asking_device.rs"]
mod asking_device;
mod asking_for_a_login;
mod asking_of_a_run;
mod commands;
mod connecting;
#[path = "../../../vault-key/tests/scenarios/device_that_answers.rs"]
mod device_that_answers;
mod ending_an_older_process;
mod enrolling;
#[path = "../../../vault-key/tests/scenarios/file_of_the_added_keys.rs"]
mod file_of_the_added_keys;
#[path = "../../../vault-key/tests/scenarios/folder_of_a_test.rs"]
mod folder_of_a_test;
#[path = "../../../vault-key/tests/scenarios/helper_that_notes_its_acts.rs"]
mod helper_that_notes_its_acts;
mod holding;
mod holding_another_vault;
mod holding_beside_another_process;
mod home;
mod host_that_is_asked;
mod keeping_the_record;
mod mac_with_added_keys;
mod naming_an_environment;
mod offering_an_added_key;
#[path = "../../../vault-key/tests/scenarios/offers_at_the_server.rs"]
mod offers_at_the_server;
mod old_options;
#[path = "../../../vault-key/tests/scenarios/older_process.rs"]
mod older_process;
mod outputs_of_the_parts;
mod parts_of_an_ordinary_user;
#[path = "../../../vault-key/tests/scenarios/permissions_that_are_kept.rs"]
mod permissions_that_are_kept;
#[path = "../../../vault-key/tests/scenarios/ports.rs"]
mod ports;
mod presence_of_the_helper;
#[path = "../../../vault-key/tests/scenarios/process_of_the_keys.rs"]
mod process_of_the_keys;
mod refusals;
mod running_an_added_key;
#[path = "../../../vault-key/tests/scenarios/server_of_approvals.rs"]
mod server_of_approvals;
mod service_with_a_certificate;
mod showing_the_record;
mod standing;
mod starting_a_hold;
mod starting_to_stand;
mod telling_the_state;
#[path = "../../../vault-key/tests/scenarios/vault_on_disk.rs"]
mod vault_on_disk;
#[path = "../../../vault-key/tests/scenarios/world.rs"]
mod world;
#[path = "../../../vault-key/tests/scenarios/written_program.rs"]
mod written_program;
