use std::env::{self, VarError};
use std::fmt;
use std::io;
use std::path::{Path, PathBuf};
use std::process::{Command, ExitCode, ExitStatus};

const NAME_OF_THE_LOWEST_MACOS: &str = "MACOSX_DEPLOYMENT_TARGET";
const FLAGS_OF_THE_COMPILER: [&str; 12] = [
    "-O",
    "-swift-version",
    "6",
    "-warnings-as-errors",
    "-strict-memory-safety",
    "-parse-as-library",
    "-emit-library",
    "-static",
    "-module-name",
    "presence",
    "-runtime-compatibility-version",
    "none",
];

enum Failure {
    NotSet(&'static str, VarError),
    NoMacOfThisProcessor(String),
    CompilerNotStarted(io::Error),
    RefusedByTheCompiler(ExitStatus),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotSet(name, cause) => write!(formatter, "{name} was not read: {cause}"),
            Self::NoMacOfThisProcessor(processor) => {
                write!(formatter, "no Mac has the processor {processor}")
            }
            Self::CompilerNotStarted(cause) => {
                write!(
                    formatter,
                    "the Swift compiler swiftc was not started: {cause}"
                )
            }
            Self::RefusedByTheCompiler(status) => write!(
                formatter,
                "the Swift compiler swiftc did not compile vault-key-presence/main.swift: {status}"
            ),
        }
    }
}

fn variable(name: &'static str) -> Result<String, Failure> {
    env::var(name).map_err(|cause| Failure::NotSet(name, cause))
}

fn folder(name: &'static str) -> Result<PathBuf, Failure> {
    variable(name).map(PathBuf::from)
}

fn kind_of_mac() -> Result<String, Failure> {
    let processor = match variable("CARGO_CFG_TARGET_ARCH")?.as_str() {
        "aarch64" => "arm64",
        "x86_64" => "x86_64",
        other => return Err(Failure::NoMacOfThisProcessor(other.to_owned())),
    };
    let lowest = variable(NAME_OF_THE_LOWEST_MACOS)?;
    Ok(format!("{processor}-apple-macos{lowest}"))
}

fn compile_the_helper(source: &Path, library: &Path) -> Result<(), Failure> {
    let status = Command::new("swiftc")
        .args(FLAGS_OF_THE_COMPILER)
        .args(["-target", &kind_of_mac()?, "-o"])
        .args([library, source])
        .status()
        .map_err(Failure::CompilerNotStarted)?;
    if status.success() {
        Ok(())
    } else {
        Err(Failure::RefusedByTheCompiler(status))
    }
}

fn put_the_helper_into_vault() -> Result<(), Failure> {
    let source = folder("CARGO_MANIFEST_DIR")?.join("../vault-key-presence/main.swift");
    let library = folder("OUT_DIR")?.join("libpresence.a");
    println!("cargo::rerun-if-changed={}", source.display());
    println!("cargo::rerun-if-env-changed={NAME_OF_THE_LOWEST_MACOS}");
    compile_the_helper(&source, &library)?;
    println!(
        "cargo::rustc-link-arg-bins=-Wl,-force_load,{}",
        library.display()
    );
    println!("cargo::rustc-link-arg-bins=-L/usr/lib/swift");
    Ok(())
}

fn build() -> Result<(), Failure> {
    println!("cargo::rerun-if-changed=build.rs");
    if variable("CARGO_CFG_TARGET_OS")? == "macos" {
        put_the_helper_into_vault()
    } else {
        Ok(())
    }
}

fn main() -> ExitCode {
    match build() {
        Ok(()) => ExitCode::SUCCESS,
        Err(failure) => {
            eprintln!("{failure}");
            ExitCode::FAILURE
        }
    }
}
