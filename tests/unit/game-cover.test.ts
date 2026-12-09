import { describe, expect, test } from "bun:test";
import { parseCover } from "@/lib/game-cover";

const png = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(200, 1)]);
const url = (mime: string, b: Buffer) => `data:${mime};base64,${b.toString("base64")}`;

describe("capa do jogo", () => {
  test("sem capa devolve null", () => {
    expect(parseCover(undefined)).toBeNull();
    expect(parseCover("")).toBeNull();
  });
  test("aceita PNG válido", () => {
    const c = parseCover(url("image/png", png));
    expect(c?.mime).toBe("image/png");
    expect(c?.data.length).toBe(png.length);
  });
  test("recusa SVG, tipo diferente do conteúdo e imagem grande", () => {
    expect(() => parseCover(url("image/svg+xml", png))).toThrow("PNG, JPG ou WEBP");
    expect(() => parseCover(url("image/jpeg", png))).toThrow("não parece");
    expect(() => parseCover(url("image/png", Buffer.concat([png, Buffer.alloc(500_000)])))).toThrow("grande demais");
  });
});
