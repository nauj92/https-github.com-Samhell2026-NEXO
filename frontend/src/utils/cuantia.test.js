import { describe, expect, it } from "vitest";
import { categoriaCuantia, LIMITE_MENOR, LIMITE_MINIMA } from "./cuantia";

describe("categoriaCuantia (SMLMV 2026)", () => {
  it("usa los límites de 40 y 150 salarios mínimos", () => {
    expect(LIMITE_MINIMA).toBe(70036200);
    expect(LIMITE_MENOR).toBe(262635750);
  });

  it("clasifica en mínima, menor y mayor", () => {
    expect(categoriaCuantia(25000000).tipo).toBe("minima");
    expect(categoriaCuantia(70036200).tipo).toBe("minima");
    expect(categoriaCuantia(70036201).tipo).toBe("menor");
    expect(categoriaCuantia(262635750).tipo).toBe("menor");
    expect(categoriaCuantia(262635751).tipo).toBe("mayor");
  });

  it("sin valor no hay categoría", () => {
    expect(categoriaCuantia("")).toBeNull();
    expect(categoriaCuantia(0)).toBeNull();
    expect(categoriaCuantia("abc")).toBeNull();
  });
});
