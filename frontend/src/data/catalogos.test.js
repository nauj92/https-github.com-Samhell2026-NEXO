import { describe, expect, it } from "vitest";
import { CLASES_PROCESO, DEPARTAMENTOS, ENTIDADES, ESPECIALIDADES, CORPORACIONES_POR_CIUDAD, CIUDADES_RAMA, ciudadRama, gruposDeCorporacion, gruposDeClases, todasLasClases } from "./catalogos";

describe("catálogos de la Rama Judicial", () => {
  it("tienen las listas completas del portal", () => {
    expect(DEPARTAMENTOS).toHaveLength(33);
    expect(ENTIDADES).toHaveLength(17);
    expect(ESPECIALIDADES).toHaveLength(45);
  });
  it("incluyen Bogotá y la especialidad Familia", () => {
    expect(DEPARTAMENTOS).toContain("BOGOTÁ");
    expect(ESPECIALIDADES).toContain("FAMILIA");
  });
  it("no repiten elementos", () => {
    expect(new Set(DEPARTAMENTOS).size).toBe(DEPARTAMENTOS.length);
    expect(new Set(ESPECIALIDADES).size).toBe(ESPECIALIDADES.length);
  });
});

describe("gruposDeClases", () => {
  it("sin especialidad devuelve todos los grupos", () => {
    expect(gruposDeClases("")).toEqual(Object.keys(CLASES_PROCESO));
  });
  it("mezcla los grupos de las especialidades combinadas", () => {
    expect(gruposDeClases("CIVIL - FAMILIA")).toEqual(["CIVIL", "FAMILIA"]);
    expect(gruposDeClases("CIVIL - FAMILIA - LABORAL")).toEqual(["CIVIL", "FAMILIA", "LABORAL"]);
    expect(gruposDeClases("PROMISCUO / COMPETENCIA MÚLTIPLE")).toEqual(["CIVIL", "FAMILIA", "LABORAL"]);
  });
  it("relaciona especialidades con su grupo", () => {
    expect(gruposDeClases("FAMILIA ORALIDAD")).toEqual(["FAMILIA"]);
    expect(gruposDeClases("CIVIL ORALIDAD")).toEqual(["CIVIL"]);
    expect(gruposDeClases("SECCIÓN TERCERA")).toEqual(["ADMINISTRATIVA"]);
    expect(gruposDeClases("PENAL ESPECIALIZADO")).toEqual(["PENAL"]);
  });
  it("una especialidad sin demanda no tiene clases", () => {
    expect(gruposDeClases("OFICINA JUDICIAL")).toEqual([]);
  });
  it("cada grupo devuelto existe en las clases de proceso", () => {
    for (const e of ESPECIALIDADES) {
      for (const g of gruposDeClases(e)) expect(CLASES_PROCESO).toHaveProperty([g]);
    }
  });
});

describe("todasLasClases", () => {
  it("lista cada clase con su grupo", () => {
    const todas = todasLasClases();
    const total = Object.values(CLASES_PROCESO).reduce((n, l) => n + l.length, 0);
    expect(todas).toHaveLength(total);
    expect(todas.find((c) => c.value === "Divorcio").grupo).toBe("FAMILIA");
  });
});

describe("Entidad/Especialidad de la Rama Judicial", () => {
  it("no repite opciones y trae las de la página", () => {
    const bogota = CORPORACIONES_POR_CIUDAD["BOGOTA, D.C."];
    expect(bogota).toHaveLength(68);
    expect(new Set(bogota).size).toBe(bogota.length);
    expect(bogota).toContain("JUZGADOS CIVILES DEL CIRCUITO DE BOGOTA");
    expect(CIUDADES_RAMA).toHaveLength(56);
    expect(CIUDADES_RAMA).toContain("BOGOTA, D.C.");
    expect(CORPORACIONES_POR_CIUDAD["MEDELLIN"].length).toBeGreaterThan(20);
  });

  it("relaciona cada entidad con sus clases de proceso", () => {
    expect(gruposDeCorporacion("JUZGADOS CIVILES MUNICIPALES DE EJECUCIÓN DE BOGOTÁ")).toEqual(["CIVIL"]);
    expect(gruposDeCorporacion("JUZGADOS FAMILIA DEL CIRCUITO DE BOGOTÁ")).toEqual(["FAMILIA"]);
    expect(gruposDeCorporacion("TRIBUNAL SUPERIOR DE CUNDINAMARCA - SALA CIVIL-FAMILIA")).toEqual(["CIVIL", "FAMILIA"]);
    expect(gruposDeCorporacion("JUZGADOS PEQUEÑAS CAUSAS Y COMPETENCIAS MÚLTIPLES")).toEqual(["CIVIL"]);
    expect(gruposDeCorporacion("JUZGADOS ADMINISTRATIVOS DE BOGOTA (ORAL) - INACTIVA - Consultar en CPNU")).toEqual(["ADMINISTRATIVA"]);
    expect(gruposDeCorporacion("COMISIÓN SECCIONAL DE DISCIPLINA JUDICIAL - BOGOTA")).toEqual([]);
    expect(gruposDeCorporacion("")).toEqual(Object.keys(CLASES_PROCESO));
    expect(gruposDeCorporacion("TRIBUNAL SUPERIOR DE MONTERIA -- SALA CIVIL - FAMILIA - LABORAL")).toEqual(["CIVIL", "FAMILIA", "LABORAL"]);
    expect(gruposDeCorporacion("JUZGADO PROMISCUO MUNICIPAL DE SAN GIL")).toEqual(["CIVIL", "FAMILIA"]);
    expect(gruposDeCorporacion("JUZGADO 1 CIRCUITO ESPECIALIZADO EN RESTITUCIÓN DE TIERRAS DE CUCUTA (TUTELAS)")).toEqual(["CIVIL RESTITUCIÓN DE TIERRAS"]);
    expect(gruposDeCorporacion("TRIBUNAL SUPERIOR DE QUIBDO - SALA UNICA")).toEqual(["CIVIL", "FAMILIA", "LABORAL", "PENAL"]);
  });
});

describe("ciudadRama", () => {
  it("relaciona el municipio del formulario con la ciudad de la Rama Judicial", () => {
    expect(ciudadRama("")).toBe("BOGOTA, D.C.");
    expect(ciudadRama("BOGOTÁ")).toBe("BOGOTA, D.C.");
    expect(ciudadRama("ENVIGADO")).toBe("ENVIGADO");
    expect(ciudadRama("Medellín")).toBe("MEDELLIN");
    expect(ciudadRama("Pueblito Imaginario")).toBeNull();
  });
});
