# Model weights directory

No trained model weights are bundled in this release. The production AI service is configured to use the ONNX backend and will fail visibly if `model.onnx` is absent. Do not add unreviewed or unlicensed weights here.

The existing downloader in `../scripts/get_model.py` retrieves the referenced SafetyVision checkpoint from Hugging Face. Its model card identifies AGPL-3.0. Review the exact current licence and obligations before use, especially for proprietary/commercial deployment. Validate the checkpoint and its output/class metadata before enabling it at a site.
