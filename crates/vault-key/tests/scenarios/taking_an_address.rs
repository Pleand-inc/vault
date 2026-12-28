#![cfg(test)]

use serde::Deserialize;
use vault_key::address::is_an_address_of_a_server;

const ADDRESSES: &str = include_str!("../fixtures/addresses-of-a-server.json");

#[derive(Deserialize)]
struct Addresses {
    taken: Vec<String>,
    refused: Vec<String>,
}

#[test]
fn an_address_is_taken_as_the_page_of_the_account_takes_it() {
    let addresses: Addresses = serde_json::from_str(ADDRESSES).unwrap();

    for address in addresses.taken {
        assert!(is_an_address_of_a_server(&address), "{address}");
    }
    for address in addresses.refused {
        assert!(!is_an_address_of_a_server(&address), "{address}");
    }
}
