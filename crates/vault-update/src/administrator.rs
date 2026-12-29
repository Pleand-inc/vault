use serde::{Deserialize, Serialize};
#[cfg(target_os = "macos")]
use std::path::PathBuf;

#[cfg(target_os = "macos")]
#[derive(Clone, Debug, Deserialize, PartialEq, Eq, Serialize)]
pub struct PlacesOfTheVault {
    pub folder_of_the_program: PathBuf,
    pub extension: PathBuf,
}

#[cfg(target_os = "macos")]
#[derive(Clone, Debug, Deserialize, PartialEq, Eq, Serialize)]
pub struct Administrator {
    pub user: u32,
    pub group: u32,
    pub program_that_asks: PathBuf,
    pub folder_of_the_copies: PathBuf,
    pub places: PlacesOfTheVault,
}

#[cfg(target_os = "macos")]
impl Administrator {
    #[must_use]
    pub fn of_the_computer() -> Self {
        Self {
            user: 0,
            group: 0,
            program_that_asks: PathBuf::from("/usr/bin/osascript"),
            folder_of_the_copies: PathBuf::from("/private/tmp"),
            places: PlacesOfTheVault {
                folder_of_the_program: PathBuf::from("/Library/Application Support/vault/bin"),
                extension: PathBuf::from("/Library/Application Support/vault/extension"),
            },
        }
    }
}

#[cfg(not(target_os = "macos"))]
#[derive(Clone, Debug, Deserialize, PartialEq, Eq, Serialize)]
pub struct Administrator;

#[cfg(not(target_os = "macos"))]
impl Administrator {
    #[must_use]
    pub fn of_the_computer() -> Self {
        Self
    }
}

#[cfg(all(test, target_os = "macos"))]
mod tests {
    use super::{Administrator, PlacesOfTheVault};

    #[test]
    fn root_installs_into_the_two_places_of_the_vault_after_the_question_of_macos() {
        assert_eq!(
            Administrator::of_the_computer(),
            Administrator {
                user: 0,
                group: 0,
                program_that_asks: "/usr/bin/osascript".into(),
                folder_of_the_copies: "/private/tmp".into(),
                places: PlacesOfTheVault {
                    folder_of_the_program: "/Library/Application Support/vault/bin".into(),
                    extension: "/Library/Application Support/vault/extension".into(),
                },
            }
        );
    }
}
