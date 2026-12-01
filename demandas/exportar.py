"""Exporta el texto de un escrito a Word (.docx) y PDF."""
from io import BytesIO
from xml.sax.saxutils import escape


def a_docx(titulo, texto):
    from docx import Document
    from docx.shared import Pt

    doc = Document()
    estilo = doc.styles["Normal"]
    estilo.font.name = "Times New Roman"
    estilo.font.size = Pt(12)
    if titulo:
        doc.add_heading(titulo, level=1)
    for parrafo in texto.split("\n"):
        doc.add_paragraph(parrafo)
    salida = BytesIO()
    doc.save(salida)
    return salida.getvalue()


def a_pdf(titulo, texto):
    from reportlab.lib.pagesizes import letter
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import cm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

    salida = BytesIO()
    doc = SimpleDocTemplate(salida, pagesize=letter, leftMargin=3 * cm, rightMargin=3 * cm, topMargin=2.5 * cm, bottomMargin=2.5 * cm, title=titulo or "Escrito")
    base = getSampleStyleSheet()
    cuerpo = ParagraphStyle("cuerpo", parent=base["Normal"], fontName="Times-Roman", fontSize=12, leading=16, alignment=4)
    elementos = []
    if titulo:
        elementos += [Paragraph(escape(titulo), base["Heading1"]), Spacer(1, 8)]
    for linea in texto.split("\n"):
        if linea.strip():
            elementos.append(Paragraph(escape(linea).replace("  ", "&nbsp;&nbsp;"), cuerpo))
        else:
            elementos.append(Spacer(1, 8))
    doc.build(elementos)
    return salida.getvalue()
