use crate::fields::{self, Fields};
use crate::sealed::Sealed;
use serde::{Deserialize, Serialize};

pub const PASSWORD_KDF: &str = "PBKDF2-SHA256";
pub const RECOVERY_KDF: &str = "HKDF-SHA256";
const FEWEST_ITERATIONS: u32 = 100_000;
const MOST_ITERATIONS: u32 = 10_000_000;

#[derive(Debug)]
pub enum Failure {
    AnotherPasswordKdf(String),
    IterationsOutOfRange(u32),
    AnotherRecoveryKdf(String),
}

#[derive(Clone, Deserialize, Serialize)]
pub struct PasswordSlot {
    pub kdf: String,
    pub iterations: u32,
    pub salt: String,
    pub wrapped: Sealed,
}

#[derive(Clone, Deserialize, Serialize)]
pub struct RecoverySlot {
    pub kdf: String,
    pub salt: String,
    pub wrapped: Sealed,
}

impl PasswordSlot {
    pub fn read(fields: &Fields) -> Result<Self, fields::Failure> {
        Ok(Self {
            kdf: fields.text("kdf")?,
            iterations: fields.value("iterations")?,
            salt: fields.text("salt")?,
            wrapped: fields.object("wrapped")?.sealed()?,
        })
    }

    pub fn check(&self) -> Result<(), Failure> {
        if self.kdf != PASSWORD_KDF {
            return Err(Failure::AnotherPasswordKdf(self.kdf.clone()));
        }
        if !(FEWEST_ITERATIONS..=MOST_ITERATIONS).contains(&self.iterations) {
            return Err(Failure::IterationsOutOfRange(self.iterations));
        }
        Ok(())
    }
}

impl RecoverySlot {
    pub fn read(fields: &Fields) -> Result<Self, fields::Failure> {
        Ok(Self {
            kdf: fields.text("kdf")?,
            salt: fields.text("salt")?,
            wrapped: fields.object("wrapped")?.sealed()?,
        })
    }

    pub fn check(&self) -> Result<(), Failure> {
        if self.kdf != RECOVERY_KDF {
            return Err(Failure::AnotherRecoveryKdf(self.kdf.clone()));
        }
        Ok(())
    }
}
