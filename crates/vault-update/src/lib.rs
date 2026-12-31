pub mod administrator;
pub mod applying;
pub mod asking;
pub mod build;
#[cfg(target_os = "macos")]
pub mod bundle;
pub mod client;
#[cfg(any(windows, test))]
mod command_lines_of_windows;
pub mod downloading;
pub mod folder;
#[cfg(all(test, target_os = "macos"))]
mod folder_of_a_test;
pub mod folders;
pub mod github;
pub mod handing_over;
#[cfg(target_os = "macos")]
mod installed;
pub mod keys;
mod last_check;
pub mod manifest;
mod proxy;
pub mod reading;
pub mod record;
#[cfg(target_os = "macos")]
pub mod replacing;
pub mod source;
#[cfg(windows)]
mod system_of_windows;
#[cfg(target_os = "macos")]
pub mod turn;
pub mod updates;
pub mod version;
#[cfg(target_os = "macos")]
mod waiting;
