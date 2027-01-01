#![cfg(test)]

use crate::run_that_asks::{ConnectedMac, EndedRun, RunThatGoesOn};
use crate::support::{request, send, when, Got};
use std::fs;
use std::path::PathBuf;
use vault_key::protocol::Names;

#[derive(Clone)]
pub struct AddressOfARun {
    address: String,
    token: String,
}

pub struct Command {
    run: RunThatGoesOn,
    pub at: AddressOfARun,
    end: PathBuf,
}

impl AddressOfARun {
    pub fn sends(&self) -> Option<Got> {
        let bearer = format!("Bearer {}", self.token);
        let headers = [("host", self.address.as_str()), ("authorization", &bearer)];
        send(&self.address, &request("GET", "/v1/models", &headers))
    }
}

impl Command {
    pub fn started_after(
        gives_its_keys: impl FnOnce(&ConnectedMac),
        (mac, names): (&ConnectedMac, Names),
    ) -> Self {
        let told = mac.file_of_a_command();
        let end = mac.file_of_a_command();
        let script = format!(
            r#"printf '%s\n' "$ADDRESS" "$TOKEN" > '{told}.part'
mv '{told}.part' '{told}'
while [ -e '{told}' ] && [ ! -e '{end}' ]; do sleep 0.02; done"#,
            told = told.display(),
            end = end.display()
        );
        let run = mac.starts_a_script(names, &script);
        gives_its_keys(mac);
        when(|| told.exists());
        let text = fs::read_to_string(told).unwrap();
        let (address, token) = text.trim_end().split_once('\n').unwrap();
        Self {
            run,
            at: AddressOfARun {
                address: address.strip_prefix("http://").unwrap().to_owned(),
                token: token.to_owned(),
            },
            end,
        }
    }

    pub fn ended(self) -> EndedRun {
        fs::write(self.end, "").unwrap();
        self.run.ended()
    }

    pub fn ends(self) {
        self.ended().succeeded();
    }
}
