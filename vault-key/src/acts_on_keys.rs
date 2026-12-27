#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ActOnKeys {
    Add,
    List,
    Remove,
    Run,
    Stand,
    Record,
    State,
    Lock,
    Enroll,
}

impl ActOnKeys {
    const EACH: [Self; 9] = [
        Self::Add,
        Self::List,
        Self::Remove,
        Self::Run,
        Self::Stand,
        Self::Record,
        Self::State,
        Self::Lock,
        Self::Enroll,
    ];

    #[must_use]
    pub fn word(self) -> &'static str {
        match self {
            Self::Add => "add",
            Self::List => "list",
            Self::Remove => "remove",
            Self::Run => "run",
            Self::Stand => "stand",
            Self::Record => "record",
            Self::State => "state",
            Self::Lock => "lock",
            Self::Enroll => "enroll",
        }
    }

    #[must_use]
    pub fn old_word(self) -> &'static str {
        match self {
            Self::List => "added",
            Self::Add
            | Self::Remove
            | Self::Run
            | Self::Stand
            | Self::Record
            | Self::State
            | Self::Lock
            | Self::Enroll => self.word(),
        }
    }

    #[must_use]
    pub fn of_the_word(word: &str) -> Option<Self> {
        Self::EACH.into_iter().find(|act| act.word() == word)
    }

    #[must_use]
    pub fn of_the_old_word(word: &str) -> Option<Self> {
        Self::EACH.into_iter().find(|act| act.old_word() == word)
    }
}
