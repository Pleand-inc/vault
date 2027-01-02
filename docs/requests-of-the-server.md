# 금고 서버의 요청

금고 서버는 한 사람의 기기들과 데이터베이스 사이에 선다. 암호문, 감싼 키, 기기의 공개 키를 옮기기만 하고 아무것도 풀지 않는다. 스스로 알려 주는 것은 서버의 설정, 비밀번호를 바꾸면 안 되는 쇼핑몰의 단어, 사람이 금고의 웹에서 정한 키 확인 설정이다. 서버는 이 저장소에 없다.

이 문서는 기기가 서버에 보내는 요청과, 서버가 그 요청에 하는 답을 적는다. 금고 서버를 직접 운영하는 사람은 이 요청들에 답하는 서버를 둔다.

## 요청

| 요청 | 누가 | 하는 일 |
| --- | --- | --- |
| `GET /api/settings` | 누구나 | 서버의 설정 `{ address, name, mailDomain?, passkeyDomain }` |
| `POST /api/codes` `{ email }` | 누구나 | 서버가 받는 메일 주소면 로그인이 코드를 메일로 보낸다. 어느 메일 주소든 202 |
| `POST /api/tickets` `{ email, code }` | 누구나 | 맞는 코드면 10분짜리 티켓 `{ ticket }` |
| `GET /api/keys` | 티켓 또는 기기 | `{ keys: [{ id, kind, salt, wrappedKey }], hasProof }`. `kind` 가 `admission` 이면 일회용 키로 감싼 키이고, `id` 는 그것을 둔 기기의 id. `kind` 가 `passkey` 이면 패스키로 감싼 키이고, `credential` 과 `rpId` 가 더 있다 |
| `POST /api/devices` `{ proof, encryptionPublicKey, signaturePublicKey, description, seal }` | 티켓 | 기기를 더한다. `{ person, device }` |
| `GET /api/entries` | 기기 | 모든 항목의 `{ id, version, deleted, changedAt }` |
| `GET /api/entries?id=<id>&id=<id>` | 기기 | 40개까지, 암호문 `ciphertext` 와 함께 |
| `PUT /api/entries/<id>` `{ version, deleted, ciphertext }` | 기기 | 다음 버전을 쓴다 |
| `PUT /api/keys/recovery` `{ replaces, salt, wrappedKey }` | 기기 | 복구 키로 감싼 키를 `replaces` 가 가리키는 것과 바꾼다. 처음이면 `replaces: null` |
| `PUT /api/keys/admission` `{ salt, wrappedKey }` | 기기 | 일회용 키로 감싼 키를 둔다. 기기마다 하나이고, 10분이 지나거나 계정에 기기가 더해지면 끝난다 |
| `DELETE /api/keys/admission` | 기기 | 그 기기가 둔, 일회용 키로 감싼 키를 거둔다 |
| `POST /api/keys/passkeys` `{ credential, rpId, salt, wrappedKey }` | 기기 | 패스키로 감싼 키를 더한다. 201 `{ id }`. 그 사람에게 그 `credential` 의 것이 이미 있으면 바꾸지 않고 200 과 그 `id` |
| `DELETE /api/keys/passkeys/<id>` | 기기 | 패스키로 감싼 키를 지운다. 그런 것이 없어도 200, `id` 가 UUID 가 아니면 404 |
| `GET /api/devices` | 기기 | 기기 목록 |
| `POST /api/devices/<id>:end` | 기기 | 기기를 끝낸다. 그 기기가 더한, 묻는 기기도 함께 끝난다 |
| `POST /api/asking-devices` `{ encryptionPublicKey, signaturePublicKey, description, seal }` | 기기 | 묻는 기기를 더한다. 201 `{ device }`. 끝나지 않은 것은 한 사람에게 10대까지다 |
| `GET /api/asking-devices` | 기기 | 그 사람의 묻는 기기 목록. `{ devices: [{ id, encryptionPublicKey, signaturePublicKey, description, seal, addedBy, addedAt, endedAt }] }`. 끝난 것도 들어 있고, 끝나지 않은 것의 `endedAt` 은 `null` 이다 |
| `POST /api/asking-devices/<id>:end` | 기기 | 묻는 기기를 끝낸다. 이미 끝난 것이어도 200, 그 사람에게 그런 것이 없으면 404 |
| `GET /api/approvals` | 기기 | 그 사람의 기다리는 승인. `{ approvals: [{ id, askingDevice, question, askedAt, endsAt }] }` |
| `PUT /api/approvals/<id>` `{ answer }` | 기기 | 승인에 답한다. `answer` 가 `null` 이면 거절이다. 기다리지 않는 승인이면 409 `another-state`, 그 사람에게 그런 것이 없으면 404 |
| `GET /api/words-of-the-shops` | 기기 | `{ words }`. 비밀번호를 스스로 바꾸면 안 되는 쇼핑몰의 단어. 1000개까지이고, 비어 있을 수 있다. 단어는 1~200자이고 앞뒤 빈칸이 없다. 단어를 주지 않는 서버는 404 로 답하고, 그 서버의 기기는 비밀번호를 스스로 바꾸지 않는다 |
| `GET /api/key-confirmation` | 기기 | 그 사람과 그 사람의 회사마다의 [키 확인 설정](#키-확인-설정). `{ person: { usual, important, importantTypes }, companies: [{ company, usual, important, importantTypes }] }`. 이 요청을 모르는 서버는 404 로 답하고, 그 서버의 기기는 처음 값을 따른다 |
| `POST /api/approvals` `{ question }` | 묻는 기기 | 승인을 청한다. 201 `{ id, endsAt }`. `endsAt` 은 10분 뒤다. `question` 은 1~4096바이트다 |
| `GET /api/approvals/<id>` | 그 승인을 청한 묻는 기기 | `{ state, answer }`. `state` 는 `waits`, `given`, `refused`, `ended` 가운데 하나이고, `answer` 는 `given` 일 때만 있고 나머지는 `null` 이다. `endsAt` 이 지나면 답을 받은 승인도 `ended` 이고 답이 없다 |
| `DELETE /api/approvals/<id>` | 그 승인을 청한 묻는 기기 | 기다리는 승인을 끝내고, 답을 받은 승인이면 질문과 답을 지운다. 끝내거나 지울 것이 없어도 200 |
| `GET /api/allowed-keys` | 기기 | 그 사람의 묻는 기기들에 [허용한 키](#허용한-키)의 목록. `{ value: [{ id, askingDevice, entry, version, allowedAt, description }] }` |
| `PUT /api/allowed-keys/<id>` `{ askingDevice, entry, version, description, sealedKey }` | 기기 | 키를 허용하거나, 허용한 키를 항목의 지금 버전으로 다시 잠근다. 처음이면 201, 이미 있으면 200. 답은 `{ id, askingDevice, entry, version, allowedAt }` |
| `DELETE /api/allowed-keys/<id>` | 기기 | 허용을 끝내고 잠근 글 둘을 지운다. 204 |
| `GET /api/allowed-key-uses?timeZone=<시간대>` | 기기 | 묻는 기기가 허용한 키의 값을 받은 날의 목록. `{ value: [{ entry, askingDevice, firstAt, lastAt, times }] }`. 항목, 묻는 기기, 날마다 한 줄이고, 그날의 처음과 마지막 시각과 받은 수를 적는다. 날은 `<시간대>` 의 날이고, `Asia/Seoul` 처럼 IANA 이름으로 적는다. 마지막으로 받은 것이 늦은 줄부터, 지난 90일의 것을 많아도 300줄까지 준다. 이 요청을 모르는 서버는 404 로 답하고, 그 서버의 기기는 컴퓨터에서 쓴 기록을 보이지 않는다 |
| `GET /api/asking-devices/<id>/allowed-keys` | 그 묻는 기기 | 그 묻는 기기에 허용한 키의 목록. `{ value: [{ id, entry, version, allowedAt, description }] }`. 이 요청을 모르는 서버는 404 로 답하고, 그 서버의 묻는 기기는 승인을 청한다 |
| `GET /api/asking-devices/<id>/allowed-keys/<키>` | 그 묻는 기기 | 허용한 키 하나. `{ id, entry, version, allowedAt, description, sealedKey }` |
| `PUT /api/asking-devices/<id>/offered-keys/<맡긴 키>` `{ sealedKey }` | 그 묻는 기기 | 키 하나를 그 사람의 금고에 [맡긴다](#맡긴-키). 처음이면 201, 이미 맡긴 `<맡긴 키>` 면 아무것도 바꾸지 않고 200. 답은 `{ id, offeredAt }` |
| `DELETE /api/asking-devices/<id>/offered-keys/<맡긴 키>` | 그 묻는 기기 | 맡긴 키를 거두고 잠근 글을 지운다. 204 |
| `GET /api/offered-keys` | 기기 | 그 사람의 묻는 기기들이 맡긴 키의 목록. `{ value: [{ id, askingDevice, offeredAt, sealedKey }] }`. 먼저 맡긴 것부터. 이 요청을 모르는 서버는 404 로 답하고, 기기는 더 묻지 않는다 |
| `DELETE /api/offered-keys/<맡긴 키>` | 기기 | 맡긴 키를 끝내고 잠근 글을 지운다. 204 |

서버의 설정은 넷이고, 그 가운데 `mailDomain` 은 없을 수 있다. 기기는 있는 값이 모두 맞는 200 만 받고, 다른 주소로 넘기는 답은 따라가지 않는다.

| 이름 | 한 줄 |
| --- | --- |
| `address` | 그 요청이 온 주소. `https://vault.company.example` 처럼 경로 없이 적는다. 주소가 여럿인 서버는 주소마다 그 주소를 답한다 |
| `name` | 사람에게 보일 서버의 이름. 1~64자이고, 앞뒤 빈칸과 보이지 않는 글자가 없다 |
| `mailDomain` | 회사 메일의 도메인. 소문자로 적고 IP 주소는 쓰지 않는다. 어떤 메일 주소든 받는 서버는 이 값을 뺀다. `null` 이나 빈 글을 적으면 기기가 설정 전체를 받지 않는다. 버전 1.1.8 까지의 금고는 이 값이 없는 서버를 받지 않는다 |
| `passkeyDomain` | 패스키의 도메인. 적는 법은 `mailDomain` 과 같다. 두 도메인은 `address` 의 호스트와 달라도 된다 |

바이트는 모두 패딩 없는 base64url 로 오간다. 시각은 ISO 8601 이다. 말할 것이 없는 200 과 201 은 본문이 없다.

`/api/keys/admission` 의 두 요청은 서명한 시각의 차례로 듣는다. 서명한 시각이 그 기기가 보낸 둘 중 마지막으로 들은 것보다 늦지 않으면, 서버는 200 으로 답하고 아무것도 바꾸지 않는다.

`credential` 은 패스키의 id 로 1~1023바이트이고, `rpId` 는 그 패스키를 만든 도메인이다. `salt` 와 `wrappedKey` 는 각각 1~1024바이트다.

## 키 확인 설정

키를 쓰기 전에 금고가 얼마나 자주 묻는지다. 사람마다, 회사마다 하나이고, 금고의 웹에서만 바뀐다. `company` 는 회사의 id 이고, `companies` 에는
아무것도 정하지 않은 회사도 그 회사에 맞는 값과 함께 들어 있다.

| 이름 | 한 줄 | 정하지 않았을 때 |
| --- | --- | --- |
| `usual` | 보통 키를 여는 기간 | `{ "count": 8, "unit": "hour" }` |
| `important` | 중요한 키를 여는 기간. 쓸 때마다 묻는 것은 `{ "each": "use" }` | `{ "count": 15, "unit": "minute" }` |
| `importantTypes` | 중요한 키가 되는 [종류](../README.md#키의-종류)의 목록 | `service-management`, `sending-and-malls`, `customer-data`, `server-secrets` |

기간의 `count` 는 1 이상의 정수이고, `unit` 은 `hour`, `day`, `month`, `year` 가운데 하나다. `important` 에는 `minute` 도 쓴다. 한 달은 30일, 한 해는
365일로 세고, 기간은 길어야 3650일이다.

기기는 모르는 필드와 모르는 종류를 지나친다. 그 밖에 하나라도 이 모양이 아니면 답 전체를 받지 않고 따르던 설정을 그대로 따른다. 전보다 덜 자주
묻는 값은 사람이 그 기기에서 확인한 뒤부터 따른다.

## 묻는 기기

묻는 기기는 한 컴퓨터의 명령이 그 사람의 기기들에게 물을 때의 신분이다. id 하나와 키 쌍 둘이고, 계정의 기기가 아니어서 `GET /api/devices` 에
나오지 않는다. `addedBy` 는 그것을 더한 기기의 id 다.

묻는 기기는 요청에 [기기의 서명](#티켓과-기기의-서명)을 붙이고, `vault-device` 에 자기 id 를 적는다. 승인을 청하는 세 요청과, 허용한 키를 읽는 두 요청만 부른다.

`description` 과 `seal` 은 계정의 키를 가진 기기가 만들고, 서버는 풀지 않는다. `seal` 은 32바이트다.

`POST /api/approvals` 가 거부되는 것은 셋이다.

| 상태 | 이유 | 언제 |
| --- | --- | --- |
| 409 | `another-state` 와 기다리는 승인의 `id` | 그 묻는 기기가 청한 승인이 이미 기다릴 때. 그 승인을 `DELETE` 로 끝내고 다시 청할 수 있다 |
| 409 | `another-state` | 그 묻는 기기가 같은 바이트의 `question` 을 전에 보냈을 때 |
| 429 | `asked-too-often` | 그 묻는 기기가 한 시간에 30번을 청한 뒤, 그리고 그 승인이 거절된 지 10분이 안 됐을 때 |

`POST /api/asking-devices` 의 409 는 둘이다.

| 이유 | 언제 |
| --- | --- |
| `keys-are-taken` | 공개 키 하나를 이미 다른 기기나 묻는 기기가 가지고 있을 때. 끝나지 않은 묻는 기기가 10대이면, 그 키를 같은 사람의 것이 가지고 있을 때만 |
| `another-state` | 끝나지 않은 묻는 기기가 10대일 때. 그 키를 다른 사람의 것이 가지고 있어도 이것이다 |

## 승인

승인은 묻는 기기의 질문 하나와 그 답이다. 답을 받거나, 거절되거나, 물은 지 10분이 지나거나, 그 묻는 기기가 끝날 때까지 기다린다. 답은 하나만 받는다.

`askingDevice` 는 물은 묻는 기기의 id 이고, `askedAt` 과 `endsAt` 은 서버의 시각이다. `question` 과 `answer` 는 봉인되어 있고 서버는 풀지 않는다. `answer` 는 1~65,536바이트다.

| 바이트 | 자리 |
| --- | --- |
| `question` | `1 ‖ 벡터 12 ‖ 암호문과 태그` |
| `answer` | `1 ‖ 임시 공개 키 65 ‖ 벡터 12 ‖ 암호문과 태그`. 키나 로그인을 주는 승인과, 그것을 줄 수 없는 이유가 같은 모양이어서 서버는 둘을 길이로만 가늠한다 |

## 허용한 키

허용한 키는 한 묻는 기기가 승인 없이 쓸 수 있는, 그 사람의 항목 하나의 키다. 그 사람의 기기가 그 묻는 기기만 풀 수 있게 잠가서 두고, 서버는 글 둘을 풀지도 검사하지도 않는다.

`<id>` 는 기기가 만든 UUID 이고, 한 번만 쓴다. `version` 은 잠글 때의 항목 버전이다. 항목에 새 버전이 생겨도 서버는 그 전에 잠근 키를 주고, 기기가 새 버전으로 다시 잠가 보내면 그때부터 새것을 준다. 허용은 기기가 끝낼 때, 그 묻는 기기가 끝날 때, 그 항목이 지워질 때 끝난다.

| 바이트 | 자리 |
| --- | --- |
| `description` | `1 ‖ 벡터 12 ‖ 암호문과 태그`. 1~4096바이트 |
| `sealedKey` | `1 ‖ 임시 공개 키 65 ‖ 벡터 12 ‖ 암호문과 태그`. 1~65,536바이트 |

`description` 을 연 글은 `{ name, environment, seal }` 이다. `seal` 은 계정의 키에서 끌어낸 키로 만든 HMAC-SHA-256 이고, 사람, 묻는 기기, `<id>`, 항목을 덮는다. 기기는 이 `seal` 이 맞는 허용에만 바뀐 키를 다시 잠가 보낸다. 서버는 `seal` 을 만들 수 없다.

`PUT /api/allowed-keys/<id>` 가 거부되는 것은 셋이다.

| 상태 | 이유 | 언제 |
| --- | --- | --- |
| 404 | `not-found` | 그 사람에게 끝나지 않은 그 묻는 기기나, 지워지지 않은 그 항목이 없을 때 |
| 409 | `another-version` 과 항목의 지금 `version` | 보낸 `version` 이 항목의 지금 버전이 아닐 때 |
| 409 | `another-state` | 그 `<id>` 의 허용이 끝났거나, 다른 묻는 기기나 항목의 것이거나, 그 묻는 기기에 그 항목을 이미 다른 `<id>` 로 허용했을 때 |

묻는 기기가 다른 묻는 기기의 주소로 물으면 404 다.

## 맡긴 키

맡긴 키는 묻는 기기가 그 사람의 금고에 넣어 달라고 서버에 둔 키 하나다. 그 사람의 기기가 맞출 때 풀어서 금고의 항목으로 넣고, 그 묻는 기기에 [허용](#허용한-키)한 뒤 끝낸다. 서버는 글을 풀지 못한다.

`<맡긴 키>` 는 묻는 기기가 만든 UUID 이고, 한 번만 쓴다. 기기는 그 id 를 항목과 허용의 id 로 쓴다. 맡긴 키는 시간이 지나도 끝나지 않고, 그 묻는 기기가 끝나면 함께 끝난다.

| 바이트 | 자리 |
| --- | --- |
| `sealedKey` | `1 ‖ 벡터 12 ‖ 암호문과 태그`. 1~16,384바이트 |

`sealedKey` 는 그 묻는 기기의 질문의 키로 잠근 AES-256-GCM 이다. 추가 인증 데이터는 `pleand-vault/offered-key/v1`, 사람, 묻는 기기, `<맡긴 키>` 를 줄바꿈으로 이은 글이다. 연 글은 `{ name, environment, scheme, url, username, password }` 이고, `environment` 와 `username` 은 `null` 일 수 있다. `scheme` 이 `variable` 이면 `url` 은 빈 글이고 `username` 은 `null` 이다.

`PUT` 이 거부되는 것은 셋이다.

| 상태 | 이유 | 언제 |
| --- | --- | --- |
| 409 | `another-state` | 그 `<맡긴 키>` 가 끝났거나, 다른 묻는 기기의 것일 때 |
| 409 | `too-many-offers` | 그 묻는 기기가 맡긴 키 16개가 아직 남아 있을 때 |
| 429 | `asked-too-often` | 그 묻는 기기가 한 시간 안에 60개를 맡겼을 때 |

## 회사의 요청

기기가 서명한 요청이고, `/api/companies` 를 뺀 나머지는 그 회사의 구성원만 부른다. 아래 표는 `/api/companies/<회사>` 뒤의 경로를 적는다. 회사, 기기, 권한, 항목의 id 는 UUID 이고, 서버는 소문자로 바꿔 읽는다. 서명하는 글의 id 도 소문자다.

| 요청 | 하는 일 |
| --- | --- |
| `GET /api/companies` | 그 사람이 구성원인 회사. `{ companies: [{ id, name, mayManage }] }`. `mayManage` 는 구성원을 관리하는 권한이 있는지 |
| `GET` (회사 자체) | 회사의 상태. `{ devices, grants, newest, wrappings }` |
| `PUT roots/<권한>` `{ signature, grant: { signature }, wrapping }` | 이 기기가 승인하는 첫 기기가 된다. 회사에 승인하는 기기가 없어진 뒤에 새로 되는 것이면 `wrapping: null`. 201. 이 기기가 그 권한으로 이미 첫 기기이면 바꾸지 않고 200 |
| `PUT devices/<기기>` `{ signature }` | `null` 이면 자기 기기를 서명 없이 기다리게 한다. 서명이면 그 기기의 지금 상태에 따라 다르고, 아래에 적는다 |
| `POST devices/<기기>:end` | 그 회사에서 기기를 끝낸다 |
| `PUT grants/<권한>` `{ device, signature }` | 관리하는 사람의 서명된 기기에 승인할 권한을 준다. 제삼의 기기가 준 권한이 그 기기에 있으면 그것을 끝내고 새것을 더한다 |
| `POST wrappings` `{ generation, wrappings: [{ device, wrappedKey, signature }] }` | 가장 새 세대의 키를 감싼 것을 기기마다 하나씩 둔다 |
| `POST generations` `{ generation, wrappings }` | 다음 세대의 키를 더한다. `wrappings` 에 보낸 기기의 것이 있어야 한다. 201 `{ addedAt }` |
| `GET entries` | 모든 항목의 `{ id, version, deleted, generation, changedAt }` |
| `GET entries?id=<id>&id=<id>` | 40개까지, 암호문 `ciphertext` 와 함께 |
| `PUT entries/<id>` `{ version, deleted, generation, ciphertext }` | 다음 버전을 쓴다. `{ version, deleted }` |

서명을 보내는 `PUT devices/<기기>` 는 그 기기의 상태마다 이렇게 듣는다.

| 그 기기 | 누가 보낼 수 있나 | 하는 일 |
| --- | --- | --- |
| 그 회사에 없는, 자기 계정의 기기 | 그 회사에 서명된 기기. 누가 언제 한 서명이든 된다 | 서명된 기기로 더한다 |
| 기다리는 기기 | 승인할 권한을 가진 기기 | 서명한다 |
| 서명이 있는 기기 | 승인할 권한을 가진 기기 | 서명을 새것으로 바꾼다. 자기가 한 서명은 가장 새 첫 기기의 권한보다 오래된 것만 바꾼다 |

상태의 부분은 이렇다.

| 이름 | 한 줄 |
| --- | --- |
| `devices` | `{ person, address, isMember, mayManage, device, encryptionPublicKey, signaturePublicKey, enrolledAt, endedAt, signer: { person, device }, signature, hasTheNewestKey }`. 끝난 기기와 나간 사람의 기기도 들어 있다. 기다리는 기기는 `signer` 와 `signature` 가 `null` 이고, `address` 는 서버가 모르면 `null` |
| `grants` | `{ id, person, device, signer: { person, device }, signature, addedAt, endedAt }` |
| `newest` | `{ generation, addedAt }`, 키가 없으면 `null` |
| `wrappings` | 묻는 기기의 것만. `{ generation, wrappedKey, writer: { person, device }, signature }` |

`wrappedKey` 는 126바이트로, `1 ‖ 임시 공개 키 65 ‖ 벡터 12 ‖ 암호문과 태그 48` 이다.

이 기기들이 서명하는 글은 셋이고, 줄을 `\n` 으로 잇는다. 서명은 요청의 서명과 같은 방식이다.

| 서명하는 것 | 글의 줄 |
| --- | --- |
| 기기 (`devices`, `roots`) | `pleand-vault/company/enrollment/v1`, 회사, 사람, 기기, `encryptionPublicKey`, `signaturePublicKey`, 서명하는 사람, 서명하는 기기 |
| 권한 (`grants`, `roots`) | `pleand-vault/company/grant/v1`, 회사, 권한의 id, 사람, 기기, `encryptionPublicKey`, `signaturePublicKey`, 서명하는 사람, 서명하는 기기 |
| 감싼 키 (`wrappings`, `generations`, `roots`) | `pleand-vault/company/wrapping/v1`, 회사, 세대, 받는 사람, 받는 기기, 쓰는 사람, 쓰는 기기, `wrappedKey` 바이트의 SHA-256 을 base64url 로 |

회사의 요청이 거부되는 차례는 413, 401, 회사가 UUID 가 아닌 400, 구성원이 아닌 404, 나머지 400 이다. 서명이 맞지 않는 400 만은 403, 404, 409 의 뒤에 온다.

| 상태 | 이유 | 언제 |
| --- | --- | --- |
| 403 | `may-not-manage` | 관리하는 권한이 없는 사람의 `roots`, 권한을 가진 기기가 아닌데 기다리거나 서명이 있는 기기에 서명하거나 권한을 줄 때, 남의 기기를 끝낼 때 |
| 403 | `not-signed` | 그 회사에 서명된 기기가 아닌데 항목을 읽거나 쓸 때 |
| 403 | `has-no-key` | 서명된 기기인데 그 기기를 위해 감싼 가장 새 키가 없는데 `wrappings` 를 쓸 때 |
| 404 | `not-found` | 구성원이 아니거나, 그런 회사나 기기가 없을 때 |
| 409 | `another-state` | 회사의 상태가 요청과 맞지 않을 때. `PUT devices/<기기>` 는 그 기기의 사람이 이제 구성원이 아닐 때도, `PUT grants/<권한>` 은 끝나지 않은 권한을 가진 그 기기에 그것을 준 것이 묻는 기기나 그 기기 자신일 때도 이것이다 |
| 409 | `another-version` | 항목의 버전이 다음 것이 아닐 때. 데이터베이스의 `version`, `deleted` 와 함께 |
| 409 | `another-generation` | 버전은 맞는데 세대가 가장 새 것이 아닐 때. 가장 새 `generation` 과 함께 |

`wrappings` 와 `generations` 의 본문은 1 MiB 까지다. 다른 요청은 아래의 128 KiB 다.

## 거부

거부는 상태와 이유로 온다. 이유는 `error` 의 `code` 에만 한 단어로 적고, `error` 에는 사람이 읽을 `message` 도 있다. 함께 오는 값은 `error` 의 밖에 적는다.

```json
{
  "error": { "code": "another-state", "message": "…" },
  "id": "…"
}
```

Chrome 확장과 명령은 이유를 `error` 대신 `reason` 에 적은 답도 읽는다. 1.1.83 보다 먼저 받은 확장과 명령은 `reason` 만 읽으므로, `error` 만 적는 서버의 이유를 알지 못한다.

| 상태 | 이유 |
| --- | --- |
| 400 | `does-not-fit` |
| 401 | `not-recognized`, 그리고 서버의 시각 `time` (유닉스 초) |
| 403 | `another-proof` |
| 404 | `not-found` |
| 409 | `another-version` 과 데이터베이스의 `version`, `deleted` / `another-wrapping` / `keys-are-taken` / `another-state` (묻는 기기가 이미 10대이거나, 승인이 기다리지 않을 때) / `taken-away` (지운 지 10분이 안 된 `credential` 로 패스키로 감싼 키를 더할 때) |
| 413 | `too-large` (본문이 128 KiB 를 넘음) |
| 429 | `asked-too-often` |
| 503 | `a-service-is-away`. 쓰는 요청이면 쓰였을 수도 있으니 읽고 나서 다시 쓴다 |

## 전의 주소

넷은 전에 다른 주소였다. 1.1.83 보다 먼저 받은 확장은 이 주소로 묻고, 전에 설치한 iPhone 앱은 첫 줄의 것으로 묻는다. 지금의 확장과 iPhone 앱은 묻지 않는다. 서버는 지금의 주소에 답해야 하고, 전의 주소에는 답하지 않아도 된다. 답하지 않는 서버에서는 먼저 받은 확장이 네 가지 일을, 먼저 받은 앱이 첫 줄의 일을 하지 못한다. 답하는 서버에서는 하는 일과 거부가 지금의 주소와 같다.

| 전의 주소 | 지금의 주소 |
| --- | --- |
| `POST /api/devices/<id>/end` | `POST /api/devices/<id>:end` |
| `POST /api/asking-devices/<id>/end` | `POST /api/asking-devices/<id>:end` |
| `POST /api/companies/<회사>/devices/<기기>/end` | `POST /api/companies/<회사>/devices/<기기>:end` |
| `POST /api/companies/<회사>/root`, 권한의 id 는 본문의 `grant.id` | `PUT /api/companies/<회사>/roots/<권한>` |

## 티켓과 기기의 서명

티켓은 `authorization: Bearer <ticket>` 로 보낸다.

기기는 요청마다 네 헤더를 붙인다.

| 헤더 | 값 |
| --- | --- |
| `vault-person` | 사람의 id |
| `vault-device` | 기기의 id |
| `vault-time` | 서명한 시각, 유닉스 초. 서버의 시계와 5분 넘게 어긋나면 401 |
| `vault-signature` | 아래 글에 대한 P-256 ECDSA SHA-256 서명, `r ‖ s` 64바이트를 base64url 로 |

서명하는 글은 다섯 줄을 `\n` 으로 이은 것이다.

```text
<요청이 온 서버의 주소, 예: https://vault.company.example>
<메서드>
<경로와 쿼리, 예: /api/entries?id=…>
<vault-time 의 값>
<본문 바이트의 SHA-256 을 base64url 로, 본문이 없으면 빈 바이트의 것>
```

`signaturePublicKey` 는 압축하지 않은 P-256 점 65바이트(`0x04 ‖ x ‖ y`)다. `proof` 는 금고의 키에서 HKDF 로 만든 32바이트이고, 서버는 그 SHA-256 만 둔다.
