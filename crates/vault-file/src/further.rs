use crate::fields::{self, Fields};
use crate::form::{self, check_the_format};
use crate::hexadecimal::hexadecimal_of;
use crate::stored::bytes_in;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

const BYTES_OF_AN_IDENTIFIER: usize = 16;
const END_OF_THE_FOLDER: &str = ".further";
const END_OF_A_FILE: &str = ".json";
const START_OF_A_HIDDEN_FILE: &str = ".";
const WAYS_TO_OPEN_A_FIRST_FILE: [&str; 3] = ["password", "recovery", "passkeys"];

#[derive(Debug)]
pub enum Failure {
    NotRead(io::Error),
    Form(form::Failure),
    AnotherIdentifier(String),
    OpenedInAnotherWay(&'static str),
    NameOfAnotherVault,
}

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub struct Identifier {
    bytes: [u8; BYTES_OF_AN_IDENTIFIER],
}

impl Identifier {
    #[must_use]
    pub fn read(text: &str) -> Option<Self> {
        let bytes = STANDARD.decode(text).ok()?;
        <[u8; BYTES_OF_AN_IDENTIFIER]>::try_from(bytes)
            .ok()
            .map(|bytes| Self { bytes })
    }

    #[must_use]
    pub fn text(&self) -> String {
        STANDARD.encode(self.bytes)
    }

    #[must_use]
    pub fn read_hexadecimal(text: &str) -> Option<Self> {
        let is_written_so = text.len() == 2 * BYTES_OF_AN_IDENTIFIER
            && text
                .chars()
                .all(|digit| matches!(digit, '0'..='9' | 'a'..='f'));
        if !is_written_so {
            return None;
        }
        u128::from_str_radix(text, 16).ok().map(|number| Self {
            bytes: number.to_be_bytes(),
        })
    }

    #[must_use]
    pub fn hexadecimal(&self) -> String {
        hexadecimal_of(&self.bytes)
    }

    fn name_of_the_file(&self) -> String {
        format!("{}{END_OF_A_FILE}", self.hexadecimal())
    }
}

#[derive(Debug)]
pub struct FurtherVault {
    pub id: Identifier,
    pub opened_by: String,
    created_at: Option<String>,
}

fn of_a_field(cause: fields::Failure) -> Failure {
    Failure::Form(form::Failure::Field(cause))
}

fn check_the_sealed_parts(fields: &Fields) -> Result<(), fields::Failure> {
    fields.object("openedBy")?.object("wrapped")?.sealed()?;
    fields.object("account")?.sealed()?;
    if let Some(data) = fields.object_if_any("data")? {
        data.sealed()?;
    }
    Ok(())
}

pub fn read(text: &[u8]) -> Result<FurtherVault, Failure> {
    let fields = Fields::read(text)
        .map_err(form::Failure::NotAnObject)
        .map_err(Failure::Form)?;
    check_the_format(&fields).map_err(Failure::Form)?;
    if let Some(way) = WAYS_TO_OPEN_A_FIRST_FILE
        .into_iter()
        .find(|way| fields.raw(way).is_some())
    {
        return Err(Failure::OpenedInAnotherWay(way));
    }
    check_the_sealed_parts(&fields).map_err(of_a_field)?;
    let id = fields.text("id").map_err(of_a_field)?;
    Ok(FurtherVault {
        id: Identifier::read(&id).ok_or(Failure::AnotherIdentifier(id))?,
        opened_by: fields
            .object("openedBy")
            .and_then(|opened_by| opened_by.text("vault"))
            .map_err(of_a_field)?,
        created_at: fields.value_if_any("createdAt").map_err(of_a_field)?,
    })
}

#[must_use]
pub fn folder_beside(first: &Path) -> PathBuf {
    let mut folder = first.as_os_str().to_owned();
    folder.push(END_OF_THE_FOLDER);
    PathBuf::from(folder)
}

#[must_use]
pub fn file_beside(first: &Path, id: &Identifier) -> PathBuf {
    folder_beside(first).join(id.name_of_the_file())
}

pub fn read_from(file: &Path, bytes: &[u8]) -> Result<FurtherVault, Failure> {
    let vault = read(bytes)?;
    if file.file_name() == Some(vault.id.name_of_the_file().as_ref()) {
        Ok(vault)
    } else {
        Err(Failure::NameOfAnotherVault)
    }
}

#[derive(Debug, Default)]
pub struct Found {
    pub opened: Vec<Identifier>,
    pub unread: Vec<PathBuf>,
}

fn is_the_name_of_a_vault(file: &Path) -> bool {
    file.file_name().is_some_and(|name| {
        let name = name.to_string_lossy();
        name.ends_with(END_OF_A_FILE) && !name.starts_with(START_OF_A_HIDDEN_FILE)
    })
}

fn files_in(folder: &Path) -> io::Result<Vec<PathBuf>> {
    let listed = match fs::read_dir(folder) {
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
        listed => listed?,
    };
    let mut files = listed
        .map(|found| found.map(|file| file.path()))
        .collect::<io::Result<Vec<PathBuf>>>()?;
    files.retain(|file| is_the_name_of_a_vault(file));
    files.sort();
    Ok(files)
}

fn vault_in(file: &Path) -> Result<Option<FurtherVault>, Failure> {
    bytes_in(file)
        .map_err(Failure::NotRead)?
        .map(|bytes| read_from(file, &bytes))
        .transpose()
}

pub fn find_beside(first: &Path, opener: &str) -> io::Result<Found> {
    let mut vaults = Vec::new();
    let mut unread = Vec::new();
    for file in files_in(&folder_beside(first))? {
        match vault_in(&file) {
            Ok(found) => vaults.extend(found.filter(|vault| vault.opened_by == opener)),
            Err(_) => unread.push(file),
        }
    }
    vaults.sort_by(|one, other| (&one.created_at, &one.id).cmp(&(&other.created_at, &other.id)));
    Ok(Found {
        opened: vaults.into_iter().map(|vault| vault.id).collect(),
        unread,
    })
}
