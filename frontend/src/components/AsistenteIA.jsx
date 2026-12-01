import { useEffect, useRef, useState } from "react";
import api from "../api";
import { mensajeError } from "../utils/errores";
import { botonSecundario, mensajeErrorEstilo } from "./ui";

const Lista = ({ titulo, items, color }) =>
  items && items.length > 0 ? (
    <div style={{ marginTop: "10px" }}>
      <div style={{ fontSize: "11px", color: "#6b7f96", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "4px" }}>{titulo}</div>
      <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13px", color: color || "#1f3b57" }}>
        {items.map((x, i) => <li key={i} style={{ marginBottom: "3px" }}>{x}</li>)}
      </ul>
    </div>
  ) : null;

// Panel «Asistente de análisis (IA)» de demandas y contestaciones.
// `ruta`: p. ej. "/demandas/12" (null si aún no se ha guardado, dentro del formulario).
// `puedeEditar`: puede generar y aplicar. `onAplicado(texto)`: el borrador ya se guardó.
// `asegurarGuardado`: en el formulario, guarda lo escrito y devuelve la ruta; la IA analiza lo guardado.
export default function AsistenteIA({ ruta, puedeEditar, onAplicado, asegurarGuardado, nota }) {
  const generando = useRef(false);
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [aplicado, setAplicado] = useState(false);

  useEffect(() => {
    let vivo = true;
    if (ruta) api.get(`${ruta}/asistente-ia/`).then((r) => vivo && !generando.current && setDatos(r.data)).catch(() => {});
    return () => { vivo = false; };
  }, [ruta]);

  const generar = async (regenerar) => {
    setError("");
    setAplicado(false);
    setCargando(true);
    generando.current = true;
    try {
      const destino = asegurarGuardado ? await asegurarGuardado() : ruta;
      const r = await api.post(`${destino}/asistente-ia/`, { regenerar });
      setDatos(r.data);
    } catch (err) {
      setError(mensajeError(err, "No se pudo generar el análisis."));
    } finally {
      generando.current = false;
      setCargando(false);
    }
  };

  const aplicar = async () => {
    setError("");
    try {
      await api.patch(`${ruta}/`, { borrador: datos.analisis.borrador });
      setAplicado(true);
      if (onAplicado) onAplicado(datos.analisis.borrador);
    } catch (err) {
      setError(mensajeError(err, "No se pudo aplicar el borrador."));
    }
  };

  const a = datos?.analisis;
  return (
    <div style={{ marginTop: "18px", borderTop: "1px solid #eef2f6", paddingTop: "14px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
        <div style={{ fontSize: "13px", fontWeight: 700, color: "#0a1a2b" }}>✨ Asistente de análisis (IA)</div>
        {puedeEditar && (
          <button type="button" disabled={cargando || datos?.configurada === false} onClick={() => generar(!!a)} style={{ ...botonSecundario, padding: "6px 12px", fontSize: "13px" }}>
            {cargando ? "Analizando..." : a ? "Regenerar borrador" : "Generar análisis"}
          </button>
        )}
      </div>
      {datos?.configurada === false && (
        <p style={{ fontSize: "12px", color: "#8a5a00" }}>La IA no está configurada en el servidor. Pida al administrador que defina ANTHROPIC_API_KEY.</p>
      )}
      {error && <p style={mensajeErrorEstilo}>{error}</p>}
      {a && (
        <div style={{ marginTop: "8px", background: "#f4f8fd", border: "1px solid #d7e3f1", borderRadius: "10px", padding: "12px" }}>
          <span style={{ background: "#fff4d6", color: "#8a5a00", fontSize: "11px", fontWeight: 600, padding: "2px 8px", borderRadius: "10px" }}>
            Sugerido con IA · verificar antes de usar
          </span>
          {datos.desde_cache && (
            <p style={{ fontSize: "12px", color: "#6b7f96", margin: "8px 0 0" }}>
              Resultado guardado · no consumió cuota de IA (usa Regenerar para forzar uno nuevo)
              {datos.actualizado === false ? ". Los datos del caso cambiaron: conviene regenerar." : ""}
            </p>
          )}
          {a.resumen && <p style={{ fontSize: "13px", margin: "10px 0 0" }}>{a.resumen}</p>}
          <Lista titulo="Conclusiones sugeridas" items={a.conclusiones} />
          <Lista titulo="Medidas sugeridas" items={a.medidas} />
          <Lista titulo="Datos por verificar" items={a.advertencias} color="#8a5a00" />
          {puedeEditar && ruta && a.borrador && (
            <button type="button" onClick={aplicar} disabled={aplicado} style={{ ...botonSecundario, marginTop: "12px", background: aplicado ? "#e3f4ea" : "#0a1a2b", color: aplicado ? "#1d6b3a" : "white" }}>
              {aplicado ? "✅ Borrador aplicado" : "Aplicar borrador"}
            </button>
          )}
          {aplicado && nota && <p style={{ fontSize: "12px", color: "#1d6b3a", margin: "6px 0 0" }}>{nota}</p>}
        </div>
      )}
      {typeof datos?.cuota_restante === "number" && puedeEditar && (
        <p style={{ fontSize: "11px", color: "#8899b4", margin: "6px 0 0" }}>Consultas nuevas disponibles hoy: {datos.cuota_restante}</p>
      )}
    </div>
  );
}
