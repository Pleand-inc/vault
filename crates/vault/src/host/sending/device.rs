use if_addrs::{get_if_addrs, IfAddr, IfOperStatus, Ifv4Addr, Interface};
use std::collections::BTreeSet;
use std::net::{Ipv4Addr, SocketAddrV4};

const NAME_OF_A_DEVICE_WITHOUT_ONE: &str = "vault";

#[cfg(unix)]
fn full_name_of_this_device() -> String {
    rustix::system::uname()
        .nodename()
        .to_string_lossy()
        .into_owned()
}

#[cfg(windows)]
fn full_name_of_this_device() -> String {
    let of_the_network = winsafe::HKEY::LOCAL_MACHINE.RegGetValue(
        Some(r"SYSTEM\CurrentControlSet\Services\Tcpip\Parameters"),
        Some("NV Hostname"),
        winsafe::co::RRF::RT_REG_SZ,
    );
    if let Ok(winsafe::RegistryValue::Sz(name)) = of_the_network {
        name
    } else {
        winsafe::GetComputerName().unwrap_or_default()
    }
}

fn up_to_the_first_dot(name: &str) -> String {
    match name.split_once('.') {
        Some((first, _)) if !first.is_empty() => first.to_owned(),
        Some(_) | None => name.to_owned(),
    }
}

pub fn name_of_this_device() -> String {
    match full_name_of_this_device().as_str() {
        "" => NAME_OF_A_DEVICE_WITHOUT_ONE.to_owned(),
        name => up_to_the_first_dot(name),
    }
}

fn address_in_the_network(interface: Interface) -> Option<Ifv4Addr> {
    match interface.addr {
        IfAddr::V4(address)
            if interface.oper_status == IfOperStatus::Up && !address.is_loopback() =>
        {
            Some(address)
        }
        IfAddr::V4(_) | IfAddr::V6(_) => None,
    }
}

fn addresses_of(interfaces: Vec<Interface>) -> Vec<Ifv4Addr> {
    interfaces
        .into_iter()
        .filter_map(address_in_the_network)
        .collect()
}

fn addresses_of_this_device() -> Vec<Ifv4Addr> {
    get_if_addrs().map_or_default(addresses_of)
}

pub fn addresses_in_the_network() -> Vec<String> {
    addresses_of_this_device()
        .iter()
        .map(|address| address.ip.to_string())
        .collect()
}

fn address_of_the_whole_network(address: &Ifv4Addr) -> Option<Ipv4Addr> {
    address
        .broadcast
        .map(|_| Ipv4Addr::from_bits(address.ip.to_bits() | !address.netmask.to_bits()))
}

fn places_reached_from(addresses: &[Ifv4Addr], port: u16) -> Vec<SocketAddrV4> {
    addresses
        .iter()
        .filter_map(address_of_the_whole_network)
        .chain([Ipv4Addr::BROADCAST, Ipv4Addr::LOCALHOST])
        .collect::<BTreeSet<Ipv4Addr>>()
        .into_iter()
        .map(|address| SocketAddrV4::new(address, port))
        .collect()
}

pub fn places_to_ask(port: u16) -> Vec<SocketAddrV4> {
    places_reached_from(&addresses_of_this_device(), port)
}

#[cfg(test)]
mod tests {
    use super::{addresses_of, name_of_this_device, places_reached_from, up_to_the_first_dot};
    use if_addrs::{IfAddr, IfOperStatus, Ifv4Addr, Ifv6Addr, Interface};
    use std::net::{Ipv4Addr, Ipv6Addr, SocketAddrV4};

    fn interface(addr: IfAddr) -> Interface {
        Interface {
            name: "a".to_owned(),
            addr,
            index: None,
            oper_status: IfOperStatus::Up,
            is_p2p: false,
            mac_addr: None,
            #[cfg(windows)]
            adapter_name: "a".to_owned(),
        }
    }

    fn of_version_4(ip: [u8; 4], netmask: [u8; 4], broadcast: Option<[u8; 4]>) -> Interface {
        interface(IfAddr::V4(Ifv4Addr {
            ip: ip.into(),
            netmask: netmask.into(),
            prefixlen: 0,
            broadcast: broadcast.map(Into::into),
        }))
    }

    fn of_version_6() -> Interface {
        interface(IfAddr::V6(Ifv6Addr {
            ip: Ipv6Addr::UNSPECIFIED,
            netmask: Ipv6Addr::UNSPECIFIED,
            prefixlen: 0,
            broadcast: None,
        }))
    }

    fn that_is_down(interface: Interface) -> Interface {
        Interface {
            oper_status: IfOperStatus::Down,
            ..interface
        }
    }

    #[test]
    fn a_name_ends_before_its_first_dot() {
        for (full, name) in [
            ("mac.local", "mac"),
            ("mac", "mac"),
            ("mac.company.example", "mac"),
            (".local", ".local"),
        ] {
            assert_eq!(up_to_the_first_dot(full), name);
        }
        let name = name_of_this_device();
        assert!(!name.is_empty() && !name.contains('.'), "{name}");
    }

    #[test]
    fn a_question_goes_once_to_each_network_to_every_device_and_to_this_one() {
        let addresses = addresses_of(vec![
            of_version_4([127, 0, 0, 1], [255, 0, 0, 0], None),
            of_version_4([192, 0, 2, 7], [255, 255, 255, 0], Some([192, 0, 2, 255])),
            of_version_4([192, 0, 2, 8], [255, 255, 255, 0], Some([192, 0, 2, 255])),
            of_version_6(),
            of_version_4(
                [198, 51, 100, 9],
                [255, 255, 255, 128],
                Some([198, 51, 100, 127]),
            ),
            of_version_4([203, 0, 113, 5], [255, 255, 255, 255], None),
            that_is_down(of_version_4(
                [203, 0, 113, 9],
                [255, 255, 255, 0],
                Some([203, 0, 113, 255]),
            )),
        ]);

        assert_eq!(
            addresses
                .iter()
                .map(|address| address.ip.octets())
                .collect::<Vec<[u8; 4]>>(),
            [
                [192, 0, 2, 7],
                [192, 0, 2, 8],
                [198, 51, 100, 9],
                [203, 0, 113, 5]
            ]
        );
        assert_eq!(
            places_reached_from(&addresses, 47133),
            [
                [127, 0, 0, 1],
                [192, 0, 2, 255],
                [198, 51, 100, 127],
                [255, 255, 255, 255]
            ]
            .map(|address| SocketAddrV4::new(Ipv4Addr::from(address), 47133))
        );
    }
}
