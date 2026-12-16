#![forbid(unsafe_code)]

// Private beta browser library. This is not a production client or
// device enrollment API. In particular, caller-approved key packages and
// snapshots are synthetic, and no method is wired into the live service.
use openmls::prelude::*;
use openmls::prelude::tls_codec::{Deserialize, Serialize};
use openmls_basic_credential::SignatureKeyPair;
use openmls_rust_crypto::OpenMlsRustCrypto;
use wasm_bindgen::prelude::*;

const SUITE: Ciphersuite = Ciphersuite::MLS_128_DHKEMX25519_AES128GCM_SHA256_Ed25519;

fn fail(what: &str) -> JsValue {
    // Do not hand the caller dependency Debug representations of protocol state.
    JsValue::from_str(what)
}

fn encode(message: MlsMessageOut) -> Result<Vec<u8>, JsValue> {
    message.tls_serialize_detached().map_err(|_| fail("MLS serialization failed"))
}

fn decode(bytes: &[u8]) -> Result<MlsMessageIn, JsValue> {
    MlsMessageIn::tls_deserialize_exact(bytes).map_err(|_| fail("Invalid MLS message"))
}

#[wasm_bindgen]
pub struct FixtureDevice {
    provider: OpenMlsRustCrypto,
    credential: CredentialWithKey,
    signer: SignatureKeyPair,
    group: Option<MlsGroup>,
}

#[wasm_bindgen]
impl FixtureDevice {
    #[wasm_bindgen(constructor)]
    pub fn new(identity: Vec<u8>) -> Result<FixtureDevice, JsValue> {
        let provider = OpenMlsRustCrypto::default();
        let signer = SignatureKeyPair::new(SUITE.signature_algorithm())
            .map_err(|_| fail("Could not create signing key"))?;
        signer.store(provider.storage()).map_err(|_| fail("Could not store signing key"))?;
        let credential = CredentialWithKey {
            credential: BasicCredential::new(identity).into(),
            signature_key: signer.public().into(),
        };
        Ok(Self { provider, credential, signer, group: None })
    }

    pub fn key_package(&self) -> Result<Vec<u8>, JsValue> {
        KeyPackage::builder()
            .build(SUITE, &self.provider, &self.signer, self.credential.clone())
            .map_err(|_| fail("Could not create key package"))?
            .key_package().tls_serialize_detached()
            .map_err(|_| fail("Could not serialize key package"))
    }

    pub fn create_group(&mut self) -> Result<(), JsValue> {
        if self.group.is_some() { return Err(fail("Group already loaded")); }
        let cfg = MlsGroupCreateConfig::builder()
            .ciphersuite(SUITE)
            .use_ratchet_tree_extension(true)
            .build();
        self.group = Some(MlsGroup::new(&self.provider, &self.signer, &cfg, self.credential.clone())
            .map_err(|_| fail("Could not create MLS group"))?);
        Ok(())
    }

    // Only used after the fixture compares the exact serialized package with
    // its independently held test approval. A label by itself isn't approval.
    pub fn add(&mut self, approved: &[u8], identity: &[u8]) -> Result<js_sys::Array, JsValue> {
        let package = KeyPackageIn::tls_deserialize_exact(approved).map_err(|_| fail("Malformed key package"))?
            .validate(self.provider.crypto(), ProtocolVersion::Mls10)
            .map_err(|_| fail("Invalid approved key package"))?;
        if package.leaf_node().credential().serialized_content() != identity {
            return Err(fail("Approved credential does not match the fixture device"));
        }
        let group = self.group.as_mut().ok_or_else(|| fail("No group loaded"))?;
        let (commit, welcome, _) = group.add_members(&self.provider, &self.signer, &[package])
            .map_err(|_| fail("Could not add device"))?;
        group.merge_pending_commit(&self.provider).map_err(|_| fail("Could not merge add"))?;
        let frames = js_sys::Array::new();
        for frame in [commit, welcome] {
            frames.push(&js_sys::Uint8Array::from(encode(frame)?.as_slice()));
        }
        Ok(frames)
    }

    pub fn join(&mut self, bytes: &[u8]) -> Result<(), JsValue> {
        if self.group.is_some() { return Err(fail("Group already loaded")); }
        let MlsMessageBodyIn::Welcome(welcome) = decode(bytes)?.extract() else {
            return Err(fail("Expected a Welcome"));
        };
        self.group = Some(StagedWelcome::new_from_welcome(
            &self.provider, &MlsGroupJoinConfig::default(), welcome, None,
        ).map_err(|_| fail("Could not stage Welcome"))?
         .into_group(&self.provider).map_err(|_| fail("Could not join group"))?);
        Ok(())
    }

    pub fn apply_commit(&mut self, bytes: &[u8]) -> Result<(), JsValue> {
        self.apply_from(bytes, &[])
    }

    pub fn apply_from(&mut self, bytes: &[u8], expected: &[u8]) -> Result<(), JsValue> {
        let group = self.group.as_mut().ok_or_else(|| fail("No group loaded"))?;
        let frame = decode(bytes)?.try_into_protocol_message().map_err(|_| fail("Expected a protocol frame"))?;
        let message = group.process_message(&self.provider, frame).map_err(|_| fail("Commit rejected"))?;
        if !expected.is_empty() && message.credential().serialized_content() != expected {
            return Err(fail("Unexpected commit sender"));
        }
        let ProcessedMessageContent::StagedCommitMessage(commit) = message.into_content() else {
            return Err(fail("Expected a commit"));
        };
        group.merge_staged_commit(&self.provider, *commit).map_err(|_| fail("Could not merge commit"))
    }

    // Stable across self-updates. A device replacement requires verification.
    pub fn roster(&self) -> Result<Vec<u8>, JsValue> {
        let group = self.group.as_ref().ok_or_else(|| fail("No group loaded"))?;
        let mut members: Vec<_> = group.members().map(|m|
            (m.credential.serialized_content().to_vec(), m.signature_key)).collect();
        members.sort();
        if members.windows(2).any(|pair| pair[0].0 == pair[1].0) {
            return Err(fail("Duplicate device identity"));
        }
        serde_json::to_vec(&(group.group_id().as_slice(), members))
            .map_err(|_| fail("Roster unavailable"))
    }

    pub fn begin_rotation(&mut self) -> Result<Vec<u8>, JsValue> {
        let group = self.group.as_mut().ok_or_else(|| fail("No group loaded"))?;
        let update = group.self_update(&self.provider, &self.signer, LeafNodeParameters::default())
            .map_err(|_| fail("Key update failed"))?;
        encode(update.into_commit())
    }

    pub fn finish_rotation(&mut self, accepted: bool) -> Result<(), JsValue> {
        let group = self.group.as_mut().ok_or_else(|| fail("No group loaded"))?;
        if group.pending_commit().is_none() { return Err(fail("No pending key update")); }
        if accepted {
            group.merge_pending_commit(&self.provider).map_err(|_| fail("Key update not applied"))
        } else {
            group.clear_pending_commit(self.provider.storage()).map_err(|_| fail("Key update not cleared"))
        }
    }

    pub fn remove(&mut self, identity: &[u8]) -> Result<Vec<u8>, JsValue> {
        let group = self.group.as_mut().ok_or_else(|| fail("No group loaded"))?;
        let index = group.members().find(|m| m.credential.serialized_content() == identity)
            .ok_or_else(|| fail("Fixture device not in group"))?.index;
        let (commit, _, _) = group.remove_members(&self.provider, &self.signer, &[index])
            .map_err(|_| fail("Could not remove fixture device"))?;
        group.merge_pending_commit(&self.provider).map_err(|_| fail("Could not merge removal"))?;
        encode(commit)
    }

    pub fn seal(&mut self, bytes: &[u8]) -> Result<Vec<u8>, JsValue> {
        let group = self.group.as_mut().ok_or_else(|| fail("No group loaded"))?;
        encode(group.create_message(&self.provider, &self.signer, bytes)
            .map_err(|_| fail("Could not encrypt message"))?)
    }

    pub fn open(&mut self, bytes: &[u8]) -> Result<Vec<u8>, JsValue> {
        self.open_from(bytes, &[])
    }

    // A relay label is never sufficient to attribute authenticated content.
    pub fn open_from(&mut self, bytes: &[u8], expected: &[u8]) -> Result<Vec<u8>, JsValue> {
        let group = self.group.as_mut().ok_or_else(|| fail("No group loaded"))?;
        let frame = decode(bytes)?.try_into_protocol_message().map_err(|_| fail("Expected a protocol frame"))?;
        let message = group.process_message(&self.provider, frame).map_err(|_| fail("Ciphertext rejected"))?;
        if !expected.is_empty() && message.credential().serialized_content() != expected {
            return Err(fail("Unexpected MLS sender"));
        }
        match message.into_content() {
            ProcessedMessageContent::ApplicationMessage(body) => Ok(body.into_bytes()),
            _ => Err(fail("Expected application data")),
        }
    }

    // Raw synthetic snapshot, passed only to local Web Crypto in the fixture.
    // No browser transport method accepts it. Not an app persistence format.
    pub fn snapshot(&self) -> Result<Vec<u8>, JsValue> {
        let group_id = self.group.as_ref().map(|g| g.group_id().as_slice()).unwrap_or_default();
        let values = self.provider.storage().values.read().map_err(|_| fail("Could not read storage"))?;
        let entries: Vec<_> = values.iter().collect();
        serde_json::to_vec(&(self.signer.public(), group_id, entries))
            .map_err(|_| fail("Could not encode fixture state"))
    }

    pub fn reopen(identity: Vec<u8>, bytes: &[u8]) -> Result<Self, JsValue> {
        type Entry = (Vec<u8>, Vec<u8>);
        let (public, group_id, entries): (Vec<u8>, Vec<u8>, Vec<Entry>) =
            serde_json::from_slice(bytes).map_err(|_| fail("Could not decode fixture state"))?;
        let provider = OpenMlsRustCrypto::default();
        provider.storage().values.write().map_err(|_| fail("Could not write storage"))?.extend(entries);
        let signer = SignatureKeyPair::read(provider.storage(), &public, SUITE.signature_algorithm())
            .ok_or_else(|| fail("Persisted signing key not found"))?;
        if group_id.is_empty() {
            let credential = CredentialWithKey {
                credential: BasicCredential::new(identity).into(),
                signature_key: public.into(),
            };
            return Ok(Self { provider, credential, signer, group: None });
        }
        let group = MlsGroup::load(provider.storage(), &GroupId::from_slice(&group_id))
            .map_err(|_| fail("Could not load persistent group"))?.ok_or_else(|| fail("Group was not stored"))?;
        if group.credential().map_err(|_| fail("Could not read stored device identity"))?.serialized_content() != identity {
            return Err(fail("Stored group belongs to a different fixture identity"));
        }
        let credential = CredentialWithKey {
            credential: BasicCredential::new(identity).into(),
            signature_key: public.into(),
        };
        Ok(Self { provider, credential, signer, group: Some(group) })
    }

    pub fn public_key(&self) -> Vec<u8> { self.signer.public().to_vec() }
}
