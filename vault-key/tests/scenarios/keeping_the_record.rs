#![cfg(test)]

use crate::standing::standing_whose_pauses_the_test_ends;
use crate::starting_to_stand::{
    has_ended_within, has_no_listener, home_with_a_standing, rest_of_what_it_wrote,
    standing_by_the_program,
};
use crate::support::{
    error_of, holding_by_the_program_at, holding_with_its_line, key_entry, names_of, no_service,
    numbered_lines, order_of, output_of_the_part, program_whose_presence_is_given, service, Home,
    Reply, World,
};
use crate::written_program::write_a_program;
use std::fs::{self, Permissions};
use std::os::unix::fs::PermissionsExt;
use std::os::unix::process::ExitStatusExt;
use std::path::Path;
use std::process::Command;
use std::time::Duration;
use vault_key::client;
use vault_key::protocol::{Answer, Ask, Why};
use vault_key::record::{FirstLine, Refusal, MOST_LINES};

const SIGTERM: i32 = 15;

fn mode_of(file: &Path) -> u32 {
    fs::metadata(file).unwrap().permissions().mode() & 0o777
}

fn give_the_mode(mode: u32, file: &Path) {
    fs::set_permissions(file, Permissions::from_mode(mode)).unwrap();
}

fn world_of_first() -> World {
    let world = World::with_keys(&[key_entry("first", "https://localhost:1/", "bearer")]);
    world.start_agent(no_service());
    world
}

#[test]
fn the_record_file_has_the_mode_of_its_owner_alone_after_each_line() {
    let world = world_of_first();
    let record = world.places().record_file;

    let mut run = world.grant_of(&names_of(&["first"])).unwrap();
    let new = mode_of(&record);
    give_the_mode(0o644, &record);
    run.end_with(0);
    let after_the_end = mode_of(&record);
    give_the_mode(0o644, &record);
    let _another = world.grant_of(&names_of(&["first"])).unwrap();

    assert_eq!(new, 0o600);
    assert_eq!(after_the_end, 0o600);
    assert_eq!(mode_of(&record), 0o600);
}

fn write_lines(count: usize, world: &World) {
    fs::write(world.places().record_file, numbered_lines(1..=count)).unwrap();
}

#[test]
fn a_full_record_loses_its_oldest_lines_for_the_two_of_a_run() {
    let world = world_of_first();
    write_lines(MOST_LINES, &world);

    let mut run = world.grant_of(&names_of(&["first"])).unwrap();
    run.end_with(0);

    let lines = world.lines_of_the_record();
    assert_eq!(lines.len(), 10_000);
    assert_eq!(lines[0], "line 3");
    assert_eq!(lines[MOST_LINES - 3], "line 10000");
    assert_eq!(world.first_lines()[0].id, world.end_lines()[0].id);
}

#[test]
fn a_record_keeps_10000_lines_after_a_refusal_whether_it_held_one_less_or_more() {
    for (count, first_after) in [(9_999, "line 1"), (10_500, "line 502")] {
        let world = world_of_first();
        write_lines(count, &world);

        assert!(world.grant_of(&names_of(&["absent"])).is_err());

        let lines = world.lines_of_the_record();
        let last: FirstLine = serde_json::from_str(lines.last().unwrap()).unwrap();
        assert_eq!(lines.len(), 10_000, "{count}");
        assert_eq!(lines[0], first_after);
        assert_eq!(last.refused, Some(Refusal::NoKey));
    }
}

#[test]
fn a_run_that_is_longer_than_the_record_leaves_the_line_of_its_end_alone() {
    let world = world_of_first();
    let mut run = world.grant_of(&names_of(&["first"])).unwrap();
    let id = world.first_lines()[0].id.clone();
    let mut written = fs::read_to_string(world.places().record_file).unwrap();
    written.push_str(&"another line\n".repeat(MOST_LINES));
    fs::write(world.places().record_file, written).unwrap();

    run.end_with(0);

    let lines = world.lines_of_the_record();
    let with_the_id: Vec<usize> = (0..lines.len())
        .filter(|place| lines[*place].contains(&id))
        .collect();
    assert_eq!(lines.len(), 10_000);
    assert_eq!(with_the_id, [MOST_LINES - 1]);
}

#[test]
fn an_end_that_cannot_be_written_is_told_in_one_line_and_changes_no_status() {
    let home = Home::with_a_vault();
    let (_holding, _line) = holding_with_its_line(&home);
    let record = home.record_file().display().to_string();

    for status in [0, 7] {
        let script = format!("chmod 0444 '{record}'; exit {status}");
        let output = output_of_the_part(
            &home,
            &[
                "run",
                "measuring-1",
                "ADDRESS",
                "TOKEN",
                "--",
                "sh",
                "-c",
                &script,
            ],
        );
        give_the_mode(0o600, &home.record_file());

        let error = error_of(&output);
        assert_eq!(output.status.code(), Some(status), "{error}");
        assert_eq!(error.lines().count(), 1, "{error}");
        assert!(error.contains("끝을 기록하지 못했습니다"), "{error}");
        assert!(error.contains(&record), "{error}");
    }
}

#[test]
fn a_standing_address_whose_end_cannot_be_written_when_the_keys_are_locked_says_so_and_goes_on() {
    let service = service(|_request| Reply::of(200, "the answer of the service"));
    let world = World::with_keys(&[key_entry("first", &service.address("/"), "bearer")]);
    let (stood, watch) = standing_whose_pauses_the_test_ends(&world, &service);
    watch.until_it_stands();
    give_the_mode(0o444, &world.places().record_file);

    client::lock(&world.places().socket).unwrap();
    let message = watch.until_it_says_that_an_end_was_not_recorded();
    watch.until_it_asks_again_after_60_seconds();

    let record = world.places().record_file.display().to_string();
    assert!(message.contains(&record), "{message}");
    assert!(!stood.has_ended());
}

#[test]
fn a_standing_address_whose_end_cannot_be_written_when_a_signal_ends_it_says_so_and_ends() {
    let (home, _port) = home_with_a_standing();
    let (_holding, _line) = holding_with_its_line(&home);
    let (mut standing, _address) = standing_by_the_program(&home, &["measuring-1"]);
    give_the_mode(0o444, &home.record_file());

    Command::new("kill")
        .args(["-TERM", &standing.child.id().to_string()])
        .status()
        .unwrap();

    assert!(has_ended_within(&mut standing, Duration::from_secs(5)));
    let status = standing.child.wait().unwrap();
    let written = rest_of_what_it_wrote(&mut standing);
    assert_eq!(status.signal(), Some(SIGTERM));
    assert_eq!(written.lines().count(), 1, "{written}");
    assert!(written.contains("끝을 기록하지 못했습니다"), "{written}");
    assert!(
        written.contains(&home.record_file().display().to_string()),
        "{written}"
    );
}

fn put_a_folder_in_its_place(record: &Path) {
    if record.exists() {
        fs::remove_file(record).unwrap();
    }
    fs::create_dir(record).unwrap();
}

fn let_no_one_write_it(record: &Path) {
    if !record.exists() {
        fs::write(record, "").unwrap();
    }
    give_the_mode(0o444, record);
}

const WAYS_TO_SPOIL_A_RECORD: [fn(&Path); 2] = [put_a_folder_in_its_place, let_no_one_write_it];

#[test]
fn a_run_and_a_stand_that_cannot_be_recorded_end_with_1_before_a_presence_and_start_nothing() {
    for spoil in WAYS_TO_SPOIL_A_RECORD {
        for is_open in [true, false] {
            let (home, port) = home_with_a_standing();
            let giving = program_whose_presence_is_given(&home);
            let started = home.folder.join("started");
            let started_by_the_command = started.display().to_string();
            let run_of = |command: &[&str]| {
                giving.output(
                    &home,
                    &[&["run", "measuring-1", "ADDRESS", "TOKEN", "--"], command].concat(),
                )
            };
            if is_open {
                assert_eq!(run_of(&["true"]).status.code(), Some(0));
            }
            let prompts = home.world.prompts().len();
            spoil(&home.record_file());

            let outputs = [
                run_of(&["touch", &started_by_the_command]),
                giving.output(&home, &["stand", "measuring-1"]),
            ];

            for output in outputs {
                let error = error_of(&output);
                assert_eq!(output.status.code(), Some(1), "{error}");
                assert!(
                    error.contains(&home.record_file().display().to_string()),
                    "{error}"
                );
            }
            assert_eq!(home.world.prompts().len(), prompts);
            assert!(!started.exists());
            assert!(has_no_listener(port));
        }
    }
}

#[test]
fn a_run_whose_line_a_full_disk_does_not_take_ends_with_1_and_starts_nothing() {
    let home = Home::with_a_vault();
    let on_a_full_disk = home.folder.join("hold-on-a-full-disk");
    write_a_program(
        &on_a_full_disk,
        &format!(
            "trap '' XFSZ\nulimit -f 0 || exit 125\nexec '{}' \"$@\"",
            env!("CARGO_BIN_EXE_vault-key")
        ),
    );
    let (_holding, _line) = holding_by_the_program_at(&on_a_full_disk, &home);
    let started = home.folder.join("started");

    let output = output_of_the_part(
        &home,
        &[
            "run",
            "measuring-1",
            "ADDRESS",
            "TOKEN",
            "--",
            "touch",
            &started.display().to_string(),
        ],
    );

    let error = error_of(&output);
    assert_eq!(output.status.code(), Some(1), "{error}");
    assert!(
        error.contains(&home.record_file().display().to_string()),
        "{error}"
    );
    assert!(error.contains("쓰지 못했습니다"), "{error}");
    assert!(!started.exists());
}

#[test]
fn another_program_is_given_no_run_and_no_standing_address_that_cannot_be_recorded() {
    let world = world_of_first();
    world.run(&order_of(names_of(&["first"]), "true")).unwrap();
    let_no_one_write_it(&world.places().record_file);
    let record = world.places().record_file.display().to_string();

    for ask in [
        Ask::RunOfNames {
            names: names_of(&["first"]),
            program: None,
        },
        Ask::StandOfNames {
            names: names_of(&["first"]),
            port: 18100,
            token: "t".repeat(32),
        },
    ] {
        let answer = world.ask(&ask);

        let Answer::Refused {
            why: Why::NotRecorded { message },
        } = answer
        else {
            panic!("not refused for its record: {answer:?}");
        };
        assert!(message.contains(&record), "{message}");
    }
}
