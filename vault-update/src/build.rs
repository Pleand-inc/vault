use crate::administrator::Administrator;
use crate::github::ADDRESS_OF_THE_API;
use crate::keys::PUBLIC_KEY_OF_THIS_SOURCE;
use serde::{Deserialize, Serialize};
use std::time::Duration;

const VERSION_OF_A_BUILD_WITHOUT_ONE: &str = "dev";

#[derive(Clone, Debug, Deserialize, Serialize)]
pub enum Roots {
    OfTheComputer,
    Given(Vec<Vec<u8>>),
}

#[derive(Clone, Debug, Deserialize, PartialEq, Eq, Serialize)]
pub struct Times {
    pub of_a_check: Duration,
    pub of_a_download: Duration,
    pub for_the_administrator_in_a_terminal: Duration,
    pub for_the_administrator_in_the_host: Duration,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Build {
    pub version: String,
    pub default_source: Option<String>,
    pub access_token: Option<String>,
    pub public_key: String,
    pub roots: Roots,
    pub api_of_github: String,
    pub times: Times,
    pub administrator: Administrator,
}

pub struct ValuesOfABuild {
    pub version: Option<&'static str>,
    pub default_source: Option<&'static str>,
    pub access_token: Option<&'static str>,
}

fn given(value: Option<&str>) -> Option<String> {
    value.filter(|text| !text.is_empty()).map(ToOwned::to_owned)
}

impl Build {
    #[must_use]
    pub fn with(values: &ValuesOfABuild) -> Self {
        Self {
            version: given(values.version)
                .unwrap_or_else(|| VERSION_OF_A_BUILD_WITHOUT_ONE.to_owned()),
            default_source: given(values.default_source),
            access_token: given(values.access_token),
            public_key: PUBLIC_KEY_OF_THIS_SOURCE.to_owned(),
            roots: Roots::OfTheComputer,
            api_of_github: ADDRESS_OF_THE_API.to_owned(),
            times: Times {
                of_a_check: Duration::from_secs(6),
                of_a_download: Duration::from_mins(3),
                for_the_administrator_in_a_terminal: Duration::from_mins(15),
                for_the_administrator_in_the_host: Duration::from_secs(3),
            },
            administrator: Administrator::of_the_computer(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{Build, Roots, Times, ValuesOfABuild};
    use std::time::Duration;

    #[test]
    fn a_build_without_values_is_that_of_a_developer() {
        for nothing in [None, Some("")] {
            let build = Build::with(&ValuesOfABuild {
                version: nothing,
                default_source: nothing,
                access_token: nothing,
            });

            assert_eq!(build.version, "dev");
            assert_eq!((build.default_source, build.access_token), (None, None));
        }
    }

    #[test]
    fn a_build_trusts_the_computer_and_waits_as_long_as_a_person_was_told() {
        let build = Build::with(&ValuesOfABuild {
            version: Some("1.1.7"),
            default_source: Some("https://updates.example.com/"),
            access_token: Some("name:secret"),
        });

        assert!(matches!(build.roots, Roots::OfTheComputer));
        assert_eq!(build.api_of_github, "https://api.github.com");
        assert_eq!(
            build.times,
            Times {
                of_a_check: Duration::from_secs(6),
                of_a_download: Duration::from_mins(3),
                for_the_administrator_in_a_terminal: Duration::from_mins(15),
                for_the_administrator_in_the_host: Duration::from_secs(3),
            }
        );
    }
}
