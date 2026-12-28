use crate::enclave::Enclave;
use crate::places::Places;
use crate::sender::Sender;
use std::time::SystemTime;

pub struct Parts {
    pub places: Places,
    pub enclave: Box<dyn Enclave + Sync>,
    pub sender: Sender,
    pub clock: Box<dyn Fn() -> SystemTime + Sync>,
}
