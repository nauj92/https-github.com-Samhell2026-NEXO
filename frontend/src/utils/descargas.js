import api from "../api";

// Descarga el escrito armado con los datos registrados (plantilla) en PDF o Word.
export async function descargarEscrito(ruta, formato, nombre, { plantilla = false } = {}) {
  const params = { formato };
  if (plantilla) params.plantilla = 1;
  const r = await api.get(`${ruta}/documento/`, { params, responseType: "blob" });
  const url = URL.createObjectURL(r.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nombre}.${formato}`;
  a.click();
  URL.revokeObjectURL(url);
}
