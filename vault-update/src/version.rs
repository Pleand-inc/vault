const MOST_DIGITS_OF_A_NUMBER: usize = 9;

fn number_of(part: &str) -> Option<u32> {
    let is_a_number = (1..=MOST_DIGITS_OF_A_NUMBER).contains(&part.len())
        && part.chars().all(|digit| digit.is_ascii_digit());
    is_a_number.then(|| part.parse().ok()).flatten()
}

fn numbers_of(version: &str) -> Option<[u32; 3]> {
    let numbers = version
        .split('.')
        .map(number_of)
        .collect::<Option<Vec<_>>>()?;
    numbers.try_into().ok()
}

#[must_use]
pub fn is_a_version(text: &str) -> bool {
    numbers_of(text).is_some()
}

#[must_use]
pub fn is_newer(version: &str, than: &str) -> bool {
    match (numbers_of(version), numbers_of(than)) {
        (Some(version), Some(than)) => version > than,
        (None, _) | (_, None) => false,
    }
}

#[cfg(test)]
mod tests {
    use super::{is_a_version, is_newer};

    #[test]
    fn versions_are_compared_as_numbers_from_the_first_that_differs() {
        for (version, than, expected) in [
            ("1.0.10", "1.0.9", true),
            ("1.1.1", "1.0.45", true),
            ("1.0.45", "1.1.1", false),
            ("1.1.7", "1.1.7", false),
            ("1.1.9", "dev", false),
            ("dev", "1.1.9", false),
        ] {
            assert_eq!(is_newer(version, than), expected, "{version} {than}");
        }
    }

    #[test]
    fn a_version_is_three_numbers_of_at_most_nine_digits() {
        assert!(is_a_version("1.0.999999999"));
        for text in [
            "",
            "dev",
            "1.0",
            "1.0.1.1",
            "1..1",
            "1.0.1000000000",
            "v1.0.1",
            "1.0.-1",
            "1.0.+1",
        ] {
            assert!(!is_a_version(text), "{text}");
        }
    }
}
