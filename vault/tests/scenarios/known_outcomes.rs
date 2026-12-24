#![cfg(test)]

use serde::de::DeserializeOwned;
use serde_json::value::RawValue;
use std::collections::BTreeMap;
use std::fmt::Debug;

pub struct KnownOutcomes {
    pub file: &'static str,
}

impl KnownOutcomes {
    pub fn assert_that_they_are<Outcome>(&self, test: &str, outcomes: &[Outcome])
    where
        Outcome: DeserializeOwned + Debug + PartialEq,
    {
        let tests: BTreeMap<String, Box<RawValue>> = serde_json::from_str(self.file).unwrap();
        let known: Vec<Outcome> = serde_json::from_str(tests[test].get()).unwrap();
        assert_eq!(outcomes.len(), known.len());
        for (outcome, known) in outcomes.iter().zip(&known) {
            assert_eq!(outcome, known);
        }
    }
}
