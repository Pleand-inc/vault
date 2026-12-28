use super::code::{self, code_of_the_step};
use super::enrollment::Enrollment;

pub const MOST_WRONG_CODES: u32 = 20;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Verdict {
    Taken,
    Used { left: u32 },
    Wrong { left: u32 },
    Ended,
}

pub fn step_of_a_right_code(
    secret: &[u8],
    code: &str,
    step_of_now: u64,
) -> Result<Option<u64>, code::Failure> {
    let steps = [
        step_of_now.checked_sub(1),
        Some(step_of_now),
        step_of_now.checked_add(1),
    ];
    let mut right = None;
    for step in steps.into_iter().flatten() {
        if code_of_the_step(secret, step)? == code {
            right = Some(step);
        }
    }
    Ok(right)
}

fn counted(enrollment: Enrollment, verdict_with: fn(u32) -> Verdict) -> (Enrollment, Verdict) {
    let wrong_codes = enrollment.wrong_codes + 1;
    let verdict = if wrong_codes >= MOST_WRONG_CODES {
        Verdict::Ended
    } else {
        verdict_with(MOST_WRONG_CODES - wrong_codes)
    };
    (
        Enrollment {
            wrong_codes,
            ..enrollment
        },
        verdict,
    )
}

pub fn check(
    enrollment: Enrollment,
    code: &str,
    step_of_now: u64,
) -> Result<(Enrollment, Verdict), code::Failure> {
    if enrollment.wrong_codes >= MOST_WRONG_CODES {
        return Ok((enrollment, Verdict::Ended));
    }
    Ok(
        match step_of_a_right_code(enrollment.secret.as_slice(), code, step_of_now)? {
            Some(step) if step > enrollment.last_step => (
                Enrollment {
                    last_step: step,
                    ..enrollment
                },
                Verdict::Taken,
            ),
            Some(_) => counted(enrollment, |left| Verdict::Used { left }),
            None => counted(enrollment, |left| Verdict::Wrong { left }),
        },
    )
}

#[cfg(test)]
mod tests {
    use super::super::code::code_of_the_step;
    use super::super::enrollment::Enrollment;
    use super::{check, step_of_a_right_code, Verdict, MOST_WRONG_CODES};
    use std::path::PathBuf;
    use zeroize::Zeroizing;

    const SECRET: &[u8; 20] = b"12345678901234567890";
    const STEP_OF_NOW: u64 = 100;

    fn enrollment_with(last_step: u64, wrong_codes: u32) -> Enrollment {
        Enrollment {
            user: 501,
            vault_file: PathBuf::from("/Users/dana/vault.json"),
            vault_id: String::from("an id"),
            vault_key: Zeroizing::new([7; 32]),
            secret: Zeroizing::new(*SECRET),
            last_step,
            wrong_codes,
        }
    }

    fn code_of(step: u64) -> String {
        code_of_the_step(SECRET, step).unwrap()
    }

    fn a_wrong_code() -> String {
        let right = [STEP_OF_NOW - 1, STEP_OF_NOW, STEP_OF_NOW + 1].map(code_of);
        (0..1_000_000)
            .map(|number| format!("{number:06}"))
            .find(|code| !right.contains(code))
            .unwrap()
    }

    fn checked(enrollment: Enrollment, code: &str) -> (Enrollment, Verdict) {
        check(enrollment, code, STEP_OF_NOW).unwrap()
    }

    #[test]
    fn takes_the_code_of_the_step_of_now_and_keeps_its_step() {
        let (enrollment, verdict) = checked(enrollment_with(0, 0), &code_of(STEP_OF_NOW));

        assert_eq!(verdict, Verdict::Taken);
        assert_eq!(enrollment.last_step, STEP_OF_NOW);
        assert_eq!(enrollment.wrong_codes, 0);
    }

    #[test]
    fn takes_the_code_of_the_step_before_or_after() {
        for step in [STEP_OF_NOW - 1, STEP_OF_NOW + 1] {
            let (enrollment, verdict) = checked(enrollment_with(0, 0), &code_of(step));

            assert_eq!(verdict, Verdict::Taken, "{step}");
            assert_eq!(enrollment.last_step, step);
        }
    }

    #[test]
    fn refuses_a_code_two_steps_away_as_a_wrong_code() {
        for step in [STEP_OF_NOW - 2, STEP_OF_NOW + 2] {
            let (enrollment, verdict) = checked(enrollment_with(0, 0), &code_of(step));

            assert_eq!(verdict, Verdict::Wrong { left: 19 }, "{step}");
            assert_eq!(enrollment.last_step, 0);
        }
    }

    #[test]
    fn refuses_the_same_code_a_second_time_as_used_and_counts_it() {
        let (enrollment, _) = checked(enrollment_with(0, 0), &code_of(STEP_OF_NOW));

        let (enrollment, verdict) = checked(enrollment, &code_of(STEP_OF_NOW));

        assert_eq!(verdict, Verdict::Used { left: 19 });
        assert_eq!(enrollment.wrong_codes, 1);
        assert_eq!(enrollment.last_step, STEP_OF_NOW);
    }

    #[test]
    fn refuses_the_code_of_an_earlier_step_after_a_later_one() {
        let (enrollment, _) = checked(enrollment_with(0, 0), &code_of(STEP_OF_NOW + 1));

        let (enrollment, verdict) = checked(enrollment, &code_of(STEP_OF_NOW));

        assert_eq!(verdict, Verdict::Used { left: 19 });
        assert_eq!(enrollment.last_step, STEP_OF_NOW + 1);
    }

    #[test]
    fn refuses_the_first_code_of_the_enrollment_as_used() {
        let (_, verdict) = checked(enrollment_with(STEP_OF_NOW, 0), &code_of(STEP_OF_NOW));

        assert_eq!(verdict, Verdict::Used { left: 19 });
    }

    #[test]
    fn counts_a_wrong_code() {
        let (enrollment, verdict) = checked(enrollment_with(0, 0), &a_wrong_code());

        assert_eq!(verdict, Verdict::Wrong { left: 19 });
        assert_eq!(enrollment.wrong_codes, 1);
    }

    #[test]
    fn does_not_lower_the_count_with_a_right_code_between_wrong_ones() {
        let (enrollment, _) = checked(enrollment_with(0, 0), &a_wrong_code());
        let (enrollment, taken) = checked(enrollment, &code_of(STEP_OF_NOW));

        let (enrollment, verdict) = checked(enrollment, &a_wrong_code());

        assert_eq!(taken, Verdict::Taken);
        assert_eq!(verdict, Verdict::Wrong { left: 18 });
        assert_eq!(enrollment.wrong_codes, 2);
    }

    #[test]
    fn ends_the_enrollment_at_the_twentieth_wrong_code() {
        let (enrollment, verdict) =
            checked(enrollment_with(0, MOST_WRONG_CODES - 1), &a_wrong_code());

        assert_eq!(verdict, Verdict::Ended);
        assert_eq!(enrollment.wrong_codes, MOST_WRONG_CODES);
    }

    #[test]
    fn ends_the_enrollment_at_a_twentieth_code_that_was_used() {
        let (_, verdict) = checked(
            enrollment_with(STEP_OF_NOW, MOST_WRONG_CODES - 1),
            &code_of(STEP_OF_NOW),
        );

        assert_eq!(verdict, Verdict::Ended);
    }

    #[test]
    fn takes_no_code_after_the_twentieth_and_keeps_the_count() {
        for code in [code_of(STEP_OF_NOW), a_wrong_code()] {
            let (enrollment, verdict) = checked(enrollment_with(0, MOST_WRONG_CODES), &code);

            assert_eq!(verdict, Verdict::Ended);
            assert_eq!(enrollment.wrong_codes, MOST_WRONG_CODES);
            assert_eq!(enrollment.last_step, 0);
        }
    }

    #[test]
    fn finds_the_step_of_a_right_code_within_one_step_of_now() {
        assert_eq!(
            step_of_a_right_code(SECRET, &code_of(STEP_OF_NOW + 1), STEP_OF_NOW).unwrap(),
            Some(STEP_OF_NOW + 1)
        );
        assert_eq!(
            step_of_a_right_code(SECRET, &code_of(STEP_OF_NOW + 2), STEP_OF_NOW).unwrap(),
            None
        );
    }

    #[test]
    fn checks_the_code_of_step_0_with_no_step_before_it() {
        assert_eq!(
            step_of_a_right_code(SECRET, &code_of(0), 0).unwrap(),
            Some(0)
        );
    }
}
