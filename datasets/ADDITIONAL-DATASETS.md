# Additional dataset due-diligence register

This is a research/acquisition register, not a statement that any data has been downloaded or trained.

| Source | Reported content | Rights / caveats | Project decision |
|---|---|---|---|
| D-Fire (GAIA) | 21,000+ images; fire, smoke and negatives; YOLO labels | Repository LICENSE says the collection is offered as CC0, but README says third-party images retain original-provider terms and must be checked/credited. | Use only after per-image/provider rights review; do not assume every image is cleared. |
| Open Images | Millions of images and annotations across thousands of labels | Annotation files are CC BY 4.0; images have per-image licences/attribution metadata and need individual verification. It is not a ready-made PPE bounding-box dataset. | Optional filtered source; downloader must preserve original landing URL, author and licence per image. |
| SH17 | 8,099 images; 17 PPE classes | CC BY-NC-SA 4.0. | Research-only; exclude from commercial model training absent separate permission. |
| MVTec AD / AD 2 | Industrial anomaly benchmarks | CC BY-NC-SA 4.0; non-commercial restriction. | Do not use for commercial training absent separate permission. |
| Roboflow Hardhat/Safety Vest | PPE detection seed | Dataset page declares CC BY 4.0; account/API access and current terms require re-check. | Candidate only; download with operator credential, inspect labels and attribution. |
| Roboflow Fire/Smoke small | Fire/smoke seed | Dataset page declares CC BY 4.0; current terms require re-check; published set is small. | Research seed only, not sufficient for deployment. |
| Cognisight PPE (Hugging Face) | 16,014 labelled objects across vest, safety shoe, mask, helmet, goggles and gloves; image count not specified in card | Dataset card declares CC BY 4.0; inspect source lineage and card revision before use. | Candidate pending full rights and annotation audit. |
| UR Fall Detection | 70 sequences (30 falls, 40 activities of daily living), RGB/depth and accelerometer | CC BY-NC-SA 4.0; academic/non-commercial. | Research only; not for commercial training without separate permission and not representative of industrial falls. |

## Verified source references

- D-Fire project and dataset description: https://github.com/gaia-solutions-on-demand/DFireDataset
- D-Fire licence text: https://github.com/gaia-solutions-on-demand/DFireDataset/blob/master/LICENSE
- Open Images dataset and per-image metadata description: https://github.com/openimages/dataset/blob/main/READMEV1.md
- SH17: https://github.com/ahmadmughees/SH17dataset
- MVTec AD licence: https://www.mvtec.com/research-teaching/datasets/mvtec-ad
- MVTec AD 2 licence: https://www.mvtec.com/research-teaching/datasets/mvtec-ad-2
- Roboflow PPE seed: https://universe.roboflow.com/ppe-kit-detection/hardhat-safetyvest/dataset/1
- Roboflow fire/smoke seed: https://universe.roboflow.com/data2/fire-smoke-detection-ua3dm/dataset/1
- Cognisight PPE: https://huggingface.co/datasets/cognisightlabs/PPE_Detection
- UR Fall Detection: https://www.fenix.ur.edu.pl/~mkepski/ds/uf.html

## Data acceptance rule

No dataset is admitted to training until its version, source, licence, attribution, image-level rights where applicable, label schema, split strategy and content have been recorded. Dataset-level CC0 or CC BY declarations do not automatically clear embedded third-party photographs, personal-image/privacy rights, trademarks or contractual restrictions.
