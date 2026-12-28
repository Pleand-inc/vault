#![cfg(test)]

use serde::Deserialize;
use vault_key::address::{a_login_of_the_address_fits, is_an_origin_of_a_page};

const ADDRESSES_OF_LOGINS_AND_PAGES: &str =
    include_str!("../fixtures/addresses-of-logins-and-pages.json");

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct AddressesOfLoginsAndPages {
    fit: Vec<(String, String)>,
    do_not_fit: Vec<(String, String)>,
}

fn addresses_of_logins_and_pages() -> AddressesOfLoginsAndPages {
    serde_json::from_str(ADDRESSES_OF_LOGINS_AND_PAGES).unwrap()
}

#[test]
fn a_login_fits_a_page_of_its_host_and_of_a_host_under_it_with_its_scheme_and_port() {
    for (address, page) in addresses_of_logins_and_pages().fit {
        assert!(
            a_login_of_the_address_fits(&address, &page),
            "{address} {page}"
        );
    }
}

#[test]
fn a_login_fits_no_page_of_another_host_scheme_or_port() {
    for (address, page) in addresses_of_logins_and_pages().do_not_fit {
        assert!(
            !a_login_of_the_address_fits(&address, &page),
            "{address} {page}"
        );
    }
}

#[test]
fn a_page_of_plain_http_is_an_origin_on_this_computer_alone() {
    for page in [
        "http://localhost",
        "http://127.0.0.1:3000",
        "http://[::1]:3000",
    ] {
        assert!(is_an_origin_of_a_page(page), "{page}");
    }
    for page in [
        "http://127.0.0.2:3000",
        "http://localhost.example.com",
        "http://shop.localhost",
        "http://[::2]:3000",
    ] {
        assert!(!is_an_origin_of_a_page(page), "{page}");
        assert!(!a_login_of_the_address_fits(page, page), "{page}");
    }
}
