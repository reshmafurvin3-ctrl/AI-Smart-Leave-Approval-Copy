# AI/ML, NLP & OCR Module

This directory will house the Phase 7 machine learning, NLP similarity, OCR verification, and attendance risk prediction modules:

- Leave Approval Prediction (`scikit-learn` classifier + feature attributions)
- Student Attendance Risk Prediction (`LOW` / `MEDIUM` / `HIGH` + preventive recommendations)
- Similar & Repeated Reason Detection (TF-IDF + cosine similarity)
- Suspicious Pattern & Duplicate Document Detection (SHA-256 + anomaly heuristics)
- OCR Document Verification (`pypdf` + `pytesseract` / Tesseract OCR)

## Python Compatibility Note
Recommended runtime: **Python 3.12 (64-bit)**.
Some scientific/ML wheels (`numpy`, `pandas`, `scikit-learn`) may not have prebuilt Windows binaries on bleeding-edge Python 3.15.
