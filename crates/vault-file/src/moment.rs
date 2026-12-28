use time::{OffsetDateTime, UtcOffset};

#[must_use]
pub fn text_of(moment: OffsetDateTime) -> String {
    let moment = moment.to_offset(UtcOffset::UTC);
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.{:03}Z",
        moment.year(),
        u8::from(moment.month()),
        moment.day(),
        moment.hour(),
        moment.minute(),
        moment.second(),
        moment.millisecond()
    )
}

#[must_use]
pub fn now() -> String {
    text_of(OffsetDateTime::now_utc())
}

#[cfg(test)]
mod tests {
    use super::text_of;
    use time::{Date, Month, Time, UtcOffset};

    #[test]
    fn a_moment_is_written_in_utc_with_milliseconds() {
        let on_the_clock_of_seoul = Date::from_calendar_date(2027, Month::January, 1)
            .unwrap()
            .with_time(Time::from_hms_milli(8, 2, 3, 4).unwrap())
            .assume_offset(UtcOffset::from_hms(9, 0, 0).unwrap());

        assert_eq!(text_of(on_the_clock_of_seoul), "2026-12-31T23:02:03.004Z");
    }
}
