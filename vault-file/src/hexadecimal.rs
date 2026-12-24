#[must_use]
pub fn hexadecimal_of(bytes: &[u8]) -> String {
    bytes
        .iter()
        .flat_map(|byte| [byte >> 4, byte & 0x0f])
        .filter_map(|digit| char::from_digit(u32::from(digit), 16))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::hexadecimal_of;

    #[test]
    fn each_byte_has_two_digits_in_lower_case() {
        assert_eq!(hexadecimal_of(&[0x00, 0x0a, 0xf0, 0xff]), "000af0ff");
    }
}
