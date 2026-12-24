pub const FORMAT: &str = "chrome-vault";
pub const VERSION: u32 = 1;

#[derive(Clone, Copy)]
pub enum Purpose {
    KeyUnderThePassword,
    KeyUnderTheRecoveryKey,
    Entries,
}

impl Purpose {
    fn name(self) -> &'static str {
        match self {
            Self::KeyUnderThePassword => "dek/password",
            Self::KeyUnderTheRecoveryKey => "dek/recovery",
            Self::Entries => "data",
        }
    }

    #[must_use]
    pub fn aad_in(self, id: &str) -> String {
        format!("{FORMAT}/v{VERSION}/{id}/{}", self.name())
    }
}
