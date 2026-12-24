use crate::enclave::Enclave;
use crate::places::Places;
use crate::presence;
use crate::vault_file;
use std::fmt;
use std::fs;
use std::io;
use zeroize::Zeroizing;

#[derive(Debug)]
pub enum Failure {
    NoTerminal(io::Error),
    VaultNotRead(io::Error),
    Vault(vault_file::Failure),
    Presence(presence::Failure),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoTerminal(cause) => write!(
                formatter,
                "터미널이 없어 마스터 비밀번호나 복구 키를 받지 못했습니다. 터미널에서 직접 실행하세요: {cause}"
            ),
            Self::VaultNotRead(cause) => write!(formatter, "금고 파일을 읽지 못했습니다: {cause}"),
            Self::Vault(cause) => write!(formatter, "{cause}"),
            Self::Presence(cause) => write!(formatter, "{cause}"),
        }
    }
}

pub fn enroll(
    places: &Places,
    enclave: &dyn Enclave,
    typed_at_the_terminal_after: &dyn Fn(&str) -> io::Result<String>,
) -> Result<(), Failure> {
    let text = fs::read_to_string(&places.vault_file).map_err(Failure::VaultNotRead)?;
    let vault = vault_file::read(&text).map_err(Failure::Vault)?;
    let prompt = vault.secret_of_the_person().prompt();
    let typed = Zeroizing::new(typed_at_the_terminal_after(prompt).map_err(Failure::NoTerminal)?);
    let key = vault.key_from(&typed).map_err(Failure::Vault)?;
    let file = presence::wrap(vault.id(), &key, enclave).map_err(Failure::Presence)?;
    presence::write(&places.presence_file, &file).map_err(Failure::Presence)
}
