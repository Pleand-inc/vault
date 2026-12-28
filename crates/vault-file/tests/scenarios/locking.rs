#![cfg(test)]

use crate::other_program::{wait_for_a_line, wait_for_the_lock, Work};
use crate::support::{ids_of, vault_with, World};
use std::fs;
use std::path::Path;
use std::process::{Child, Command, Stdio};
use std::thread;
use std::time::Duration;
use vault_file::lock;
use vault_file::opening::entries_of;
use vault_file::stored::{vault_in, write_the_vault};
use vault_file::write::write_whole;

const PROGRAMS: usize = 20;
const LONG_ENOUGH_FOR_A_WRITE_WITHOUT_A_LOCK: Duration = Duration::from_millis(500);

fn program_that_holds_the_lock_with_the_call_of_the_platform(lock_file: &Path) -> Child {
    let mut command = if cfg!(windows) {
        let mut command = Command::new("powershell");
        command.args([
            "-NoProfile",
            "-Command",
            "$file = [IO.File]::Open($env:LOCK_FILE, 'OpenOrCreate', 'ReadWrite', 'ReadWrite'); \
             $file.Lock(0, 1); [Console]::Out.WriteLine('held'); [Console]::In.ReadLine(); $file.Unlock(0, 1)",
        ]);
        command
    } else {
        let mut command = Command::new("perl");
        command.args([
            "-e",
            "use Fcntl ':flock'; $| = 1; open(my $file, '>>', $ENV{LOCK_FILE}) or die; \
             flock($file, LOCK_EX) or die; print \"held\\n\"; <STDIN>;",
        ]);
        command
    };
    command
        .env("LOCK_FILE", lock_file)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap()
}

fn let_go(program: &mut Child) {
    drop(program.stdin.take());
    assert!(program.wait().unwrap().success());
}

#[test]
fn an_entry_of_each_of_20_programs_that_write_at_the_same_time_is_in_the_vault() {
    let world = World::new();
    let made = vault_with("[]");
    write_the_vault(&world.vault_file(), &made.vault).unwrap();
    let ids: Vec<String> = (0..PROGRAMS).map(|number| format!("{number:02}")).collect();

    let programs: Vec<Child> = ids
        .iter()
        .map(|id| Work::add_an_entry(&made.key, id).start_on(&world.vault_file()))
        .collect();
    for program in programs {
        assert!(program.wait_with_output().unwrap().status.success());
    }

    let vault = vault_in(&world.vault_file()).unwrap().unwrap();
    let entries = entries_of(&vault, &made.key).unwrap();
    let mut held = ids_of(&entries.iter().collect::<Vec<_>>());
    held.sort();
    assert_eq!(held, ids);
}

#[test]
fn a_write_waits_until_another_program_lets_the_lock_of_the_platform_go() {
    let world = World::new();
    let file = world.vault_file();
    fs::write(&file, "old").unwrap();
    let mut holder = program_that_holds_the_lock_with_the_call_of_the_platform(
        &world.folder.join(".vault.json.lock"),
    );
    wait_for_a_line(&mut holder, "held");

    thread::scope(|scope| {
        let write = scope.spawn(|| lock::holding(&file, || write_whole(&file, b"new")));
        thread::sleep(LONG_ENOUGH_FOR_A_WRITE_WITHOUT_A_LOCK);
        assert_eq!(fs::read_to_string(&file).unwrap(), "old");

        let_go(&mut holder);
        write.join().unwrap().unwrap().unwrap();
    });

    assert_eq!(fs::read_to_string(&file).unwrap(), "new");
}

#[test]
fn a_program_that_is_killed_leaves_no_lock() {
    let world = World::new();
    let file = world.vault_file();
    let mut holder = Work::hold_the_lock().start_on(&file);
    wait_for_the_lock(&mut holder);

    holder.kill().unwrap();
    holder.wait().unwrap();

    lock::holding(&file, || write_whole(&file, b"new"))
        .unwrap()
        .unwrap();
    assert_eq!(fs::read_to_string(&file).unwrap(), "new");
}

#[test]
fn the_lock_is_free_again_after_the_work() {
    let world = World::new();

    let done = lock::holding(&world.vault_file(), || 1).unwrap();
    let again = lock::holding(&world.vault_file(), || 2).unwrap();

    assert_eq!([done, again], [1, 2]);
}
