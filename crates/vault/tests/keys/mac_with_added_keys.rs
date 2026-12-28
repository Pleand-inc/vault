#![cfg(test)]

use crate::asking_device::presence_of_the_tests;
use crate::commands::{command_of_vault_key, input_of};
use crate::file_of_the_added_keys::{labels_in, value_that_opens_in};
use crate::helper_that_notes_its_acts::{
    acts_of_the_helper_in, helper_in, write_a_helper_that_notes_its_acts,
};
use crate::home::Home;
use std::fs;
use std::path::PathBuf;
use std::process::{Command, Output};
use vault_key::record::LineOfAnAddedKey;

pub struct Mac {
    pub home: Home,
}

impl Mac {
    pub fn new() -> Self {
        Self::of(Home::with_a_vault())
    }

    pub fn of(home: Home) -> Self {
        write_a_helper_that_notes_its_acts(&home.folder, &presence_of_the_tests());
        Self { home }
    }

    pub fn command(&self, act: &[&str]) -> Command {
        command_of_vault_key(&self.home, act)
    }

    pub fn output(&self, act: &[&str]) -> Output {
        self.command(act).output().unwrap()
    }

    pub fn adding(&self, words: &[&str], value: &str) -> Command {
        let mut command = self.command(&[&["add"], words].concat());
        command.stdin(input_of(&self.home, value));
        command
    }

    pub fn add(&self, words: &[&str], value: &str) -> Output {
        self.adding(words, value).output().unwrap()
    }

    pub fn file(&self) -> PathBuf {
        self.home.added_keys_file()
    }

    pub fn acts_of_the_helper(&self) -> Vec<String> {
        acts_of_the_helper_in(&self.home.folder)
    }

    pub fn text_of_the_record(&self) -> String {
        fs::read_to_string(self.home.record_file()).unwrap_or_default()
    }

    pub fn lines_of_its_adds_and_removals(&self) -> Vec<LineOfAnAddedKey> {
        self.text_of_the_record()
            .lines()
            .filter_map(|line| serde_json::from_str(line).ok())
            .collect()
    }

    pub fn labels_in_the_file(&self) -> Vec<String> {
        labels_in(&self.file())
    }

    pub fn value_that_opens(&self, name: &str, environment: Option<&str>) -> Option<String> {
        value_that_opens_in(
            &self.file(),
            &helper_in(&self.home.folder),
            (name, environment),
        )
    }
}
