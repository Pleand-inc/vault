#![cfg(test)]

use std::net::TcpStream;
use std::ops::Range;
use vault_key::sealed::random_bytes;

const PORTS_BELOW_THE_ONES_OF_CONNECTIONS: Range<u16> = 20_000..32_768;

pub fn free_port() -> u16 {
    let count = PORTS_BELOW_THE_ONES_OF_CONNECTIONS.end - PORTS_BELOW_THE_ONES_OF_CONNECTIONS.start;
    loop {
        let picked = u16::from_be_bytes(random_bytes::<2>().unwrap());
        let port = PORTS_BELOW_THE_ONES_OF_CONNECTIONS.start + picked % count;
        if TcpStream::connect(("127.0.0.1", port)).is_err() {
            return port;
        }
    }
}
