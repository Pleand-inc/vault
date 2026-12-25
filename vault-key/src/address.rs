use std::net::{Ipv4Addr, Ipv6Addr};

const SCHEMES_WITH_THEIR_PORTS: [(&str, u16); 2] = [("https", 443), ("http", 80)];
const HOST_OF_THIS_COMPUTER: &str = "127.0.0.1";

fn is_a_port_that_is_written(port: &str, port_of_the_scheme: u16) -> bool {
    port.parse::<u16>()
        .is_ok_and(|number| number != port_of_the_scheme && number.to_string() == port)
}

fn is_of_a_name(character: char) -> bool {
    character.is_ascii_lowercase()
        || character.is_ascii_digit()
        || matches!(character, '.' | '-' | '_')
}

fn is_read_as_a_number(name: &str) -> bool {
    let last_part = name.trim_end_matches('.').rsplit('.').next();
    last_part.is_some_and(|part| {
        part.starts_with("0x") || part.chars().all(|character| character.is_ascii_digit())
    })
}

fn is_a_host(host: &str) -> bool {
    if let Some(number) = host
        .strip_prefix('[')
        .and_then(|rest| rest.strip_suffix(']'))
    {
        return number
            .parse::<Ipv6Addr>()
            .is_ok_and(|address| address.to_string() == number);
    }
    if is_read_as_a_number(host) {
        return host.parse::<Ipv4Addr>().is_ok();
    }
    !host.is_empty() && host.chars().all(is_of_a_name)
}

fn host_and_port_of(authority: &str) -> (&str, Option<&str>) {
    match authority.rsplit_once(':') {
        Some((host, port)) if !port.contains(']') => (host, Some(port)),
        Some(_) | None => (authority, None),
    }
}

#[must_use]
pub fn is_an_address_of_a_server(text: &str) -> bool {
    let Some((scheme, authority)) = text.split_once("://") else {
        return false;
    };
    let (host, port) = host_and_port_of(authority);
    SCHEMES_WITH_THEIR_PORTS
        .into_iter()
        .filter(|(known, _)| *known == scheme)
        .any(|(known, port_of_the_scheme)| {
            is_a_host(host)
                && (known == "https" || host == HOST_OF_THIS_COMPUTER)
                && port.is_none_or(|port| is_a_port_that_is_written(port, port_of_the_scheme))
        })
}
