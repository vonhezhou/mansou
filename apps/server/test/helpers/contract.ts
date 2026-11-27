import { createRequire } from "node:module";
import { expect } from "vitest";
import { openApiDocument } from "@mansou/contracts";

// 复用 Fastify 已安装的 JSON Schema 编译器，避免新增测试依赖。
const require = createRequire(import.meta.url);
const fastifyRequire = createRequire(require.resolve("fastify"));
const Ajv = createRequire(fastifyRequire.resolve("@fastify/ajv-compiler"))(
  "ajv/dist/2020.js",
).default;
const ajv = new Ajv({ strict: false, validateFormats: false });
ajv.addSchema({ ...openApiDocument, $id: "mansou" });
export function matchesContract(
  schema: keyof typeof openApiDocument.components.schemas,
  value: unknown,
) {
  const validate = ajv.getSchema(`mansou#/components/schemas/${schema}`);
  expect(validate, schema).toBeTypeOf("function");
  expect(validate(value), JSON.stringify(validate.errors)).toBe(true);
}
