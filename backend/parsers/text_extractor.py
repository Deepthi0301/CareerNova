"""
text_extractor.py – Extract raw text from PDF and DOCX.
Tries pdfplumber (pure Python), then pypdf as fallback for PDF.
python-docx for DOCX.
"""
import io, os, re


def extract_text_from_pdf(file_bytes: bytes) -> str:
    # Try pdfplumber first (pure python, no native .node)
    try:
        import pdfplumber
        with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
            pages = [p.extract_text() or "" for p in pdf.pages]
        return "\n".join(pages)
    except Exception:
        pass
    # Fallback: pypdf
    try:
        from pypdf import PdfReader
        reader = PdfReader(io.BytesIO(file_bytes))
        return "\n".join(p.extract_text() or "" for p in reader.pages)
    except Exception as e:
        raise ValueError(f"PDF extraction failed: {e}")


def extract_text_from_docx(file_bytes: bytes) -> str:
    try:
        from docx import Document
        doc = Document(io.BytesIO(file_bytes))
        paras = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    if cell.text.strip():
                        paras.append(cell.text.strip())
        return "\n".join(paras)
    except Exception as e:
        raise ValueError(f"DOCX extraction failed: {e}")


def extract_text(file_bytes: bytes, filename: str) -> str:
    ext = os.path.splitext(filename.lower())[1]
    if ext == ".pdf":
        return clean_text(extract_text_from_pdf(file_bytes))
    elif ext in (".docx", ".doc"):
        return clean_text(extract_text_from_docx(file_bytes))
    else:
        raise ValueError(f"Unsupported format: {ext}")


def clean_text(text: str) -> str:
    text = re.sub(r'\r\n|\r', '\n', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    text = re.sub(r'[ \t]{2,}', ' ', text)
    return text.strip()
