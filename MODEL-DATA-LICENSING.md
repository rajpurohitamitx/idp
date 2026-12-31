# Model and dataset licensing gate

Industrial Guardian may be used in academic, internal or commercial contexts. Before shipping, decide whether the whole product will be open-sourced under the applicable copyleft terms or whether a commercial licence / alternative model stack is required.

## Known third-party components

| Component | Published terms / status | Required action |
|---|---|---|
| SafetyVision YOLOv8 ONNX weights currently referenced by `ai-service/scripts/get_model.py` | AGPL-3.0 per model card | Do not embed in a proprietary/commercial release until licensing is resolved. |
| Ultralytics training package/checkpoints | AGPL-3.0 unless covered by Enterprise terms | Obtain a licence or replace the training/inference stack before proprietary commercial release. |
| Roboflow HardHat & SafetyVest dataset v1 | CC BY 4.0 on dataset page | Retain attribution, version/source provenance, and verify current terms. |
| Roboflow Fire-Smoke dataset v1 | CC BY 4.0 on dataset page | Retain attribution; use only as a small research seed, not sole validation evidence. |
| MVTec AD / AD 2 | CC BY-NC-SA 4.0 | Excluded from commercial training unless separately licensed in writing. |

This is an engineering provenance register, not legal advice. Dataset rights, model weights, code, pretrained checkpoints and deployment architecture are separate licensing questions. Review current primary-source terms before release.
