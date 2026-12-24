use std::collections::{HashMap, HashSet};
use std::iter;

pub struct Step {
    pub id: Option<String>,
    pub moved_to: Option<String>,
}

pub struct Moves {
    held: HashSet<String>,
    named: HashMap<String, String>,
}

impl Moves {
    #[must_use]
    pub fn of(steps: Vec<Step>) -> Self {
        Self {
            held: steps.iter().filter_map(|step| step.id.clone()).collect(),
            named: steps
                .into_iter()
                .filter_map(|step| step.id.zip(step.moved_to))
                .collect(),
        }
    }

    fn leads_back_to_itself(&self, id: &str) -> bool {
        iter::successors(self.named.get(id), |at| self.named.get(*at))
            .take(self.named.len())
            .any(|at| at == id)
    }

    fn next_of(&self, step: &Step) -> Option<String> {
        let target = step.moved_to.as_ref()?;
        let is_of_a_circle = step
            .id
            .as_deref()
            .is_some_and(|id| self.leads_back_to_itself(id));
        (self.held.contains(target) && !is_of_a_circle).then(|| target.clone())
    }

    #[must_use]
    pub fn is_an_old_entry(&self, step: &Step) -> bool {
        self.next_of(step).is_some()
    }

    #[must_use]
    pub fn end_of(&self, step: &Step) -> Option<String> {
        iter::successors(self.next_of(step), |at| {
            self.next_of(&Step {
                id: Some(at.clone()),
                moved_to: self.named.get(at).cloned(),
            })
        })
        .last()
        .or_else(|| step.id.clone())
    }
}

#[cfg(test)]
mod tests {
    use super::{Moves, Step};

    const TWO_OLD_ENTRIES_BEFORE_A_CIRCLE: [(&str, &str); 4] =
        [("first", "old"), ("old", "a"), ("a", "b"), ("b", "a")];

    fn step(id: &str, moved_to: &str) -> Step {
        let text_of = |word: &str| (word != "-").then(|| word.to_owned());
        Step {
            id: text_of(id),
            moved_to: text_of(moved_to),
        }
    }

    fn moves_of(steps: &[(&str, &str)]) -> Moves {
        Moves::of(
            steps
                .iter()
                .map(|(id, moved_to)| step(id, moved_to))
                .collect(),
        )
    }

    fn old_entries_of(steps: &[(&str, &str)]) -> String {
        let moves = moves_of(steps);
        steps
            .iter()
            .filter(|(id, moved_to)| moves.is_an_old_entry(&step(id, moved_to)))
            .map(|(id, _moved_to)| *id)
            .collect::<Vec<_>>()
            .join(" ")
    }

    #[test]
    fn an_entry_that_moved_to_one_of_the_file_is_an_old_one() {
        for (steps, old) in [
            (vec![("a", "-"), ("b", "-")], ""),
            (vec![("a", "b"), ("b", "-")], "a"),
            (vec![("a", "b"), ("b", "c"), ("c", "-")], "a b"),
            (vec![("a", "b"), ("c", "-")], ""),
            (vec![("a", ""), ("-", "-")], ""),
            (vec![("-", "b"), ("b", "-")], "-"),
        ] {
            assert_eq!(old_entries_of(&steps), old, "{steps:?}");
        }
    }

    #[test]
    fn an_entry_of_a_circle_is_no_old_one_and_one_that_leads_into_it_is() {
        for (steps, old) in [
            (vec![("a", "a")], ""),
            (vec![("a", "b"), ("b", "a")], ""),
            (vec![("a", "b"), ("b", "c"), ("c", "a")], ""),
            (vec![("old", "a"), ("a", "b"), ("b", "a")], "old"),
        ] {
            assert_eq!(old_entries_of(&steps), old, "{steps:?}");
        }
    }

    #[test]
    fn the_end_of_moves_into_a_circle_is_the_first_entry_of_it() {
        let moves = moves_of(&TWO_OLD_ENTRIES_BEFORE_A_CIRCLE);

        for ((id, moved_to), end) in TWO_OLD_ENTRIES_BEFORE_A_CIRCLE
            .into_iter()
            .zip(["a", "a", "a", "b"])
        {
            assert_eq!(
                moves.end_of(&step(id, moved_to)).as_deref(),
                Some(end),
                "{id}"
            );
        }
    }

    #[test]
    fn the_end_of_an_old_entry_without_an_identifier_is_the_one_that_it_names() {
        let moves = moves_of(&[("-", "a"), ("a", "-")]);

        assert_eq!(moves.end_of(&step("-", "a")).as_deref(), Some("a"));
        assert_eq!(moves.end_of(&step("-", "-")), None);
    }
}
