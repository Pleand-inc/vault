#![cfg(test)]

use crate::support::{said_by, Said, World};
use std::env::consts::EXE_SUFFIX;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

const BUILD_SCRIPT: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/build.rs");
const PROGRAM_THAT_LEAVES_A_MARK: &str = r#"fn main() { std::fs::write("started", "").unwrap(); }"#;
pub const NAME_OF_THE_MARK: &str = "started";

struct Build {
    world: World,
    script: PathBuf,
}

pub fn compile(source: &Path, program: &Path) {
    let compiler = Path::new(env!("CARGO")).with_file_name(format!("rustc{EXE_SUFFIX}"));
    let said = said_by(
        Command::new(compiler)
            .args(["--edition", "2021", "-o"])
            .args([program, source]),
    );
    assert_eq!(said.status, 0, "{}", said.error);
}

pub fn compile_a_program_that_leaves_a_mark_where_it_is_started(program: &Path) {
    let source = program.with_extension("rs");
    fs::write(&source, PROGRAM_THAT_LEAVES_A_MARK).unwrap();
    compile(&source, program);
}

impl Build {
    fn new() -> Self {
        let world = World::new();
        let script = world.folder.join(format!("build{EXE_SUFFIX}"));
        compile(Path::new(BUILD_SCRIPT), &script);
        for folder in ["programs", "out"] {
            fs::create_dir(world.folder.join(folder)).unwrap();
        }
        Self { world, script }
    }

    fn for_a_system(&self, system: &str) -> Command {
        let mut command = Command::new(&self.script);
        command
            .current_dir(&self.world.folder)
            .env("CARGO_MANIFEST_DIR", env!("CARGO_MANIFEST_DIR"))
            .env("OUT_DIR", self.world.folder.join("out"))
            .env("CARGO_CFG_TARGET_OS", system)
            .env("CARGO_CFG_TARGET_ARCH", "aarch64");
        command
    }

    fn with_the_programs_of_the_test(&self, system: &str) -> Said {
        said_by(
            self.for_a_system(system)
                .env("PATH", self.world.folder.join("programs")),
        )
    }
}

#[test]
fn the_swift_compiler_is_started_for_macos_alone() {
    let build = Build::new();
    let compiler = format!("programs/swiftc{EXE_SUFFIX}");
    compile_a_program_that_leaves_a_mark_where_it_is_started(&build.world.folder.join(compiler));
    let mark = build.world.folder.join(NAME_OF_THE_MARK);

    for (system, is_started) in [("linux", false), ("windows", false), ("macos", true)] {
        let said = build.with_the_programs_of_the_test(system);

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{system}");
        assert_eq!(mark.exists(), is_started, "{system}");
    }
}

#[test]
fn a_build_for_macos_without_the_swift_compiler_fails_and_names_it() {
    let said = Build::new().with_the_programs_of_the_test("macos");

    assert_ne!(said.status, 0);
    assert!(
        said.error
            .contains("the Swift compiler swiftc was not started"),
        "{}",
        said.error
    );
}

#[test]
fn the_tests_alone_are_built_with_a_program_in_the_place_of_the_helper() {
    let crate_of_vault = Path::new(env!("CARGO_MANIFEST_DIR"));
    let text_of = |file: PathBuf| fs::read_to_string(file).unwrap();
    let manifest = text_of(crate_of_vault.join("Cargo.toml"));
    let (_before, tests) = manifest.split_once("[dev-dependencies]").unwrap();
    let mut files = vec![
        crate_of_vault.join("../../.github/workflows/ci.yml"),
        crate_of_vault.join("../../.github/workflows/release.yml"),
    ];
    files.extend(
        fs::read_dir(crate_of_vault.join("../../scripts"))
            .unwrap()
            .map(|found| found.unwrap().path())
            .filter(|path| path.is_file()),
    );

    assert!(tests.contains(r#"vault = { path = ".", features = ["stand-ins"] }"#));
    assert_eq!(manifest.matches("stand-ins").count(), 2);
    assert!(manifest.contains("stand-ins = []"));
    for file in files {
        let text = text_of(file.clone());
        for name in ["stand-ins", "--all-features"] {
            assert!(!text.contains(name), "{}: {name}", file.display());
        }
    }
}

#[cfg(target_os = "macos")]
#[test]
fn each_object_of_the_helper_names_macos_11_for_both_processors() {
    let build = Build::new();
    for (processor, name) in [("aarch64", "arm64"), ("x86_64", "x86_64")] {
        let said = said_by(
            build
                .for_a_system("macos")
                .env("CARGO_CFG_TARGET_ARCH", processor),
        );
        assert_eq!(said.status, 0, "{}", said.error);

        let library = build.world.folder.join("out/libpresence.a");
        let processors = said_by(Command::new("/usr/bin/lipo").arg("-archs").arg(&library));
        let commands = said_by(Command::new("/usr/bin/otool").arg("-l").arg(&library));

        assert_eq!(processors.output.trim(), name);
        let objects = commands.output.matches("cmd LC_BUILD_VERSION").count();
        assert!(objects > 0, "{processor}");
        assert_eq!(
            commands.output.matches("minos 11.0\n").count(),
            objects,
            "{processor}"
        );
    }
}

#[cfg(target_os = "macos")]
#[test]
fn code_that_the_swift_compiler_refuses_ends_the_build_with_what_it_says() {
    let build = Build::new();
    let sources = build.world.folder.join("vault/presence");
    fs::create_dir_all(&sources).unwrap();
    for (code, refusal) in [
        ("let count: Int = \"one\"\n", "cannot convert value of type"),
        (
            "func count() {\n  let unread = 1\n}\n",
            "'unread' was never used",
        ),
        (
            "struct Count {\n  static var total = 0\n}\n",
            "is not concurrency-safe",
        ),
        (
            "func first(of numbers: UnsafePointer<Int>) -> Int {\n  numbers.pointee\n}\n",
            "not marked with 'unsafe'",
        ),
    ] {
        fs::write(sources.join("main.swift"), code).unwrap();

        let said = said_by(
            build
                .for_a_system("macos")
                .env("CARGO_MANIFEST_DIR", build.world.folder.join("vault")),
        );

        assert_ne!(said.status, 0, "{code}");
        assert!(said.error.contains(refusal), "{code}: {}", said.error);
    }
}
