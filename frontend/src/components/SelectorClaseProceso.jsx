import { useEffect, useState } from "react";
import SelectorBuscable from "./SelectorBuscable";
import { inputStyle } from "./ui";
import { CIUDAD_PREDETERMINADA, CORPORACIONES_POR_CIUDAD, ESPECIALIDADES, gruposDeClases, gruposDeCorporacion, todasLasClases } from "../data/catalogos";

const OTRA = "__otra__";

/** Clase de proceso: filtra por especialidad y elige de la lista; «Otra clase» permite escribirla.
 *  Con `rama`, la Especialidad se muestra como en la Consulta de Procesos de la Rama Judicial (Elaboración de demanda). */
export default function SelectorClaseProceso({ value, onChange, required = false, rama = false, ciudad = CIUDAD_PREDETERMINADA }) {
  const todas = todasLasClases();
  const enCatalogo = todas.some((c) => c.value === value);
  const [especialidad, setEspecialidad] = useState("");
  const [otra, setOtra] = useState(Boolean(value) && !enCatalogo);

  // Al cambiar de municipio, la lista cambia y se limpia el filtro anterior
  useEffect(() => { setEspecialidad(""); }, [ciudad]);

  const entidades = rama ? (ciudad ? CORPORACIONES_POR_CIUDAD[ciudad] : ESPECIALIDADES) : ESPECIALIDADES;
  const grupos = rama ? gruposDeCorporacion(especialidad) : gruposDeClases(especialidad);
  const lista = todas.filter((c) => grupos.includes(c.grupo));

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 14px", marginBottom: "10px" }}>
        <div>
          <label style={{ fontSize: "12px", color: "#6b7f96", display: "block", marginBottom: "4px" }}>Especialidad</label>
          {rama && !ciudad && <p style={{ fontSize: "11px", color: "#8a5a00", margin: "0 0 4px" }}>La Rama Judicial no tiene lista propia para este municipio: se muestra el listado general.</p>}
          <SelectorBuscable opciones={entidades.map((e) => ({ value: e, label: e }))} value={especialidad} onChange={setEspecialidad} vacio={rama ? "Seleccione la Corporación/Especialidad" : undefined} />
        </div>
        <div>
          <label style={{ fontSize: "12px", color: "#6b7f96", display: "block", marginBottom: "4px" }}>Clase de proceso</label>
          <SelectorBuscable
            opciones={[...lista, { value: OTRA, label: "Otra clase (escribirla)", grupo: "OTRA" }]}
            value={otra ? OTRA : value}
            onChange={(v) => {
              if (v === OTRA) { setOtra(true); onChange(""); return; }
              setOtra(false);
              onChange(v);
            }}
            vacio="Seleccione una clase"
            vacioMensaje="Sin clases para esta especialidad: use «Otra clase»"
            required={required && !otra}
          />
        </div>
      </div>
      {otra && (
        <input value={value} onChange={(e) => onChange(e.target.value)} required={required} placeholder="Escriba la clase de proceso" style={inputStyle} />
      )}
    </div>
  );
}
