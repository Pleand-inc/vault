#![cfg(test)]

use crate::mac::{owned_by, Mac, EVE};
use crate::support::{assert_ended_with, assert_refused_with, mode_of, set_mode, text_of};
use std::fs;
use std::os::unix::fs::{symlink, MetadataExt};
use std::path::PathBuf;
use std::process::Output;

const START_OF_THE_LINE_ON_THE_RULE: &str = "관리자 계정에서는 다음 업데이트부터";
const THE_WINDOW_COMES: &str = "다음 업데이트에도 관리자 확인 창이 뜹니다";
const RULE_OF_SOMEBODY_ELSE: &str = "%staff ALL = (root) NOPASSWD: /usr/bin/true\n";

pub fn told_before_the_rule_of_the_update(output: &Output) -> String {
    let told = text_of(&output.stdout);
    let (before, of_the_rule) = told.split_once(START_OF_THE_LINE_ON_THE_RULE).unwrap();
    assert_eq!(of_the_rule.lines().count(), 1, "{told}");
    before.to_owned()
}

impl Mac {
    fn file_of_the_update(&self) -> PathBuf {
        self.rule_folder.join("vault-update")
    }

    fn rule_of_the_update(&self) -> String {
        let vault = self.vault.to_str().unwrap().replace(' ', r"\ ");
        format!("%admin ALL = (root) NOPASSWD: {vault} part update\n")
    }

    fn line_on_the_rule(&self) -> String {
        format!(
            "{START_OF_THE_LINE_ON_THE_RULE} 관리자 확인 창 없이 설치합니다 (sudo 규칙: {}).\n",
            self.file_of_the_update().display()
        )
    }

    fn assert_that_the_rule_stands_alone(&self) {
        let file = self.file_of_the_update();
        assert!(fs::symlink_metadata(&file).unwrap().is_file());
        assert_eq!(mode_of(&file), 0o440);
        assert_eq!(fs::read_to_string(file).unwrap(), self.rule_of_the_update());
        assert_eq!(fs::read_dir(&self.rule_folder).unwrap().count(), 1);
    }

    fn put_a_folder_in_the_place_of_the_rule(&self) {
        fs::create_dir(self.file_of_the_update()).unwrap();
        fs::write(self.file_of_the_update().join("a file"), "").unwrap();
    }

    fn let_each_user_exchange_the_vault(&self) -> PathBuf {
        let folder = self.vault.ancestors().nth(2).unwrap();
        set_mode(folder, 0o777);
        folder.to_owned()
    }
}

fn assert_says_that_the_window_comes(output: &Output, reason: &str) {
    assert_ended_with(0, output);
    let told = text_of(&output.stdout);
    assert_eq!(told.lines().count(), 1, "{told}");
    for part in [THE_WINDOW_COMES, reason] {
        assert!(told.contains(part), "{part} in {told}");
    }
}

#[test]
fn an_install_writes_the_rule_that_visudo_checked_over_what_stood_there() {
    let without_a_file = Mac::new();
    let with_another_rule = Mac::new();
    fs::write(
        with_another_rule.file_of_the_update(),
        RULE_OF_SOMEBODY_ELSE,
    )
    .unwrap();
    let with_a_link = Mac::new();
    let elsewhere = with_a_link.path_of("elsewhere");
    fs::write(&elsewhere, with_a_link.rule_of_the_update()).unwrap();
    symlink(&elsewhere, with_a_link.file_of_the_update()).unwrap();
    let mode_elsewhere = mode_of(&elsewhere);

    for mac in [&without_a_file, &with_another_rule, &with_a_link] {
        let output = mac.install();

        assert_ended_with(0, &output);
        assert_eq!(text_of(&output.stdout), mac.line_on_the_rule());
        mac.assert_that_the_rule_stands_alone();
        assert_eq!(
            mac.log_of("text-checked-by-visudo"),
            mac.rule_of_the_update()
        );
        assert_eq!(mac.log_of("visudo.args"), "-c -f -\n");
    }
    assert_eq!(mode_of(&elsewhere), mode_elsewhere);
    assert_eq!(
        fs::read_to_string(elsewhere).unwrap(),
        with_a_link.rule_of_the_update()
    );
}

#[test]
fn a_rule_that_is_there_is_kept_or_put_right_without_a_line() {
    let mac = Mac::new();
    assert_ended_with(0, &mac.install());
    let number_of_the_file = || fs::metadata(mac.file_of_the_update()).unwrap().ino();
    let number_before = number_of_the_file();

    let again = mac.install();
    assert_eq!(number_of_the_file(), number_before);
    set_mode(&mac.file_of_the_update(), 0o644);
    let with_another_mode = mac.install();
    mac.assert_that_the_rule_stands_alone();
    let number_before = number_of_the_file();
    let of_another_owner = mac
        .install_command(&[])
        .envs([owned_by(EVE.id, &[&mac.file_of_the_update()])])
        .output()
        .unwrap();

    assert_ne!(number_of_the_file(), number_before);
    for output in [again, with_another_mode, of_another_owner] {
        assert_ended_with(0, &output);
        assert_eq!(text_of(&output.stdout), "");
    }
    mac.assert_that_the_rule_stands_alone();
}

#[test]
fn a_rule_that_visudo_does_not_take_leaves_the_file_as_it_was_and_the_window() {
    let refused = Mac::new();
    fs::write(refused.path_of("status-of-visudo"), "1").unwrap();
    let without_visudo = Mac::new();
    fs::remove_file(without_visudo.path_of("visudo")).unwrap();

    for (mac, reason) in [
        (refused, "visudo 가 규칙을 받지 않았습니다"),
        (without_visudo, "visudo 를 시작하지 못했습니다"),
    ] {
        fs::write(mac.file_of_the_update(), RULE_OF_SOMEBODY_ELSE).unwrap();

        let output = mac.install();

        assert_says_that_the_window_comes(&output, reason);
        assert_eq!(fs::read_link(mac.link()).unwrap(), mac.vault);
        assert_eq!(
            fs::read_to_string(mac.file_of_the_update()).unwrap(),
            RULE_OF_SOMEBODY_ELSE
        );
        assert_eq!(fs::read_dir(&mac.rule_folder).unwrap().count(), 1);
    }
}

#[test]
fn a_folder_in_the_place_of_the_rule_stays_and_leaves_the_window() {
    let mac = Mac::new();
    mac.put_a_folder_in_the_place_of_the_rule();

    let output = mac.install();

    assert_says_that_the_window_comes(&output, "(os error ");
    assert_eq!(fs::read_link(mac.link()).unwrap(), mac.vault);
    assert!(mac.file_of_the_update().join("a file").exists());
    assert_eq!(fs::read_dir(&mac.rule_folder).unwrap().count(), 1);
}

#[test]
fn a_vault_whose_path_no_rule_can_hold_leaves_the_window() {
    let mac = Mac::with_the_paths("tools*/bin/vault", "vault.json");

    let output = mac
        .install_command(&[])
        .env("VAULT_OTP_INSTALLED_VAULT", &mac.vault)
        .output()
        .unwrap();

    assert_says_that_the_window_comes(&output, "sudo 규칙에 쓸 수 없는 글자가 있습니다");
    assert!(!mac.file_of_the_update().exists());
}

#[test]
fn a_vault_that_a_user_can_exchange_gets_no_rule_and_loses_the_one_that_is_there() {
    for has_the_rule in [true, false] {
        let mac = Mac::new();
        if has_the_rule {
            fs::write(mac.file_of_the_update(), mac.rule_of_the_update()).unwrap();
        }
        let folder = mac.let_each_user_exchange_the_vault();

        let output = mac.install();

        assert_says_that_the_window_comes(&output, &format!("{} 를 root 가", folder.display()));
        assert_eq!(fs::read_dir(&mac.rule_folder).unwrap().count(), 0);
    }
}

#[test]
fn a_rule_that_cannot_be_taken_back_ends_the_step_with_1_and_is_named() {
    let mac = Mac::new();
    mac.put_a_folder_in_the_place_of_the_rule();
    mac.let_each_user_exchange_the_vault();

    let output = mac.install();

    assert_refused_with(&mac.file_of_the_update().display().to_string(), &output);
    assert_eq!(text_of(&output.stdout), "");
}

#[test]
fn a_step_that_fails_before_writes_no_rule_for_the_update() {
    let without_a_link = Mac::new();
    fs::create_dir(without_a_link.link()).unwrap();
    fs::write(without_a_link.link().join("a file"), "").unwrap();
    let with_rules_that_stay = Mac::new();
    fs::create_dir(with_rules_that_stay.rule_file()).unwrap();
    fs::write(with_rules_that_stay.rule_file().join("a file"), "").unwrap();

    for mac in [without_a_link, with_rules_that_stay] {
        assert_ended_with(1, &mac.install());
        assert!(!mac.file_of_the_update().exists());
    }
}
