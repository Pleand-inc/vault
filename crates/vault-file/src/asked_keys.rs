pub const PRODUCTION: &str = "production";

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum KeyType {
    ServiceManagement,
    SendingAndMalls,
    CustomerData,
    ServerSecrets,
    UsageFees,
    TeamInternal,
}

impl KeyType {
    pub const EACH: [Self; 6] = [
        Self::ServiceManagement,
        Self::SendingAndMalls,
        Self::CustomerData,
        Self::ServerSecrets,
        Self::UsageFees,
        Self::TeamInternal,
    ];

    #[must_use]
    pub fn word(self) -> &'static str {
        match self {
            Self::ServiceManagement => "service-management",
            Self::SendingAndMalls => "sending-and-malls",
            Self::CustomerData => "customer-data",
            Self::ServerSecrets => "server-secrets",
            Self::UsageFees => "usage-fees",
            Self::TeamInternal => "team-internal",
        }
    }

    #[must_use]
    pub fn name(self) -> &'static str {
        match self {
            Self::ServiceManagement => "서비스 관리",
            Self::SendingAndMalls => "발송과 쇼핑몰",
            Self::CustomerData => "고객 데이터",
            Self::ServerSecrets => "서버 비밀값",
            Self::UsageFees => "사용료",
            Self::TeamInternal => "팀 내부",
        }
    }

    #[must_use]
    pub fn of_the_word(word: &str) -> Option<Self> {
        Self::EACH.into_iter().find(|each| each.word() == word)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Confirmation {
    Important,
    Usual,
}

impl Confirmation {
    const EACH: [Self; 2] = [Self::Important, Self::Usual];

    #[must_use]
    pub fn word(self) -> &'static str {
        match self {
            Self::Important => "important",
            Self::Usual => "usual",
        }
    }

    #[must_use]
    pub fn of_the_word(word: &str) -> Option<Self> {
        Self::EACH.into_iter().find(|each| each.word() == word)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LevelInTheFile {
    Asked,
    Maker,
}

impl LevelInTheFile {
    const EACH: [Self; 2] = [Self::Asked, Self::Maker];

    #[must_use]
    pub fn word(self) -> &'static str {
        match self {
            Self::Asked => "asked",
            Self::Maker => "maker",
        }
    }

    #[must_use]
    pub fn of_the_word(word: &str) -> Option<Self> {
        Self::EACH.into_iter().find(|each| each.word() == word)
    }
}

#[derive(Debug, PartialEq, Eq)]
pub struct UseOfAKey {
    pub environment: Option<String>,
    pub level: Option<LevelInTheFile>,
    pub key_type: Option<KeyType>,
    pub confirmation: Option<Confirmation>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Importance {
    important: Vec<KeyType>,
}

impl Importance {
    #[must_use]
    pub fn of(important: Vec<KeyType>) -> Self {
        Self { important }
    }

    #[must_use]
    pub fn of_the_six_types() -> Self {
        Self::of(vec![
            KeyType::ServiceManagement,
            KeyType::SendingAndMalls,
            KeyType::CustomerData,
            KeyType::ServerSecrets,
        ])
    }

    fn is_given_to(&self, key: &UseOfAKey) -> bool {
        key.key_type
            .is_some_and(|key_type| self.important.contains(&key_type))
    }
}

impl UseOfAKey {
    fn is_of_production_or_of_no_environment(&self) -> bool {
        self.environment
            .as_deref()
            .is_none_or(|environment| environment == PRODUCTION)
    }

    #[must_use]
    pub fn is_asked_for(&self, importance: &Importance) -> bool {
        match self.confirmation {
            Some(Confirmation::Important) => true,
            Some(Confirmation::Usual) => false,
            None => {
                self.level == Some(LevelInTheFile::Asked)
                    || (importance.is_given_to(self)
                        && self.is_of_production_or_of_no_environment())
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{Confirmation, KeyType, LevelInTheFile};

    #[test]
    fn each_type_has_its_word_and_its_name() {
        assert_eq!(
            KeyType::EACH.map(|key_type| (key_type.word(), key_type.name())),
            [
                ("service-management", "서비스 관리"),
                ("sending-and-malls", "발송과 쇼핑몰"),
                ("customer-data", "고객 데이터"),
                ("server-secrets", "서버 비밀값"),
                ("usage-fees", "사용료"),
                ("team-internal", "팀 내부"),
            ]
        );
    }

    #[test]
    fn a_word_of_another_form_is_no_type_no_choice_and_no_level() {
        for word in ["", "none", "Usage-Fees", "사용료", "Important", "Asked"] {
            assert_eq!(KeyType::of_the_word(word), None, "{word}");
            assert_eq!(Confirmation::of_the_word(word), None, "{word}");
            assert_eq!(LevelInTheFile::of_the_word(word), None, "{word}");
        }
    }
}
