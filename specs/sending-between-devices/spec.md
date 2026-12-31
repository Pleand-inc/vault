# sending-between-devices

## Purpose

States how the host of the extension carries messages between two devices of a local network: how a device that receives is found, how the two are connected, and what crosses the network. What the messages hold is made, encrypted and judged by the extension; the host reads none of it.

The host, a request, an answer and an event are those of the spec `host-of-the-extension`. The receiving device listens and the sending device looks for it and connects. One host holds one connection at a time.

On the network a device is found by UDP over IPv4 at the port 47133. A question is the JSON object with `magic` `vault-share/1`, `type` `query` and a `nonce`; its answer is one with the same `magic` and `nonce`, `type` `here`, the `name` of the receiving device, its `id` when the extension gave one, and the `port` at which it takes a connection over TCP. On the connection a frame is its length as an unsigned number of 4 bytes, the highest first, and its bytes. A frame has at most 700 KiB, 716,800 bytes.

An extension and a host of an earlier version, written in Go, speak the same. In the scenarios A is a host that receives with the name `studio` and the identifier `id-a`, B a host that sends, and both are on one local network.

## Requirements

### Requirement: A host receives under a name

For `share-listen` the host SHALL open a port for a connection and answer questions at the port 47133 until it is told to stop, and give its `name`, the `port`, and as `addrs` the IPv4 addresses of the device, without those of the loopback. The name SHALL be the `name` of the request, else the name of the device up to its first dot.

#### Scenario: A name of the request, and none

- **WHEN** a host gets `share-listen` with the `name` `studio` and the `deviceId` `id-a`, and another, on a device that is named `mac.local`, without a `name`
- **THEN** the first answer has the name `studio`, a port, and as `addrs` the address of the device in the local network and none that begins with `127.`, and the second the name `mac`

#### Scenario: Questions until it stops

- **WHEN** a question is sent to the port 47133 of A right after its answer, 10 minutes later, while it holds a connection, after that connection ended, and after it answered `share-close`
- **THEN** each but the last is answered with the `name` `studio`, the `id` `id-a` and the `port` of A, and the last gets no answer

### Requirement: One host of a device receives at a time

The host SHALL answer `share-listen` with `busy` while it receives or holds a connection, and with `listen` when another program holds the port 47133. After `share-close` it SHALL receive again as soon as the answer was given.

#### Scenario: Twice in one host

- **WHEN** A gets `share-listen` again
- **THEN** the answer is `busy`, and A goes on receiving

#### Scenario: A host that holds a connection

- **WHEN** B gets `share-listen` while it is connected to A
- **THEN** the answer is `busy`, and a message that B sends after it reaches A

#### Scenario: Two hosts of one device

- **WHEN** a second host of the device of A gets `share-listen`, and again right after A answered `share-close`
- **THEN** the first answer is `listen` with the port in its sentence, and the second has `ok` true

### Requirement: A host finds the devices that receive

For `share-discover` the host SHALL send one question to the broadcast address of the network of each interface, to `255.255.255.255` and to the device itself, wait `waitMs` milliseconds, and give as `peers` each device that answered, once, with its `name`, its `id`, its `addr` and its `port`, in the order of the names. A `waitMs` that is missing, not above 0 or above 10,000 SHALL count as 1,500. An address of the network SHALL stand before one of the loopback. A question that cannot be sent to one of these addresses, and an error of the network while the host waits, SHALL not end the search.

#### Scenario: Two devices

- **WHEN** A and a further host `attic`, whose extension gave no identifier, receive on two devices, and B gets `share-discover`
- **THEN** `peers` holds `attic` without an `id` and then `studio` with the `id` `id-a`, each once, each with an address and a port at which B can connect

#### Scenario: The addresses of a question

- **WHEN** B gets `share-discover` on a device with an interface in the network `192.0.2.0/24` and one in `198.51.100.0/25`, and the packets that leave it are recorded
- **THEN** the same question went once to each of `192.0.2.255`, `198.51.100.127`, `255.255.255.255` and `127.0.0.1`, at the port 47133

#### Scenario: Errors of the network

- **WHEN** one interface of the device of B refuses the sending of the question, the question to the device itself comes back as an error because nobody receives there, and A answers after that
- **THEN** the answer of B has `ok` true, and `peers` holds `studio`

#### Scenario: Nobody receives

- **WHEN** B gets `share-discover` with `waitMs` 300 while no device receives
- **THEN** the answer has `ok` true and an empty list, after about 300 milliseconds

#### Scenario: A time that counts for none

- **WHEN** B gets `share-discover` without `waitMs`, with 0, with -1 and with 20,000 while no device receives
- **THEN** each answer comes after about 1.5 seconds

#### Scenario: A device that answers at two addresses

- **WHEN** A receives on the device of B, and B gets `share-discover`
- **THEN** `peers` holds `studio` once, with the address of the device in the network and not one that begins with `127.`

### Requirement: A search for one device ends when it answers

For `share-discover` with a `deviceId` the host SHALL give the device with that identifier alone as soon as it answers. When it does not answer within `waitMs`, the host SHALL answer with `ok` true and give each other device that answered.

#### Scenario: The device that is wanted

- **WHEN** A and `attic` receive, and B gets `share-discover` with the `deviceId` `id-a` and `waitMs` 10,000
- **THEN** the answer comes within 2 seconds and holds `studio` alone

#### Scenario: A device that does not answer

- **WHEN** `attic` alone receives, and B gets `share-discover` with the `deviceId` `id-a` and `waitMs` 300
- **THEN** the answer comes after about 300 milliseconds, has `ok` true, and holds `attic` alone

### Requirement: Other traffic at the port counts for nothing

A host that receives SHALL answer no packet but a question, and a host that looks SHALL take no packet but an answer with the `nonce` of its own question and a port. Each SHALL go on after such a packet.

#### Scenario: Packets of another form

- **WHEN** a text that is no JSON, an object with another `magic`, an answer to a question of nobody, and an answer with the `nonce` of B and without a `port` are sent to A and to B while B looks
- **THEN** A sends nothing for them, and B gives `studio` alone

### Requirement: Two hosts connect

For `share-connect` with the `addr` and the `port` of a device that receives the host SHALL connect to it and answer with its address. The receiving host SHALL give the event `share-peer` with the address of the other one, before any event of what came over the connection. The host SHALL give up after 5 seconds. A host that receives or holds a connection SHALL answer `share-connect` with `busy`.

#### Scenario: A connection

- **WHEN** B gets `share-connect` with the address and the port that `share-discover` gave for A, and sends a message at once
- **THEN** the answer of B has `ok` true and as `addr` the address and the port of A with a `:` between them, and A gives `share-peer` with an address of B and after it `share-data`

#### Scenario: No connection

- **WHEN** B gets `share-connect` for a port at which nothing listens, for an address that answers nothing, without an `addr`, with the port 0, and a second time while it holds a connection
- **THEN** the answers are `connect`, `connect` within 6 seconds, `bad-request`, `bad-request` and `busy`

#### Scenario: A host that receives

- **WHEN** A gets `share-connect` with the address and the port of a further host that receives
- **THEN** the answer is `busy`, that host gives no `share-peer`, and A goes on receiving

### Requirement: A further device waits until a connection ends

While a host that receives holds a connection, a further device SHALL be able to connect to it. The host SHALL give the `share-peer` of that device, and what it sent, after the `share-closed` of the connection before it.

#### Scenario: A third device

- **WHEN** a host C gets `share-connect` for A while B is connected to A, and sends a message, and B gets `share-disconnect` a second later
- **THEN** the answer to C has `ok` true, A gives no event for C while B is connected, and then `share-closed`, `share-peer` with an address of C and `share-data` with its message

### Requirement: What one host sends the other one gives

For `share-send` the host SHALL send the bytes that `data` holds in base64 as one frame, and the other host SHALL give the event `share-data` with the same bytes, in the order in which they were sent and in both directions.

#### Scenario: Both directions

- **WHEN** B sends two messages, one of them with 716,800 bytes, and A sends one, over one connection
- **THEN** A gives two events with these bytes in this order, and B one

#### Scenario: Nothing to send with

- **WHEN** a host without a connection gets `share-send`, and B gets one with `data` that is no base64 and one with 716,801 bytes
- **THEN** the answers are `not-connected`, `bad-request` and `io`, and nothing crossed the network

### Requirement: The end of a connection is told

When a connection ends, each of the two hosts SHALL give the event `share-closed`, with a `message` when the connection broke and without one when a side ended it. For a frame that says to be longer than 700 KiB the host SHALL end the connection.

#### Scenario: The sending host ends it

- **WHEN** B gets `share-disconnect` while the two are connected
- **THEN** each of the two gives `share-closed` without a `message`, and A gives `share-peer` for the next connection

#### Scenario: A frame that is too long

- **WHEN** a program sends A the length 716,801
- **THEN** A gives `share-closed` with a `message`, reads nothing further, and receives the next connection

#### Scenario: A connection that breaks

- **WHEN** a program that is connected to A closes the connection after 3 of the 10 bytes of a frame, and in another run resets the connection
- **THEN** each time A gives `share-closed` with a `message`, and receives the next connection

### Requirement: A connection whose other side went silent ends

The host SHALL set the keepalive of each connection that it made or took: a first question after 15 seconds without traffic, a further one each 15 seconds, and the end of the connection after 9 without an answer. The end SHALL be told as that of a connection that broke.

#### Scenario: A device that leaves the network

- **WHEN** the device of B loses the network while the two are connected and neither sends anything
- **THEN** within 3 minutes each of the two gives `share-closed` with a `message`, and A receives the next connection

### Requirement: A host that stops leaves the network

After `share-close`, and when its input ends, the host SHALL hold no connection and no port, and SHALL answer no question. `share-close` and `share-disconnect` SHALL have `ok` true also when there is nothing to end.

#### Scenario: Chrome ends the host

- **WHEN** the input of A ends while it receives, and while it holds a connection
- **THEN** A ends with 0, B gives `share-closed`, and `share-discover` finds nobody

#### Scenario: The extension stops the host

- **WHEN** A gets `share-close` while it receives, and in another run while it is connected to B
- **THEN** each answer has `ok` true, `share-discover` finds nobody, a connection to the port of A is refused, and in the second run A and B each give `share-closed` without a `message`

#### Scenario: Nothing to end

- **WHEN** a host that did nothing gets `share-close` and `share-disconnect`
- **THEN** both answers have `ok` true

### Requirement: A Rust host and a Go host find and reach each other

A host of this repository SHALL find, connect to, and carry messages with a host of a release that was written in Go, in both roles.

#### Scenario: Both roles

- **WHEN** a host of the release `1.0.45` receives and a host of this repository sends, and the other way round
- **THEN** each time the sending host finds the receiving one, connects, and one message in each direction arrives as it was sent

### Requirement: The settings page tells an open vault that does not receive yet from a locked one

The settings page SHALL show the card `다른 기기` with an open vault alone. The card SHALL say `항목을 받을 준비를 하고 있어요` while the extension does not receive and gave no reason for it. When it could not start to receive, the card SHALL say so with the reason, and while it receives, under which name the others see this device. A press on `연결 요청 받기` in the meantime SHALL wait for the start and then wait for a request, and SHALL not say that the vault is locked.

#### Scenario: Right after the vault was opened

- **WHEN** the settings page shows an open vault before the extension receives, and the extension then begins to
- **THEN** the card says `항목을 받을 준비를 하고 있어요`, and then the name under which the others see this device, and at no time that the vault is locked

#### Scenario: A start that failed

- **WHEN** the extension could not start to receive
- **THEN** the card says `받기를 시작하지 못했어요: ` with the reason

#### Scenario: A locked vault

- **WHEN** the settings page is opened with a locked vault
- **THEN** it shows no card `다른 기기`

#### Scenario: A press before the start

- **WHEN** the person presses `연결 요청 받기` with an open vault before the extension receives
- **THEN** the extension receives and waits for a request
