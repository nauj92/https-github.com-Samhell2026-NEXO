import json
from io import BytesIO
from unittest import mock

from django.test import override_settings
from rest_framework.test import APITestCase

from core.testutils import crear_usuario

from . import asistente_ia
from .models import ContestacionDemanda, Demanda

RESPUESTA = {
    "resumen": "Cobro ejecutivo de un pagaré.",
    "borrador": "SEÑOR JUEZ\nHechos:\n1. El deudor firmó un pagaré.",
    "conclusiones": ["Título valor claro"], "medidas": ["Solicitar embargo"], "advertencias": ["Falta la fecha de vencimiento"],
}


def falsa_api(texto=None):
    return mock.patch.object(asistente_ia, "_llamar_api", return_value=texto or json.dumps(RESPUESTA))


@override_settings(ANTHROPIC_API_KEY="clave-de-prueba", IA_CUOTA_DIARIA=2)
class AsistenteIATests(APITestCase):
    def setUp(self):
        self.abogado = crear_usuario("abo_ia", "abogado")
        self.dependiente = crear_usuario("dep_ia", "dependiente")
        self.demanda = Demanda.objects.create(
            clase_proceso="Ejecutivo singular", demandante="Ana Pérez", demandado="Luis Gómez",
            pretensiones="Pago del pagaré", abogado_responsable=self.abogado,
        )
        self.url = f"/api/demandas/{self.demanda.pk}/asistente-ia/"
        self.client.force_authenticate(self.abogado)

    def test_genera_guarda_y_reutiliza_sin_gastar_cuota(self):
        with falsa_api() as api:
            r = self.client.post(self.url, {}, format="json")
            self.assertEqual(r.status_code, 200, r.data)
            self.assertFalse(r.data["desde_cache"])
            self.assertEqual(r.data["analisis"]["conclusiones"], ["Título valor claro"])
            self.assertEqual(r.data["cuota_restante"], 1)
            r2 = self.client.post(self.url, {}, format="json")
            self.assertTrue(r2.data["desde_cache"])
            self.assertEqual(r2.data["cuota_restante"], 1)
            self.assertEqual(api.call_count, 1)
        g = self.client.get(self.url)
        self.assertEqual(g.data["analisis"]["resumen"], "Cobro ejecutivo de un pagaré.")
        self.assertTrue(g.data["actualizado"])

    def test_regenerar_fuerza_nueva_consulta_y_cambios_invalidan_el_guardado(self):
        with falsa_api() as api:
            self.client.post(self.url, {}, format="json")
            self.client.post(self.url, {"regenerar": True}, format="json")
            self.assertEqual(api.call_count, 2)
        self.client.patch(f"/api/demandas/{self.demanda.pk}/", {"pretensiones": "Otra pretensión"}, format="json")
        self.assertFalse(self.client.get(self.url).data["actualizado"])

    def test_editar_el_borrador_no_invalida_el_analisis(self):
        with falsa_api():
            self.client.post(self.url, {}, format="json")
        self.client.patch(f"/api/demandas/{self.demanda.pk}/", {"borrador": "Texto aplicado"}, format="json")
        self.assertTrue(self.client.get(self.url).data["actualizado"])

    def test_cuota_diaria(self):
        with falsa_api():
            self.client.post(self.url, {"regenerar": True}, format="json")
            self.client.post(self.url, {"regenerar": True}, format="json")
            r = self.client.post(self.url, {"regenerar": True}, format="json")
        self.assertEqual(r.status_code, 429)

    @override_settings(ANTHROPIC_API_KEY="")
    def test_sin_clave_responde_503_claro(self):
        r = self.client.post(self.url, {}, format="json")
        self.assertEqual(r.status_code, 503)
        self.assertIn("ANTHROPIC_API_KEY", r.data["detail"])
        self.assertFalse(self.client.get(self.url).data["configurada"])

    def test_respuesta_ilegible_no_gasta_cuota(self):
        with falsa_api("no es json"):
            r = self.client.post(self.url, {}, format="json")
        self.assertEqual(r.status_code, 503)
        self.assertEqual(self.client.get(self.url).data["cuota_restante"], 2)

    def test_interpreta_json_rodeado_de_texto(self):
        a = asistente_ia.interpretar("Claro:\n" + json.dumps(RESPUESTA) + "\nListo")
        self.assertEqual(a["medidas"], ["Solicitar embargo"])

    def test_dependiente_no_puede_generar_pero_si_ver(self):
        self.client.force_authenticate(self.dependiente)
        with falsa_api():
            self.assertEqual(self.client.post(self.url, {}, format="json").status_code, 403)

    def test_demanda_ajena_no_se_analiza(self):
        otro = crear_usuario("abo_otro_ia", "abogado")
        self.client.force_authenticate(otro)
        with falsa_api():
            self.assertEqual(self.client.post(self.url, {}, format="json").status_code, 404)

    def test_contestacion_tambien_tiene_asistente(self):
        c = ContestacionDemanda.objects.create(demandante="Ana Pérez", demandado="Luis Gómez", abogado_responsable=self.abogado)
        with falsa_api():
            r = self.client.post(f"/api/contestaciones/{c.pk}/asistente-ia/", {}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data["analisis"]["borrador"].splitlines()[0], "SEÑOR JUEZ")


class ExportarDocumentoTests(APITestCase):
    def setUp(self):
        self.abogado = crear_usuario("abo_exp", "abogado")
        self.demanda = Demanda.objects.create(
            clase_proceso="Ordinario", demandante="Ana Pérez", demandado="Luis Gómez",
            pretensiones="Pago", abogado_responsable=self.abogado, borrador="SEÑOR JUEZ\nTexto con <b> & acentos: ñ",
        )
        self.client.force_authenticate(self.abogado)

    def test_exporta_word(self):
        r = self.client.get(f"/api/demandas/{self.demanda.pk}/documento/?formato=docx")
        self.assertEqual(r.status_code, 200)
        self.assertIn("wordprocessingml", r["Content-Type"])
        from docx import Document
        textos = [p.text for p in Document(BytesIO(r.content)).paragraphs]
        self.assertIn("SEÑOR JUEZ", textos)

    def test_exporta_pdf(self):
        r = self.client.get(f"/api/demandas/{self.demanda.pk}/documento/?formato=pdf")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.content.startswith(b"%PDF"))
        self.assertIn(".pdf", r["Content-Disposition"])

    def test_sin_borrador_usa_la_plantilla_y_formato_invalido_da_400(self):
        Demanda.objects.filter(pk=self.demanda.pk).update(borrador="")
        r = self.client.get(f"/api/demandas/{self.demanda.pk}/documento/?formato=docx")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.client.get(f"/api/demandas/{self.demanda.pk}/documento/?formato=odt").status_code, 400)

    def test_plantilla_ignora_el_borrador_guardado(self):
        r = self.client.get(f"/api/demandas/{self.demanda.pk}/documento/?formato=docx&plantilla=1")
        from docx import Document
        texto = "\n".join(p.text for p in Document(BytesIO(r.content)).paragraphs)
        self.assertIn("Ana Pérez", texto)
        self.assertNotIn("Texto con <b>", texto)

    def test_exporta_contestacion(self):
        c = ContestacionDemanda.objects.create(demandante="Ana", demandado="Luis", abogado_responsable=self.abogado)
        r = self.client.get(f"/api/contestaciones/{c.pk}/documento/?formato=pdf")
        self.assertEqual(r.status_code, 200)
