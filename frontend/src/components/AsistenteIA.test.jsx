import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";

const get = vi.fn();
const post = vi.fn();
const patch = vi.fn();
vi.mock("../api", () => ({ default: { get: (...a) => get(...a), post: (...a) => post(...a), patch: (...a) => patch(...a) } }));

import AsistenteIA from "./AsistenteIA";

const guardado = {
  analisis: { resumen: "Resumen del caso", borrador: "SEÑOR JUEZ", conclusiones: ["Punto fuerte"], medidas: ["Pedir embargo"], advertencias: [] },
  desde_cache: true, actualizado: true, configurada: true, cuota_restante: 5,
};

describe("AsistenteIA", () => {
  it("muestra el resultado guardado con la marca de IA y sin gastar cuota", async () => {
    get.mockResolvedValue({ data: guardado });
    render(<AsistenteIA ruta="/demandas/1" puedeEditar onAplicado={() => {}} />);
    expect(await screen.findByText("Resumen del caso")).toBeTruthy();
    expect(screen.getByText(/Sugerido con IA/)).toBeTruthy();
    expect(screen.getByText(/no consumió cuota de IA/)).toBeTruthy();
    expect(screen.getByText("Regenerar borrador")).toBeTruthy();
  });

  it("aplica el borrador sugerido", async () => {
    get.mockResolvedValue({ data: guardado });
    patch.mockResolvedValue({});
    const onAplicado = vi.fn();
    render(<AsistenteIA ruta="/demandas/1" puedeEditar onAplicado={onAplicado} />);
    fireEvent.click(await screen.findByText("Aplicar borrador"));
    await waitFor(() => expect(onAplicado).toHaveBeenCalledWith("SEÑOR JUEZ"));
    expect(patch).toHaveBeenCalledWith("/demandas/1/", { borrador: "SEÑOR JUEZ" });
    expect(await screen.findByText(/Borrador aplicado/)).toBeTruthy();
  });

  it("quien no puede editar solo lee: sin botones de generar ni aplicar", async () => {
    get.mockResolvedValue({ data: guardado });
    render(<AsistenteIA ruta="/demandas/1" puedeEditar={false} onAplicado={() => {}} />);
    await screen.findByText("Resumen del caso");
    expect(screen.queryByText("Aplicar borrador")).toBeNull();
    expect(screen.queryByText("Regenerar borrador")).toBeNull();
  });

  it("dentro del formulario guarda primero y luego analiza", async () => {
    get.mockResolvedValue({ data: guardado });
    post.mockResolvedValue({ data: { ...guardado, desde_cache: false } });
    const asegurarGuardado = vi.fn().mockResolvedValue("/demandas/7");
    render(<AsistenteIA ruta={null} puedeEditar asegurarGuardado={asegurarGuardado} />);
    fireEvent.click(screen.getByText("Generar análisis"));
    expect(await screen.findByText("Resumen del caso")).toBeTruthy();
    expect(asegurarGuardado).toHaveBeenCalled();
    expect(post).toHaveBeenCalledWith("/demandas/7/asistente-ia/", { regenerar: false });
  });
});
