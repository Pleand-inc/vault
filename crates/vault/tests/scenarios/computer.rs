#![cfg(test)]

use crate::host_process::{HostProcess, ORIGIN};
use crate::servers::{Answer, Request, Server};
use crate::support::{said_by, Said, World, PROGRAM};
#[cfg(target_os = "macos")]
use crate::without_a_terminal::STARTS_WITHOUT_A_TERMINAL;
use base64::prelude::{Engine, BASE64_STANDARD};
use std::collections::BTreeMap;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use vault_file::hexadecimal::hexadecimal_of;
#[cfg(target_os = "macos")]
use vault_update::administrator::Administrator;
use vault_update::build::{Build, Roots, ValuesOfABuild};
use vault_update::keys::PrivateKey;
use vault_update::manifest::{platform_of_this_program, Asset, Manifest};

pub const VARIABLE_OF_THE_BUILD: &str = "VAULT_BUILD_OF_A_TEST";
pub const LATEST_JSON: &str = "/latest.json";
const NAME_OF_THE_PROGRAM: &str = "vault_of_the_tests";
const VARIABLES_OF_AN_UPDATE: [&str; 12] = [
    "XDG_CACHE_HOME",
    "VAULT_UPDATE_TOKEN",
    "VAULT_BIN_DIR",
    "VAULT_EXT_DIR",
    "HTTPS_PROXY",
    "https_proxy",
    "HTTP_PROXY",
    "http_proxy",
    "ALL_PROXY",
    "all_proxy",
    "NO_PROXY",
    "no_proxy",
];

pub struct Release {
    pub manifest: Manifest,
    pub latest_json: Vec<u8>,
    pub file: Vec<u8>,
}

impl Release {
    pub fn asset(&self) -> &Asset {
        &self.manifest.assets[&platform_of_this_program()]
    }

    pub fn path_of_the_file(&self) -> String {
        format!("/{}", self.asset().name)
    }

    pub fn answers(&self) -> impl FnMut(&Request) -> Answer + Send + 'static {
        self.answers_with(Answer::with(self.file.clone()))
    }

    pub fn answers_with(&self, file: Answer) -> impl FnMut(&Request) -> Answer + Send + 'static {
        let answers = BTreeMap::from([
            (
                LATEST_JSON.to_owned(),
                Answer::with(self.latest_json.clone()),
            ),
            (self.path_of_the_file(), file),
        ]);
        move |request| {
            answers
                .get(&request.path)
                .cloned()
                .unwrap_or_else(|| Answer::of(404))
        }
    }
}

pub fn asset_of(name: &str, file: &[u8]) -> Asset {
    let sum = aws_lc_rs::digest::digest(&aws_lc_rs::digest::SHA256, file);
    Asset {
        name: name.to_owned(),
        sha256: hexadecimal_of(sum.as_ref()),
        size: i64::try_from(file.len()).unwrap(),
    }
}

pub fn paths_in(folder: &Path) -> Vec<PathBuf> {
    fs::read_dir(folder).map_or_default(|found| found.map(|entry| entry.unwrap().path()).collect())
}

pub struct Computer {
    pub world: World,
    pub build: Build,
    pub program: PathBuf,
    pub key: PrivateKey,
}

fn program_of_the_tests() -> PathBuf {
    let program = Path::new(PROGRAM)
        .with_file_name("examples")
        .join(format!("{NAME_OF_THE_PROGRAM}{}", env::consts::EXE_SUFFIX));
    assert!(
        program.is_file(),
        "{} is not built: cargo build --package vault --example {NAME_OF_THE_PROGRAM}",
        program.display()
    );
    program
}

impl Computer {
    pub fn with_a_build_without_a_source() -> Self {
        let key = PrivateKey::new().unwrap();
        let build = Build::with(&ValuesOfABuild {
            version: Some("1.1.7"),
            default_source: None,
        });
        let world = World::new();
        Self {
            build: Build {
                #[cfg(target_os = "macos")]
                administrator: Administrator {
                    sudo: world.folder.join("no-sudo"),
                    program_that_asks: world.folder.join("no-program-that-asks"),
                    ..build.administrator
                },
                public_key: key.public_key().text(),
                roots: Roots::Given(Vec::new()),
                ..build
            },
            world,
            program: program_of_the_tests(),
            key,
        }
    }

    pub fn with_the_source(server: &Server) -> Self {
        let mut computer = Self::with_a_build_without_a_source();
        computer.build.default_source = Some(server.address());
        computer.trust(server);
        computer
    }

    pub fn trust(&mut self, server: &Server) {
        match &mut self.build.roots {
            Roots::Given(certificates) => certificates.push(server.certificate.clone()),
            Roots::OfTheComputer => {
                self.build.roots = Roots::Given(vec![server.certificate.clone()]);
            }
        }
    }

    pub fn surround(&self, command: &mut Command) {
        self.world.surround(command);
        for variable in VARIABLES_OF_AN_UPDATE {
            command.env_remove(variable);
        }
        let build = self.world.folder.join("build.json");
        fs::write(&build, serde_json::to_string(&self.build).unwrap()).unwrap();
        command
            .env_remove("VAULT_FILE")
            .env("LocalAppData", self.world.home().join("LocalAppData"))
            .env(VARIABLE_OF_THE_BUILD, build);
    }

    pub fn command(&self, arguments: &[&str]) -> Command {
        let mut command = Command::new(&self.program);
        self.surround(&mut command);
        command.args(arguments);
        command
    }

    #[cfg(target_os = "macos")]
    pub fn command_without_a_terminal(&self, arguments: &[&str]) -> Command {
        let mut command = Command::new("/usr/bin/perl");
        self.surround(&mut command);
        command
            .args(["-e", STARTS_WITHOUT_A_TERMINAL])
            .arg(&self.program)
            .args(arguments);
        command
    }

    pub fn said(&self, arguments: &[&str]) -> Said {
        said_by(&mut self.command(arguments))
    }

    pub fn host(&self) -> HostProcess {
        HostProcess::started_by(&mut self.command(&[ORIGIN]))
    }

    pub fn signed(&self, manifest: &str) -> Vec<u8> {
        let signed = ["vault-update/v1\n", manifest].concat();
        format!(
            r#"{{"manifest":"{}","signature":"{}"}}"#,
            BASE64_STANDARD.encode(manifest),
            BASE64_STANDARD.encode(self.key.signature_of(signed.as_bytes()))
        )
        .into_bytes()
    }

    pub fn release_with(&self, version: &str, file: &[u8]) -> Release {
        let platform = platform_of_this_program();
        let name = format!("vault-{version}-{platform}.of-a-test.exe");
        let manifest = Manifest {
            version: version.to_owned(),
            published_at: String::from("2026-12-24T00:00:00Z"),
            assets: BTreeMap::from([(platform, asset_of(&name, file))]),
        };
        Release {
            latest_json: manifest.signed(&self.key).unwrap().into_bytes(),
            manifest,
            file: file.to_vec(),
        }
    }

    pub fn release(&self, version: &str) -> Release {
        self.release_with(version, b"the file of a release")
    }

    pub fn folder_of_the_downloads(&self) -> PathBuf {
        let home = self.world.home();
        let caches = if cfg!(windows) {
            home.join("LocalAppData")
        } else if cfg!(target_os = "macos") {
            home.join("Library").join("Caches")
        } else {
            home.join(".cache")
        };
        caches.join("vault").join("update")
    }

    pub fn downloads(&self) -> Vec<PathBuf> {
        paths_in(&self.folder_of_the_downloads())
    }

    pub fn set_the_source(&self, server: &Server) {
        let said = self.said(&["update", "source", &server.address()]);
        assert_eq!((said.status, said.error.as_str()), (0, ""));
    }
}
