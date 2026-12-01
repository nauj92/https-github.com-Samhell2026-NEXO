"""Asistente de IA para demandas y contestaciones (Anthropic Messages API, sin dependencias externas).

Solo redacta sugerencias: el abogado debe verificarlas antes de usarlas. Si no hay ANTHROPIC_API_KEY
configurada, `analizar` lanza IANoDisponible y la vista responde con un mensaje claro.
"""
import hashlib
import json
import urllib.error
import urllib.request

from django.conf import settings

from .plantillas import borrador_contestacion, borrador_demanda

URL_API = "https://api.anthropic.com/v1/messages"


class IANoDisponible(Exception):
    """La IA no está configurada o el servicio no respondió."""


SISTEMA = """Eres un asistente jurídico para un despacho de abogados en Colombia. Apoyas la redacción de \
{tipo} conforme al Código General del Proceso (Ley 1564 de 2012), en especial los artículos 82 a 90 \
(demanda: requisitos, anexos, inadmisión) y 96 (contestación: pronunciamiento sobre pretensiones y hechos, \
excepciones de mérito y previas, pruebas, anexos), el artículo 206 (juramento estimatorio), los artículos \
164 y siguientes (pruebas), la Ley 2213 de 2022 (actuaciones judiciales virtuales) y la normativa sustantiva \
aplicable al caso. Reglas estrictas:
- Usa solo los datos del caso entregados; no inventes hechos, fechas, cuantías, radicados ni jurisprudencia. \
Si falta un dato, déjalo entre corchetes [así] y menciónalo en "advertencias".
- Si citas normas, que sean las que conoces con certeza; no cites sentencias salvo que estés seguro de ellas.
- Todo es una sugerencia que un abogado debe verificar.
Responde ÚNICAMENTE con un objeto JSON válido (sin texto adicional ni bloques de código) con las claves:
"resumen" (string, 2-4 frases sobre el caso), "borrador" (string, escrito completo listo para revisar, \
con encabezado, partes, hechos numerados, fundamentos de derecho, pruebas, anexos, notificaciones y firma), \
"conclusiones" (lista de strings: puntos fuertes, riesgos y observaciones jurídicas), \
"medidas" (lista de strings: acciones o medidas sugeridas, p. ej. medidas cautelares, conciliación \
prejudicial, términos a vigilar), "advertencias" (lista de strings: datos faltantes o puntos a verificar)."""


def _datos_demanda(d):
    return {
        "clase_proceso": d.clase_proceso, "demandante": d.demandante, "demandado": d.demandado,
        "juzgado": str(d.juzgado) if d.juzgado_id else "", "juez_destinatario": d.juez_destinatario,
        "cuantia": str(d.cuantia or ""), "pretensiones": d.pretensiones, "hechos": d.hechos,
        "pruebas": d.pruebas, "documentos_en_poder_demandado": d.documentos_en_poder_demandado,
        "juramento_estimatorio": d.juramento_estimatorio if d.requiere_juramento_estimatorio else "",
        "fundamentos_derecho": d.fundamentos_derecho, "observaciones": d.observaciones,
        "borrador_actual": d.borrador,
    }


def _datos_contestacion(c):
    dem = c.demanda
    return {
        "clase_proceso": c.clase_proceso,
        "demandante": c.demandante, "demandado": c.demandado,
        "juzgado": str(c.juzgado) if c.juzgado_id else "",
        "pretensiones_de_la_demanda": getattr(dem, "pretensiones", "") if dem else "",
        "hechos_de_la_demanda": getattr(dem, "hechos", []) if dem else [],
        "pronunciamiento_pretensiones": c.pronunciamiento_pretensiones,
        "pronunciamientos_hechos": c.pronunciamientos_hechos, "excepciones_merito": c.excepciones_merito,
        "sin_excepciones": c.sin_excepciones, "pruebas": c.pruebas, "borrador_actual": c.borrador,
    }


def datos_del_caso(instancia):
    return _datos_demanda(instancia) if hasattr(instancia, "pretensiones") else _datos_contestacion(instancia)


def huella(instancia):
    """Hash de los datos del caso: si no cambian, se reutiliza el resultado guardado (sin gastar cuota)."""
    datos = {k: v for k, v in datos_del_caso(instancia).items() if k != "borrador_actual"}
    crudo = json.dumps(datos, sort_keys=True, default=str, ensure_ascii=False)
    return hashlib.sha256(crudo.encode("utf-8")).hexdigest()


def _lista(v):
    return [str(x).strip() for x in v if str(x).strip()] if isinstance(v, list) else []


def interpretar(texto):
    """Convierte la respuesta del modelo en el diccionario esperado (tolera texto alrededor del JSON)."""
    ini, fin = texto.find("{"), texto.rfind("}")
    if ini == -1 or fin <= ini:
        raise IANoDisponible("La IA devolvió una respuesta que no se pudo interpretar. Intente de nuevo.")
    try:
        crudo = json.loads(texto[ini:fin + 1])
    except ValueError:
        raise IANoDisponible("La IA devolvió una respuesta que no se pudo interpretar. Intente de nuevo.")
    return {
        "resumen": str(crudo.get("resumen", "")).strip(),
        "borrador": str(crudo.get("borrador", "")).strip(),
        "conclusiones": _lista(crudo.get("conclusiones")),
        "medidas": _lista(crudo.get("medidas")),
        "advertencias": _lista(crudo.get("advertencias")),
    }


def _llamar_api(sistema, usuario):
    clave = getattr(settings, "ANTHROPIC_API_KEY", "")
    if not clave:
        raise IANoDisponible("El asistente de IA no está configurado en el servidor (falta ANTHROPIC_API_KEY).")
    cuerpo = json.dumps({
        "model": settings.ANTHROPIC_MODEL, "max_tokens": 6000, "system": sistema,
        "messages": [{"role": "user", "content": usuario}],
    }).encode("utf-8")
    req = urllib.request.Request(URL_API, data=cuerpo, method="POST", headers={
        "x-api-key": clave, "anthropic-version": "2023-06-01", "content-type": "application/json",
    })
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            datos = json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raise IANoDisponible(f"El servicio de IA respondió con error {e.code}. Intente más tarde.")
    except (urllib.error.URLError, TimeoutError, ValueError):
        raise IANoDisponible("No se pudo contactar el servicio de IA. Intente más tarde.")
    return "".join(b.get("text", "") for b in datos.get("content", []) if b.get("type") == "text")


def analizar(instancia):
    """Pide a la IA el análisis del caso. Devuelve el diccionario normalizado."""
    es_demanda = hasattr(instancia, "pretensiones")
    sistema = SISTEMA.format(tipo="demandas" if es_demanda else "contestaciones de demanda")
    base = borrador_demanda(instancia) if es_demanda else borrador_contestacion(instancia)
    usuario = (
        "Datos del caso (JSON):\n" + json.dumps(datos_del_caso(instancia), ensure_ascii=False, default=str)
        + "\n\nPlantilla base del despacho (puedes mejorarla):\n" + base
    )
    return interpretar(_llamar_api(sistema, usuario))
